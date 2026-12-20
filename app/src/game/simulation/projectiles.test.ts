import { expect, test } from "vitest";
import {
  acceleratingDistanceAtAge,
  acceleratingLifetimeSeconds,
  acceleratingShardPositionAtAge,
  advanceShard,
  createShard,
  curvedShardOrientationAtAge,
  curvedShardPositionAtAge,
  interpolatePosition,
  shardOverlapsPlayer,
  stepLifetimeSeconds,
  type CurvedProjectileMotion,
  type ShardCollisionContext,
} from "./projectiles";
import { ENCOUNTER_CONFIG, type BulletSpec, type EncounterConfig } from "../config/encounter";
import type { Vector2 } from "../models";

const stepSeconds = 1 / 60;

const BOOMERANG_VERTICES = [
  { x: 0.5, y: 0 },
  { x: 0, y: 0.5 },
  { x: -0.5, y: 0 },
  { x: 0, y: -0.5 },
];

const BOOMERANG_PROJECTILE: BulletSpec = {
  type: "bullet",
  id: "test-boomerang",
  damageHp: 160,
  speedTilesPerSecond: 8,
  armorPiercing: false,
  conditions: [],
  verticesTiles: BOOMERANG_VERTICES,
  collisionPartsTiles: [BOOMERANG_VERTICES],
  appearance: null,
  expiration: "lifetime-only",
  hitPolicy: "once-per-shard",
  motion: { kind: "boomerang", reversalAgeSeconds: 1.5, lifetimeSeconds: 3 },
};

// Source row 1: red-stinger-small at speed 8.5, range 9.5 tiles.
const LINEAR_PROJECTILE: BulletSpec = {
  ...BOOMERANG_PROJECTILE,
  id: "test-linear",
  speedTilesPerSecond: 8.5,
  motion: { kind: "linear", rangeTiles: 9.5 },
};

const context: ShardCollisionContext = {
  config: {
    ...ENCOUNTER_CONFIG,
    projectiles: {
      ...ENCOUNTER_CONFIG.projectiles,
      [BOOMERANG_PROJECTILE.id]: BOOMERANG_PROJECTILE,
      [LINEAR_PROJECTILE.id]: LINEAR_PROJECTILE,
    },
  },
  collisionBoundingRadiusTiles: ENCOUNTER_CONFIG.player.verticesTiles.reduce(
    (max, v) => Math.max(max, Math.hypot(v.x, v.y)),
    0,
  ),
};

