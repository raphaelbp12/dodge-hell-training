import { describe, expect, test } from "vitest";
import type { PathLeg } from "../config/encounter";
import { ENCOUNTER_CONFIG, type BulletSpec } from "../config/encounter";
import { pathLifetimeSeconds, pathPoseAtAge } from "./path-motion";
import {
  acceleratingShardPositionAtAge,
  advanceShard,
  createShard,
  curvedShardOrientationAtAge,
  curvedShardPositionAtAge,
  type ShardCollisionContext,
} from "./projectiles";

const ORIGIN = { x: 0, y: 0 };
const STEP = 1 / 60;

function poseOf(legs: readonly PathLeg[], speed: number, heading: number, age: number, from = ORIGIN) {
  return pathPoseAtAge(legs, speed, from, heading, age);
}

describe("pathLifetimeSeconds", () => {
  test("sums the legs", () => {
    expect(pathLifetimeSeconds([{ seconds: 0.5 }, { seconds: 2 }, { seconds: 1.25 }])).toBe(3.75);
  });
});

describe("pathPoseAtAge matches the older kinds", () => {
  test("one straight leg equals linear", () => {
    const pose = poseOf([{ seconds: 2 }], 6, 0.7, 1.3, { x: 1, y: -2 });
    expect(pose.positionTiles.x).toBeCloseTo(1 + Math.cos(0.7) * 6 * 1.3, 9);
    expect(pose.positionTiles.y).toBeCloseTo(-2 + Math.sin(0.7) * 6 * 1.3, 9);
    expect(pose.orientationRadians).toBe(0.7);
  });

  test("one leg with a turn rate equals turning", () => {
    const motion = { kind: "turning", rangeTiles: 16, turnRateDegreesPerSecond: -70 } as const;
    const pose = poseOf([{ seconds: 3, turnRateDegreesPerSecond: -70 }], 8, 0.4, 1.7, { x: 1, y: 2 });
    const expected = curvedShardPositionAtAge(motion, 8, { x: 1, y: 2 }, 0.4, 1.7);
    expect(pose.positionTiles.x).toBeCloseTo(expected.x, 9);
    expect(pose.positionTiles.y).toBeCloseTo(expected.y, 9);
    expect(pose.orientationRadians).toBeCloseTo(curvedShardOrientationAtAge(motion, 8, 0.4, 1.7), 9);
  });

  test("one straight leg with an end speed equals accelerating without a delay", () => {
    const motion = {
      kind: "accelerating",
      rangeTiles: 99,
      delaySeconds: 0,
      accelerationTilesPerSecondSquared: 2,
      finalSpeedTilesPerSecond: 4,
    } as const;
    const pose = poseOf([{ seconds: 1, endSpeedTilesPerSecond: 4 }], 2, 0.3, 0.6);
    const expected = acceleratingShardPositionAtAge(motion, 2, ORIGIN, 0.3, 0.6);
    expect(pose.positionTiles.x).toBeCloseTo(expected.x, 9);
    expect(pose.positionTiles.y).toBeCloseTo(expected.y, 9);
  });

  test("a leg that slows down while turning stays within the straight-line distance", () => {
    const pose = poseOf([{ seconds: 2, turnRateDegreesPerSecond: 30, endSpeedTilesPerSecond: 1 }], 5, 0, 2);
    expect(Math.hypot(pose.positionTiles.x, pose.positionTiles.y)).toBeLessThan(6);
    expect(pose.orientationRadians).toBeCloseTo((60 * Math.PI) / 180, 12);
  });
});

describe("pathPoseAtAge across legs", () => {
  const TWO_LEGS: readonly PathLeg[] = [
    { seconds: 0.5 },
    { seconds: 2, turnDegrees: 90, turnRateDegreesPerSecond: 40, speedTilesPerSecond: 3, endSpeedTilesPerSecond: 1 },
  ];

  test("a delayed turn that slows ends where a numeric integration put it", () => {
    const pose = poseOf(TWO_LEGS, 6, 0.3, 2.5);
    expect(pose.positionTiles.x).toBeCloseTo(0.010797, 5);
    expect(pose.positionTiles.y).toBeCloseTo(3.254659, 5);
    expect(pose.orientationRadians).toBeCloseTo(0.3 + Math.PI / 2 + (80 * Math.PI) / 180, 12);
  });

  test("position is continuous across the boundary, and the instant turn changes only the heading", () => {
    const before = poseOf(TWO_LEGS, 6, 0.3, 0.5 - 1e-9);
    const at = poseOf(TWO_LEGS, 6, 0.3, 0.5);
    const after = poseOf(TWO_LEGS, 6, 0.3, 0.5 + 1e-9);
    expect(before.positionTiles.x).toBeCloseTo(at.positionTiles.x, 6);
    expect(after.positionTiles.y).toBeCloseTo(at.positionTiles.y, 6);
    expect(at.orientationRadians).toBeCloseTo(0.3, 12);
    expect(after.orientationRadians).toBeCloseTo(0.3 + Math.PI / 2, 6);
  });

  test("a leg inherits the speed the previous leg ended with", () => {
    const pose = poseOf([{ seconds: 1, endSpeedTilesPerSecond: 4 }, { seconds: 1 }], 2, 0, 2);
    expect(pose.positionTiles.x).toBeCloseTo(3 + 4, 9);
  });

  test("a leg with speed 0 stays put, and the heading still turns", () => {
    const pose = poseOf(
      [{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: 0, turnRateDegreesPerSecond: 90 }],
      3,
      0,
      2,
    );
    expect(pose.positionTiles.x).toBeCloseTo(3, 12);
    expect(pose.positionTiles.y).toBeCloseTo(0, 12);
    expect(pose.orientationRadians).toBeCloseTo(Math.PI / 2, 12);
  });

  test("a bullet speed of 0 with a moving second leg starts the flight on that leg", () => {
    const pose = poseOf([{ seconds: 1 }, { seconds: 1, speedTilesPerSecond: 2 }], 0, 0, 2);
    expect(pose.positionTiles.x).toBeCloseTo(2, 12);
  });

  test("a negative turn rate turns the other way", () => {
    const pose = poseOf([{ seconds: 2, turnRateDegreesPerSecond: -90 }], 2, 0, 1);
    expect(pose.positionTiles.y).toBeLessThan(0);
    expect(pose.orientationRadians).toBeCloseTo(-Math.PI / 2, 12);
  });

  test("past the last leg the pose stays at its end", () => {
    const pose = poseOf(TWO_LEGS, 6, 0.3, 99);
    expect(pose.positionTiles.x).toBeCloseTo(0.010797, 5);
    expect(pose.orientationRadians).toBeCloseTo(0.3 + Math.PI / 2 + (80 * Math.PI) / 180, 12);
  });
});

