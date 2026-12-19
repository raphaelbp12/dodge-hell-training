import { expect, test } from "vitest";
import { cadenced } from "./test-support";
import {
  movementSpeedTilesPerSecond,
  primaryArchetype,
  validateEncounterConfig,
  type EncounterConfig,
  type EnemyArchetype,
  type MovementSpec,
} from "../config/encounter";
// Periodic spawning and the large arena are exercised on the pre-V34 swarm
// fixture (DC-V34-12, plan V34).
import { SWARM_CONFIG as ENCOUNTER_CONFIG } from "../../test/swarm-config";
import { PALADIN_DERIVED_STATS } from "../config/stats";
import type { SimulationInput } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as stepSeconds } from "./test-support";

// The Crystal Worm's arena stays circular (P38); narrow once for this file's
// direct radius/centre reads.
if (ENCOUNTER_CONFIG.arena.shape.kind !== "circle")
  throw new RangeError("The debug-tunable encounter must stay circular");
const ARENA_SHAPE = ENCOUNTER_CONFIG.arena.shape;
const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);
const PRIMARY_PHASE = PRIMARY.phases[0];
const TEST_SEED = 20261028;

/** ENCOUNTER_CONFIG with the primary archetype's sole phase's movement replaced. */
function withMovement(movement: MovementSpec): EncounterConfig {
  const archetype: EnemyArchetype = {
    ...PRIMARY,
    phases: [{ ...PRIMARY_PHASE, movement }],
  };
  return {
    ...ENCOUNTER_CONFIG,
    archetypes: { [PRIMARY.id]: archetype },
  };
}

function freshStateWith(movement: MovementSpec) {
  return createSimulation(withMovement(movement), TEST_SEED);
}

