import { describe, expect, test } from "vitest";
import {
  ENCOUNTER_CONFIGS,
  bulletOf,
  encounterConfigOf,
  primaryArchetype,
  type EncounterConfig,
} from "../game/config/encounter";
import { resolveBearings } from "../game/simulation/patterns";
import { nextSeed, unitFromSeed } from "../game/simulation/random";
import { acceleratingDistanceAtAge } from "../game/simulation/projectiles";
import { pathPoseAtAge } from "../game/simulation/path-motion";
import type { BulletSpec } from "../game/config/encounter";
import { emitterTilesOf, poseAtAge, initialHeadingSliderDegrees, scatterDrawsFor } from "./previewModel";

const ENCOUNTER_CONFIG = ENCOUNTER_CONFIGS["killer-bee-queen"]!;
const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);

// Study-parity P08 (2026-12-07) reverses plan V14 M09: the preview draws
// scatter from the game's generator, not as an even fan.
describe("scatterDrawsFor", () => {
  const scatterArm = { kind: "scatter", shots: 3, coneDegrees: 60 } as const;
  const ring = {
    kind: "ring",
    arms: 2,
    emitterRadiusTiles: 0,
    initialPhaseRadians: 0,
    clockwiseDegreesPerSecond: 0,
    armPattern: scatterArm,
  } as const;

  test("draws one value per scatter shot, in the game's generator order from the seed", () => {
    const first = nextSeed(7);
    const second = nextSeed(first);
    expect(scatterDrawsFor({ ...ring, arms: 1, armPattern: { ...scatterArm, shots: 2 } }, 7)).toEqual([
      unitFromSeed(first),
      unitFromSeed(second),
    ]);
    expect(scatterDrawsFor(ring, 7)).toHaveLength(6);
  });

  test("a pattern with no scatter draws nothing", () => {
    expect(scatterDrawsFor({ ...ring, armPattern: undefined }, 7)).toEqual([]);
  });

  test("another seed draws other values", () => {
    expect(scatterDrawsFor(ring, 8)).not.toEqual(scatterDrawsFor(ring, 7));
  });

  test("the draws are enough for the game's own bearing resolution, every shot inside its cone", () => {
    const bearings = resolveBearings(ring, {
      enemyPositionTiles: { x: 0, y: 0 },
      playerPositionTiles: { x: 0, y: 0 },
      ringPhaseRadians: 0,
      volleyIndexInBurst: 0,
      burstsFired: 0,
      secondsSinceEpoch: 0,
      drawnUnitRandoms: scatterDrawsFor(ring, 7),
    }).map(({ bearingRadians }) => (bearingRadians * 180) / Math.PI);
    expect(bearings).toHaveLength(6);
    bearings.forEach((bearing, shot) => expect(Math.abs(bearing - (shot < 3 ? 0 : 180))).toBeLessThanOrEqual(30));
  });
});

describe("emitterTilesOf", () => {
  test("uses the arena centre under the arena-center spawn rule", () => {
    expect(ENCOUNTER_CONFIG.spawns.placement.rule).toBe("arena-center");
    expect(emitterTilesOf(ENCOUNTER_CONFIG)).toEqual(
      ENCOUNTER_CONFIG.arena.shape.centerTiles,
    );
  });
  test("falls back to the authored spawn for other rules", () => {
    const config = ENCOUNTER_CONFIGS["crystal-worm"]!;
    expect(emitterTilesOf(config)).toEqual(primaryArchetype(config).spawnTiles);
  });
});

describe("initialHeadingSliderDegrees (N20)", () => {
  test("is 0 when the archetype authors no heading", () => {
    expect(initialHeadingSliderDegrees(ENCOUNTER_CONFIG)).toBe(0);
  });

  test("starts at the primary archetype's initialHeadingDegrees, normalised into 0-360", () => {
    const withHeading = (degrees: number): EncounterConfig => ({
      ...ENCOUNTER_CONFIG,
      archetypes: {
        ...ENCOUNTER_CONFIG.archetypes,
        [PRIMARY.id]: { ...PRIMARY, initialHeadingDegrees: degrees },
      },
    });
    expect(initialHeadingSliderDegrees(withHeading(90))).toBe(90);
    expect(initialHeadingSliderDegrees(withHeading(-90))).toBe(270);
    expect(initialHeadingSliderDegrees(withHeading(450))).toBe(90);
  });
});