// Plan V61 Value Sheet: `switchyard-turntable`, a bullet of speed 6 fired along 0 from the centre.
const TURNTABLE: readonly PathLeg[] = [
  { seconds: 0.5 },
  { seconds: 6, turnDegrees: 90, speedTilesPerSecond: 2.0944, turnRateDegreesPerSecond: 40 },
];

test("the switchyard turntable circles the origin at radius 3 for the whole second leg", () => {
  for (let age = 0.5; age <= 6.5 + 1e-9; age += 0.25) {
    const { positionTiles } = poseOf(TURNTABLE, 6, 0, age);
    expect(Math.abs(Math.hypot(positionTiles.x, positionTiles.y) - 3)).toBeLessThan(0.001);
  }
});

const BODY = [
  { x: 0.5, y: 0 },
  { x: 0, y: 0.5 },
  { x: -0.5, y: 0 },
  { x: 0, y: -0.5 },
];
const PATH_BULLET: BulletSpec = {
  type: "bullet",
  id: "test-path",
  damageHp: 100,
  speedTilesPerSecond: 6,
  armorPiercing: false,
  conditions: [],
  verticesTiles: BODY,
  collisionPartsTiles: [BODY],
  appearance: null,
  expiration: "lifetime-only",
  hitPolicy: "once-per-shard",
  motion: { kind: "path", legs: TURNTABLE },
};
const context: ShardCollisionContext = {
  config: {
    ...ENCOUNTER_CONFIG,
    projectiles: { ...ENCOUNTER_CONFIG.projectiles, [PATH_BULLET.id]: PATH_BULLET },
  },
  collisionBoundingRadiusTiles: 0.001,
};
const FAR = { x: 1000, y: 1000 };

describe("a path shard", () => {
  test("lives for the sum of its legs and never reverses", () => {
    const shard = createShard(PATH_BULLET, 1, ORIGIN, 0);
    expect(shard.lifetimeSeconds).toBe(6.5);
    expect(shard.reversalAgeSeconds).toBe(Infinity);
  });

  test("advanced in fixed steps it lands where the closed form says, heading included", () => {
    const shard = createShard(PATH_BULLET, 1, { x: 1, y: 1 }, 0.4);
    for (let i = 0; i < 240; i++) advanceShard(context, shard, STEP, FAR, FAR);
    const expected = poseOf(TURNTABLE, 6, 0.4, 240 * STEP, { x: 1, y: 1 });
    expect(shard.positionTiles.x).toBeCloseTo(expected.positionTiles.x, 9);
    expect(shard.positionTiles.y).toBeCloseTo(expected.positionTiles.y, 9);
    expect(shard.orientationRadians).toBeCloseTo(expected.orientationRadians, 9);
  });

  test("hits a player standing on its curve once", () => {
    // The shard is on the circle of radius 3 at age 2.5; the player stands there.
    const target = poseOf(TURNTABLE, 6, 0, 2.5).positionTiles;
    const shard = createShard(PATH_BULLET, 1, ORIGIN, 0);
    let hits = 0;
    for (let i = 0; i < 390; i++) {
      const result = advanceShard(context, shard, STEP, target, target);
      if (result.hitPlayer) {
        hits += 1;
        shard.hasHitPlayer = true;
      }
    }
    expect(hits).toBe(1);
  });

  test("expires when its last leg ends", () => {
    const shard = createShard(PATH_BULLET, 1, ORIGIN, 0);
    for (let i = 0; i < 389; i++) expect(advanceShard(context, shard, STEP, FAR, FAR).alive).toBe(true);
    expect(advanceShard(context, shard, STEP, FAR, FAR).alive).toBe(false);
  });
});
