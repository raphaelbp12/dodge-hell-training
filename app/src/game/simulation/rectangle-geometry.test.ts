import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import {
  assertRectangle,
  constrainBodyToRectangle,
  convexBodyFitsRectangle,
} from "./rectangle-geometry";

const rectangle = {
  kind: "rectangle" as const,
  centerTiles: { x: 5, y: -2 },
  halfWidthTiles: 12,
  halfHeightTiles: 8,
};
const body: Vector2[] = [
  { x: 0.5, y: 0.5 },
  { x: -0.5, y: 0.5 },
  { x: -0.5, y: -0.5 },
  { x: 0.5, y: -0.5 },
];

test("assertRectangle requires finite positive half extents", () => {
  expect(() => assertRectangle(rectangle)).not.toThrow();
  for (const bad of [
    { ...rectangle, halfWidthTiles: 0 },
    { ...rectangle, halfWidthTiles: Number.NaN },
    { ...rectangle, halfHeightTiles: -1 },
    { ...rectangle, halfHeightTiles: Number.POSITIVE_INFINITY },
    { ...rectangle, centerTiles: { x: Number.NaN, y: 0 } },
  ])
    expect(() => assertRectangle(bad)).toThrow(RangeError);
});

test("convexBodyFitsRectangle checks all four walls with tolerance", () => {
  const inside: Vector2[] = [
    { x: 17, y: -10 },
    { x: 17, y: 6 },
    { x: -7, y: 6 },
    { x: -7, y: -10 },
  ];
  expect(convexBodyFitsRectangle(inside, rectangle)).toBe(true);
  expect(
    convexBodyFitsRectangle(
      [
        { x: 17.01, y: -10 },
        { x: 17.01, y: 6 },
        { x: -7, y: 6 },
        { x: -7, y: -10 },
      ],
      rectangle,
    ),
  ).toBe(false);
  expect(
    convexBodyFitsRectangle(
      [
        { x: 17, y: -10 },
        { x: 17, y: 6.01 },
        { x: -7, y: 6.01 },
        { x: -7, y: -10 },
      ],
      rectangle,
    ),
  ).toBe(false);
});

test("constrainBodyToRectangle keeps inside candidates and clamps every wall", () => {
  expect(constrainBodyToRectangle(body, { x: 3, y: 4 }, rectangle)).toEqual({ x: 3, y: 4 });
  const clamped = constrainBodyToRectangle(body, { x: 30, y: -30 }, rectangle);
  expect(clamped.x).toBeCloseTo(16.5);
  expect(clamped.y).toBeCloseTo(-9.5);
  expect(constrainBodyToRectangle(body, { x: -30, y: 30 }, rectangle)).toEqual({ x: -6.5, y: 5.5 });
});

test("constrainBodyToRectangle centres a body wider than the rectangle only by round-off between its two limits", () => {
  // Wider than the 2-tile rectangle by 16 epsilon, inside the 64-epsilon tolerance: the x limits cross
  // (12 eps > -4 eps), so the clamp takes their midpoint, 4 eps. Every value here is exact in binary.
  const eps = Number.EPSILON;
  const left = -(1 + 12 * eps);
  const right = 1 + 4 * eps;
  const barelyWide: Vector2[] = [
    { x: right, y: 0.5 },
    { x: left, y: 0.5 },
    { x: left, y: -0.5 },
    { x: right, y: -0.5 },
  ];
  const narrow = { kind: "rectangle" as const, centerTiles: { x: 0, y: 0 }, halfWidthTiles: 1, halfHeightTiles: 8 };
  expect(constrainBodyToRectangle(barelyWide, { x: 30, y: 3 }, narrow)).toEqual({ x: 4 * eps, y: 3 });
});

test("constrainBodyToRectangle rejects a body too large to fit", () => {
  const tooWide: Vector2[] = [
    { x: 12.5, y: 0.5 },
    { x: -12.5, y: 0.5 },
    { x: -12.5, y: -0.5 },
    { x: 12.5, y: -0.5 },
  ];
  expect(() => constrainBodyToRectangle(tooWide, { x: 5, y: -2 }, rectangle)).toThrow(/rectangle center/);
});
