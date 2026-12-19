import { describe, expect, test } from "vitest";
import { unsafeFixture } from "../../../test/fixture";
import {
  ENCOUNTER_CONFIG,
  ENCOUNTER_CONFIGS,
  encounterConfigOf,
  movementSpeedTilesPerSecond,
  validateAttackSpec,
  validateEncounterConfig,
} from "../encounter";
import { validateSpawnWaveCaps } from "./validate";
import type { AttackSpec, BulletSpec, EncounterConfig } from "../encounter";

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
  expect(() =>
    validateAttackSpec(base, origins({ selection: "random", companion: { chance: 1, stepChoices: [1] } })),
  ).not.toThrow();
  rejects(origins({ jitterTiles: 0, warningSeconds: 1, selection: "random" }), "origins taken in order");
});

test("random sets need weights and indices into the positions, and stand alone", () => {
  const sets = (randomSets: { weight: number; indices: number[] }[], extra: object = {}) => ({
    ...ring({}),
    volleyOrigins: { positionsTiles: [{ x: 1, y: 2 }, { x: 3, y: 4 }], jitterTiles: 0, jitterSteps: 1, randomSets, ...extra },
  });
  const valid = [{ weight: 1, indices: [0, 1] }];
  expect(() => validateAttackSpec(base, sets(valid))).not.toThrow();
  rejects(sets([]), "randomSets must not be empty");
  rejects(sets([{ weight: 0, indices: [0] }]), "randomSets weight");
  for (const indices of [[], [2], [-1], [0.5], [0, 2]])
    rejects(sets([{ weight: 1, indices }]), "must index positionsTiles");
  for (const extra of [{ selection: "cycle" }, { selection: "random", companion: { chance: 1, stepChoices: [1] } }, { warningSeconds: 1 }])
    rejects(sets(valid, extra), "randomSets replaces");
});

test("a ring's volley advance and shot heading offset are finite", () => {
  rejects(ring({ perVolleyAdvanceDegrees: Number.NaN }), "perVolleyAdvanceDegrees must be finite");
  rejects(ring({ shotHeadingOffsetDegrees: Number.NaN }), "shotHeadingOffsetDegrees must be finite");
  expect(() => validateAttackSpec(base, ring({ perVolleyAdvanceDegrees: 15, shotHeadingOffsetDegrees: 90 }))).not.toThrow();
});

