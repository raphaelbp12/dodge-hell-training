import type Phaser from "phaser";
import type { Vector2 } from "../../../models";
import { pixelsPerTile } from "../../presentation";

const ELLIPSE_SEGMENTS = 14;

/**
 * Draws into a Graphics in a body's local frame: (u, v) are multiples of
 * `unitX`/`unitY` tiles from the body centre, turned by the body's drawn
 * orientation exactly like `transformBodyVertices`. Radii are multiples of
 * the smaller unit. Allocates nothing.
 */
export class Pen {
  private graphics!: Phaser.GameObjects.Graphics;
  private centreX = 0;
  private centreY = 0;
  private axisUX = 1;
  private axisUY = 0;
  private axisVX = 0;
  private axisVY = 1;
  private radiusUnit = 1;

  frame(
    graphics: Phaser.GameObjects.Graphics,
    positionTiles: Vector2,
    orientation: number,
    unitXTiles: number,
    unitYTiles: number,
  ): this {
    const cos = Math.cos(orientation);
    const sin = Math.sin(orientation);
    this.graphics = graphics;
    this.centreX = positionTiles.x * pixelsPerTile;
    this.centreY = positionTiles.y * pixelsPerTile;
    this.axisUX = cos * unitXTiles * pixelsPerTile;
    this.axisUY = sin * unitXTiles * pixelsPerTile;
    this.axisVX = -sin * unitYTiles * pixelsPerTile;
    this.axisVY = cos * unitYTiles * pixelsPerTile;
    this.radiusUnit = Math.min(unitXTiles, unitYTiles) * pixelsPerTile;
    return this;
  }

  private x(u: number, v: number): number {
    return this.centreX + u * this.axisUX + v * this.axisVX;
  }
  private y(u: number, v: number): number {
    return this.centreY + u * this.axisUY + v * this.axisVY;
  }

  circle(u: number, v: number, radius: number, colour: number, alpha = 1): this {
    this.graphics
      .fillStyle(colour, alpha)
      .fillCircle(this.x(u, v), this.y(u, v), radius * this.radiusUnit);
    return this;
  }

  /** An ellipse with radii in u and v units, turned by `turn` radians in the local frame. */
  ellipse(
    u: number,
    v: number,
    radiusU: number,
    radiusV: number,
    colour: number,
    alpha = 1,
    turn = 0,
  ): this {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    this.graphics.fillStyle(colour, alpha).beginPath();
    for (let i = 0; i < ELLIPSE_SEGMENTS; i++) {
      const angle = (i / ELLIPSE_SEGMENTS) * Math.PI * 2;
      const pu = Math.cos(angle) * radiusU;
      const pv = Math.sin(angle) * radiusV;
      const lu = u + pu * cos - pv * sin;
      const lv = v + pu * sin + pv * cos;
      if (i === 0) this.graphics.moveTo(this.x(lu, lv), this.y(lu, lv));
      else this.graphics.lineTo(this.x(lu, lv), this.y(lu, lv));
    }
    this.graphics.closePath().fillPath();
    return this;
  }

  triangle(
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    colour: number,
    alpha = 1,
  ): this {
    this.graphics
      .fillStyle(colour, alpha)
      .fillTriangle(
        this.x(u0, v0),
        this.y(u0, v0),
        this.x(u1, v1),
        this.y(u1, v1),
        this.x(u2, v2),
        this.y(u2, v2),
      );
    return this;
  }

  /** A quadrilateral given corner by corner. */
  quad(
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    u3: number,
    v3: number,
    colour: number,
    alpha = 1,
  ): this {
    this.triangle(u0, v0, u1, v1, u2, v2, colour, alpha);
    return this.triangle(u0, v0, u2, v2, u3, v3, colour, alpha);
  }

  /** A line whose width is a multiple of the radius unit. */
  line(
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    width: number,
    colour: number,
    alpha = 1,
  ): this {
    this.graphics
      .lineStyle(Math.max(1, width * this.radiusUnit), colour, alpha)
      .lineBetween(this.x(u0, v0), this.y(u0, v0), this.x(u1, v1), this.y(u1, v1));
    return this;
  }
}
