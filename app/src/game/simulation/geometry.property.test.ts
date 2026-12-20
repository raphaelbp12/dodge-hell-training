import fc from "fast-check";
import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import { propertyParameters } from "../../test/property";
import { sweptConvexOverlap, transformBodyVertices } from "./geometry";

/**
 * Margin for the separation property: bounding boxes this far apart are
 * clearly separated, so the geometry's own roundoff tolerance (64 machine
 * epsilons) can never turn the result into an overlap.
 */
const SEPARATION_MARGIN_TILES = 1e-6;

const coordinate = fc.double({ min: -4, max: 4, noNaN: true });
const vector = fc.record({ x: coordinate, y: coordinate });
const motion = fc.record({
  x: fc.double({ min: -3, max: 3, noNaN: true }),
  y: fc.double({ min: -3, max: 3, noNaN: true }),
});
const angle = fc.double({ min: 0, max: 2 * Math.PI, noNaN: true });
const halfSide = fc.double({ min: 0.1, max: 1.5, noNaN: true });
const body = fc
  .record({ w: halfSide, h: halfSide, position: vector, angle })
  .map(({ w, h, position, angle: turn }) =>
    transformBodyVertices(
      [
        { x: -w, y: -h },
        { x: w, y: -h },
        { x: w, y: h },
        { x: -w, y: h },
      ],
      position,
      turn,
    ),
  );
const scenario = fc.record({ first: body, second: body, firstMotion: motion, secondMotion: motion });

const shifted = (vertices: readonly Vector2[], by: Vector2) =>
  vertices.map((vertex) => ({ x: vertex.x + by.x, y: vertex.y + by.y }));

test("swapping the bodies and their motions leaves the result unchanged", () => {
  fc.assert(
    fc.property(scenario, ({ first, second, firstMotion, secondMotion }) => {
      expect(sweptConvexOverlap(second, secondMotion, first, firstMotion)).toBe(
        sweptConvexOverlap(first, firstMotion, second, secondMotion),
      );
    }),
    propertyParameters(),
  );
});

test("translating both bodies by the same vector leaves the result unchanged", () => {
  fc.assert(
    fc.property(scenario, vector, ({ first, second, firstMotion, secondMotion }, shift) => {
      expect(
        sweptConvexOverlap(shifted(first, shift), firstMotion, shifted(second, shift), secondMotion),
      ).toBe(sweptConvexOverlap(first, firstMotion, second, secondMotion));
    }),
    propertyParameters(),
  );
});

function sweptBounds(vertices: readonly Vector2[], displacement: Vector2) {
  const xs = vertices.flatMap((vertex) => [vertex.x, vertex.x + displacement.x]);
  const ys = vertices.flatMap((vertex) => [vertex.y, vertex.y + displacement.y]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

test("bodies whose swept bounding boxes stay separated never overlap", () => {
  fc.assert(
    fc.property(scenario, ({ first, second, firstMotion, secondMotion }) => {
      const a = sweptBounds(first, firstMotion);
      const b = sweptBounds(second, secondMotion);
      fc.pre(
        a.maxX + SEPARATION_MARGIN_TILES < b.minX ||
          b.maxX + SEPARATION_MARGIN_TILES < a.minX ||
          a.maxY + SEPARATION_MARGIN_TILES < b.minY ||
          b.maxY + SEPARATION_MARGIN_TILES < a.minY,
      );
      expect(sweptConvexOverlap(first, firstMotion, second, secondMotion)).toBe(false);
    }),
    propertyParameters({ maxSkipsPerRun: 2000 }),
  );
});
