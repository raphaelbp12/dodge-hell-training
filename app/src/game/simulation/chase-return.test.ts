import { expect, test } from "vitest";
import {
  movementSpeedTilesPerSecond,
  primaryArchetype,
  validateEncounterConfig,
  type EncounterConfig,
  type MovementSpec,
} from "../config/encounter";
import { validateMovement } from "../config/data";
import { rejection } from "../config/validate/test-support";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { createEnemy } from "./enemies";
import { advanceSimulation, createSimulation } from "./simulation";
import type { AttackSpec } from "../config/encounter";

const idle = { north: false, south: false, east: false, west: false };
const step = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const steps = (count: number) => count * step;

// Plan V47 DC-V47-13 and the owned Patience sheet: 360/300/194/110 steps.
const CYCLE: Extract<MovementSpec, { kind: "chase-return-cycle" }> = {
  kind: "chase-return-cycle",
  leadInSeconds: steps(360),
  chaseSeconds: steps(300),
  returnSeconds: steps(194),
  stopSeconds: steps(110),
  chaseSpeedTilesPerSecond: 2,
  chaseWithinTiles: 11.375,
};

function configWith(movement: MovementSpec, withAttacks = false): EncounterConfig {
  const phase = PRIMARY.phases[0];
  return {
    ...SWARM_CONFIG,
    archetypes: {
      [PRIMARY.id]: {
        ...PRIMARY,
        phases: [
          { ...phase, movement, attacks: withAttacks ? phase.attacks : [] },
        ],
      },
    },
  };
}

function start(movement: MovementSpec = CYCLE, spawnTiles = PRIMARY.spawnTiles) {
  const state = createSimulation(configWith(movement, false), 1);
  state.player.positionTiles = { x: 0, y: 0 };
  state.enemies[0].positionTiles = { ...spawnTiles };
  state.enemies[0].spawnHomeTiles = { ...spawnTiles };
  return state;
}
const run = (s: ReturnType<typeof start>, count: number) => {
  for (let i = 0; i < count; i++) {
    s.player.positionTiles = { ...s.player.positionTiles };
    advanceSimulation(s, step, idle);
  }
};
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

test("an enemy captures its exact resolved spawn position, including fractional offsets", () => {
  const spawn = { x: 3.37, y: -8.125 };
  const primary = createEnemy(configWith(CYCLE), PRIMARY.id, 8, 0, spawn);
  expect(primary.spawnHomeTiles).toEqual(spawn);
  const opening = createSimulation(configWith(CYCLE), 1).enemies[0];
  expect(opening.spawnHomeTiles).toEqual(opening.positionTiles);
  const minion = createEnemy(configWith(CYCLE), PRIMARY.id, 9, 0, { x: -1.0625, y: 2.3 });
  expect(minion.spawnHomeTiles).toEqual({ x: -1.0625, y: 2.3 });
  // A copy: moving the enemy never moves its home.
  expect(minion.spawnHomeTiles).not.toBe(minion.positionTiles);
});

test("the cycle config exposes its typed fields and no speed besides chase", () => {
  expect(movementSpeedTilesPerSecond(CYCLE)).toBe(2);
  expect(() => validateEncounterConfig(configWith(CYCLE))).not.toThrow();
  expect(
    validateMovement(
      {
        kind: "chase-return-cycle",
        leadInSeconds: 6,
        chaseSeconds: 5,
        returnSeconds: 3,
        stopSeconds: 2,
        chaseSpeedTilesPerSecond: 2,
        chaseWithinTiles: 11.375,
      },
      "m",
    ),
  ).toEqual({
    kind: "chase-return-cycle",
    leadInSeconds: 6,
    chaseSeconds: 5,
    returnSeconds: 3,
    stopSeconds: 2,
    chaseSpeedTilesPerSecond: 2,
    chaseWithinTiles: 11.375,
  });
});

const validCycle = {
  kind: "chase-return-cycle",
  leadInSeconds: 6,
  chaseSeconds: 5,
  returnSeconds: 3,
  stopSeconds: 2,
  chaseSpeedTilesPerSecond: 2,
  chaseWithinTiles: 11.375,
};
test.each([
  ["leadInSeconds", 0],
  ["chaseSeconds", 0],
  ["returnSeconds", -1],
  ["stopSeconds", 0],
  ["chaseSpeedTilesPerSecond", 0],
  ["chaseWithinTiles", 0],
] as const)("validateMovement rejects a cycle with %s = %s", (field, value) => {
  expect(() => validateMovement({ ...validCycle, [field]: value }, "m")).toThrow(
    rejection(`m.${field}`, "must be positive"),
  );
});

