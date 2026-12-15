import type { Vector2 } from "../models";

export const minimumBodyVertexCount = 3;
export const maximumBodyVertexCount = 8;
export const numericalRoundoffBudget = 64 * Number.EPSILON;
export const originTiles = { x: 0, y: 0 };

export function assertFiniteVector(vector: Vector2): void {
  if (!Number.isFinite(vector.x) || !Number.isFinite(vector.y)) {
    throw new RangeError(
      "Geometry coordinates and displacements must be finite",
    );
  }
}

export function coordinateTolerance(verticesTiles: readonly Vector2[]): number {
  return (
    numericalRoundoffBudget *
    Math.max(
      ...verticesTiles.map((vertex) =>
        Math.max(Math.abs(vertex.x), Math.abs(vertex.y)),
      ),
    )
  );
}

export function validatedAxes(verticesTiles: readonly Vector2[]): Vector2[] {
  if (
    verticesTiles.length < minimumBodyVertexCount ||
    verticesTiles.length > maximumBodyVertexCount
  ) {
    throw new RangeError("Convex bodies require 3 to 8 ordered vertices");
  }
  verticesTiles.forEach(assertFiniteVector);
  const toleranceTiles = coordinateTolerance(verticesTiles);
  let winding = 0;
  return verticesTiles.map((start, index) => {
    const endIndex = (index + 1) % verticesTiles.length;
    const end = verticesTiles[endIndex];
    const horizontal = end.x - start.x;
    const vertical = end.y - start.y;
    const lengthTiles = Math.hypot(horizontal, vertical);
    if (!Number.isFinite(lengthTiles) || lengthTiles <= toleranceTiles) {
      throw new RangeError(
        "Convex bodies require distinct, representable edges",
      );
    }
    const axis = { x: -vertical / lengthTiles, y: horizontal / lengthTiles };
    verticesTiles.forEach((vertex, vertexIndex) => {
      if (vertexIndex === index || vertexIndex === endIndex) return;
      const distanceTiles =
        (vertex.x - start.x) * axis.x + (vertex.y - start.y) * axis.y;
      if (
        !Number.isFinite(distanceTiles) ||
        Math.abs(distanceTiles) <= toleranceTiles
      ) {
        throw new RangeError(
          "Convex bodies must have nondegenerate, noncollinear corners",
        );
      }
      const side = Math.sign(distanceTiles);
      if (winding !== 0 && side !== winding) {
        throw new RangeError(
          "Body vertices must form an ordered convex boundary",
        );
      }
      winding = side;
    });
    return axis;
  });
}

/** The vector from `from` to `to`. */
export function offsetBetween(from: Vector2, to: Vector2): Vector2 {
  return { x: to.x - from.x, y: to.y - from.y };
}
