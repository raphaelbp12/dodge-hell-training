import Phaser from "phaser";
import type { EncounterConfig } from "../config/encounter";
import { pixelsPerTile, presentation } from "./presentation";
import { hazardOutlinesOf } from "./terrain-art";

/**
 * Draws each hazard region as its exact shape (P39, step 39.4): a diamond
 * pond as a diamond, an annulus pond as a true ring - never approximated
 * as a circle or a square, since that would misinform the player about
 * where honey actually is. `hazardOutlinesOf` (terrain-art.ts) is the pure,
 * separately tested region-to-outline conversion this draws from.
 */
export function drawHazards(
  ground: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  hazards: EncounterConfig["arena"]["hazards"],
): void {
  for (const outline of hazardOutlinesOf(hazards)) {
    if (outline.kind === "diamond") {
      const points = outline.verticesTiles.map(
        (vertex) =>
          new Phaser.Math.Vector2(
            centerX + vertex.x * pixelsPerTile,
            centerY + vertex.y * pixelsPerTile,
          ),
      );
      ground.fillStyle(presentation.honey).fillPoints(points, true);
      ground
        .lineStyle(2, presentation.honeyRim)
        .strokePoints(points, true);
    } else {
      const innerRadius = outline.innerRadiusTiles * pixelsPerTile;
      const outerRadius = outline.outerRadiusTiles * pixelsPerTile;
      // Phaser has no built-in ring fill; approximate the annulus as a
      // thick stroked circle at its midline, whose line width exactly
      // spans inner to outer radius.
      ground
        .lineStyle(outerRadius - innerRadius, presentation.honey)
        .strokeCircle(centerX, centerY, (innerRadius + outerRadius) / 2);
      ground
        .lineStyle(2, presentation.honeyRim)
        .strokeCircle(centerX, centerY, innerRadius)
        .strokeCircle(centerX, centerY, outerRadius);
    }
  }
}

/** Draws a rectangular arena as a plain rectangle: ground, tile grid,
 * hazards and the thick boundary on the four straight edges, matching the
 * square's look with independent width and height. */
export function drawRectangleGround(
  ground: Phaser.GameObjects.Graphics,
  shape: Extract<EncounterConfig["arena"]["shape"], { kind: "rectangle" }>,
  hazards: EncounterConfig["arena"]["hazards"],
): void {
  const { halfWidthTiles, halfHeightTiles } = shape;
  const centerX = shape.centerTiles.x * pixelsPerTile;
  const centerY = shape.centerTiles.y * pixelsPerTile;
  const halfWidth = halfWidthTiles * pixelsPerTile;
  const halfHeight = halfHeightTiles * pixelsPerTile;
  const width = 2 * halfWidth;
  const height = 2 * halfHeight;
  const left = centerX - halfWidth;
  const top = centerY - halfHeight;
  ground.fillStyle(presentation.ground).fillRect(left, top, width, height);
  drawHazards(ground, centerX, centerY, hazards);
  ground.lineStyle(1, presentation.grid);
  for (let tile = 1 - halfWidthTiles; tile < halfWidthTiles; tile++) {
    const offset = tile * pixelsPerTile;
    ground.lineBetween(centerX + offset, top, centerX + offset, top + height);
  }
  for (let tile = 1 - halfHeightTiles; tile < halfHeightTiles; tile++) {
    const offset = tile * pixelsPerTile;
    ground.lineBetween(left, centerY + offset, left + width, centerY + offset);
  }
  ground
    .lineStyle(3, presentation.boundary)
    .strokeRect(left, top, width, height);
}
