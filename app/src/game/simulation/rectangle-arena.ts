import type { ArenaShape, Vector2 } from "../models";

type RectangleArena = Extract<ArenaShape, { kind: "rectangle" }>;

const roundoffBudget = 64 * Number.EPSILON;

function validateRectangle(rectangle: RectangleArena): void {
  if (!Number.isFinite(rectangle.centerTiles.x) || !Number.isFinite(rectangle.centerTiles.y))
    throw new RangeError("Geometry coordinates and displacements must be finite");
  if (!Number.isFinite(rectangle.halfWidthTiles) || rectangle.halfWidthTiles <= 0)
    throw new RangeError("Rectangle half-width must be positive finite tiles");
  if (!Number.isFinite(rectangle.halfHeightTiles) || rectangle.halfHeightTiles <= 0)
    throw new RangeError("Rectangle half-height must be positive finite tiles");
}

export function rectangleInradiusTiles(rectangle: RectangleArena): number {
  validateRectangle(rectangle);
  return Math.min(rectangle.halfWidthTiles, rectangle.halfHeightTiles);
}

export function convexBodyFitsRectangle(
  worldVerticesTiles: readonly Vector2[],
  rectangle: RectangleArena,
): boolean {
  validateRectangle(rectangle);
  const toleranceTiles =
    roundoffBudget *
    Math.max(
      1,
      Math.abs(rectangle.centerTiles.x),
      Math.abs(rectangle.centerTiles.y),
      ...worldVerticesTiles.flatMap((vertex) => [Math.abs(vertex.x), Math.abs(vertex.y)]),
    );
  return worldVerticesTiles.every(
    (vertex) =>
      Math.abs(vertex.x - rectangle.centerTiles.x) <= rectangle.halfWidthTiles + toleranceTiles &&
      Math.abs(vertex.y - rectangle.centerTiles.y) <= rectangle.halfHeightTiles + toleranceTiles,
  );
}

export function constrainBodyToRectangle(
  orientedLocalVerticesTiles: readonly Vector2[],
  candidatePositionTiles: Vector2,
  rectangle: RectangleArena,
): Vector2 {
  validateRectangle(rectangle);
  if (
    !convexBodyFitsRectangle(orientedLocalVerticesTiles, {
      ...rectangle,
      centerTiles: { x: 0, y: 0 },
    })
  )
    throw new RangeError("Body must fit at the rectangle center before travel");
  const offsetX = candidatePositionTiles.x - rectangle.centerTiles.x;
  const offsetY = candidatePositionTiles.y - rectangle.centerTiles.y;
  const halfExtentX = Math.max(...orientedLocalVerticesTiles.map((vertex) => Math.abs(vertex.x)));
  const halfExtentY = Math.max(...orientedLocalVerticesTiles.map((vertex) => Math.abs(vertex.y)));
  const limitX = Math.max(0, rectangle.halfWidthTiles - halfExtentX);
  const limitY = Math.max(0, rectangle.halfHeightTiles - halfExtentY);
  const toleranceTiles =
    roundoffBudget *
    Math.max(
      1,
      Math.abs(rectangle.centerTiles.x),
      Math.abs(rectangle.centerTiles.y),
      Math.abs(offsetX),
      Math.abs(offsetY),
      ...orientedLocalVerticesTiles.flatMap((vertex) => [Math.abs(vertex.x), Math.abs(vertex.y)]),
    );
  if (Math.abs(offsetX) <= limitX + toleranceTiles && Math.abs(offsetY) <= limitY + toleranceTiles)
    return candidatePositionTiles;
  return {
    x: rectangle.centerTiles.x + Math.max(-limitX, Math.min(limitX, offsetX)),
    y: rectangle.centerTiles.y + Math.max(-limitY, Math.min(limitY, offsetY)),
  };
}
