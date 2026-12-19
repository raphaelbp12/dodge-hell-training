import { archetypeOf } from "../config/encounter/lookup";
import type { Arena, EnemyState, Vector2 } from "../models";
import { bodyCenterOf } from "../simulation/enemies";
import { constrainBodyToArena } from "../simulation/geometry";
import type { SimulationState } from "../simulation/simulation";
import { honeyAt } from "../simulation/terrain";

/**
 * Where the bot walks while nothing forces a dodge: a point, or null to stand
 * still. It sees the whole state, so it can keep its distance from a chaser
 * or stay in weapon reach. Dodging is not its job: the bot's look-ahead
 * overrides it whenever a hit is coming.
 */
export type Strategy = (state: SimulationState) => Vector2 | null;

export type FieldOptions = Readonly<{
  /** An enemy closer than this pushes the bot away; the push grows as the gap shrinks. */
  safeDistanceTiles: number;
  enemyWeight: number;
  /** The bot keeps this far from the arena wall when it can. */
  wallMarginTiles: number;
  wallWeight: number;
  honeyWeight: number;
  /** A defeat run stands this far from its target, as a fraction of the weapon length. */
  reachFraction: number;
  /** Cost per tile beyond that reach. */
  targetWeight: number;
  /** How far away the candidate standing points are. */
  probeTiles: number;
  probeDirections: number;
  /** A candidate point must beat standing still by this much before the bot walks. */
  hysteresis: number;
}>;

export const DEFAULT_FIELD_OPTIONS: FieldOptions = {
  safeDistanceTiles: 6,
  enemyWeight: 1,
  wallMarginTiles: 1.2,
  wallWeight: 1,
  honeyWeight: 5,
  reachFraction: 0.7,
  targetWeight: 0.5,
  probeTiles: 1,
  probeDirections: 12,
  hysteresis: 0.02,
};

/** Whether this run ends by killing the primary enemy, not by surviving a timer. */
export function isDefeatRun(state: SimulationState): boolean {
  if (state.config.surviveSeconds !== undefined) return false;
  const health = archetypeOf(state.config, state.config.primaryArchetypeId).health;
  return health !== undefined && health.respawnOnDeath !== true;
}

/** The nearest enemy the weapon can hurt right now. */
export function targetOf(state: SimulationState): EnemyState | null {
  let best: EnemyState | null = null;
  let bestDistance = Infinity;
  const { x, y } = state.player.positionTiles;
  for (const enemy of state.enemies) {
    if (enemy.healthHp === null || enemy.healthHp === 0) continue;
    if (state.elapsedSeconds < enemy.invulnerableUntilSeconds) continue;
    const body = bodyCenterOf(state.config, enemy);
    const distance = Math.hypot(body.x - x, body.y - y);
    if (distance < bestDistance) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

const WALL_PROBES: readonly Vector2[] = Array.from({ length: 8 }, (_, index) => ({
  x: Math.cos((index * Math.PI) / 4),
  y: Math.sin((index * Math.PI) / 4),
}));

const FIT_CELL_TILES = 0.125;
const fitCache = new WeakMap<Arena, Map<number, boolean>>();

/**
 * Whether the player's body fits the arena at `point`, answered for the
 * centre of the point's 1/8-tile cell and remembered per arena: a strategy
 * asks this hundreds of times a step, and its costs are soft.
 */
export function fitsArena(state: SimulationState, point: Vector2): boolean {
  const { arena } = state.config;
  let cells = fitCache.get(arena);
  if (!cells) fitCache.set(arena, (cells = new Map()));
  const column = Math.round(point.x / FIT_CELL_TILES);
  const row = Math.round(point.y / FIT_CELL_TILES);
  const key = column * 65536 + row;
  let fits = cells.get(key);
  if (fits === undefined) {
    const centre = { x: column * FIT_CELL_TILES, y: row * FIT_CELL_TILES };
    const fitted = constrainBodyToArena(state.config.player.verticesTiles, centre, arena);
    fits = Math.abs(fitted.x - centre.x) + Math.abs(fitted.y - centre.y) < 1e-9;
    cells.set(key, fits);
  }
  return fits;
}

/**
 * The generic strategy: every standing point gets a cost - crowded by
 * enemies, close to a wall, in honey, out of weapon reach - and the bot walks
 * to the cheapest point near it. It knows nothing about any one encounter.
 */
export function fieldStrategy(options: FieldOptions = DEFAULT_FIELD_OPTIONS): Strategy {
  return (state) => {
    const defeat = isDefeatRun(state);
    const targetEnemy = defeat ? targetOf(state) : null;
    const target = targetEnemy && bodyCenterOf(state.config, targetEnemy);
    const bodies = state.enemies.map((enemy) => bodyCenterOf(state.config, enemy));
    const reach = state.config.player.weapon.lengthTiles * options.reachFraction;
    const cost = (point: Vector2): number => {
      let total = 0;
      for (const body of bodies) {
        const distance = Math.hypot(body.x - point.x, body.y - point.y);
        const closeness = Math.max(0, 1 - distance / options.safeDistanceTiles);
        total += options.enemyWeight * closeness * closeness;
      }
      let outside = 0;
      for (const probe of WALL_PROBES)
        if (
          !fitsArena(state, {
            x: point.x + probe.x * options.wallMarginTiles,
            y: point.y + probe.y * options.wallMarginTiles,
          })
        )
          outside++;
      total += (options.wallWeight * outside) / WALL_PROBES.length;
      if (honeyAt(state.config.arena, point)) total += options.honeyWeight;
      if (target)
        total +=
          options.targetWeight *
          Math.max(
            0,
            Math.hypot(target.x - point.x, target.y - point.y) - reach,
          );
      return total;
    };
    const here = state.player.positionTiles;
    let best: Vector2 | null = null;
    let bestCost = cost(here) - options.hysteresis;
    for (let index = 0; index < options.probeDirections; index++) {
      const angle = (index / options.probeDirections) * 2 * Math.PI;
      const point = {
        x: here.x + Math.cos(angle) * options.probeTiles,
        y: here.y + Math.sin(angle) * options.probeTiles,
      };
      if (!fitsArena(state, point)) continue;
      const pointCost = cost(point);
      if (pointCost < bestCost) {
        bestCost = pointCost;
        best = point;
      }
    }
    return best;
  };
}