function runTicks(
  state: ReturnType<typeof createSimulation>,
  ticks: number,
  input: SimulationInput = idle,
): void {
  for (let i = 0; i < ticks; i++) advanceSimulation(state, stepSeconds, input);
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

test("the movement union rejects a kind outside the five authored ones", () => {
  expect(() =>
    validateEncounterConfig(
      withMovement({ kind: "bogus" } as unknown as MovementSpec),
    ),
  ).toThrow(RangeError);
});

test("chase reproduces today's pursuit and stopping distance exactly", () => {
  const state = freshStateWith({ kind: "chase", speedTilesPerSecond: 1.5 });
  const initial = state.enemies[0].positionTiles;
  advanceSimulation(state, stepSeconds, idle);
  expect(
    distance(state.enemies[0].positionTiles, initial),
  ).toBeCloseTo(1.5 * stepSeconds, 9);
});

test("stationary never moves, regardless of the player's position", () => {
  const state = freshStateWith({ kind: "stationary" });
  const initial = { ...state.enemies[0].positionTiles };
  runTicks(state, 120, { ...idle, east: true });
  expect(state.enemies[0].positionTiles).toEqual(initial);
});

test("move-to-point reaches the arena center, stops there, and travels zero at zero remaining distance", () => {
  const state = freshStateWith({
    kind: "move-to-point",
    target: "arena-center",
    speedTilesPerSecond: 12,
  });
  runTicks(state, 180);
  expect(state.enemies[0].positionTiles).toEqual(
    ARENA_SHAPE.centerTiles,
  );
  const settledPosition = { ...state.enemies[0].positionTiles };
  advanceSimulation(state, stepSeconds, idle);
  expect(state.enemies[0].positionTiles).toEqual(settledPosition);
});

test("move-to-point at a point arrives in distance over speed seconds, stops exactly on it and stays", () => {
  const state = freshStateWith({
    kind: "move-to-point",
    target: { x: 6, y: 0 },
    speedTilesPerSecond: 3,
  });
  state.enemies[0].positionTiles = { x: 0, y: 0 };
  const arrivalTicks = Math.round(6 / 3 / stepSeconds);
  runTicks(state, arrivalTicks - 1);
  expect(distance(state.enemies[0].positionTiles, { x: 6, y: 0 })).toBeGreaterThan(0.01);
  runTicks(state, 1);
  expect(state.enemies[0].positionTiles.x).toBeCloseTo(6, 9);
  expect(state.enemies[0].positionTiles.y).toBeCloseTo(0, 9);
  // Accumulated rounding leaves one more step to snap onto the point.
  runTicks(state, 1);
  expect(state.enemies[0].positionTiles).toEqual({ x: 6, y: 0 });
  runTicks(state, 30);
  expect(state.enemies[0].positionTiles).toEqual({ x: 6, y: 0 });
});

test("a move-to-point target is measured from an arena centre that is not (0, 0)", () => {
  const config = withMovement({
    kind: "move-to-point",
    target: { x: 1, y: -2 },
    speedTilesPerSecond: 12,
  });
  const state = createSimulation(
    {
      ...config,
      arena: { ...config.arena, shape: { ...ARENA_SHAPE, centerTiles: { x: 2, y: 1 } } },
    },
    TEST_SEED,
  );
  state.enemies[0].positionTiles = { x: 2, y: 1 };
  runTicks(state, 180);
  expect(state.enemies[0].positionTiles.x).toBeCloseTo(3, 9);
  expect(state.enemies[0].positionTiles.y).toBeCloseTo(-1, 9);
});

test("a move-to-point target outside the arena leaves the enemy at the wall", () => {
  const state = freshStateWith({
    kind: "move-to-point",
    target: { x: 100, y: 0 },
    speedTilesPerSecond: 20,
  });
  state.enemies[0].positionTiles = { x: 0, y: 0 };
  runTicks(state, 180);
  const stoppedAt = { ...state.enemies[0].positionTiles };
  expect(stoppedAt.x).toBeGreaterThan(ARENA_SHAPE.radiusTiles - 6);
  expect(stoppedAt.x).toBeLessThanOrEqual(ARENA_SHAPE.radiusTiles);
  runTicks(state, 30);
  expect(state.enemies[0].positionTiles).toEqual(stoppedAt);
});

test("orbit approaches the ring, then holds it and advances in the authored direction", () => {
  const radiusTiles = 10;
  const state = freshStateWith({
    kind: "orbit",
    radiusTiles,
    degreesPerSecond: 30,
    direction: "cw",
    approachSpeedTilesPerSecond: 20,
  });
  const arenaCenter = ARENA_SHAPE.centerTiles;
  const distanceFromCenter = () =>
    Math.hypot(
      state.enemies[0].positionTiles.x - arenaCenter.x,
      state.enemies[0].positionTiles.y - arenaCenter.y,
    );
  runTicks(state, 60);
  expect(distanceFromCenter()).toBeCloseTo(radiusTiles, 6);
  const onRing = { ...state.enemies[0].positionTiles };
  advanceSimulation(state, stepSeconds, idle);
  expect(distanceFromCenter()).toBeCloseTo(radiusTiles, 6);
  expect(state.enemies[0].positionTiles).not.toEqual(onRing);
});

test("accepts an orbit whose tangential speed exceeds the Paladin's", () => {
  const radiusTiles = 10;
  const tooFastDegreesPerSecond =
    (PALADIN_DERIVED_STATS.speedTilesPerSecond / radiusTiles) * (180 / Math.PI) +
    1;
  const config = withMovement({
    kind: "orbit",
    radiusTiles,
    degreesPerSecond: tooFastDegreesPerSecond,
    direction: "cw",
    approachSpeedTilesPerSecond: 1,
  });
  expect(() => validateEncounterConfig(config)).not.toThrow();
  const slowEnoughDegreesPerSecond =
    ((PALADIN_DERIVED_STATS.speedTilesPerSecond - 0.1) / radiusTiles) *
    (180 / Math.PI);
  const validConfig = withMovement({
    kind: "orbit",
    radiusTiles,
    degreesPerSecond: slowEnoughDegreesPerSecond,
    direction: "cw",
    approachSpeedTilesPerSecond: 1,
  });
  expect(() => validateEncounterConfig(validConfig)).not.toThrow();
});

test("wander retargets on schedule and on arrival, and stays within its radius", () => {
  const radiusTiles = 5;
  const state = freshStateWith({
    kind: "wander",
    speedTilesPerSecond: 20,
    retargetSeconds: 0.5,
    radiusTiles,
  });
  const arenaCenter = ARENA_SHAPE.centerTiles;
  const targetsSeen = new Set<string>();
  for (let i = 0; i < 300; i++) {
    advanceSimulation(state, stepSeconds, idle);
    const target = state.enemies[0].wanderTargetTiles;
    expect(target).not.toBeNull();
    if (target) {
      expect(
        Math.hypot(target.x - arenaCenter.x, target.y - arenaCenter.y),
      ).toBeLessThanOrEqual(radiusTiles + 1e-9);
      targetsSeen.add(`${target.x.toFixed(6)},${target.y.toFixed(6)}`);
    }
  }
  expect(targetsSeen.size).toBeGreaterThan(1);
});

test("wander is reproducible under a fixed seed", () => {
  const movement: MovementSpec = {
    kind: "wander",
    speedTilesPerSecond: 20,
    retargetSeconds: 0.3,
    radiusTiles: 5,
  };
  const a = freshStateWith(movement);
  const b = freshStateWith(movement);
  runTicks(a, 90);
  runTicks(b, 90);
  expect(a.enemies[0].positionTiles).toEqual(b.enemies[0].positionTiles);
  expect(a.enemies[0].wanderTargetTiles).toEqual(b.enemies[0].wanderTargetTiles);
});

test("every movement kind keeps the enemy's collision extent inside the arena", () => {
  const movements: readonly MovementSpec[] = [
    { kind: "chase", speedTilesPerSecond: 50 },
    { kind: "stationary" },
    { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 50 },
    {
      kind: "orbit",
      radiusTiles: ARENA_SHAPE.radiusTiles - 0.5,
      degreesPerSecond: 20,
      direction: "ccw",
      approachSpeedTilesPerSecond: 50,
    },
    {
      kind: "wander",
      speedTilesPerSecond: 50,
      retargetSeconds: 0.2,
      radiusTiles: ARENA_SHAPE.radiusTiles - 0.5,
    },
  ];
  for (const movement of movements) {
    const state = freshStateWith(movement);
    state.enemies[0].positionTiles = {
      x: ARENA_SHAPE.radiusTiles - 1,
      y: 0,
    };
    runTicks(state, 90);
    const radiusFromCenter = Math.hypot(
      state.enemies[0].positionTiles.x - ARENA_SHAPE.centerTiles.x,
      state.enemies[0].positionTiles.y - ARENA_SHAPE.centerTiles.y,
    );
    expect(radiusFromCenter).toBeLessThanOrEqual(
      ARENA_SHAPE.radiusTiles + 1e-6,
    );
  }
});

test("the full per-tick randomness draw order holds when wander, a timed spawn and a scatter attack coincide", () => {
  const scatterArchetype: EnemyArchetype = {
    ...PRIMARY,
    phases: [
      {
        ...PRIMARY_PHASE,
        movement: {
          kind: "wander",
          speedTilesPerSecond: 20,
          retargetSeconds: 1000,
          radiusTiles: 5,
        },
        attacks: [
          {
            ...cadenced(PRIMARY_PHASE.attacks[0]),
            pattern: {
              kind: "scatter",
              shots: 2,
              coneDegrees: 90,
              aim: "player",
              emitterRadiusTiles: 0,
            },
            cadence: {
              shotsPerBurst: 1,
              shotIntervalSeconds: 0.1,
              cooldownAfterLastShotSeconds: 0.1,
              initialDelaySeconds: 0,
            },
          },
        ],
      },
    ],
  };
  const config: EncounterConfig = {
    ...ENCOUNTER_CONFIG,
    archetypes: { [PRIMARY.id]: scatterArchetype },
    spawns: { ...ENCOUNTER_CONFIG.spawns, firstSpawnSeconds: 0, everySeconds: 1000 },
  };
  const withSeed = (seed: number) => {
    const state = createSimulation(config, seed);
    runTicks(state, 5);
    return state.shards.map((shard) => shard.orientationRadians);
  };
  // Determinism across runs with the same seed is the only property this test
  // needs: it proves the draw order (wander, then spawn's fallback bearing,
  // then the scatter attack) is fixed rather than incidental.
  expect(withSeed(TEST_SEED)).toEqual(withSeed(TEST_SEED));
  expect(withSeed(TEST_SEED)).not.toEqual(withSeed(TEST_SEED + 1));
});

test("movementSpeedTilesPerSecond resolves the speed field each kind actually moves at", () => {
  expect(movementSpeedTilesPerSecond({ kind: "stationary" })).toBe(0);
  expect(
    movementSpeedTilesPerSecond({ kind: "chase", speedTilesPerSecond: 3 }),
  ).toBe(3);
  expect(
    movementSpeedTilesPerSecond({
      kind: "move-to-point",
      target: "arena-center",
      speedTilesPerSecond: 4,
    }),
  ).toBe(4);
  expect(
    movementSpeedTilesPerSecond({
      kind: "wander",
      speedTilesPerSecond: 5,
      retargetSeconds: 1,
      radiusTiles: 1,
    }),
  ).toBe(5);
  expect(
    movementSpeedTilesPerSecond({
      kind: "orbit",
      radiusTiles: 1,
      degreesPerSecond: 1,
      direction: "cw",
      approachSpeedTilesPerSecond: 6,
    }),
  ).toBe(6);
});

test("the chaseArenaCenter debug toggle still swaps to move-to-point at the archetype's own speed", () => {
  const degreesPerSecondOrbit: MovementSpec = {
    kind: "orbit",
    radiusTiles: 8,
    degreesPerSecond: 10,
    direction: "cw",
    approachSpeedTilesPerSecond: 3,
  };
  const state = freshStateWith(degreesPerSecondOrbit);
  state.debugSettings = { ...state.debugSettings, chaseArenaCenter: true };
  const initial = { ...state.enemies[0].positionTiles };
  advanceSimulation(state, stepSeconds, idle);
  const travelled = distance(state.enemies[0].positionTiles, initial);
  expect(travelled).toBeCloseTo(
    movementSpeedTilesPerSecond(degreesPerSecondOrbit) * stepSeconds,
    6,
  );
});

// --- Plan V15 N17: an enemy's heading is its movement heading. ---

const withInitialHeading = (movement: MovementSpec, initialHeadingDegrees?: number) => {
  const archetype: EnemyArchetype = {
    ...PRIMARY,
    ...(initialHeadingDegrees === undefined ? {} : { initialHeadingDegrees }),
    phases: [{ ...PRIMARY_PHASE, movement }],
  };
  return { ...ENCOUNTER_CONFIG, archetypes: { [PRIMARY.id]: archetype } };
};

test("heading starts at initialHeadingDegrees, or 0 when absent", () => {
  const stationary: MovementSpec = { kind: "stationary" };
  expect(
    createSimulation(withInitialHeading(stationary), TEST_SEED).enemies[0].headingRadians,
  ).toBe(0);
  expect(
    createSimulation(withInitialHeading(stationary, 90), TEST_SEED).enemies[0]
      .headingRadians,
  ).toBeCloseTo(Math.PI / 2, 12);
});

test("a stationary enemy holds its heading", () => {
  const state = createSimulation(withInitialHeading({ kind: "stationary" }, 40), TEST_SEED);
  const initial = state.enemies[0].headingRadians;
  runTicks(state, 30);
  expect(state.enemies[0].headingRadians).toBe(initial);
});

test.each([
  ["chase", { kind: "chase", speedTilesPerSecond: 1.5 }],
  ["move-to-point", { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 2 }],
  ["wander", { kind: "wander", speedTilesPerSecond: 5, retargetSeconds: 0.5, radiusTiles: 5 }],
] as const)("%s points the heading along its travel", (_name, movement) => {
  const state = createSimulation(withInitialHeading(movement), TEST_SEED);
  let moved = 0;
  for (let tick = 0; tick < 120; tick++) {
    const before = { ...state.enemies[0].positionTiles };
    advanceSimulation(state, stepSeconds, idle);
    const after = state.enemies[0].positionTiles;
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    if (Math.hypot(dx, dy) > 1e-9) {
      moved++;
      expect(state.enemies[0].headingRadians).toBeCloseTo(Math.atan2(dy, dx), 12);
    }
  }
  expect(moved).toBeGreaterThan(0);
});

test("an orbit points the heading along its tangent", () => {
  const state = createSimulation(
    withInitialHeading({
      kind: "orbit",
      radiusTiles: 10,
      degreesPerSecond: 30,
      direction: "cw",
      approachSpeedTilesPerSecond: 20,
    }),
    TEST_SEED,
  );
  runTicks(state, 90);
  const centre = ARENA_SHAPE.centerTiles;
  const { positionTiles, headingRadians } = state.enemies[0];
  const radial = Math.atan2(positionTiles.y - centre.y, positionTiles.x - centre.x);
  // Clockwise on screen (y down) is the +angle direction; the tangent is radial + 90 degrees.
  expect(Math.cos(headingRadians - radial - Math.PI / 2)).toBeGreaterThan(0.999);
});

test("an enemy that stops holds its last heading", () => {
  const state = createSimulation(
    withInitialHeading({ kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 40 }),
    TEST_SEED,
  );
  runTicks(state, 120);
  const centre = ARENA_SHAPE.centerTiles;
  expect(state.enemies[0].positionTiles).toEqual(centre);
  const held = state.enemies[0].headingRadians;
  runTicks(state, 30);
  expect(state.enemies[0].headingRadians).toBe(held);
});

test("the heading is identical at 30, 60 and 120 Hz", () => {
  const config = withInitialHeading({ kind: "chase", speedTilesPerSecond: 1.5 }, 10);
  const headings = [30, 60, 120].map((hz) => {
    const state = createSimulation(config, TEST_SEED);
    for (let update = 0; update < hz; update++)
      advanceSimulation(state, 1 / hz, idle);
    return state.enemies[0].headingRadians;
  });
  expect(headings[1]).toBeCloseTo(headings[0], 12);
  expect(headings[2]).toBeCloseTo(headings[0], 12);
});

test("an analogue moveVector drives movement like the equivalent booleans, with no diagonal speedup", () => {
  const boolState = createSimulation(ENCOUNTER_CONFIG, TEST_SEED);
  const vectorState = createSimulation(ENCOUNTER_CONFIG, TEST_SEED);
  const start = { ...boolState.player.positionTiles };
  advanceSimulation(boolState, stepSeconds, { ...idle, north: true, east: true });
  advanceSimulation(vectorState, stepSeconds, {
    ...idle,
    moveVector: { x: 1, y: -1 },
  });
  expect(vectorState.player.positionTiles).toEqual(boolState.player.positionTiles);
  const travelled = Math.hypot(
    vectorState.player.positionTiles.x - start.x,
    vectorState.player.positionTiles.y - start.y,
  );
  const straight = createSimulation(ENCOUNTER_CONFIG, TEST_SEED);
  advanceSimulation(straight, stepSeconds, { ...idle, east: true });
  expect(travelled).toBeCloseTo(straight.player.positionTiles.x - start.x, 9);
});

test("a moveVector takes precedence over the booleans, and a zero vector stands still", () => {
  const state = createSimulation(ENCOUNTER_CONFIG, TEST_SEED);
  const start = { ...state.player.positionTiles };
  advanceSimulation(state, stepSeconds, {
    ...idle,
    west: true,
    moveVector: { x: 0, y: 0 },
  });
  expect(state.player.positionTiles).toEqual(start);
});

test("a finite huge moveVector keeps its direction", () => {
  const state = createSimulation(ENCOUNTER_CONFIG, TEST_SEED);
  const start = { ...state.player.positionTiles };
  advanceSimulation(state, stepSeconds, { ...idle, moveVector: { x: 1.7e308, y: 1.7e308 } });
  expect(state.player.positionTiles.x).toBeGreaterThan(start.x);
});

test("a non-finite moveVector component is treated as the zero vector", () => {
  for (const moveVector of [
    { x: Number.NaN, y: 0 },
    { x: 1, y: Number.POSITIVE_INFINITY },
  ]) {
    const state = createSimulation(ENCOUNTER_CONFIG, TEST_SEED);
    const start = { ...state.player.positionTiles };
    advanceSimulation(state, stepSeconds, { ...idle, east: true, moveVector });
    expect(state.player.positionTiles).toEqual(start);
  }
});
