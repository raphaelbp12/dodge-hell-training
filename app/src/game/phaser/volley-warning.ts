import type Phaser from "phaser";
import type { VolleyWarning } from "../simulation/volley-warnings";
import { pixelsPerTile, presentation } from "./presentation";

/** The marked spot, about the size of the ring of shots that appears there. */
export const SPOT_RADIUS_TILES = 0.5;
/** Where the closing ring starts; it reaches the spot as the volley fires. */
export const CLOSING_FROM_TILES = 1.75;

/**
 * Plan V59 DC-V59-29: each warned origin as a translucent red spot on the floor, more opaque as its volley
 * comes due, with a ring closing on it. The red is the bomb telegraph's, the game's colour for "this place
 * is about to be dangerous". Reduced motion keeps the spot and its opacity and drops the moving ring.
 */
export function drawVolleyWarnings(
  graphics: Phaser.GameObjects.Graphics,
  warnings: readonly VolleyWarning[],
  reducedMotion: boolean,
): void {
  const { color, lineWidthCssPixels } = presentation.lobTelegraph;
  for (const { positionTiles, progress } of warnings) {
    const x = positionTiles.x * pixelsPerTile;
    const y = positionTiles.y * pixelsPerTile;
    graphics.fillStyle(color, 0.1 + 0.3 * progress).fillCircle(x, y, SPOT_RADIUS_TILES * pixelsPerTile);
    graphics.lineStyle(lineWidthCssPixels, color).strokeCircle(x, y, SPOT_RADIUS_TILES * pixelsPerTile);
    if (reducedMotion) continue;
    const closingTiles = CLOSING_FROM_TILES + (SPOT_RADIUS_TILES - CLOSING_FROM_TILES) * progress;
    graphics.lineStyle(lineWidthCssPixels, color).strokeCircle(x, y, closingTiles * pixelsPerTile);
  }
}