describe("poseAtAge on an accelerating bullet", () => {
  const motion = {
    kind: "accelerating",
    rangeTiles: 20,
    delaySeconds: 0.5,
    accelerationTilesPerSecondSquared: 4,
    finalSpeedTilesPerSecond: 8,
  } as const;
  const template = Object.values(ENCOUNTER_CONFIG.projectiles).find(
    (projectile) => projectile.type === "bullet",
  ) as BulletSpec;
  const projectile: BulletSpec = { ...template, speedTilesPerSecond: 4, motion };

  test.each([0.25, 1, 2])("matches the simulation distance at age %s", (age) => {
    const pose = poseAtAge(projectile, { x: 1, y: 2 }, Math.PI / 2, age)!;
    expect(pose.positionTiles.x).toBeCloseTo(1, 9);
    expect(pose.positionTiles.y).toBeCloseTo(2 + acceleratingDistanceAtAge(motion, 4, age), 9);
  });

  test("ends at the closed-form lifetime", () => {
    expect(poseAtAge(projectile, { x: 0, y: 0 }, 0, 3)).toBeNull();
  });
});

describe("poseAtAge on a path bullet", () => {
  const template = Object.values(ENCOUNTER_CONFIG.projectiles).find(
    (projectile) => projectile.type === "bullet",
  ) as BulletSpec;
  const legs = [{ seconds: 1 }, { seconds: 2, turnDegrees: 90, turnRateDegreesPerSecond: 45 }];
  const projectile: BulletSpec = { ...template, speedTilesPerSecond: 4, motion: { kind: "path", legs } };

  test.each([0.5, 1, 2.5])("matches the simulation pose at age %s", (age) => {
    const pose = poseAtAge(projectile, { x: 1, y: 2 }, 0.2, age)!;
    const expected = pathPoseAtAge(legs, 4, { x: 1, y: 2 }, 0.2, age);
    expect(pose).toEqual(expected);
  });

  test("starts straight, turns at the boundary and ends with the last leg", () => {
    expect(poseAtAge(projectile, { x: 0, y: 0 }, 0, 1)!.positionTiles).toEqual({ x: 4, y: 0 });
    expect(poseAtAge(projectile, { x: 0, y: 0 }, 0, 1.5)!.positionTiles.y).toBeGreaterThan(0);
    expect(poseAtAge(projectile, { x: 0, y: 0 }, 0, 3)).toBeNull();
  });
});

test.each([[0.5, 2], [1.5, 2], [1.75, 1]])("poseAtAge brings a boomerang back after it reverses: age %s is %s tiles out", (age, tiles) => {
  const template = Object.values(ENCOUNTER_CONFIG.projectiles).find((projectile) => projectile.type === "bullet") as BulletSpec;
  const motion = { kind: "boomerang", reversalAgeSeconds: 1, lifetimeSeconds: 2 } as const;
  const pose = poseAtAge({ ...template, speedTilesPerSecond: 4, motion }, { x: 1, y: 2 }, 0, age)!;
  expect(pose.positionTiles).toEqual({ x: 1 + tiles, y: 2 });
});

test("poseAtAge spins a spinning bullet from world angle 0 and leaves its path alone", () => {
  const mine = bulletOf(encounterConfigOf("kitsune-umi"), "umi-mine");
  const pose = poseAtAge(mine, { x: 1, y: 2 }, Math.PI / 2, 1)!;
  expect(pose.orientationRadians).toBeCloseTo((159 * Math.PI) / 180, 9);
  expect(pose.positionTiles.x).toBeCloseTo(1, 9);
  expect(pose.positionTiles.y).toBeCloseTo(2.5, 9);
});