test.each([
  ["leadInSeconds", 0],
  ["chaseSeconds", 0],
  ["returnSeconds", 0],
  ["stopSeconds", 0],
  ["chaseSpeedTilesPerSecond", 0],
  ["chaseWithinTiles", 0],
] as const)("validateEncounterConfig rejects a cycle with %s = %s", (field, value) => {
  expect(() =>
    validateEncounterConfig(configWith({ ...CYCLE, [field]: value })),
  ).toThrow(RangeError);
});

test("the enemy holds through the lead-in", () => {
  const s = start(CYCLE, { x: 5, y: 0 });
  run(s, 360);
  expect(s.enemies[0].positionTiles).toEqual({ x: 5, y: 0 });
});

test("it chases only the player, only strictly inside the threshold", () => {
  const inside = start(CYCLE, { x: 11.3, y: 0 });
  run(inside, 361);
  expect(dist(inside.enemies[0].positionTiles, { x: 11.3, y: 0 })).toBeCloseTo(2 * step, 9);
  const onEdge = start(CYCLE, { x: 11.375, y: 0 });
  run(onEdge, 400);
  expect(onEdge.enemies[0].positionTiles).toEqual({ x: 11.375, y: 0 });
});

test("it chases only the player: a nearer decoy enemy never bends its path", () => {
  const decoyId = "decoy";
  const config = configWith(CYCLE, false);
  const stationary = { ...PRIMARY.phases[0], movement: { kind: "stationary" } as const, attacks: [] };
  const withDecoy: EncounterConfig = {
    ...config,
    archetypes: {
      ...config.archetypes,
      [decoyId]: { ...PRIMARY, id: decoyId, phases: [stationary] },
    },
  };
  const s = createSimulation(withDecoy, 1);
  s.player.positionTiles = { x: 0, y: 0 };
  s.enemies[0].positionTiles = { x: 8, y: 0 };
  s.enemies[0].spawnHomeTiles = { x: 8, y: 0 };
  // Two decoys closer to the chaser than the player, off the straight line.
  s.enemies.push(
    createEnemy(withDecoy, decoyId, 90, 0, { x: 8, y: 1.5 }),
    createEnemy(withDecoy, decoyId, 91, 0, { x: 8, y: -1.5 }),
  );
  run(s, 360 + 50);
  const chaser = s.enemies[0].positionTiles;
  expect(chaser.x).toBeCloseTo(8 - 2 * step * 50, 9);
  expect(chaser.y).toBeCloseTo(0, 9);
  expect(s.enemies[1].positionTiles).toEqual({ x: 8, y: 1.5 });
  expect(s.enemies[2].positionTiles).toEqual({ x: 8, y: -1.5 });
});

test("it stops chasing when the chase ends, short of nothing but its schedule", () => {
  const s = start(CYCLE, { x: 8, y: 0 });
  run(s, 660);
  const atEnd = { ...s.enemies[0].positionTiles };
  expect(dist(atEnd, { x: 8, y: 0 })).toBeGreaterThan(0);
  expect(dist(atEnd, s.player.positionTiles)).toBeLessThan(8);
});

test("uneven frame times crossing every event boundary reproduce whole-step travel", () => {
  const whole = start(CYCLE, { x: 9, y: 2 });
  const history = [{ ...whole.enemies[0].positionTiles }];
  for (let i = 0; i < 1110; i++) {
    run(whole, 1);
    history.push({ ...whole.enemies[0].positionTiles });
  }
  const uneven = start(CYCLE, { x: 9, y: 2 });
  const advance = (frameSteps: number) => {
    uneven.player.positionTiles = { ...uneven.player.positionTiles };
    advanceSimulation(uneven, frameSteps * step, idle);
    expect(uneven.enemies[0].positionTiles).toEqual(history[uneven.ticksElapsed]);
  };
  for (const edge of [360, 660, 854, 964]) {
    while (uneven.ticksElapsed < edge - 1) advance(1);
    // One frame executes the step before the boundary and the boundary step,
    // leaving 0.6 of a step as residual time for the next frame.
    advance(2.6);
    expect(uneven.ticksElapsed).toBe(edge + 1);
    advance(0.5);
    expect(uneven.ticksElapsed).toBe(edge + 2);
  }
  while (uneven.ticksElapsed < 1100) advance(0.7);
});

test("the return takes exactly its duration, snaps home and then holds", () => {
  const home = { x: 7.25, y: -3.5 };
  const s = start(CYCLE, home);
  run(s, 660);
  const away = s.enemies[0].positionTiles;
  expect(dist(away, home)).toBeGreaterThan(1);
  run(s, 193);
  expect(dist(s.enemies[0].positionTiles, home)).toBeGreaterThan(0);
  run(s, 1);
  expect(s.enemies[0].positionTiles).toEqual(home);
  run(s, 109);
  expect(s.enemies[0].positionTiles).toEqual(home);
});

