import type Phaser from "phaser";
import type { ArenaShape } from "../models";
import { pixelsPerTile, presentation } from "./presentation";

/** Draws a rectangular arena like a square one: ground, hazards, tile grid and the thick boundary. */
export function drawRectangleGround(
  ground: Phaser.GameObjects.Graphics,
  shape: Extract<ArenaShape, { kind: "rectangle" }>,
  drawHazards: (centerX: number, centerY: number) => void,
): void {
  const { centerTiles, halfWidthTiles, halfHeightTiles } = shape;
  const left = (centerTiles.x - halfWidthTiles) * pixelsPerTile;
  const top = (centerTiles.y - halfHeightTiles) * pixelsPerTile;
  const width = 2 * halfWidthTiles * pixelsPerTile;
  const height = 2 * halfHeightTiles * pixelsPerTile;
  ground.fillStyle(presentation.ground).fillRect(left, top, width, height);
  drawHazards(left + width / 2, top + height / 2);
  ground.lineStyle(1, presentation.grid);
  for (let x = left + pixelsPerTile; x < left + width; x += pixelsPerTile)
    ground.lineBetween(x, top, x, top + height);
  for (let y = top + pixelsPerTile; y < top + height; y += pixelsPerTile)
    ground.lineBetween(left, y, left + width, y);
  ground.lineStyle(3, presentation.boundary).strokeRect(left, top, width, height);
}
