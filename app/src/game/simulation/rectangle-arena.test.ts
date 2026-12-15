import { expect, test } from "vitest";
import type { Arena, Vector2 } from "../models";
import {
  arenaInradiusTiles,
  constrainBodyToArena,
  convexBodyFitsArenaShape,
} from "./geometry";

const arena: Arena = {
  shape: {
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12,
    halfHeightTiles: 8,
  },
  hazards: [],
};
const body: Vector2[] = [
  { x: 0.5, y: 0.5 },
  { x: -0.5, y: 0.5 },
  { x: -0.5, y: -0.5 },
  { x: 0.5, y: -0.5 },
];

test.each([
  [{ x: 30, y: 0 }, { x: 11.5, y: 0 }],
  [{ x: -30, y: 0 }, { x: -11.5, y: 0 }],
  [{ x: 0, y: 30 }, { x: 0, y: 7.5 }],
  [{ x: 0, y: -30 }, { x: 0, y: -7.5 }],
  [{ x: 30, y: 30 }, { x: 11.5, y: 7.5 }],
  [{ x: 3, y: 4 }, { x: 3, y: 4 }],
])("a body pushed to %j is held inside the rectangle at %j", (from, held) => {
  const out = constrainBodyToArena(body, from, arena);
  expect(out.x).toBeCloseTo(held.x);
  expect(out.y).toBeCloseTo(held.y);
});

test("a body is clamped relative to an off-centre rectangle", () => {
  const offCentre: Arena = {
    shape: {
      kind: "rectangle",
      centerTiles: { x: 5, y: -2 },
      halfWidthTiles: 12,
      halfHeightTiles: 8,
    },
    hazards: [],
  };
  const out = constrainBodyToArena(body, { x: 30, y: 30 }, offCentre);
  expect(out.x).toBeCloseTo(16.5);
  expect(out.y).toBeCloseTo(5.5);
});

test("the inradius of a rectangle is its smaller half-dimension", () => {
  expect(arenaInradiusTiles(arena.shape)).toBe(8);
  expect(
    arenaInradiusTiles({
      kind: "rectangle",
      centerTiles: { x: 0, y: 0 },
      halfWidthTiles: 5,
      halfHeightTiles: 9,
    }),
  ).toBe(5);
});

test("rectangle containment checks every vertex against all four walls", () => {
  const shape = {
    kind: "rectangle" as const,
    centerTiles: { x: 5, y: -2 },
    halfWidthTiles: 12,
    halfHeightTiles: 8,
  };
  const inside: Vector2[] = [
    { x: 17, y: -10 },
    { x: 17, y: 6 },
    { x: -7, y: 6 },
    { x: -7, y: -10 },
  ];
  expect(convexBodyFitsArenaShape(inside, shape)).toBe(true);
  expect(
    convexBodyFitsArenaShape(
      [
        { x: 17.01, y: -10 },
        { x: 17.01, y: 6 },
        { x: -7, y: 6 },
        { x: -7, y: -10 },
      ],
      shape,
    ),
  ).toBe(false);
  expect(
    convexBodyFitsArenaShape(
      [
        { x: 17, y: -10 },
        { x: 17, y: 6 },
        { x: -7, y: 6 },
        { x: -7, y: -10.01 },
      ],
      shape,
    ),
  ).toBe(false);
});

test("constraining to a rectangle throws when the body cannot fit at its centre", () => {
  const tooWide: Vector2[] = [
    { x: 12.5, y: 0.5 },
    { x: -12.5, y: 0.5 },
    { x: -12.5, y: -0.5 },
    { x: 12.5, y: -0.5 },
  ];
  expect(() => constrainBodyToArena(tooWide, { x: 0, y: 0 }, arena)).toThrow(
    RangeError,
  );
});