test("createShard derives a linear shard's lifetime from range over speed, exactly", () => {
  const shard = createShard(LINEAR_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  expect(shard.lifetimeSeconds).toBe(9.5 / 8.5);
  expect(shard.lifetimeSeconds).toBeCloseTo(1.117647, 6);
});

test("a linear shard never reverses", () => {
  const shard = createShard(LINEAR_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  expect(shard.reversalAgeSeconds).toBe(Infinity);
  let current = shard;
  const far = { x: 1000, y: 1000 };
  for (let tick = 0; tick < 200; tick++) {
    const result = advanceShard(context, current, stepSeconds, far, far);
    expect(current.hasReversed).toBe(false);
    if (!result.alive) break;
  }
  expect(current.hasReversed).toBe(false);
});

test("a linear shard expires exactly at its derived lifetime, not a tick early or late", () => {
  const shard = createShard(LINEAR_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  const far = { x: 1000, y: 1000 };
  let ticks = 0;
  let alive = true;
  while (alive) {
    alive = advanceShard(context, shard, stepSeconds, far, far).alive;
    ticks++;
    if (ticks > 1000) throw new Error("shard never expired");
  }
  expect(shard.ageSeconds).toBe(shard.lifetimeSeconds);
});

test("createShard reproduces a boomerang shard's authored lifetime and reversal age unchanged", () => {
  const shard = createShard(BOOMERANG_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  expect(shard.lifetimeSeconds).toBe(3);
  expect(shard.reversalAgeSeconds).toBe(1.5);
  expect(shard.hasReversed).toBe(false);
  expect(shard.damageHp).toBe(160);
  expect(shard.velocityTilesPerSecond).toEqual({ x: 8, y: 0 });
});

// Source's worst-case turn rate (±70 deg/s at 8 tiles/s); range is a modest
// 16 tiles (2s lifetime) so fixed-step accumulation stays well under the
// loader's own boundary tolerance - a 125s lifetime (what a 1000-tile range
// would give) accumulates enough fixed-step floating-point drift at 7500+
// ticks to itself exceed that tolerance, which is a test-authoring pitfall
// rather than anything step 19.4 needs to handle for a trainer-scale range.
const TURNING_PROJECTILE: BulletSpec = {
  ...BOOMERANG_PROJECTILE,
  id: "test-turning",
  speedTilesPerSecond: 8,
  motion: { kind: "turning", rangeTiles: 16, turnRateDegreesPerSecond: 70 },
};

// Source's values: amplitude 0.8 tiles, frequency 1 Hz; range picked the same way.
const WAVY_PROJECTILE: BulletSpec = {
  ...BOOMERANG_PROJECTILE,
  id: "test-wavy",
  speedTilesPerSecond: 8,
  motion: { kind: "wavy", rangeTiles: 16, amplitudeTiles: 0.8, frequencyHz: 1 },
};

const curvedContext: ShardCollisionContext = {
  config: {
    ...ENCOUNTER_CONFIG,
    projectiles: {
      ...ENCOUNTER_CONFIG.projectiles,
      [TURNING_PROJECTILE.id]: TURNING_PROJECTILE,
      [WAVY_PROJECTILE.id]: WAVY_PROJECTILE,
    },
  },
  collisionBoundingRadiusTiles: 0.001,
};

function advanceSteps(
  shard: ReturnType<typeof createShard>,
  totalSeconds: number,
  hz: number,
): void {
  const far = { x: 1000, y: 1000 };
  const step = 1 / hz;
  let remaining = totalSeconds;
  while (remaining > 1e-9) {
    advanceShard(curvedContext, shard, step, far, far);
    remaining -= step;
  }
}

const far = { x: 1000, y: 1000 };

test("a turning shard at 70 deg/s completes a quarter turn in exactly 90/70 seconds", () => {
  // A single call evaluates the closed form directly at this exact age.
  const shard = createShard(TURNING_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  advanceShard(curvedContext, shard, 90 / 70, far, far);
  expect(shard.orientationRadians).toBeCloseTo(Math.PI / 2, 9);
});

test("a turning shard's instantaneous speed stays constant, so its path length over any elapsed time equals speed times that time", () => {
  const dt = 1e-5;
  for (const ageSeconds of [0, 0.3, 0.9, 1.5]) {
    const before = createShard(TURNING_PROJECTILE, 1, { x: 0, y: 0 }, 0);
    if (ageSeconds > 0) advanceShard(curvedContext, before, ageSeconds, far, far);
    const after = createShard(TURNING_PROJECTILE, 1, { x: 0, y: 0 }, 0);
    advanceShard(curvedContext, after, ageSeconds + dt, far, far);
    const instantaneousSpeedTilesPerSecond =
      Math.hypot(
        after.positionTiles.x - before.positionTiles.x,
        after.positionTiles.y - before.positionTiles.y,
      ) / dt;
    expect(instantaneousSpeedTilesPerSecond).toBeCloseTo(8, 2);
  }
});

test.each([30, 60, 120])(
  "a turning shard expires exactly at its derived lifetime at %s Hz",
  (hz) => {
    const shard = createShard(TURNING_PROJECTILE, 1, { x: 0, y: 0 }, 0);
    advanceSteps(shard, shard.lifetimeSeconds, hz);
    expect(shard.ageSeconds).toBe(shard.lifetimeSeconds);
  },
);

test("a wavy shard's lateral offset is zero at age 0 and every whole period, and peaks at a quarter period", () => {
  const shard = createShard(WAVY_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  const lateralOffsetAt = (ageSeconds: number): number => {
    const probe = createShard(WAVY_PROJECTILE, 1, { x: 0, y: 0 }, 0);
    advanceSteps(probe, ageSeconds, 600);
    return probe.positionTiles.y;
  };
  expect(lateralOffsetAt(1e-9)).toBeCloseTo(0, 6);
  expect(lateralOffsetAt(1)).toBeCloseTo(0, 3);
  expect(lateralOffsetAt(2)).toBeCloseTo(0, 3);
  expect(lateralOffsetAt(0.25)).toBeCloseTo(0.8, 3);
  expect(shard.positionTiles.y).toBe(0);
});

test.each([30, 60, 120])(
  "a wavy shard expires exactly at its derived lifetime at %s Hz",
  (hz) => {
    const shard = createShard(WAVY_PROJECTILE, 1, { x: 0, y: 0 }, 0);
    advanceSteps(shard, shard.lifetimeSeconds, hz);
    expect(shard.ageSeconds).toBe(shard.lifetimeSeconds);
  },
);

test("turning and wavy shards agree at shared step boundaries across 30/60/120 Hz", () => {
  const elapsedSeconds = 0.5;
  for (const projectile of [TURNING_PROJECTILE, WAVY_PROJECTILE]) {
    const positions = [30, 60, 120].map((hz) => {
      const shard = createShard(projectile, 1, { x: 0, y: 0 }, 0);
      advanceSteps(shard, elapsedSeconds, hz);
      return shard.positionTiles;
    });
    for (const position of positions.slice(1)) {
      expect(position.x).toBeCloseTo(positions[0].x, 9);
      expect(position.y).toBeCloseTo(positions[0].y, 9);
    }
  }
});

// Survivor-driven tests (plan V22 step 94.2). A spawn away from the origin and
// a heading off the axes make every sign and operator in the closed forms matter.
const SPAWN = { x: 2, y: 3 };
const SPAWN_HEADING = Math.PI / 6;

test("a turning shard leaves along its spawn heading and, after half a turn, sits one diameter to its +90 degree side", () => {
  const motion: CurvedProjectileMotion = { kind: "turning", rangeTiles: 16, turnRateDegreesPerSecond: 70 };
  const turnRate = (70 * Math.PI) / 180;
  const diameterTiles = (2 * 8) / turnRate;
  const halfTurnSeconds = Math.PI / turnRate;
  const end = curvedShardPositionAtAge(motion, 8, SPAWN, SPAWN_HEADING, halfTurnSeconds);
  expect(end.x).toBeCloseTo(SPAWN.x - diameterTiles * Math.sin(SPAWN_HEADING), 9);
  expect(end.y).toBeCloseTo(SPAWN.y + diameterTiles * Math.cos(SPAWN_HEADING), 9);
  const dt = 1e-6;
  const early = curvedShardPositionAtAge(motion, 8, SPAWN, SPAWN_HEADING, dt);
  expect((early.x - SPAWN.x) / dt).toBeCloseTo(8 * Math.cos(SPAWN_HEADING), 4);
  expect((early.y - SPAWN.y) / dt).toBeCloseTo(8 * Math.sin(SPAWN_HEADING), 4);
  expect(curvedShardOrientationAtAge(motion, 8, SPAWN_HEADING, halfTurnSeconds)).toBeCloseTo(
    SPAWN_HEADING + Math.PI,
    9,
  );
});

// 2 Hz, so a frequency that divides instead of multiplies shows.
const WAVY_2HZ: CurvedProjectileMotion = { kind: "wavy", rangeTiles: 16, amplitudeTiles: 0.8, frequencyHz: 2 };
const QUARTER_PERIOD_SECONDS = 1 / 8;

test("at a quarter period a wavy shard is speed times age ahead and one amplitude to its left", () => {
  const position = curvedShardPositionAtAge(WAVY_2HZ, 8, SPAWN, SPAWN_HEADING, QUARTER_PERIOD_SECONDS);
  const forwardTiles = 8 * QUARTER_PERIOD_SECONDS;
  expect(position.x).toBeCloseTo(SPAWN.x + forwardTiles * Math.cos(SPAWN_HEADING) - 0.8 * Math.sin(SPAWN_HEADING), 9);
  expect(position.y).toBeCloseTo(SPAWN.y + forwardTiles * Math.sin(SPAWN_HEADING) + 0.8 * Math.cos(SPAWN_HEADING), 9);
});

test("a wavy shard faces along its velocity: tilted left at spawn, along the spawn heading at a quarter period", () => {
  const angularFrequency = 2 * Math.PI * 2;
  const tiltAt = (ageSeconds: number) =>
    Math.atan2(0.8 * angularFrequency * Math.cos(angularFrequency * ageSeconds), 8);
  for (const ageSeconds of [0, QUARTER_PERIOD_SECONDS / 2, QUARTER_PERIOD_SECONDS])
    expect(curvedShardOrientationAtAge(WAVY_2HZ, 8, SPAWN_HEADING, ageSeconds)).toBeCloseTo(
      SPAWN_HEADING + tiltAt(ageSeconds),
      9,
    );
  // At a quarter period the lateral velocity is zero, so the shard faces its spawn heading.
  expect(curvedShardOrientationAtAge(WAVY_2HZ, 8, SPAWN_HEADING, QUARTER_PERIOD_SECONDS)).toBeCloseTo(SPAWN_HEADING, 9);
});

test("interpolatePosition moves the given fraction of the way from start to end", () => {
  expect(interpolatePosition({ x: 2, y: 3 }, { x: 6, y: 11 }, 0.25)).toEqual({ x: 3, y: 5 });
});

test.each([
  ["x", (value: number) => ({ x: value, y: 0 })],
  ["y", (value: number) => ({ x: 0, y: value })],
] as const)(
  "a shard that passes through a moving player along %s hits it, judged by relative motion",
  (_axis, along) => {
    // The player runs from -50 to 50 while the shard runs from -45 to 45, so the
    // shard starts 5 tiles ahead and ends 5 tiles behind: it passes through.
    const shard = createShard(LINEAR_PROJECTILE, 1, along(-45), 0);
    expect(shardOverlapsPlayer(context, along(-45), along(45), along(-50), along(50), shard)).toBe(true);
    // Moving together, never meeting.
    expect(shardOverlapsPlayer(context, along(-45), along(55), along(-50), along(50), shard)).toBe(false);
  },
);

test("a boomerang reversing mid-step still hits a player crossing its path during that step", () => {
  // Reversal at 1.5 s, 12 tiles out. The player crosses the shard's path at
  // x = 12 exactly halfway through a 0.2 s step that spans the reversal.
  const shard = createShard(BOOMERANG_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  advanceShard(context, shard, 1.4, far, far);
  const result = advanceShard(context, shard, 0.2, { x: 12, y: 10 }, { x: 12, y: -10 });
  expect(result.hitPlayer).toBe(true);
  expect(shard.hasReversed).toBe(true);
});

// Plan V59 DC-V59-12: initial speed 4, delay 0.5 s, 4 tiles/s^2, final speed 8
// (ramp 1 s); and the same rates mirrored for a bullet that slows 8 -> 4.
type AcceleratingMotion = Extract<BulletSpec["motion"], { kind: "accelerating" }>;
const SPEEDS_UP: AcceleratingMotion = {
  kind: "accelerating",
  rangeTiles: 20,
  delaySeconds: 0.5,
  accelerationTilesPerSecondSquared: 4,
  finalSpeedTilesPerSecond: 8,
};
const SLOWS_DOWN: AcceleratingMotion = { ...SPEEDS_UP, finalSpeedTilesPerSecond: 4 };

test.each([
  [SPEEDS_UP, 4, 0.25, 1],
  [SPEEDS_UP, 4, 1, 4.5],
  [SPEEDS_UP, 4, 1.5, 8],
  [SPEEDS_UP, 4, 3, 20],
  [SLOWS_DOWN, 8, 0.25, 2],
  [SLOWS_DOWN, 8, 1, 7.5],
  [SLOWS_DOWN, 8, 1.5, 10],
  [SLOWS_DOWN, 8, 3, 16],
  // A 2 s ramp (4 -> 8 at 2 tiles/s^2): 2 + (4 + 8) * 2 / 2 + 8 * 1.5 = 26.
  [{ ...SPEEDS_UP, accelerationTilesPerSecondSquared: 2 }, 4, 4, 26],
])("accelerating distance %# is the plan's formula", (motion, v0, age, expected) => {
  expect(acceleratingDistanceAtAge(motion, v0, age)).toBeCloseTo(expected, 9);
});

test("an accelerating shard moves along its spawn heading, y included", () => {
  const at = acceleratingShardPositionAtAge(SPEEDS_UP, 4, { x: 1, y: 2 }, Math.PI / 2, 1);
  expect(at.x).toBeCloseTo(1, 9);
  expect(at.y).toBeCloseTo(6.5, 9);
});

test.each([
  [SPEEDS_UP, 4, 1, 0.25],
  [SPEEDS_UP, 4, 4.5, 1],
  [SPEEDS_UP, 4, 20, 3],
  [SLOWS_DOWN, 8, 7.5, 1],
  [SLOWS_DOWN, 8, 16, 3],
  // The 2 s ramp ends at 2 + 12 tiles; the last 12 tiles take 1.5 s at 8: 0.5 + 2 + 1.5 = 4 (a ramp that is not 1 s).
  [{ ...SPEEDS_UP, accelerationTilesPerSecondSquared: 2 }, 4, 26, 4],
])("accelerating lifetime %# ends where the distance equals the range", (motion, v0, range, expected) => {
  expect(acceleratingLifetimeSeconds({ ...motion, rangeTiles: range }, v0)).toBeCloseTo(expected, 9);
});

const ACCELERATING_PROJECTILE: BulletSpec = {
  ...BOOMERANG_PROJECTILE,
  id: "test-accelerating",
  speedTilesPerSecond: 4,
  motion: SPEEDS_UP,
};
const acceleratingContext: ShardCollisionContext = {
  ...curvedContext,
  config: {
    ...curvedContext.config,
    projectiles: {
      ...curvedContext.config.projectiles,
      [ACCELERATING_PROJECTILE.id]: ACCELERATING_PROJECTILE,
    },
  },
};

test("an accelerating shard is created with the closed-form lifetime", () => {
  const shard = createShard(ACCELERATING_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  expect(shard.lifetimeSeconds).toBeCloseTo(3, 9);
});

test("an accelerating shard reaches the same position whether one update or many run", () => {
  const once = createShard(ACCELERATING_PROJECTILE, 1, { x: 1, y: 2 }, 0.5);
  advanceShard(acceleratingContext, once, 1, far, far);
  const stepped = createShard(ACCELERATING_PROJECTILE, 1, { x: 1, y: 2 }, 0.5);
  for (let i = 0; i < 60; i++) advanceShard(acceleratingContext, stepped, 1 / 60, far, far);
  expect(stepped.positionTiles.x).toBeCloseTo(once.positionTiles.x, 9);
  expect(stepped.positionTiles.y).toBeCloseTo(once.positionTiles.y, 9);
  expect(once.positionTiles.x).toBeCloseTo(1 + Math.cos(0.5) * 4.5 * 1, 9);
});

test("an accelerating shard hits a player the straight chord crosses during the ramp", () => {
  const shard = createShard(ACCELERATING_PROJECTILE, 1, { x: 0, y: 0 }, 0);
  // Distance 4.5 at age 1; the player stands at 3.
  const result = advanceShard(acceleratingContext, shard, 1, { x: 3, y: 0 }, { x: 3, y: 0 });
  expect(result.hitPlayer).toBe(true);
});

test("a step shard's lifetime covers its range, whether that ends before or after the speed switch", () => {
  const motion = { kind: "step", stepAfterSeconds: 2, speedAfterTilesPerSecond: 3 } as const;
  expect(stepLifetimeSeconds({ ...motion, rangeTiles: 3 }, 2)).toBeCloseTo(1.5, 9);
  expect(stepLifetimeSeconds({ ...motion, rangeTiles: 10 }, 2)).toBeCloseTo(4, 9);
});

const FAR_VERTICES = [{ x: 9, y: 9 }, { x: 10, y: 9 }, { x: 10, y: 10 }];
const POINT_SHOT: BulletSpec = {
  type: "bullet",
  id: "test-point",
  damageHp: 1,
  speedTilesPerSecond: 120,
  armorPiercing: false,
  conditions: [],
  verticesTiles: FAR_VERTICES,
  collisionPartsTiles: [FAR_VERTICES],
  appearance: null,
  expiration: "lifetime-only",
  hitPolicy: "once-per-shard",
  motion: { kind: "linear", rangeTiles: 1000 },
  hitSquareHalfTiles: 0.5,
};
const ORIGIN: Vector2 = { x: 0, y: 0 };
const at = (x: number, y: number): Vector2 => ({ x, y });

function pointContext(shot: BulletSpec, playerScale = 1): ShardCollisionContext {
  const config: EncounterConfig = {
    ...ENCOUNTER_CONFIG,
    player: {
      ...ENCOUNTER_CONFIG.player,
      verticesTiles: ENCOUNTER_CONFIG.player.verticesTiles.map(({ x, y }) => ({ x: x * playerScale, y: y * playerScale })),
    },
    projectiles: { ...ENCOUNTER_CONFIG.projectiles, [shot.id]: shot },
  };
  return { config, collisionBoundingRadiusTiles: 2 };
}

/** Whether a shot moving `from` to `to` hits a player moving from the origin to `playerTo` in one step. */
function pointHits(
  from: Vector2,
  to: Vector2 = from,
  { heading = 0, playerTo = ORIGIN, shot = POINT_SHOT, playerScale = 1 }: { heading?: number; playerTo?: Vector2; shot?: BulletSpec; playerScale?: number } = {},
): boolean {
  return shardOverlapsPlayer(pointContext(shot, playerScale), from, to, ORIGIN, playerTo, createShard(shot, 1, from, heading));
}

test.each([0, 0.4, Math.PI / 4, 2.5])("a point shot hits within its square on each axis, the edge excluded, at heading %f and for any player outline", (heading) => {
  for (const playerScale of [1, 2]) {
    const hit = (x: number, y: number) => pointHits(at(x, y), at(x, y), { heading, playerScale });
    for (const [x, y] of [[0.499, 0], [-0.499, 0], [0, 0.499], [0, -0.499], [0.49, 0.49], [-0.49, 0.49]])
      expect(hit(x, y)).toBe(true);
    for (const [x, y] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0.5, 0.5], [0.501, 0], [-0.501, 0], [0, 0.501], [0, -0.501], [0.51, 0.49], [0.49, 0.51]])
      expect(hit(x, y)).toBe(false);
  }
});

test("a point shot that only touches the edge or a corner misses; one that goes inside hits, also from the edge in the next step", () => {
  expect(pointHits(at(0.5, 0))).toBe(false); // standing on the edge
  expect(pointHits(at(0.5, -3), at(0.5, 3))).toBe(false); // along the edge
  expect(pointHits(at(0.5, 0), at(0.5, 0.2))).toBe(false);
  expect(pointHits(at(-1, 0), at(0.5, 0))).toBe(true); // ends on the edge it went through the inside to reach
  expect(pointHits(at(-1, 0.5), at(0.5, 0.5))).toBe(false); // along the top edge
  expect(pointHits(at(1, 1), at(0.5, 0.5))).toBe(false); // ends on a corner
  expect(pointHits(at(0.5, 0.5), at(-1, -1))).toBe(true); // leaves a corner inwards
  expect(pointHits(at(1, 0), at(0.5, 0))).toBe(false); // ends on the edge from outside
  expect(pointHits(at(0.5, 0), at(0, 0))).toBe(true); // next step goes inwards
  expect(pointHits(at(1, 0), at(0, 1))).toBe(false); // the diagonal meets only the corner
  expect(pointHits(at(1, 0), at(0, 0.9))).toBe(true);
  const circle: BulletSpec = { ...POINT_SHOT, hitSquareHalfTiles: undefined, hitCircleRadiusTiles: 0.8 };
  expect(pointHits(at(0.8, 0), at(0.8, 0), { shot: circle })).toBe(false);
  expect(pointHits(at(0.8, -3), at(0.8, 3), { shot: circle })).toBe(false); // grazes the circle
  expect(pointHits(at(0.8, 0), at(0, 0), { shot: circle })).toBe(true);
});

test("a point shot is swept over the step, with the player moving too", () => {
  expect(pointHits(at(-3, 0), at(3, 0))).toBe(true);
  expect(pointHits(at(-3, 0.501), at(3, 0.501))).toBe(false);
  expect(pointHits(at(0, -0.9), at(0.9, 0))).toBe(true);
  expect(pointHits(at(0, -1.1), at(1.1, 0))).toBe(false);
  // The player walks from 0 to 1 while the shot goes from 0.6 to 1.6: it is never within half a tile.
  expect(pointHits(at(0.6, 0), at(1.6, 0), { playerTo: at(1, 0) })).toBe(false);
  expect(pointHits(at(1.4, 0), at(1.4, 0), { playerTo: at(1, 0) })).toBe(true);
});

test("a fast point shot crossing two tiles in one step still hits", () => {
  const crossing = (y: number) =>
    advanceShard(pointContext(POINT_SHOT), createShard(POINT_SHOT, 1, at(-1, y), 0), stepSeconds, ORIGIN, ORIGIN).hitPlayer;
  expect(crossing(0)).toBe(true);
  expect(crossing(0.499)).toBe(true);
  expect(crossing(0.501)).toBe(false);
});

test.each<[string, number, BulletSpec["motion"]]>([
  ["linear", 6, { kind: "linear", rangeTiles: 9 }],
  ["boomerang", 6, { kind: "boomerang", reversalAgeSeconds: 0.5, lifetimeSeconds: 1 }],
  ["turning", 6, { kind: "turning", rangeTiles: 9, turnRateDegreesPerSecond: 70 }],
  ["wavy", 6, { kind: "wavy", rangeTiles: 9, amplitudeTiles: 0.8, frequencyHz: 1 }],
  ["accelerating", 6, { kind: "accelerating", rangeTiles: 9, delaySeconds: 0, accelerationTilesPerSecondSquared: 2, finalSpeedTilesPerSecond: 0.5 }],
  ["step", 6, { kind: "step", rangeTiles: 9, stepAfterSeconds: 0.2, speedAfterTilesPerSecond: 2 }],
  ["path", 4, { kind: "path", legs: [{ seconds: 1, turnRateDegreesPerSecond: 30, endSpeedTilesPerSecond: 3 }] }],
])("a %s point shot hits a player held 0.49 tiles from it and misses one held 0.51", (_kind, speedTilesPerSecond, motion) => {
  const shot: BulletSpec = { ...POINT_SHOT, speedTilesPerSecond, motion };
  const context = pointContext(shot);
  for (const [distance, hits] of [[0.49, true], [0.51, false]] as const) {
    const probe = createShard(shot, 1, ORIGIN, 0.3);
    for (let i = 0; i < 20; i++) advanceShard(context, probe, stepSeconds, at(50, 50), at(50, 50));
    const start = { ...probe.positionTiles };
    const next = structuredClone(probe);
    advanceShard(context, next, stepSeconds, at(50, 50), at(50, 50));
    const end = next.positionTiles;
    // The player keeps the same offset from the shot through the step.
    expect(advanceShard(context, probe, stepSeconds, at(start.x, start.y + distance), at(end.x, end.y + distance)).hitPlayer).toBe(hits);
  }
});

test("a point shot with a circle hits within its radius in a straight line", () => {
  const shot: BulletSpec = { ...POINT_SHOT, hitSquareHalfTiles: undefined, hitCircleRadiusTiles: 0.8 };
  const hit = (from: Vector2, to = from) => pointHits(from, to, { shot, heading: 0.7 });
  expect(hit(at(0.799, 0))).toBe(true);
  expect(hit(at(0, -0.799))).toBe(true);
  expect(hit(at(0.565, 0.565))).toBe(true);
  expect(hit(at(0.801, 0))).toBe(false);
  expect(hit(at(0.567, 0.567))).toBe(false);
  expect(hit(at(-3, 0.799), at(3, 0.799))).toBe(true);
  expect(hit(at(-3, 0.801), at(3, 0.801))).toBe(false);
  expect(hit(ORIGIN)).toBe(true);
});

test("a staged shard hits through the point rule of its next stage only", () => {
  const next: BulletSpec = { ...POINT_SHOT, id: "test-point-next", speedTilesPerSecond: 0.6, motion: { kind: "linear", rangeTiles: 0.01 } };
  const marker: BulletSpec = {
    ...POINT_SHOT,
    id: "test-point-marker",
    speedTilesPerSecond: 0,
    hitSquareHalfTiles: undefined,
    motion: { kind: "staged", firstStageSeconds: 0.5, nextProjectileId: next.id },
  };
  const base = pointContext(marker);
  const context = { ...base, config: { ...base.config, projectiles: { ...base.config.projectiles, [next.id]: next } } };
  for (const [x, hitSteps] of [[0.48, [31]], [0.52, []]] as const) {
    const shard = createShard(marker, 1, at(x, 0), 0);
    const steps: number[] = [];
    for (let step = 1; step <= 60; step++) {
      const result = advanceShard(context, shard, stepSeconds, ORIGIN, ORIGIN);
      if (result.hitPlayer) steps.push(step);
      if (!result.alive) break;
    }
    expect(steps).toEqual(hitSteps);
  }
});

test("a staged shard whose body truly overlaps the player does not hit during its first stage", () => {
  const square = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
  const next: BulletSpec = { ...POINT_SHOT, id: "test-body-next", speedTilesPerSecond: 0.6, motion: { kind: "linear", rangeTiles: 0.01 } };
  const marker: BulletSpec = {
    ...POINT_SHOT,
    id: "test-body-marker",
    speedTilesPerSecond: 0,
    hitSquareHalfTiles: undefined,
    verticesTiles: square,
    collisionPartsTiles: [square],
    motion: { kind: "staged", firstStageSeconds: 0.5, nextProjectileId: next.id },
  };
  const base = pointContext(marker);
  const context = { ...base, config: { ...base.config, projectiles: { ...base.config.projectiles, [next.id]: next } } };
  const shard = createShard(marker, 1, ORIGIN, 0);
  expect(shardOverlapsPlayer(context, ORIGIN, ORIGIN, ORIGIN, ORIGIN, shard)).toBe(false);
  expect(advanceShard(context, shard, stepSeconds, ORIGIN, ORIGIN).hitPlayer).toBe(false);
});

test("a circle point shot on a slanted path hits when its closest point, neither end, is just inside the radius", () => {
  // The path (-2, 0) to (0, 2) passes the origin at sqrt 2 = 1.4142, midway along it; both ends are 2 tiles away.
  const circle = (radius: number): BulletSpec => ({ ...POINT_SHOT, hitSquareHalfTiles: undefined, hitCircleRadiusTiles: radius });
  expect(pointHits(at(-2, 0), at(0, 2), { shot: circle(1.43) })).toBe(true);
  expect(pointHits(at(-2, 0), at(0, 2), { shot: circle(1.41) })).toBe(false);
  expect(pointHits(at(0, 2), at(-2, 0), { shot: circle(1.43) })).toBe(true);
});

test("a shot with no damage and no condition never hits; one that carries a condition still does", () => {
  const harmless: BulletSpec = { ...POINT_SHOT, damageHp: 0, conditions: [] };
  expect(pointHits(ORIGIN, ORIGIN, { shot: harmless })).toBe(false);
  expect(pointHits(ORIGIN, ORIGIN, { shot: { ...harmless, conditions: [{ key: "slowed", seconds: 1 }] } })).toBe(true);
  expect(pointHits(ORIGIN, ORIGIN, { shot: { ...harmless, damageHp: 1 } })).toBe(true);
});
