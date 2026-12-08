import { expect, test } from "vitest";
import { validateArenaMap } from "../config/data";
import type { Arena, Vector2 } from "../models";
import { arenaInradiusTiles, constrainBodyToArena } from "./geometry";

const arena: Arena = {
  shape: { kind: "square", centerTiles: { x: 0, y: 0 }, halfWidthTiles: 12 },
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
  [{ x: 0, y: 30 }, { x: 0, y: 11.5 }],
  [{ x: 0, y: -30 }, { x: 0, y: -11.5 }],
  [{ x: 30, y: 30 }, { x: 11.5, y: 11.5 }],
])("a body pushed to %j is held inside at %j", (from, held) => {
  const out = constrainBodyToArena(body, from, arena);
  expect(out.x).toBeCloseTo(held.x);
  expect(out.y).toBeCloseTo(held.y);
});

test("the inradius of a square is its half-width", () => {
  expect(arenaInradiusTiles(arena.shape)).toBe(12);
});

test.each([0, -1, Infinity, NaN])("validator rejects half-width %s", (half) => {
  const raw = (h: number) => ({
    arenas: {
      a: { kind: "square", centerTiles: { x: 0, y: 0 }, halfWidthTiles: h, hazards: [] },
    },
  });
  expect(() => validateArenaMap(raw(half))).toThrow(/halfWidthTiles/);
  expect(validateArenaMap(raw(12)).a.shape).toMatchObject({ kind: "square" });
});
