import type { Vector2 } from "../models";
import { tilesToPixels } from "./presentation";

/** The recorded-aim overlay shows with an aim and visible overlays, in any session phase (a paused replay still shows it). */
export function replayAimShown(aim: number | null | undefined, visible: boolean): aim is number {
  return typeof aim === "number" && visible;
}

/** The line's two ends in world pixels: the player and the point one weapon length along the aim. */
export function replayAimPixels(
  centerTiles: Vector2,
  aimRadians: number,
  lengthTiles: number,
): { from: Vector2; to: Vector2 } {
  return {
    from: tilesToPixels(centerTiles),
    to: tilesToPixels({
      x: centerTiles.x + lengthTiles * Math.cos(aimRadians),
      y: centerTiles.y + lengthTiles * Math.sin(aimRadians),
    }),
  };
}
