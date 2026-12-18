import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import difficultiesData from "../data/difficulties.json";
import stored from "./difficulties-fingerprint.json";
import { DIFFICULTIES, DIFFICULTY_IDS, difficultySpecOf, isDefeatEncounter, validateDifficulties } from "./difficulties";
import { ENCOUNTER_CONFIGS } from "./encounter/authored";

const clone = () => structuredClone(difficultiesData) as unknown as {
  difficultiesVersion: number;
  encounters: Record<string, Record<string, Record<string, unknown>>>;
};
const rejects = (mutate: (data: ReturnType<typeof clone>) => void, path: RegExp) => {
  const data = clone();
  mutate(data);
  expect(() => validateDifficulties(data, ENCOUNTER_CONFIGS)).toThrow(path);
};

describe("difficulty file", () => {
  test("the shipped file validates and covers every encounter at every level", () => {
    expect(Object.keys(DIFFICULTIES.encounters).sort()).toEqual(Object.keys(ENCOUNTER_CONFIGS).sort());
    expect(DIFFICULTY_IDS).toEqual(["easy", "normal", "hard"]);
    expect(difficultySpecOf("loom", "hard").fireRateMultiplier).toBe(1.25);
    expect(() => difficultySpecOf("nope", "hard")).toThrow(/nope/);
  });

  test("only the Killer Bee Queen and Foundry are defeat encounters", () => {
    const defeat = Object.entries(ENCOUNTER_CONFIGS).filter(([, config]) => isDefeatEncounter(config)).map(([id]) => id);
    expect(defeat).toEqual(["killer-bee-queen", "foundry"]);
  });

  test("an encounter without an entry is rejected with its path", () => {
    rejects((d) => delete d.encounters.loom, /encounters\.loom/);
  });
  test("an unknown encounter id is rejected with its path", () => {
    rejects((d) => (d.encounters.ghost = d.encounters.loom), /encounters\.ghost/);
  });
  test("a missing or extra level is rejected with its path", () => {
    rejects((d) => delete d.encounters.loom.hard, /encounters\.loom\.hard/);
    rejects((d) => (d.encounters.loom.extreme = d.encounters.loom.hard), /encounters\.loom\.extreme/);
  });
  test.each([0, -1, "2"])("a multiplier of %s is rejected with its path", (bad) => {
    rejects((d) => (d.encounters.loom.hard.damageMultiplier = bad), /encounters\.loom\.hard\.damageMultiplier/);
  });
  test("a non-finite multiplier is rejected", () => {
    const data = clone();
    data.encounters.loom.hard.fireRateMultiplier = Number.POSITIVE_INFINITY;
    expect(() => validateDifficulties(data, ENCOUNTER_CONFIGS)).toThrow(/loom\.hard\.fireRateMultiplier/);
  });
  test.each(["fireRateMultiplier", "damageMultiplier", "healthMultiplier"])("normal %s must equal 1", (key) => {
    rejects((d) => (d.encounters["killer-bee-queen"].normal[key] = 1.1), new RegExp(`killer-bee-queen\\.normal\\.${key}`));
  });
  test("a survive encounter needs a positive finite surviveSeconds at every level", () => {
    rejects((d) => delete d.encounters.loom.easy.surviveSeconds, /loom\.easy\.surviveSeconds/);
    rejects((d) => (d.encounters.miasma.hard.surviveSeconds = 0), /miasma\.hard\.surviveSeconds/);
    rejects((d) => (d.encounters.miasma.hard.surviveSeconds = "60"), /miasma\.hard\.surviveSeconds/);
  });
  test("a defeat encounter must not state surviveSeconds", () => {
    rejects((d) => (d.encounters["killer-bee-queen"].easy.surviveSeconds = 30), /killer-bee-queen\.easy\.surviveSeconds/);
  });
  test.each([0, -1, 1.5, "1"])("difficultiesVersion %s is rejected", (bad) => {
    rejects((d) => ((d as { difficultiesVersion: unknown }).difficultiesVersion = bad), /difficultiesVersion/);
  });
  test("an unknown field is rejected", () => {
    rejects((d) => (d.encounters.loom.easy.speedMultiplier = 1), /loom\.easy\.speedMultiplier/);
  });
});

