import { squareCornersTiles, type ArenaShape } from "../models";
import { octagonStaircaseRows, type OctagonArenaShape } from "./arena-staircase";

/** Half the width of the square that holds the whole arena, in tiles. */
export function arenaExtentTiles(shape: ArenaShape): number {
  if (shape.kind === "circle") return shape.radiusTiles;
  if (shape.kind === "square") return shape.halfWidthTiles + 0.5;
  if (shape.kind === "rectangle")
    return Math.max(shape.halfWidthTiles, shape.halfHeightTiles) + 0.5;
  return Math.max(
    ...octagonStaircaseRows(shape).map((row) =>
      Math.max(row.halfWidthTiles, Math.abs(row.rowCenterTiles) + 0.5),
    ),
  );
}

/** The stepped octagon boundary as an SVG path, in tiles from the centre. */
export function octagonBoundaryPath(shape: OctagonArenaShape): string {
  const rows = octagonStaircaseRows(shape);
  const right = rows.flatMap((row) => [
    [row.halfWidthTiles, row.rowCenterTiles - 0.5],
    [row.halfWidthTiles, row.rowCenterTiles + 0.5],
  ]);
  const left = [...rows].reverse().flatMap((row) => [
    [-row.halfWidthTiles, row.rowCenterTiles + 0.5],
    [-row.halfWidthTiles, row.rowCenterTiles - 0.5],
  ]);
  return `M${[...right, ...left].map(([x, y]) => `${x} ${y}`).join("L")}Z`;
}

/** A square arena's boundary as an SVG path: the plain square, in tiles from the arena centre (the plate's group is already translated to it). */
export function squareBoundaryPath(
  shape: Extract<ArenaShape, { kind: "square" }>,
): string {
  const half = shape.halfWidthTiles;
  const corners = squareCornersTiles({
    ...shape,
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: half,
  });
  return `M${corners.map(({ x, y }) => `${x} ${y}`).join("L")}Z`;
}
