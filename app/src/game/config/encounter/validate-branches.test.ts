import { describe, expect, test } from "vitest";
import { unsafeFixture } from "../../../test/fixture";
import { ENCOUNTER_CONFIG, encounterConfigOf, validateAttackSpec, validateEncounterConfig } from "../encounter";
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
  rejects(origins({ selection: "nearest" }), "must be");
  rejects(origins({ companion: { chance: 0.5, stepChoices: [1] } }), "requires selection");
  rejects(origins({ selection: "random", companion: { chance: 0, stepChoices: [1] } }), "chance");
  rejects(origins({ selection: "random", companion: { chance: 1.5, stepChoices: [1] } }), "at most 1");
  rejects(origins({ selection: "random", companion: { chance: 0.5, stepChoices: [] } }), "stepChoices");
  rejects(origins({ selection: "random", companion: { chance: 0.5, stepChoices: [1.5] } }), "safe integer");
  expect(() =>
    validateAttackSpec(
      base,
      origins({ selection: "random", companion: { chance: 2 / 3, stepChoices: [1, 2, 3] } }),
    ),
  ).not.toThrow();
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

test("a survive zone must name an archetype this encounter can spawn, not another encounter's", () => {
  const orrery = encounterConfigOf("orrery");
  const foreign = { ...orrery, archetypes: { ...orrery.archetypes, ...encounterConfigOf("loom").archetypes } };
  expect(() =>
    validateEncounterConfig({ ...foreign, surviveZone: { ...orrery.surviveZone!, archetype: encounterConfigOf("loom").primaryArchetypeId } }),
  ).toThrow("surviveZone.archetype must name an archetype of the encounter");
});
