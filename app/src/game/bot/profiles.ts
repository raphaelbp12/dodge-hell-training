import type { Vector2 } from "../models";
import { DEFAULT_BOT_OPTIONS, type BotOptions } from "./bot";
import { DEFAULT_FIELD_OPTIONS, fieldStrategy, type Strategy } from "./strategy";

/**
 * What each encounter changes in the default bot options: usually where to
 * stand, sometimes the search settings. Every value here was measured with
 * the lab (`bot.lab.test.ts`) on the hard playlist; an encounter without an
 * entry plays with the defaults, which know nothing about any one encounter.
 */

/** Closer than this to the worm, in tiles, the player walks straight away from it; otherwise it stands still. */
const WORM_FLEE_DISTANCE_TILES = 3.6;
/** How far ahead of the player the flee point lies, in tiles. */
const WORM_FLEE_REACH_TILES = 2;
/** The flee point is pulled inside this radius from the arena centre, in tiles (the arena's radius is 4.3225). */
const WORM_ARENA_RADIUS_TILES = 3.4;

/**
 * The worm chases the player and fires its rings point-blank. Standing still
 * keeps the look-ahead's recorded shots valid; walking away only once the
 * worm is close avoids the ring that lands on arrival.
 */
export const crystalWormStrategy: Strategy = (state) => {
  const player = state.player.positionTiles;
  const worm = state.enemies[0]?.positionTiles;
  if (!worm) return null;
  const dx = player.x - worm.x;
  const dy = player.y - worm.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= WORM_FLEE_DISTANCE_TILES || distance < 1e-6) return null;
  const x = player.x + (dx / distance) * WORM_FLEE_REACH_TILES;
  const y = player.y + (dy / distance) * WORM_FLEE_REACH_TILES;
  const radius = Math.hypot(x, y);
  const scale = radius > WORM_ARENA_RADIUS_TILES ? WORM_ARENA_RADIUS_TILES / radius : 1;
  return { x: x * scale, y: y * scale };
};

/** Distance from the Queen to the standing point, tiles: just inside the 3.78-tile sword reach plus her body. */
const QUEEN_STAND_DISTANCE_TILES = 3.4;
/** Bearing of the standing point off the horizontal axis, degrees; 40 sits outside the 3.5-tile honey diamond. */
const QUEEN_STAND_ANGLE_DEGREES = 40;
/** The bot stops walking inside this radius of the standing point, so it does not jitter, tiles. */
const QUEEN_ARRIVE_TILES = 0.25;

/**
 * The Queen holds the arena centre and fires everything radially from it.
 * Stand outside the honey pond, within sword reach, 40 degrees off the
 * horizontal axis on the west side: that bearing lies between two arms of her
 * static nine-arm yellow ring (arms every 40 degrees from east, so the east
 * side's 40 degrees is on one), clear of the four compass bee bursts and more
 * than a bomb's radius from the bombs' landing points.
 */
export const killerBeeQueenStrategy: Strategy = (state) => {
  const queen = state.enemies[0];
  const centre = queen ? queen.positionTiles : { x: 0, y: 0 };
  const { x, y } = state.player.positionTiles;
  const angle = (QUEEN_STAND_ANGLE_DEGREES * Math.PI) / 180;
  const spot: Vector2 = {
    x: centre.x - Math.cos(angle) * QUEEN_STAND_DISTANCE_TILES,
    y: centre.y + (y >= centre.y ? 1 : -1) * Math.sin(angle) * QUEEN_STAND_DISTANCE_TILES,
  };
  return Math.hypot(spot.x - x, spot.y - y) < QUEEN_ARRIVE_TILES ? null : spot;
};

/**
 * Plan V61 replaced phase 4's narrow old arms with three overlapping 20-shot
 * fans every 1.4 s plus the fixed white compass; the glaive circle drill
 * needs a 2 s lookahead with coarser layers and a deeper search to thread the
 * fans without taking a hit.
 */
const QUEEN_PHASE_FOUR_OPTIONS = {
  horizonSteps: 120,
  macroSteps: 12,
  maxExpansions: 5000,
} as const;

/** Distance the bot keeps from Patience's Shades, tiles: their 16-arm rings are the densest fire. */
const PATIENCE_SAFE_DISTANCE_TILES = 10;

const PROFILES: Readonly<Record<string, Partial<BotOptions>>> = {
  // The prism's shots cross 9 tiles a second and three of them kill on hard: look 1.5 s ahead and search longer.
  celestial: { horizonSteps: 90, maxExpansions: 1200 },
  "crystal-worm": { strategy: crystalWormStrategy },
  // Her armour-breaking glaive wave takes no HP and cannot be dodged at sword range; dealing damage is the goal.
  "killer-bee-queen": {
    strategy: killerBeeQueenStrategy,
    ignoreZeroDamageHits: true,
    // A dodge can carry the bot through the honey ring into a corner of the nest; the only way back crosses it.
    crossHoneyRings: true,
    dealtWeight: 0.2,
    // Her slow glaives box the bot in; at 200 the normal glaive circle drill ran out of search and took 3 hits (2026-12-16).
    maxExpansions: 400,
  },
  // The rays cover the whole floor and the tank rows leave one gap: with the defaults it died at 13.5 s on hard (2026-12-17).
  leucoryx: { horizonSteps: 120, maxExpansions: 3000, directions: 16 },
  patience: {
    strategy: fieldStrategy({ ...DEFAULT_FIELD_OPTIONS, safeDistanceTiles: PATIENCE_SAFE_DISTANCE_TILES }),
  },
};

export function botOptionsFor(encounterId: string, phaseIndex?: number): BotOptions {
  const phaseOptions =
    encounterId === "killer-bee-queen" && phaseIndex === 3
      ? QUEEN_PHASE_FOUR_OPTIONS
      : {};
  return { ...DEFAULT_BOT_OPTIONS, ...PROFILES[encounterId], ...phaseOptions };
}
