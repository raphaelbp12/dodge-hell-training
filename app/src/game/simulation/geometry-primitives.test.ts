import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import {
  assertFiniteVector,
  coordinateTolerance,
  offsetBetween,
  validatedAxes,
} from "./geometry-primitives";

const square: Vector2[] = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];
const collinear: Vector2[] = [
  { x: -1, y: 0 },
  { x: 0, y: 0 },
  { x: 1, y: 0 },
];

test("offsetBetween subtracts points", () => {
  expect(offsetBetween({ x: 1, y: 2 }, { x: 4, y: -1 })).toEqual({ x: 3, y: -3 });
});

test("coordinateTolerance follows the larger absolute coordinate", () => {
  expect(coordinateTolerance([{ x: 3, y: -4 }])).toBeCloseTo(64 * Number.EPSILON * 4, 12);
  expect(coordinateTolerance([{ x: 0, y: 0 }])).toBe(0);
});

test("assertFiniteVector rejects non-finite coordinates", () => {
  expect(() => assertFiniteVector({ x: 1, y: 2 })).not.toThrow();
  expect(() => assertFiniteVector({ x: Number.NaN, y: 0 })).toThrow(RangeError);
  expect(() => assertFiniteVector({ x: 0, y: Number.POSITIVE_INFINITY })).toThrow(RangeError);
});

test("validatedAxes returns unit edge normals for a convex ordered body", () => {
  const axes = validatedAxes(square);
  expect(axes).toHaveLength(4);
  for (const axis of axes) expect(Math.hypot(axis.x, axis.y)).toBeCloseTo(1, 12);
  expect(axes[0].x).toBeCloseTo(0, 12);
  expect(axes[0].y).toBeCloseTo(1, 12);
  expect(axes[1].x).toBeCloseTo(-1, 12);
  expect(axes[1].y).toBeCloseTo(0, 12);
});

test("validatedAxes rejects invalid vertex counts and coordinates", () => {
  expect(() => validatedAxes(square.slice(0, 2))).toThrow(/3 to 8/);
  expect(() => validatedAxes([...square, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 }])).toThrow(/3 to 8/);
  expect(() => validatedAxes([{ x: Number.NaN, y: 0 }, ...square.slice(1)])).toThrow(RangeError);
});

test("validatedAxes rejects degenerate edges, collinear corners and unordered winding", () => {
  expect(() => validatedAxes([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 }])).toThrow(/edges/);
  expect(() => validatedAxes(collinear)).toThrow(/corners/);
  expect(() => validatedAxes([square[0], square[1], square[3], square[2]])).toThrow(/ordered convex boundary/);
});
