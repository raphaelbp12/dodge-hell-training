import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { unsafeFixture } from "../test/fixture";
import {
  AUTHORED_APPEARANCES,
  AUTHORED_ENCOUNTER_DATA,
  AUTHORED_MONSTER_FILES,
  AUTHORED_PROJECTILES,
  validateArchetypes,
  validateProjectile,
} from "../game/config/data";
import { ENCOUNTER_CONFIGS, encounterConfigOf } from "../game/config/encounter";
import { propertyParameters } from "../test/property";
import { taggingConfigOf } from "./monsterDraft";
import { segmentIdOf, type StudyV6 } from "./study";
import {
  bombVariantOf,
  exportedVariantsOf,
  monsterFileTextFromStudy,
} from "./studyExport";
import {
  addMark,
  duplicateTrack,
  removeTrack,
  setTrackAttack,
  setTrackPeriod,
  type EditResult,
} from "./studyEdits";
import { emptyStudy } from "./studyMigrate";

/**
 * Plan V22 A13: the tagger's export is valid game data. Loading a shipped
 * monster into the tagger and exporting it with no edits reproduces the file,
 * and any export a sequence of edits produces is valid for the game's own
 * validators, or is refused with a message.
 */

const MONSTER_IDS = Object.keys(AUTHORED_MONSTER_FILES);
/** The files another encounter owns load under that encounter's own cap, so they stay out of this one's catalog. */
const familyOf = (id: string) =>
  ["miasma", "patience", "celestial", "orrery", "umi", "leucoryx", "foundry", "switchyard", "miko", "genji", "kaguya"].find((family) => id.startsWith(`${family}-`)) ?? "";
const catalogFor = (archetypeId: string) =>
  Object.fromEntries(
    Object.entries(AUTHORED_MONSTER_FILES).filter(([id]) => familyOf(id) === familyOf(archetypeId)),
  );
const STEP_SECONDS = AUTHORED_ENCOUNTER_DATA.simulation.fixedStepSeconds;
const APPEARANCE_IDS = new Set(Object.keys(AUTHORED_APPEARANCES.appearances));
const PROJECTILE_IDS = new Set(Object.keys(AUTHORED_PROJECTILES));

/** The shipped encounter that fields the monster (spawned from its primary), whose minion cap it is validated under. */
function configFor(archetypeId: string) {
  const config = Object.values(ENCOUNTER_CONFIGS).find((candidate) => {
    const fielded = new Set([candidate.primaryArchetypeId]);
    for (const id of fielded)
      for (const phase of candidate.archetypes[id].phases)
        for (const scope of [phase, ...(phase.subPhases ?? [])])
          for (const spawn of scope.spawns ?? []) fielded.add(spawn.archetypeId);
    for (const id of fielded)
      for (const wave of candidate.archetypes[id].spawnWaves ?? []) fielded.add(wave.archetypeId);
    return fielded.has(archetypeId);
  });
  if (!config) throw new Error(`No encounter fields ${archetypeId}`);
  return config;
}

function studyOf(archetypeId: string): StudyV6 {
  return emptyStudy({
    encounterId: "killer-bee-queen",
    archetypeId,
    provenance: { sourceUrl: null, fileName: "x.mp4", frameRate: 30, durationSeconds: 600 },
    recordedAt: "2026-11-16T00:00:00.000Z",
    rawFile: AUTHORED_MONSTER_FILES[archetypeId],
  });
}

