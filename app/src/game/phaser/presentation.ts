import { loadOutline } from "../config/data";
import { ENCOUNTER_CONFIG, scaleBody } from "../config/encounter";
import { hexToNumber, palette } from "../config/palette";
import type { PlayerSkinId } from "../config/skins";
import type { Vector2 } from "../models";
import { BOMB_EXPLOSION_FRAME_SECONDS } from "./appearance-pixels";

/**
 * The player as drawn, in tiles. The figure keeps its size from before the
 * 2026-12-16 hitbox cut, while the hitbox (`config.player.verticesTiles`) is
 * 60% of this height: what is drawn is larger than what is hit (user decision
 * 2026-12-16, "we keep the sprite as it is").
 */
export const PLAYER_DRAWN_WIDTH_TILES = 0.556;
export const PLAYER_DRAWN_HEIGHT_TILES = 0.778;
export const PLAYER_DRAWN_VERTICES_TILES = scaleBody(
  loadOutline("beveled-octagon"),
  PLAYER_DRAWN_WIDTH_TILES,
  PLAYER_DRAWN_HEIGHT_TILES,
);

/** The player's drawn body for a skin (omitted means the Paladin): the Scout is drawn exactly at the hitbox, the Paladin keeps its taller figure. */
export function playerDrawnVerticesOf(
  skin: PlayerSkinId | undefined,
  hitboxVerticesTiles: readonly Vector2[],
): readonly Vector2[] {
  return skin === "scout" ? hitboxVerticesTiles : PLAYER_DRAWN_VERTICES_TILES;
}

/** Wall-clock time per frame the replay scan may use; the rest of the frame is left to drawing. */
export const REPLAY_SCAN_BUDGET_MILLISECONDS = 4;

/** Step cap per frame too: a frozen or coarse timer (a fake clock, 100 ms rounding) never ends the time budget. */
export const REPLAY_SCAN_MAX_STEPS_PER_FRAME = 240;

export const presentation = {
  hudIntervalMilliseconds: 100,
  millisecondsPerSecond: 1000,
  background: hexToNumber(palette.arena.background),
  ground: hexToNumber(palette.arena.ground),
  // Two shades of the ground colour for the procedural honeycomb floor
  // motif (P39, step 39.4) - no asset, generated per tile at draw time.
  groundHoneycombLight: hexToNumber(palette.arena.groundCellLight),
  groundHoneycombDark: hexToNumber(palette.arena.groundCellDark),
  grid: hexToNumber(palette.arena.grid),
  boundary: hexToNumber(palette.arena.boundary),
  honey: hexToNumber(palette.arena.honey),
  honeyRim: hexToNumber(palette.arena.honeyRim),
  player: hexToNumber(palette.entity.player),
  enemy: hexToNumber(palette.entity.enemy),
  telegraphColors: {
    white: hexToNumber(palette.telegraph.white),
    amber: hexToNumber(palette.telegraph.amber),
    red: hexToNumber(palette.telegraph.red),
    violet: hexToNumber(palette.telegraph.violet),
    cyan: hexToNumber(palette.telegraph.cyan),
  },
  shard: hexToNumber(palette.entity.shard),
  spentShard: hexToNumber(palette.entity.spentShard),
  lobTelegraph: {
    color: hexToNumber(palette.entity.lobTelegraph),
    lineWidthCssPixels: 2,
  },
  // Timed ground hazards (`drawAs: "ground-hazard"`): translucent so the floor and shots stay readable.
  groundHazard: {
    lineWidthCssPixels: 2,
    warningAlpha: 0.35,
    strikeAlpha: 0.85,
    fadingAlpha: 0.5,
  },
  bombKeyline: {
    widthCssPixels: 1.5,
    color: hexToNumber(palette.arena.bombKeyline),
  },
  bombExplosion: {
    frameSeconds: BOMB_EXPLOSION_FRAME_SECONDS,
  },
  hitNumbers: {
    lifetimeSeconds: 0.9,
    riseCssPixels: 28,
    gapCssPixels: 12,
    /** Seconds over which one enemy's weapon damage is summed into one number (D-36-4). */
    enemyIntervalSeconds: 0.25,
    fontSizeCssPixels: 20,
    /** Visible numbers kept per entity (D-36-9). */
    maxPerEntity: 16,
    color: palette.hitNumber.fill,
    stroke: palette.hitNumber.stroke,
    enemyColor: palette.enemyHitNumber.fill,
    strokeCssPixels: 3,
  },
  /** The elapsed-time label above the player (plan V48): damage-number style, in the enemy-number colours. */
  timeCounter: {
    fontSizeCssPixels: 14,
    /** Gap between the body's top and the label's bottom edge. */
    gapCssPixels: 6,
    color: palette.enemyHitNumber.fill,
    stroke: palette.enemyHitNumber.stroke,
    strokeCssPixels: 3,
  },
  healthBar: {
    widthCssPixels: 48,
    heightCssPixels: 6,
    gapCssPixels: 6,
    borderCssPixels: 1,
    fill: hexToNumber(palette.health.fill),
    empty: hexToNumber(palette.health.empty),
    border: hexToNumber(palette.health.border),
  },
  // Translucent weapon hit zone (plan V31 D-31-14): the player's colour, no art.
  weaponZone: {
    color: hexToNumber(palette.entity.player),
    alpha: 0.35,
  },
  // Recorded aim shown in a replay: a thin line to a ring at weapon length; round shapes only.
  replayAim: {
    color: hexToNumber(palette.entity.player),
    alpha: 0.8,
    lineWidthCssPixels: 1.5,
    ringRadiusCssPixels: 5,
  },
  conditionChip: {
    gapAboveHealthBarCssPixels: 4,
    gapBetweenCssPixels: 3,
    heightCssPixels: 14,
    horizontalPaddingCssPixels: 5,
    fontSizeCssPixels: 10,
    activeFill: hexToNumber(palette.conditionChip.activeFill),
    inertFill: hexToNumber(palette.conditionChip.inertFill),
    activeTextColor: palette.conditionChip.activeText,
    inertTextColor: palette.conditionChip.inertText,
  },
} as const;

export const pixelsPerTile = ENCOUNTER_CONFIG.camera.cssPixelsPerTile;

/** A point in tiles as a point in world pixels. */
export function tilesToPixels(point: Vector2): Vector2 {
  return { x: point.x * pixelsPerTile, y: point.y * pixelsPerTile };
}

/** Font family, weight and size shared by the in-canvas overlay texts; it matches the CSS font. */
export function overlayTextStyle(fontSizeCssPixels: number) {
  return {
    fontFamily: '"Barlow Semi Condensed", sans-serif',
    fontStyle: "600",
    fontSize: `${fontSizeCssPixels}px`,
  };
}