describe("step and staged motion", () => {
  const bullet = base.projectiles[bulletId];
  const bomb = Object.values(base.projectiles).find((projectile) => projectile.type === "bomb")!;
  const check = (motion: object, others: object = {}) => {
    const projectiles = { ...base.projectiles, ...others, moving: { ...bullet, motion } };
    const config = unsafeFixture<EncounterConfig>({ ...base, projectiles });
    return () => validateAttackSpec(config, { ...ring({}), projectileId: "moving" });
  };
  const step = { kind: "step", rangeTiles: 10, stepAfterSeconds: 1, speedAfterTilesPerSecond: 3 };
  const staged = { kind: "staged", firstStageSeconds: 2, nextProjectileId: bulletId };

  test("a step needs a positive switch time and second speed", () => {
    expect(check({ ...step, stepAfterSeconds: 0 })).toThrow("stepAfterSeconds");
    expect(check({ ...step, speedAfterTilesPerSecond: 0 })).toThrow("speedAfterTilesPerSecond");
    expect(check(step)).not.toThrow();
  });

  test("a staged shot needs a positive first stage and a valid bullet that is not staged again", () => {
    expect(check({ ...staged, firstStageSeconds: 0 })).toThrow("firstStageSeconds");
    expect(check({ ...staged, nextProjectileId: bomb.id })).toThrow("next projectile must be a bullet");
    expect(check({ ...staged, nextProjectileId: "again" }, { again: { ...bullet, motion: staged } })).toThrow(
      "must not chain",
    );
    expect(check({ ...staged, nextProjectileId: "bad" }, { bad: { ...bullet, motion: { ...step, rangeTiles: 0 } } })).toThrow(
      "rangeTiles",
    );
    expect(check(staged)).not.toThrow();
  });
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

test("a drift, rest and orbit cycle checks every field and reports its drift speed", () => {
  const valid = {
    kind: "drift-rest-orbit-cycle",
    driftSpeedTilesPerSecond: 1.5,
    driftSeconds: 3,
    restSeconds: 2,
    orbitSeconds: 4,
    orbitDegreesPerSecond: 27,
    orbitRadiusTiles: 4.5,
    direction: "ccw",
  } as const;
  expect(movementSpeedTilesPerSecond(valid)).toBe(1.5);
  const cycle = (extra: object) => withMovement({ ...valid, ...extra });
  for (const field of ["driftSpeedTilesPerSecond", "driftSeconds", "orbitSeconds", "orbitDegreesPerSecond", "orbitRadiusTiles"])
    expect(() => validateEncounterConfig(cycle({ [field]: 0 })), field).toThrow(field);
  expect(() => validateEncounterConfig(cycle({ restSeconds: -1 }))).toThrow("restSeconds");
  expect(() => validateEncounterConfig(cycle({ direction: "left" }))).toThrow('direction must be "cw" or "ccw"');
  expect(() => validateEncounterConfig(cycle({ holdSeconds: -1 }))).toThrow("holdSeconds");
  expect(() => validateEncounterConfig(cycle({ holdSeconds: 0 }))).not.toThrow();
  expect(() => validateEncounterConfig(cycle({ restSeconds: 0 }))).not.toThrow();
  expect(() => validateEncounterConfig(cycle({ direction: "cw" }))).not.toThrow();
});

test("a waypoint loop needs a speed and finite corners away from its spawn, and reports its speed", () => {
  const valid = { kind: "waypoint-loop", speedTilesPerSecond: 7.5, offsetsTiles: [{ x: 4, y: 0 }] } as const;
  expect(movementSpeedTilesPerSecond(valid)).toBe(7.5);
  const loop = (extra: object) => () => validateEncounterConfig(withMovement({ ...valid, ...extra }));
  expect(loop({})).not.toThrow();
  expect(loop({ offsetsTiles: [{ x: 0, y: 4 }] })).not.toThrow();
  expect(loop({ speedTilesPerSecond: 0 })).toThrow("speedTilesPerSecond");
  expect(loop({ offsetsTiles: [{ x: Number.NaN, y: 0 }] })).toThrow("Tile coordinates must be finite");
  for (const offsetsTiles of [[], [{ x: 0, y: 0 }]])
    expect(loop({ offsetsTiles })).toThrow("must leave the spawn position");
});

test("move-to-point targets the arena centre or a finite point, and nothing else", () => {
  const toward = (target: unknown) => () =>
    validateEncounterConfig(withMovement({ kind: "move-to-point", target, speedTilesPerSecond: 2 }));
  expect(toward("arena-center")).not.toThrow();
  expect(toward({ x: 6, y: -3 })).not.toThrow();
  expect(toward("player")).toThrow('move-to-point target must be "arena-center" or a point');
  expect(toward(undefined)).toThrow('move-to-point target must be "arena-center" or a point');
  expect(toward(null)).toThrow('move-to-point target must be "arena-center" or a point');
  expect(toward({ x: Number.NaN, y: 0 })).toThrow("Tile coordinates must be finite");
  expect(toward({ x: 0, y: Number.POSITIVE_INFINITY })).toThrow("Tile coordinates must be finite");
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

test("a player gate needs an angle below half a turn, a cadence with bursts and one shot from the pattern's own place", () => {
  const gate = (extra: object = {}) => unsafeFixture<AttackSpec>({ ...ring({ arms: 1 }), playerWithinDegrees: 25, ...extra });
  expect(() => validateAttackSpec(base, gate())).not.toThrow();
  rejects(gate({ playerWithinDegrees: 0 }), "playerWithinDegrees must be positive");
  rejects(gate({ playerWithinDegrees: 180 }), "playerWithinDegrees must be below 180");
  rejects(gate({ cadence: undefined, marks: { bursts: [[0]] } }), "playerWithinDegrees needs a cadence with bursts");
  rejects(gate({ pattern: ring({}).pattern }), "playerWithinDegrees needs a pattern of one shot");
});

describe("point shot area", () => {
  const plain = base.projectiles[bulletId] as BulletSpec;
  const checkShot = (extra: object, message?: string) => {
    const shot = unsafeFixture<BulletSpec>({ ...plain, id: "t-point", ...extra });
    const config = { ...base, projectiles: { ...base.projectiles, "t-point": shot } };
    const run = () => validateAttackSpec(config, { ...ring({}), projectileId: "t-point" });
    if (message) expect(run).toThrow(message);
    else expect(run).not.toThrow();
  };

  test("a square or a circle between 0 and 2 tiles is accepted", () => {
    checkShot({ hitSquareHalfTiles: 0.5 });
    checkShot({ hitSquareHalfTiles: 2 });
    checkShot({ hitCircleRadiusTiles: 0.8 });
  });

  test("an area must be positive, at most 2, alone and on a moving shot", () => {
    checkShot({ hitSquareHalfTiles: 0 }, "hitSquareHalfTiles must be positive");
    checkShot({ hitCircleRadiusTiles: 2.1 }, "hitCircleRadiusTiles must be at most 2");
    checkShot({ hitSquareHalfTiles: 0.5, hitCircleRadiusTiles: 0.8 }, "must not set both hitSquareHalfTiles and hitCircleRadiusTiles");
    checkShot(
      { hitSquareHalfTiles: 0.5, motion: { kind: "staged", firstStageSeconds: 1, nextProjectileId: bulletId } },
      "A staged shard must not set hitSquareHalfTiles",
    );
  });
});

test("neverRepeats is true, needs a drawGroup, and a hand-built group needs two sets (gap E21)", () => {
  const sets = (extra: object) => ({
    ...ring({}),
    volleyOrigins: { positionsTiles: [{ x: 1, y: 2 }, { x: 3, y: 4 }], jitterTiles: 0, jitterSteps: 1, randomSets: [{ weight: 1, indices: [0] }, { weight: 1, indices: [1] }], ...extra },
  });
  expect(() => validateAttackSpec(base, sets({ drawGroup: "g", neverRepeats: true }))).not.toThrow();
  rejects(sets({ drawGroup: "g", neverRepeats: false } satisfies object), "neverRepeats must be true when present");
  rejects(sets({ neverRepeats: true }), "neverRepeats needs a drawGroup");
});
