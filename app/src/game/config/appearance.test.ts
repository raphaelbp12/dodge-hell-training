import { expect, test } from "vitest";
import { encounterConfigOf, projectileOf } from "./encounter";

const QUEEN = encounterConfigOf("killer-bee-queen");

const expected = {
  "red-stinger-small": { width: 7 / 9, height: 1 / 9 },
  "red-stinger-large-v1": { width: 8 / 9, height: 5 / 9 },
  "red-ball": { width: 8 / 9, height: 8 / 9 },
  "red-glaive-v1": { width: 8 / 9, height: 8 / 9 },
  "hive-spiral-shot-v1": { width: 49 / 36, height: 28 / 36 },
  "bee-shot": { width: 8 / 9, height: 6 / 9 },
} as const;

test.each(Object.entries(expected))(
  "%s derives its visual size from the pixel grid",
  (id, size) => {
    const projectile = projectileOf(QUEEN, id);
    expect(projectile.appearance).not.toBeNull();
    expect(projectile.appearance!.visualWidthTiles).toBeCloseTo(size.width, 12);
    expect(projectile.appearance!.visualHeightTiles).toBeCloseTo(size.height, 12);
  },
);

test("the three hive colours share the same 49 x 28 grid with different palettes", () => {
  const spiral = projectileOf(QUEEN, "hive-spiral-shot-v1").appearance!;
  const range = projectileOf(QUEEN, "hive-range-shot-v1").appearance!;
  const shot = projectileOf(QUEEN, "hive-shot-v1").appearance!;
  const shape = (pixels: readonly (readonly (string | null)[])[]) =>
    pixels.map((row) => row.map((colour) => colour !== null));
  expect(shape(spiral.pixels)).toEqual(shape(range.pixels));
  expect(shape(range.pixels)).toEqual(shape(shot.pixels));
  expect(spiral.palette).not.toEqual(range.palette);
  expect(range.palette).not.toEqual(shot.palette);
});

test("bombs keep a visual-only octagon body and a five-frame explosion", () => {
  const bomb = projectileOf(QUEEN, "red-bomb-v1");
  expect(bomb.appearance).not.toBeNull();
  expect(bomb.appearance!.bomb).toBeDefined();
  expect(bomb.appearance!.bomb!.frameOuterPixels).toEqual([4, 5, 7, 9, 13]);
  expect(bomb.appearance!.bomb!.borderPixels).toBe(1);
  expect(bomb.appearance!.bomb!.bodyColor).toBe("#FF0000");
  expect(bomb.verticesTiles).toHaveLength(8);
  expect(bomb.type).toBe("bomb");
});

test("the Crystal Worm shard keeps its authored body and has no appearance", () => {
  const worm = projectileOf(QUEEN, "crystal-worm-child-shard");
  expect(worm.appearance).toBeNull();
  expect(worm.verticesTiles).toHaveLength(6);
});
