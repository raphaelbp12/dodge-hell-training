import type { ArenaShape, Vector2 } from "../models";
import {
  assertFiniteVector,
  coordinateTolerance,
  numericalRoundoffBudget,
  offsetBetween,
  originTiles,
  validatedAxes,
} from "./geometry-primitives";

export type RectangleArena = Extract<ArenaShape, { kind: "rectangle" }>;

export function assertRectangle(rectangle: RectangleArena): void {
  assertFiniteVector(rectangle.centerTiles);
  if (
    !Number.isFinite(rectangle.halfWidthTiles) ||
    rectangle.halfWidthTiles <= 0
  ) {
    throw new RangeError("Rectangle half-width must be positive finite tiles");
  }
  if (
    !Number.isFinite(rectangle.halfHeightTiles) ||
    rectangle.halfHeightTiles <= 0
  ) {
    throw new RangeError("Rectangle half-height must be positive finite tiles");
  }
}

export function convexBodyFitsRectangle(
  worldVerticesTiles: readonly Vector2[],
  rectangle: RectangleArena,
): boolean {
  validatedAxes(worldVerticesTiles);
  assertRectangle(rectangle);
  const toleranceTiles = Math.max(
    coordinateTolerance([...worldVerticesTiles, rectangle.centerTiles]),
    numericalRoundoffBudget *
      Math.max(rectangle.halfWidthTiles, rectangle.halfHeightTiles),
  );
  return worldVerticesTiles.every(
    (vertex) =>
      Math.abs(vertex.x - rectangle.centerTiles.x) <=
        rectangle.halfWidthTiles + toleranceTiles &&
      Math.abs(vertex.y - rectangle.centerTiles.y) <=
        rectangle.halfHeightTiles + toleranceTiles,
  );
}

export function constrainBodyToRectangle(
  orientedLocalVerticesTiles: readonly Vector2[],
  candidatePositionTiles: Vector2,
  rectangle: RectangleArena,
): Vector2 {
  assertRectangle(rectangle);
  assertFiniteVector(candidatePositionTiles);
  if (
    !convexBodyFitsRectangle(orientedLocalVerticesTiles, {
      ...rectangle,
      centerTiles: originTiles,
    })
  ) {
    throw new RangeError(
      "Body must fit at the rectangle center before travel",
    );
  }
  let minimumLocalX = Infinity;
  let maximumLocalX = -Infinity;
  let minimumLocalY = Infinity;
  let maximumLocalY = -Infinity;
  for (const vertex of orientedLocalVerticesTiles) {
    minimumLocalX = Math.min(minimumLocalX, vertex.x);
    maximumLocalX = Math.max(maximumLocalX, vertex.x);
    minimumLocalY = Math.min(minimumLocalY, vertex.y);
    maximumLocalY = Math.max(maximumLocalY, vertex.y);
  }
  const offsetTiles = offsetBetween(rectangle.centerTiles, candidatePositionTiles);
  const minimumOffsetX = -rectangle.halfWidthTiles - minimumLocalX;
  const maximumOffsetX = rectangle.halfWidthTiles - maximumLocalX;
  const minimumOffsetY = -rectangle.halfHeightTiles - minimumLocalY;
  const maximumOffsetY = rectangle.halfHeightTiles - maximumLocalY;
  if (
    offsetTiles.x >= minimumOffsetX &&
    offsetTiles.x <= maximumOffsetX &&
    offsetTiles.y >= minimumOffsetY &&
    offsetTiles.y <= maximumOffsetY
  )
    return candidatePositionTiles;
  const clampOffset = (
    value: number,
    minimum: number,
    maximum: number,
  ): number =>
    minimum > maximum
      ? (minimum + maximum) / 2
      : Math.min(maximum, Math.max(minimum, value));
  return {
    x:
      rectangle.centerTiles.x +
      clampOffset(offsetTiles.x, minimumOffsetX, maximumOffsetX),
    y:
      rectangle.centerTiles.y +
      clampOffset(offsetTiles.y, minimumOffsetY, maximumOffsetY),
  };
}
