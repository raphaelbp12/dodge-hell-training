import { weaponHitZone } from "../simulation/geometry";
import { pixelsPerTile } from "./presentation";
import type { Vector2 } from "../models";

/** The weapon hit zone corners in world pixels, from the simulation's own geometry (D-31-14). */
export function weaponZonePixels(
  centerTiles: Vector2,
  aimRadians: number,
  lengthTiles: number,
  widthTiles: number,
): Vector2[] {
  return weaponHitZone(centerTiles, aimRadians, lengthTiles, widthTiles).map(
    (corner) => ({ x: corner.x * pixelsPerTile, y: corner.y * pixelsPerTile }),
  );
}