/** SHA-256 of the file's canonical content; the provenance comment is not gameplay. */
function hashOf(data: unknown): string {
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : typeof value === "object" && value !== null
        ? Object.fromEntries(
            Object.keys(value).filter((key) => key !== "comment").sort().map((key) => [key, canonical((value as Record<string, unknown>)[key])]),
          )
        : value;
  return createHash("sha256").update(JSON.stringify(canonical(data))).digest("hex");
}

/** The failure message, or null when the file and its record agree (plan V22 A12, DC-V54-23). */
type Recorded = { difficultiesVersion: number; encounters: Record<string, string> };
type Data = { difficultiesVersion: number; encounters: Record<string, unknown> };

/** Per-encounter hashes (DC-V59-23): adding an encounter needs no bump, changing or removing one does. */
function problem(data: Data, recorded: Recorded): string | null {
  const hashes = Object.fromEntries(Object.entries(data.encounters).map(([id, block]) => [id, hashOf(block)]));
  const entry = JSON.stringify({ difficultiesVersion: data.difficultiesVersion, encounters: hashes }, null, 2);
  if (recorded.difficultiesVersion !== data.difficultiesVersion)
    return `difficultiesVersion bumped; update difficulties-fingerprint.json:\n${entry}`;
  for (const [id, hash] of Object.entries(hashes)) {
    if (recorded.encounters[id] === undefined)
      return `encounter ${id} has no recorded hash; record it in difficulties-fingerprint.json, no difficultiesVersion bump is needed:\n${entry}`;
    if (recorded.encounters[id] !== hash)
      return `difficulties.json changed for ${id} without a difficultiesVersion bump. If intended, bump it and update difficulties-fingerprint.json:\n${entry}`;
  }
  for (const id of Object.keys(recorded.encounters))
    if (!(id in hashes))
      return `encounter ${id} is recorded but absent from difficulties.json; removing it needs a difficultiesVersion bump and a refreshed difficulties-fingerprint.json:\n${entry}`;
  return null;
}

describe("difficulties fingerprint", () => {
  test("matches the recorded version and hash", () => {
    const message = problem(difficultiesData, stored);
    expect(message, message ?? "").toBeNull();
  });
  test("a changed value without a version bump fails", () => {
    const data = clone();
    data.encounters.loom.hard.damageMultiplier = 1.3;
    expect(problem(data, stored)).toMatch(/changed for loom without a difficultiesVersion bump/);
    expect(problem(data, stored)).not.toMatch(/changed for (miasma|orrery)/);
  });
  test("a new encounter fails only for its missing hash and passes once recorded", () => {
    const data = clone();
    data.encounters.newcomer = data.encounters.loom;
    expect(problem(data, stored)).toMatch(/encounter newcomer has no recorded hash.*no difficultiesVersion bump is needed/s);
    const recorded = { ...stored, encounters: { ...stored.encounters, newcomer: hashOf(data.encounters.loom) } };
    expect(problem(data, recorded)).toBeNull();
  });
  test("a recorded encounter removed from the data fails and needs a bump", () => {
    const data = clone();
    delete data.encounters.loom;
    expect(problem(data, stored)).toMatch(/encounter loom is recorded but absent.*needs a difficultiesVersion bump/s);
  });
  test("a version bump without a refreshed hash fails", () => {
    const data = clone();
    data.difficultiesVersion += 1;
    expect(problem(data, stored)).toMatch(/difficultiesVersion bumped/);
  });
  test("a comment-only change leaves the fingerprint current", () => {
    const data = { ...clone(), comment: "reworded" };
    expect(problem(data, stored)).toBeNull();
  });
});
