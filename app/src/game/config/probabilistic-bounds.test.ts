import { describe, expect, test } from "vitest";
import encounterData from "../data/encounter.json";
import { unsafeFixture } from "../../test/fixture";
import {
  ENCOUNTER_CONFIG,
  attackShardBound,
  encounterConfigOf,
  liveCollisionPartBoundForEncounter,
  liveShardBoundForEncounter,
} from "./encounter";
import type { AttackSpec, EncounterConfig } from "./encounter";

const SHARD = ENCOUNTER_CONFIG.projectiles["crystal-worm-child-shard"];
const INTERVAL = 26 / 60;
const TURRET_RANGE_TILES = 36;

const bullet = (id: string, rangeTiles: number, speedTilesPerSecond = 2) => ({
  ...SHARD,
  id,
  speedTilesPerSecond,
  motion: { kind: "linear", rangeTiles },
});
const config: EncounterConfig = unsafeFixture<EncounterConfig>({
  ...ENCOUNTER_CONFIG,
  projectiles: {
    ...ENCOUNTER_CONFIG.projectiles,
    "turret-red": bullet("turret-red", TURRET_RANGE_TILES),
    "turret-blue": bullet("turret-blue", TURRET_RANGE_TILES),
    "short-shot": bullet("short-shot", 10),
    "long-shot": bullet("long-shot", 154),
  },
});
const attack = (override: Record<string, unknown> = {}, cadence: Record<string, unknown> = {}): AttackSpec =>
  unsafeFixture<AttackSpec>({
    id: "turret",
    projectileId: "turret-red",
    tuningSource: "encounter-sheet",
    pattern: { kind: "spread", shots: 1, arcDegrees: 0, aim: "fixed", fixedBearingDegrees: 0, emitterRadiusTiles: 0 },
    cadence: {
      kind: "probabilistic",
      initialDelaySeconds: INTERVAL,
      attemptEverySeconds: INTERVAL,
      successChance: 1 / 12,
      shotDelaySeconds: 12 / 60,
      ...cadence,
    },
    ...override,
  });
const choices = { projectileChoiceIds: ["turret-red", "turret-blue"], speedChoicesTilesPerSecond: [2, 3, 5] };
// Lifetime at the slowest selected speed, 36 / 2 = 18 s; emissions per lifetime plus the pending one.
const SLOWEST = Math.ceil(TURRET_RANGE_TILES / 2 / INTERVAL) + 1;

describe("probabilistic attack bound", () => {
  test("assumes every attempt succeeds and takes the longest lifetime from speed 2", () => {
    expect(SLOWEST).toBe(43);
    expect(attackShardBound(config, attack(choices))).toBe(SLOWEST);
  });

  test("is independent of the success chance", () => {
    for (const successChance of [0.001, 1 / 12, 0.999])
      expect(attackShardBound(config, attack(choices, { successChance }))).toBe(SLOWEST);
  });

  test("a faster-only speed list gives a shorter lifetime", () => {
    const fast = attack({ ...choices, speedChoicesTilesPerSecond: [5] });
    expect(attackShardBound(config, fast)).toBe(Math.ceil(TURRET_RANGE_TILES / 5 / INTERVAL) + 1);
  });

  test("without speed choices the catalog speed sets the lifetime", () => {
    expect(attackShardBound(config, attack())).toBe(SLOWEST);
    const slow = attack({ projectileId: "short-shot" });
    expect(attackShardBound(config, slow)).toBe(Math.ceil(10 / 2 / INTERVAL) + 1);
  });

  test("takes the longest lifetime across every projectile choice", () => {
    const mixed = attack({ projectileId: "short-shot", projectileChoiceIds: ["short-shot", "long-shot"] });
    expect(attackShardBound(config, mixed)).toBe(Math.ceil(154 / 2 / INTERVAL) + 1);
  });

  test("counts every shot of a volley and the pending emission", () => {
    const volley = attack({
      pattern: { kind: "ring", arms: 4, aim: "fixed", emitterRadiusTiles: 0, clockwiseDegreesPerSecond: 0, initialPhaseRadians: 0 },
    });
    expect(attackShardBound(config, volley)).toBe(4 * SLOWEST);
  });

  test("counts the largest random set of origins", () => {
    const randomSets = [{ weight: 1, indices: [0] }, { weight: 1, indices: [0, 1, 2] }, { weight: 1, indices: [1, 2] }];
    expect(attackShardBound(config, attack({ ...choices, volleyOrigins: { randomSets } }))).toBe(3 * SLOWEST);
  });

  test("a shorter attempt interval raises the bound", () => {
    const quick = attack(choices, { attemptEverySeconds: 0.2, shotDelaySeconds: 0.1 });
    expect(attackShardBound(config, quick)).toBe(Math.ceil(18 / 0.2) + 1);
  });
});

