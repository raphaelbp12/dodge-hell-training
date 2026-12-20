import type Phaser from "phaser";
import type { Vector2 } from "../../../models";
import { pixelsPerTile } from "../../presentation";
import { BLADE_MAX_ALPHA, juicePalette } from "./juice-palette";

const HANDLE_TILES = 0.3; // starts clear of the player body
const EDGE_HALF_WIDTH_TILES = 0.075;
const CORE_HALF_WIDTH_TILES = 0.028;
const EDGE_ALPHA = 0.2;
const CORE_ALPHA = 0.5;
const SHIMMER_COUNT = 3;
const SHIMMER_SECONDS = 0.7; // one trip along the blade
const SHIMMER_LENGTH_TILES = 0.45;
const SHIMMER_ALPHA = 0.6;
const TIP_RADIUS_TILES = 0.12;
const TIP_ALPHA = 0.4;
const FLARE_HERTZ = 6;
/** While the weapon is cutting an enemy the blade brightens by this factor. */
const CUTTING_BOOST = 1.5;

/** Where shimmer `index` sits along the blade, 0 at the handle to 1 at the tip. */
export function shimmerFraction(clockSeconds: number, index: number): number {
  const turns = clockSeconds / SHIMMER_SECONDS + index / SHIMMER_COUNT;
  return turns - Math.floor(turns);
}

/**
 * Draws the sword along the weapon zone, in the zone's own geometry (angle and
 * length as `weaponHitZone`). `clockSeconds` only advances on rendered frames, so
 * the shimmer freezes in pause.
 */
export function drawBlade(
  graphics: Phaser.GameObjects.Graphics,
  from: Vector2,
  aimRadians: number,
  lengthTiles: number,
  clockSeconds: number,
  cutting: boolean,
  zoom: number,
): void {
  const boost = cutting ? CUTTING_BOOST : 1;
  const alpha = (base: number) => Math.min(BLADE_MAX_ALPHA, base * boost);
  const cos = Math.cos(aimRadians);
  const sin = Math.sin(aimRadians);
  const at = (along: number, across: number): [number, number] => [
    (from.x + along * cos - across * sin) * pixelsPerTile,
    (from.y + along * sin + across * cos) * pixelsPerTile,
  ];
  const [hx, hy] = at(HANDLE_TILES, 0);
  const [tx, ty] = at(lengthTiles, 0);
  const tipStart = lengthTiles - 0.25;

  graphics.fillStyle(juicePalette.blade.edge, alpha(EDGE_ALPHA));
  const [ax, ay] = at(HANDLE_TILES, -EDGE_HALF_WIDTH_TILES);
  const [bx, by] = at(tipStart, -EDGE_HALF_WIDTH_TILES * 0.7);
  const [dx, dy] = at(tipStart, EDGE_HALF_WIDTH_TILES * 0.7);
  const [ex, ey] = at(HANDLE_TILES, EDGE_HALF_WIDTH_TILES);
  // Three non-overlapping triangles, so the translucent edge never double-blends.
  graphics.fillTriangle(ax, ay, bx, by, ex, ey);
  graphics.fillTriangle(bx, by, dx, dy, ex, ey);
  graphics.fillTriangle(bx, by, tx, ty, dx, dy);
  graphics.lineStyle(CORE_HALF_WIDTH_TILES * 2 * pixelsPerTile, juicePalette.blade.core, alpha(CORE_ALPHA));
  graphics.lineBetween(hx, hy, tx, ty);

  const span = lengthTiles - HANDLE_TILES;
  graphics.lineStyle(1.6 / zoom, juicePalette.blade.shimmer, alpha(SHIMMER_ALPHA));
  for (let i = 0; i < SHIMMER_COUNT; i++) {
    const along = HANDLE_TILES + shimmerFraction(clockSeconds, i) * span;
    const [sx, sy] = at(along, 0);
    const [ux, uy] = at(Math.min(lengthTiles, along + SHIMMER_LENGTH_TILES), 0);
    graphics.lineBetween(sx, sy, ux, uy);
  }

  drawBladeTip(graphics, tx, ty, clockSeconds, boost);
}

/** The pulsing circle at the blade's tip, at a world-pixel point. It stays when the weapon beam is off (DC-V63-16). */
export function drawBladeTip(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  clockSeconds: number,
  boost: number,
): void {
  const pulse = 0.75 + 0.25 * Math.sin(clockSeconds * FLARE_HERTZ * Math.PI * 2);
  graphics.fillStyle(juicePalette.blade.tip, Math.min(BLADE_MAX_ALPHA, TIP_ALPHA * pulse * boost));
  graphics.fillCircle(x, y, TIP_RADIUS_TILES * pixelsPerTile * (0.8 + 0.4 * pulse));
}
