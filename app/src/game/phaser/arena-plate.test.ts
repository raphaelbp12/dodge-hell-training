import { expect, test } from "vitest";
import { arenaExtentTiles, octagonBoundaryPath, squareBoundaryPath } from "./arena-plate";

const octagon = {
  kind: "octagon",
  centerTiles: { x: 0, y: 0 },
  flatHalfWidthTiles: 9.5,
  cornerSumTiles: 14.25,
} as const;

test("a circle's extent is its radius", () => {
  expect(
    arenaExtentTiles({ kind: "circle", centerTiles: { x: 0, y: 0 }, radiusTiles: 19.2 }),
  ).toBe(19.2);
});

test("an octagon's extent covers its corners and its path is closed", () => {
  expect(arenaExtentTiles(octagon)).toBe(10);
  const path = octagonBoundaryPath(octagon);
  expect(path.startsWith("M")).toBe(true);
  expect(path.endsWith("Z")).toBe(true);
});

test("a rectangle's extent covers its longer side plus the half-tile pad", () => {
  expect(
    arenaExtentTiles({
      kind: "rectangle",
      centerTiles: { x: 0, y: 0 },
      halfWidthTiles: 10,
      halfHeightTiles: 11,
    }),
  ).toBe(11.5);
});

test("a square's path is the plain 24 x 24 tile square with no extra rows", () => {
  const path = squareBoundaryPath({
    kind: "square",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12,
  });
  expect(path).toBe("M-12 -12L12 -12L12 12L-12 12Z");
});