test("the return travels in a straight line at constant speed", () => {
  const home = { x: 9, y: 2 };
  const s = start(CYCLE, home);
  run(s, 660);
  const entry = { ...s.enemies[0].positionTiles };
  const speedPerStep = dist(entry, home) / 194;
  run(s, 1);
  expect(dist(s.enemies[0].positionTiles, entry)).toBeCloseTo(speedPerStep, 9);
  run(s, 96);
  expect(dist(s.enemies[0].positionTiles, home)).toBeCloseTo(speedPerStep * 97, 7);
});

test("the second chase begins with step index 964, 604 steps after the first", () => {
  const s = start(CYCLE, { x: 6, y: 0 });
  run(s, 964);
  expect(s.enemies[0].positionTiles).toEqual({ x: 6, y: 0 });
  run(s, 1);
  expect(dist(s.enemies[0].positionTiles, { x: 6, y: 0 })).toBeCloseTo(2 * step, 9);
});

const RING_ATTACK = {
  id: "fixed-ring",
  projectileId: PRIMARY.phases[0].attacks[0].projectileId,
  tuningSource: "test",
  pattern: {
    kind: "ring",
    arms: 4,
    emitterRadiusTiles: 0,
    initialPhaseRadians: 0,
    clockwiseDegreesPerSecond: 0,
  },
  // First volley at step 50, then one every 100 steps, through every segment.
  cadence: {
    shotsPerBurst: 1,
    shotIntervalSeconds: 0,
    cooldownAfterLastShotSeconds: steps(100),
    initialDelaySeconds: steps(50),
  },
} as unknown as AttackSpec;

function ringConfig(movement: MovementSpec): EncounterConfig {
  const config = configWith(movement, false);
  const phase = config.archetypes[PRIMARY.id].phases[0];
  return {
    ...config,
    archetypes: {
      [PRIMARY.id]: {
        ...PRIMARY,
        phases: [{ ...phase, attacks: [RING_ATTACK] }],
      },
    },
  };
}

test("a fixed ring keeps its volley schedule through every segment, moving or not", () => {
  const moving = createSimulation(ringConfig(CYCLE), 1);
  const still = createSimulation(ringConfig({ kind: "stationary" }), 1);
  for (const s of [moving, still]) {
    s.player.positionTiles = { x: 0, y: 0 };
    s.enemies[0].positionTiles = { x: 8, y: 0 };
    s.enemies[0].spawnHomeTiles = { x: 8, y: 0 };
  }
  const startingHealth = moving.player.healthHp;
  const volleyTicks = { moving: [] as number[], still: [] as number[] };
  let movedAway = false;
  for (let tick = 1; tick <= 1100; tick++) {
    for (const [name, s] of [["moving", moving], ["still", still]] as const) {
      // Shards may land; keep the run going so only the schedule is observed.
      s.player.healthHp = startingHealth;
      const before = s.enemies[0].attackClocks[0].volleysFired;
      advanceSimulation(s, step, idle);
      const after = s.enemies[0].attackClocks[0].volleysFired;
      if (after > before) volleyTicks[name].push(s.ticksElapsed);
    }
    if (dist(moving.enemies[0].positionTiles, { x: 8, y: 0 }) > 1) movedAway = true;
  }
  expect(movedAway).toBe(true);
  // Volleys at ticks 50, 150, ..., 1050: fixed 100-step spacing from the 50-step delay.
  const expected = Array.from({ length: 11 }, (_, i) => 50 + 100 * i);
  expect(volleyTicks.still).toEqual(expected);
  expect(volleyTicks.moving).toEqual(expected);
  expect(moving.nextShardId).toBe(still.nextShardId);
  expect(moving.nextShardId).toBeGreaterThanOrEqual(4 * 11);
  expect(moving.enemies[0].attackClocks).toEqual(still.enemies[0].attackClocks);
});

test("movement never resets the attack clocks", () => {
  const withRing = configWith(CYCLE, true);
  const base = createSimulation(
    configWith({ kind: "stationary" }, true),
    1,
  );
  const moving = createSimulation(withRing, 1);
  for (const s of [base, moving]) s.player.positionTiles = { x: 0, y: 0 };
  for (let i = 0; i < 1100; i++) {
    advanceSimulation(base, step, idle);
    advanceSimulation(moving, step, idle);
    expect(moving.enemies[0].attackClocks).toEqual(base.enemies[0].attackClocks);
  }
});