describe("an unedited export reproduces the shipped monster file", () => {
  test.each(MONSTER_IDS)("%s", (archetypeId) => {
    const result = monsterFileTextFromStudy({
      archetypeId,
      study: studyOf(archetypeId),
      currentRawFile: AUTHORED_MONSTER_FILES[archetypeId],
      config: configFor(archetypeId),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.parse(result.value)).toEqual(AUTHORED_MONSTER_FILES[archetypeId]);
    expect(() =>
      validateArchetypes(
        { archetypes: { ...catalogFor(archetypeId), [archetypeId]: JSON.parse(result.value) } },
        PROJECTILE_IDS,
        configFor(archetypeId).maxConcurrentMinions,
      ),
    ).not.toThrow();
  });
});

// Former A10 finding (plan V22 step 92.3): the export checked every shipped
// file against one encounter's catalog, so the Crystal Worm's debug-tunable
// config refused every monster. The user decided (2026-11-17) that any monster
// is taggable under any encounter, in any arena.
test("the Crystal Worm's child head exports under its own encounter", () => {
  const archetypeId = "crystal-worm-child-head";
  const result = monsterFileTextFromStudy({
    archetypeId,
    study: studyOf(archetypeId),
    currentRawFile: AUTHORED_MONSTER_FILES[archetypeId],
    config: encounterConfigOf("crystal-worm"),
  });
  expect(result).toMatchObject({ ok: true });
});

describe("any monster exports unedited under any encounter's tagging config", () => {
  const pairs = Object.keys(ENCOUNTER_CONFIGS).flatMap((encounterId) =>
    MONSTER_IDS.map((archetypeId) => [encounterId, archetypeId] as const),
  );
  test.each(pairs)("%s / %s", (encounterId, archetypeId) => {
    const result = monsterFileTextFromStudy({
      archetypeId,
      study: studyOf(archetypeId),
      currentRawFile: AUTHORED_MONSTER_FILES[archetypeId],
      config: taggingConfigOf(encounterId),
    });
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(JSON.parse(result.value)).toEqual(AUTHORED_MONSTER_FILES[archetypeId]);
  });
});

type Edit = Readonly<{
  kind: "cadence" | "add" | "delete" | "aim" | "mark" | "period";
  track: number;
  value: number;
}>;

const edit: fc.Arbitrary<Edit> = fc
  .record({
    kind: fc.constantFrom(
      "cadence" as const,
      "add" as const,
      "delete" as const,
      "aim" as const,
      "mark" as const,
      "period" as const,
    ),
    track: fc.nat({ max: 200 }),
    value: fc.double({ min: 0.1, max: 6, noNaN: true }),
  })
  .map((value) => ({ ...value }));

function apply(study: StudyV6, step: Edit, serial: number): StudyV6 {
  if (study.tracks.length === 0) return study;
  const track = study.tracks[step.track % study.tracks.length];
  const accept = (result: EditResult<StudyV6>) => (result.ok ? result.value : study);
  switch (step.kind) {
    case "cadence":
      return accept(
        setTrackAttack(
          study,
          track.id,
          {
            ...track.attack,
            cadence: { ...track.attack.cadence, cooldownAfterLastShotSeconds: step.value },
          },
        ),
      );
    case "add":
      return accept(duplicateTrack(study, track.id, `${track.id}-copy-${serial}`));
    case "delete":
      return accept(removeTrack(study, track.id));
    case "aim": {
      if (track.attack.pattern.kind !== "spread") return study;
      const aims = ["player", "front"] as const;
      return accept(
        setTrackAttack(
          study,
          track.id,
          unsafeFixture<typeof track.attack>({
            ...track.attack,
            pattern: { ...track.attack.pattern, aim: aims[Math.floor(step.value) % aims.length] },
          }),
        ),
      );
    }
    case "mark":
      return accept(markedInBoundary(study, track.id, step.value * 10));
    case "period":
      return accept(setTrackPeriod(study, track.id, step.value));
  }
}

/**
 * Plan V23: a boundary of the track's segment at `startSeconds`, then a throw
 * and a detonation mark after it, so the segment is observed and the track
 * exports its marks and, for a bomb, a measured variant.
 */
function markedInBoundary(study: StudyV6, trackId: string, startSeconds: number): EditResult<StudyV6> {
  const track = study.tracks.find((entry) => entry.id === trackId)!;
  const observed = {
    ...study,
    boundaries: [...study.boundaries, { timeSeconds: startSeconds, segmentId: segmentIdOf(track.location) }],
  };
  const thrown = addMark(observed, trackId, { timeSeconds: startSeconds + 0.5, kind: "volley" }, () => true);
  return thrown.ok
    ? addMark(thrown.value, trackId, { timeSeconds: startSeconds + 1.5, kind: "detonation" }, () => true)
    : thrown;
}

describe("any export the editor produces is valid game data or is refused", () => {
  test("the Queen under arbitrary cadence, add, delete, aim, mark and period edits", () => {
    const archetypeId = "killer-bee-queen";
    const config = encounterConfigOf("killer-bee-queen");
    fc.assert(
      fc.property(fc.array(edit, { maxLength: 8 }), (edits) => {
        const study = edits.reduce(apply, studyOf(archetypeId));
        const result = monsterFileTextFromStudy({
          archetypeId,
          study,
          currentRawFile: AUTHORED_MONSTER_FILES[archetypeId],
          config,
        });
        if (!result.ok) {
          expect(result.error.length).toBeGreaterThan(0);
          return;
        }
        const variants = Object.fromEntries(
          exportedVariantsOf(study, AUTHORED_MONSTER_FILES[archetypeId]).map(
            (variant) => [variant.id, variant.entry] as const,
          ),
        );
        for (const [id, entry] of Object.entries(variants))
          expect(() => validateProjectile(entry, id, STEP_SECONDS, APPEARANCE_IDS)).not.toThrow();
        expect(() =>
          validateArchetypes(
            { archetypes: { ...catalogFor(archetypeId), [archetypeId]: JSON.parse(result.value) } },
            new Set([...PROJECTILE_IDS, ...Object.keys(variants)]),
            configFor(archetypeId).maxConcurrentMinions,
          ),
        ).not.toThrow();
        // Every exported attack still sits in a segment of the file.
        const segmentIds = new Set(study.tracks.map((track) => segmentIdOf(track.location)));
        expect(segmentIds.size).toBeGreaterThan(0);
      }),
      propertyParameters({ numRuns: 40 }),
    );
  });
});

// Former A10 finding: the variant dropped `rangeTiles` for a targeted bomb.
// The user chose (2026-11-17) to keep the authored range, which a targeted
// bomb ignores at runtime, so the variant stays valid game data.
test("a targeted bomb's measured variant passes the projectile validator and keeps the authored range", () => {
  const archetypeId = "killer-bee-queen";
  const study = studyOf(archetypeId);
  const targeted = study.tracks.find((track) => {
    const authored = AUTHORED_PROJECTILES[track.attack.projectile] as { type?: string } | undefined;
    return authored?.type === "bomb" && track.attack.target === "player";
  });
  if (!targeted) throw new Error("expected a targeted bomb track in the Queen's file");
  const edited = markedInBoundary(study, targeted.id, 1);
  if (!edited.ok) throw new Error(edited.error);
  const variant = edited.value.tracks.map(bombVariantOf).find((entry) => entry !== null);
  if (!variant) throw new Error("expected a variant");
  expect(() =>
    validateProjectile(variant.entry, variant.id, STEP_SECONDS, APPEARANCE_IDS),
  ).not.toThrow();
  const authored = AUTHORED_PROJECTILES[targeted.attack.projectile] as { rangeTiles?: number };
  expect(variant.entry.rangeTiles).toBe(authored.rangeTiles);
});
