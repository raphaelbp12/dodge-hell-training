import { expect, test } from "vitest";
import type { Arena, ArenaShape, Vector2 } from "../models";
import {
  arenaInradiusTiles,
  constrainBodyToArena,
  convexBodyFitsArenaShape,
  transformBodyVertices,
} from "./geometry";
import {
  constrainBodyToRectangle,
  convexBodyFitsRectangle,
  rectangleInradiusTiles,
} from "./rectangle-arena";

const square: readonly Vector2[] = [
  { x: -0.5, y: -0.5 },
  { x: 0.5, y: -0.5 },
  { x: 0.5, y: 0.5 },
  { x: -0.5, y: 0.5 },
];
const toArena = (shape: ArenaShape): Arena => ({ shape, hazards: [] });
const rectangleShape = {
  kind: "rectangle" as const,
  centerTiles: { x: 0, y: 0 },
  halfWidthTiles: 10,
  halfHeightTiles: 11,
};

test("rectangle: inradius is the smaller half extent", () => {
  expect(arenaInradiusTiles(rectangleShape)).toBe(10);
  expect(
    arenaInradiusTiles({ ...rectangleShape, halfWidthTiles: 15, halfHeightTiles: 8 }),
  ).toBe(8);
});

test("rectangle: convexBodyFitsArenaShape checks every vertex against both half extents", () => {
  const at = (x: number, y: number, shape = rectangleShape) =>
    convexBodyFitsArenaShape(transformBodyVertices(square, { x, y }), shape);
  expect(convexBodyFitsArenaShape(square, rectangleShape)).toBe(true);
  expect(at(8.5, 9.5)).toBe(true);
  expect(at(9.5, 0)).toBe(true);
  expect(at(9.6, 0)).toBe(false);
  expect(at(0, 10.5)).toBe(true);
  expect(at(0, 10.6)).toBe(false);
  // The 10-tile width wall rejects a point well inside the 11-tile height.
  expect(at(9.6, 10)).toBe(false);
  const translated = { ...rectangleShape, centerTiles: { x: 20, y: -5 } };
  expect(at(29.5, 5.5, translated)).toBe(true);
  expect(at(30.6, 5.5, translated)).toBe(false);
});

test("rectangle: constrainBodyToArena clamps each axis independently using local extents", () => {
  const arenaShape = { kind: "rectangle" as const, centerTiles: { x: 0, y: 0 }, halfWidthTiles: 10, halfHeightTiles: 11 };
  const body: Vector2[] = [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 3 },
    { x: 0, y: 3 },
  ];
  expect(constrainBodyToArena(body, { x: 30, y: 2 }, toArena(arenaShape))).toEqual({ x: 8, y: 2 });
  expect(constrainBodyToArena(body, { x: -30, y: -2 }, toArena(arenaShape))).toEqual({ x: -8, y: -2 });
  expect(constrainBodyToArena(body, { x: 1, y: 30 }, toArena(arenaShape))).toEqual({ x: 1, y: 8 });
  expect(constrainBodyToArena(body, { x: -1, y: -30 }, toArena(arenaShape))).toEqual({ x: -1, y: -8 });
  expect(constrainBodyToArena(body, { x: 30, y: 30 }, toArena(arenaShape))).toEqual({ x: 8, y: 8 });
  const interior = { x: -4, y: 5 };
  expect(constrainBodyToArena(body, interior, toArena(arenaShape))).toBe(interior);
});

test("rectangle: constrainBodyToArena preserves the unclamped axis and handles translated arenas", () => {
  const arenaShape = { kind: "rectangle" as const, centerTiles: { x: 20, y: -5 }, halfWidthTiles: 10, halfHeightTiles: 11 };
  expect(constrainBodyToArena(square, { x: 100, y: -2 }, toArena(arenaShape))).toEqual({ x: 29.5, y: -2 });
  expect(constrainBodyToArena(square, { x: 20, y: -100 }, toArena(arenaShape))).toEqual({ x: 20, y: -15.5 });
  const constrained = constrainBodyToArena(square, { x: 100, y: 100 }, toArena(arenaShape));
  expect(constrained).toEqual({ x: 29.5, y: 5.5 });
  expect(convexBodyFitsArenaShape(transformBodyVertices(square, constrained), arenaShape)).toBe(true);
});

test("rectangle: constrainBodyToArena throws when the body cannot fit at the center", () => {
  expect(() => constrainBodyToArena(square, { x: 1, y: 0 }, toArena(rectangleShape))).not.toThrow();
  const tooWide = [
    { x: -11, y: -0.5 },
    { x: 11, y: -0.5 },
    { x: 11, y: 0.5 },
    { x: -11, y: 0.5 },
  ];
  const tooTall = [
    { x: -0.5, y: -12 },
    { x: 0.5, y: -12 },
    { x: 0.5, y: 12 },
    { x: -0.5, y: 12 },
  ];
  expect(() => constrainBodyToArena(tooWide, { x: 0, y: 0 }, toArena(rectangleShape))).toThrow(RangeError);
  expect(() => constrainBodyToArena(tooTall, { x: 0, y: 0 }, toArena(rectangleShape))).toThrow(RangeError);
  expect(() =>
    arenaInradiusTiles({ kind: "rectangle", centerTiles: { x: 0, y: 0 }, halfWidthTiles: 0, halfHeightTiles: 11 }),
  ).toThrow(RangeError);
  expect(() =>
    arenaInradiusTiles({ kind: "rectangle", centerTiles: { x: 0, y: 0 }, halfWidthTiles: 10, halfHeightTiles: -1 }),
  ).toThrow(RangeError);
});

test("rectangle-arena: rejects non-finite centers and extents", () => {
  const base = { kind: "rectangle" as const, centerTiles: { x: 0, y: 0 }, halfWidthTiles: 10, halfHeightTiles: 11 };
  for (const bad of [
    { ...base, centerTiles: { x: Number.NaN, y: 0 } },
    { ...base, centerTiles: { x: 0, y: Number.POSITIVE_INFINITY } },
    { ...base, halfWidthTiles: Number.NaN },
    { ...base, halfWidthTiles: Number.POSITIVE_INFINITY },
    { ...base, halfHeightTiles: Number.NaN },
    { ...base, halfHeightTiles: Number.POSITIVE_INFINITY },
  ]) {
    expect(() => rectangleInradiusTiles(bad)).toThrow(RangeError);
    expect(() => convexBodyFitsRectangle(square, bad)).toThrow(RangeError);
    expect(() => constrainBodyToRectangle(square, { x: 0, y: 0 }, bad)).toThrow(RangeError);
  }
});

test("rectangle-arena: direct helpers handle interior, clamping and the boundary tolerance", () => {
  const interior = { x: 9.5, y: 10.5 };
  expect(constrainBodyToRectangle(square, interior, rectangleShape)).toBe(interior);
  const atLimit = { x: 9.500000000000002, y: 10.500000000000002 };
  expect(constrainBodyToRectangle(square, atLimit, rectangleShape)).toBe(atLimit);
  expect(constrainBodyToRectangle(square, { x: -9.75, y: 10.25 }, rectangleShape)).toEqual({
    x: -9.5,
    y: 10.25,
  });
  expect(constrainBodyToRectangle(square, { x: 9.75, y: -10.25 }, rectangleShape)).toEqual({
    x: 9.5,
    y: -10.25,
  });
  expect(
    convexBodyFitsRectangle(
      transformBodyVertices(square, { x: 9.5, y: -10.5 }),
      rectangleShape,
    ),
  ).toBe(true);
});
