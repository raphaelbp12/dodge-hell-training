import { expect, test } from "vitest";
import { bulletOf, encounterConfigOf } from "../config/encounter";
import { advanceShard, createShard, spinOrientationAtAge } from "./projectiles";

// MV Flame Scythe: <Rotation>240</Rotation> (in milliseconds a radian): 239 degrees a second clockwise, drawing only.
test("the scythe spins at 239 degrees a second whatever its heading while it slows, and its path does not change", () => {
  const umi = encounterConfigOf("kitsune-umi");
  const scythe = bulletOf(umi, "umi-scythe");
  expect(scythe.motion).toMatchObject({ kind: "accelerating", spinDegreesPerSecond: 239 });
  const context = { config: umi, collisionBoundingRadiusTiles: 2 };
  const away = { x: 50, y: 50 };
  const radiansPerSecond = (239 * Math.PI) / 180;
  if (scythe.motion.kind !== "accelerating") throw new Error("the scythe accelerates");
  const { spinDegreesPerSecond: _spin, ...still } = scythe.motion;
  const plain = createShard({ ...scythe, motion: still }, 1, { x: 0, y: 0 }, 0.7);
  const spinning = createShard(scythe, 1, { x: 0, y: 0 }, 0.7);
  expect(spinning.orientationRadians).toBe(0);
  for (let step = 1; step <= 60; step++) {
    advanceShard(context, spinning, 1 / 60, away, away);
    advanceShard(context, plain, 1 / 60, away, away);
    expect(spinning.orientationRadians).toBeCloseTo(radiansPerSecond * (step / 60), 9);
    expect(spinning.positionTiles).toEqual(plain.positionTiles);
  }
  expect(spinOrientationAtAge({ kind: "accelerating", rangeTiles: 1, delaySeconds: 0, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 2 }, 3)).toBeUndefined();
});
