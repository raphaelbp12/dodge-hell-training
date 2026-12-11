import { clampUnit } from "../math";

/**
 * Pure health-bar layout shared by the player and every enemy (plan V31
 * D-31-12, D-31-16): no Phaser, DOM or React. Rectangles are in the local
 * space of the bar's anchor, in world pixels, so the caller only positions and
 * counter-rotates the graphics object.
 */
export interface HealthBarStyle {
  widthCssPixels: number;
  heightCssPixels: number;
  gapCssPixels: number;
  borderCssPixels: number;
}

export interface BarRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HealthBarLayout {
  border: BarRect;
  empty: BarRect;
  fill: BarRect;
}

export interface HealthBarInput {
  healthHp: number | null;
  maxHealthHp: number | null;
  /** True while the entity is invulnerable: the bar is not drawn. */
  hidden: boolean;
  /** Largest local y of the body, in tiles. */
  bottomTiles: number;
  pixelsPerTile: number;
  zoom: number;
  style: HealthBarStyle;
}

/** The bar's rectangles, or `null` when no bar is drawn (hidden, or no HP defined). */
export function healthBarLayout(input: HealthBarInput): HealthBarLayout | null {
  const { healthHp, maxHealthHp, hidden, style, zoom } = input;
  if (hidden || healthHp === null || maxHealthHp === null) return null;
  const ratio = clampUnit(healthHp / maxHealthHp);
  const width = style.widthCssPixels / zoom;
  const height = style.heightCssPixels / zoom;
  const border = style.borderCssPixels / zoom;
  const x = -width / 2;
  const y = input.bottomTiles * input.pixelsPerTile + style.gapCssPixels / zoom;
  return {
    border: {
      x: x - border,
      y: y - border,
      width: width + border * 2,
      height: height + border * 2,
    },
    empty: { x, y, width, height },
    fill: { x, y, width: width * ratio, height },
  };
}

/** An enemy's bar: always shown, hidden while `invulnerableUntilSeconds` is in the future (D-31-16). */
export function enemyHealthBarLayout(
  enemy: {
    healthHp: number | null;
    maxHealthHp: number | null;
    invulnerableUntilSeconds: number;
  },
  elapsedSeconds: number,
  shared: Omit<HealthBarInput, "healthHp" | "maxHealthHp" | "hidden">,
): HealthBarLayout | null {
  return healthBarLayout({
    ...shared,
    healthHp: enemy.healthHp,
    maxHealthHp: enemy.maxHealthHp,
    hidden: elapsedSeconds < enemy.invulnerableUntilSeconds,
  });
}