describe("existing encounter bounds", () => {
  const recorded: Record<string, readonly [number, number]> = {
    "crystal-worm": [66, 66],
    // Phase 144: the bound conservatively sums the whole shared catalog, so adding a catalog entry
    // (the Patience turret and Shade) changes it; the 2026-12-10 Patience range of 36 tiles lowered it. No existing encounter's data or behaviour changed.
    // Phase 150: the four Celestial projectiles join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed.
    // Phase 151 repair: the prism's wiki ranges (3 s instead of 5 s) lowered its own bound from 312 to 192, and so every figure below.
    // Phase 165: the eight Orrery archetypes and five projectiles join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed.
    // Plan V59 DC-V59-27: the three Eclipse archetypes and six projectiles join the shared catalog, which raised every figure below; no other encounter's data or behaviour changed.
    // Plan V59 DC-V59-31: the Traveller and the twelve curtain projectiles of Transit join the shared catalog, which raised every figure below; no other encounter's data or behaviour changed.
    // Kitsune Umi: its three archetypes and seventeen projectiles join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed.
    // The 2026-12-16 hitbox cut: Kitsune Umi's 15.5-tile cage ring joins the shared catalog, which raised every figure below; no other encounter's data or behaviour changed.
    // Umi's Procession and Finale: their twelve projectiles and two phases join the shared catalog, which raised every figure below; no other encounter's data or behaviour changed.
    // Kitsune Umi's shots take the RealmEye wiki's speeds and ranges, which lowered every figure below; no other encounter's data or behaviour changed.
    // Leucoryx: the four Leucoryx archetypes and two projectiles join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed. Its three sweeping 136-portal row patterns (live cap 408) set leucoryx's own figures.
    // Plan V60 phase 169: the four Foundry projectiles join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed.
    // Plan V61 phase 177: the eleven Switchyard projectiles join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed.
    // Dancer Miko: the eight Miko projectiles join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed.
    // Kitsune Umi takes the real fight's shots (rules version v7), which changed every figure below; no other encounter's data or behaviour changed.
    // Sage Genji (phases 1 to 8) and Drummer Kaguya (phases 1 to 7): its helpers and the shots of the dome join the shared catalog, which raised every figure below; no existing encounter's data or behaviour changed.
    loom: [661070, 38342060],
    miasma: [1718804, 99690632],
    patience: [3972120, 230382960],
    "killer-bee-queen": [366786, 21273588],
    celestial: [1184916, 68725128],
    orrery: [1441566, 83610828],
    "kitsune-umi": [65898, 3822084],
    leucoryx: [14862349, 862016242],
    // Plan V60 phase 169: Foundry's own figures. Its wheels fire every 0.25 s and its longest shot lives 2.75 s.
    foundry: [99189, 5752962],
    // Plan V61 phase 177: Switchyard's own figures. Its fastest source is a rail every 0.1 s, and its longest shot lives 22 tiles at 6 tiles/s.
    switchyard: [99107, 5748206],
    // Dancer Miko's own figures. Its two petal fans fire five shots every 0.6 s.
    "dancer-miko": [131075, 7602350],
    // Drummer Kaguya's own figures: the strike lists of Rhythm of an Empty Heart and its walls.
    "drummer-kaguya": [158305, 9181690],
    // Sage Genji's own figures; each phase of his raises them.
    "sage-genji": [124244, 7206152],
  };
  test.each(Object.keys(encounterData.encounters))("%s keeps its derived shard and collision-part bounds", (id) => {
    const encounter = encounterConfigOf(id as never);
    expect([liveShardBoundForEncounter(encounter), liveCollisionPartBoundForEncounter(encounter)]).toEqual(recorded[id]);
  });
});
