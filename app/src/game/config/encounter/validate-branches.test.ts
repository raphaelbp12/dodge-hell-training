import { describe, expect, test } from "vitest";
import { unsafeFixture } from "../../../test/fixture";
import {
  ENCOUNTER_CONFIG,
  ENCOUNTER_CONFIGS,
  encounterConfigOf,
  validateAttackSpec,
  validateEncounterConfig,
} from "../encounter";
import { validateSpawnWaveCaps } from "./validate";
import type { AttackSpec, EncounterConfig } from "../encounter";

const queen = encounterConfigOf("killer-bee-queen");
const base: EncounterConfig = {
  ...ENCOUNTER_CONFIG,
  projectiles: { ...ENCOUNTER_CONFIG.projectiles, ...queen.projectiles },
};
const bulletId = Object.keys(base.projectiles).find((id) => base.projectiles[id].type === "bullet")!;
const attack = (pattern: object): AttackSpec =>
  unsafeFixture<AttackSpec>({
    id: "t",
    projectileId: bulletId,
    tuningSource: "t",
    cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 1, initialDelaySeconds: 0 },
    pattern,
  });
const ring = (extra: object) =>
  attack({
    kind: "ring",
    arms: 4,
    aim: "player",
    emitterRadiusTiles: 0,
    clockwiseDegreesPerSecond: 0,
    initialPhaseRadians: 0,
    ...extra,
  });
const scatter = (extra: object) =>
  attack({ kind: "scatter", shots: 3, coneDegrees: 90, aim: "player", emitterRadiusTiles: 0, ...extra });
const rejects = (a: AttackSpec, message: string) =>
  expect(() => validateAttackSpec(base, a)).toThrow(message);

describe("pattern shape branches", () => {
  test("a ring authors aim front and offsetDegrees together", () => {
    rejects(ring({ aim: "front" }), "must be authored together");
    rejects(ring({ aim: undefined, offsetDegrees: 5 }), "must be authored together");
    rejects(ring({ offsetDegrees: 5 }), "player-aimed ring must not author offsetDegrees");
    rejects(ring({ aim: "front", offsetDegrees: Number.NaN }), "offsetDegrees must be finite");
    expect(() => validateAttackSpec(base, ring({ aim: "front", offsetDegrees: 5 }))).not.toThrow();
  });

  test("a scatter's offset choices exclude a cone and must be finite and non-empty", () => {
    rejects(scatter({ offsetChoicesDegrees: [0, 10] }), "both coneDegrees and offsetChoicesDegrees");
    const choices = (offsetChoicesDegrees: number[]) => scatter({ coneDegrees: undefined, offsetChoicesDegrees });
    rejects(choices([]), "non-empty list of finite angles");
    rejects(choices([0, Number.NaN]), "non-empty list of finite angles");
    expect(() => validateAttackSpec(base, choices([0, 10]))).not.toThrow();
  });
});

test("volley origins need finite positions, a nonnegative jitter and whole positive jitter steps", () => {
  const origins = (extra: object) => ({
    ...ring({}),
    volleyOrigins: { positionsTiles: [{ x: 1, y: 2 }], jitterTiles: 0.25, jitterSteps: 4, ...extra },
  });
  rejects(origins({ positionsTiles: [] }), "must list at least one position");
  rejects(origins({ positionsTiles: [{ x: 1, y: Number.NaN }] }), "Tile coordinates must be finite");
  rejects(origins({ jitterTiles: -1 }), "jitterTiles");
  rejects(origins({ jitterSteps: 0 }), "jitterSteps");
  rejects(origins({ jitterSteps: 1.5 }), "jitterSteps must be a safe integer");
  expect(() => validateAttackSpec(base, origins({ jitterTiles: 0 }))).not.toThrow();
});

const withMovement = (movement: object): EncounterConfig => {
  const config = structuredClone(base) as unknown as {
    archetypes: Record<string, { phases: { movement: unknown }[] }>;
    primaryArchetypeId: string;
  };
  config.archetypes[config.primaryArchetypeId].phases[0].movement = movement;
  return config as unknown as EncounterConfig;
};

test("an orbit's start delay is nonnegative and its initial phase is finite", () => {
  const orbit = (extra: object) =>
    withMovement({
      kind: "orbit",
      radiusTiles: 6,
      degreesPerSecond: 80,
      direction: "ccw",
      approachSpeedTilesPerSecond: 3,
      ...extra,
    });
  expect(() => validateEncounterConfig(orbit({ startAfterSeconds: -1 }))).toThrow("orbitStartAfterSeconds");
  expect(() => validateEncounterConfig(orbit({ initialPhaseDegrees: Number.NaN }))).toThrow(
    "orbitInitialPhaseDegrees must be finite",
  );
  expect(() => validateEncounterConfig(orbit({}))).not.toThrow();
  expect(() => validateEncounterConfig(orbit({ startAfterSeconds: 0, initialPhaseDegrees: -90 }))).not.toThrow();
});

describe("square-loop movement", () => {
  test("its first turn must come after movement starts", () => {
    const loop = (startAfterSeconds: number, firstTurnAfterSeconds: number) =>
      withMovement({
        kind: "square-loop",
        speedFromInitialOwnerDistancePerSecond: 0.6,
        startAfterSeconds,
        firstTurnAfterSeconds,
        turnIntervalSeconds: 1,
      });
    expect(() => validateEncounterConfig(loop(2, 1))).toThrow("first turn must be after movement starts");
    expect(() => validateEncounterConfig(loop(2, 2))).toThrow("first turn must be after movement starts");
  });
});

test("a spawn wave's live cap must fit this encounter's own minion cap, not only the largest one", () => {
  // Shared archetypes are validated against the largest cap of any encounter, so a smaller
  // encounter cap would otherwise cut every wave's last positions without an error.
  for (const config of Object.values(ENCOUNTER_CONFIGS)) expect(() => validateSpawnWaveCaps(config)).not.toThrow();
  const leucoryx = encounterConfigOf("leucoryx");
  expect(() => validateSpawnWaveCaps({ ...leucoryx, maxConcurrentMinions: 407 })).toThrow(
    "leucoryx-cylinder spawn wave maxConcurrent must not exceed maxConcurrentMinions",
  );
  expect(() => validateSpawnWaveCaps({ ...leucoryx, maxConcurrentMinions: 408 })).not.toThrow();
  // The full validator runs it too.
  expect(() => validateEncounterConfig({ ...leucoryx, maxConcurrentMinions: 407 })).toThrow("spawn wave maxConcurrent");
});

test("a survive zone must name an archetype this encounter can spawn, not another encounter's", () => {
  const orrery = encounterConfigOf("orrery");
  const foreign = { ...orrery, archetypes: { ...orrery.archetypes, ...encounterConfigOf("loom").archetypes } };
  expect(() =>
    validateEncounterConfig({ ...foreign, surviveZone: { ...orrery.surviveZone!, archetype: encounterConfigOf("loom").primaryArchetypeId } }),
  ).toThrow("surviveZone.archetype must name an archetype of the encounter");
});
