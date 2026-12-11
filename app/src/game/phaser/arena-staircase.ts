import type { ArenaShape } from "../models";

export type OctagonArenaShape = Extract<ArenaShape, { kind: "octagon" }>;

export type StaircaseRow = Readonly<{
  /** The tile row's y centre, in tiles from the arena centre. */
  rowCenterTiles: number;
  /** Half-width of the row, rounded outward to a whole tile. */
  halfWidthTiles: number;
}>;

/**
 * The octagon's half-width at one tile row, rounded outward (ceil) to a
 * whole tile so the stepped outline never cuts inside the true boundary
 * (plan V10 step 38.4). Zero once the row lies entirely outside the octagon,
 * which the top and bottom flats decide, not the corner sum.
 */
export function octagonRowHalfWidthTiles(
  rowCenterTiles: number,
  octagon: OctagonArenaShape,
): number {
  // The row's edge nearest the centre, where the octagon is widest.
  const innerEdgeTiles = Math.abs(rowCenterTiles) - 0.5;
  if (innerEdgeTiles >= octagon.flatHalfWidthTiles) return 0;
  return Math.ceil(
    Math.min(octagon.flatHalfWidthTiles, octagon.cornerSumTiles - innerEdgeTiles),
  );
}

/** A row's rectangle in pixels, around the arena centre (`centerX`, `centerY`). */
export function staircaseRowBoundsPixels(
  row: StaircaseRow,
  centerX: number,
  centerY: number,
  pixelsPerTile: number,
): { left: number; right: number; top: number; bottom: number } {
  const top = centerY + (row.rowCenterTiles - 0.5) * pixelsPerTile;
  return {
    left: centerX - row.halfWidthTiles * pixelsPerTile,
    right: centerX + row.halfWidthTiles * pixelsPerTile,
    top,
    bottom: top + pixelsPerTile,
  };
}

/**
 * Every tile row the octagon covers, centred on the arena's own centre row,
 * with its rounded-outward half-width - the pure derivation `drawGround`
 * strokes as the boundary staircase. Nothing is stored; this is recomputed
 * at draw time from the authored shape alone.
 */
export function octagonStaircaseRows(
  octagon: OctagonArenaShape,
): readonly StaircaseRow[] {
  const maxRow = Math.ceil(octagon.flatHalfWidthTiles);
  const rows: StaircaseRow[] = [];
  for (let row = -maxRow; row <= maxRow; row++) {
    const halfWidthTiles = octagonRowHalfWidthTiles(row, octagon);
    if (halfWidthTiles > 0) rows.push({ rowCenterTiles: row, halfWidthTiles });
  }
  return rows;
}
