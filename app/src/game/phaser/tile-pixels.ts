import Phaser from "phaser";
import type { Vector2 } from "../models";
import { pixelsPerTile } from "./presentation";

/** Tile-space points as Phaser vectors in world pixels, for `fillPoints`/`strokePoints`. */
export function tilesToPixelPoints(
  points: readonly Vector2[],
): Phaser.Math.Vector2[] {
  return points.map(
    (point) =>
      new Phaser.Math.Vector2(point.x * pixelsPerTile, point.y * pixelsPerTile),
  );
}
