import { bulletOf } from "../config/encounter/lookup";
import type { EncounterConfig, ProjectileSpec } from "../config/encounter/types";
import type { SimulationInput, Vector2 } from "../models";
import { playerTravelTiles, tickConditions } from "../simulation/conditions";
import { blastTouchesPlayer, constrainBodyToArena } from "../simulation/geometry";
import { shardOverlapsPlayer } from "../simulation/projectiles";
import type { SimulationState } from "../simulation/simulation";
import { honeyAt } from "../simulation/terrain";

/**
 * The bot's dodge search. The look-ahead records where every projectile goes
 * over the next second (`Frame`s); `findPaths` then looks for a walk through
 * those frames that nothing touches, using the game's own collision test. No
 * simulation runs here, so a search costs microseconds per step tried.
 */

/** A direction to walk in, or null to stand. */
export type Move = Vector2 | null;

/** Overrides of the strategy, by fixed step. */
export type Plan = ReadonlyMap<number, Move>;

/** One projectile's travel over one fixed step, shaped like what the collision test reads of a shard. */
export type Segment = Readonly<{
  id: number;
  projectileId: string;
  orientationRadians: number;
  start: Vector2;
  end: Vector2;
}>;

/** What the look-ahead saw and did on one fixed step. */
export type Frame = {
  playerStart: Vector2;
  /** The input the look-ahead played; the real fight replays it. */
  input: SimulationInput;
  /** Every shard's travel on this step; one that appeared on it has `start` equal to `end`. */
  segments: Segment[];
  /** Bombs that went off on this step. */
  blasts: { center: Vector2; radiusTiles: number }[];
  /** Bodies that hurt on touch, as circles, at the end of the step. */
  contacts: { x: number; y: number; radius: number }[];
  /** Hits the bot counts on this step, the HP they took, and the weapon damage dealt. */
  hits: number;
  damageHp: number;
  dealtHp: number;
};

export type PathSearch = Readonly<{
  /** The real fight, about to take the step the search starts on. */
  state: SimulationState;
  /** The look-ahead's record along the plan in force, from that step on. */
  frames: ReadonlyMap<number, Frame>;
  /** The plan in force; a path keeps it up to the step the path leaves it. */
  plan: Plan;
  /** Where the look-ahead ends, and whether the player died on the way. */
  aheadPosition: Vector2;
  aheadDead: boolean;
  /** The moves a path may hold. */
  moves: readonly Move[];
  /** The player's body is grown by this much, so a path keeps clear of projectiles instead of grazing them. */
  marginTiles: number;
  /** A path holds one move for this many fixed steps (one layer). */
  macroSteps: number;
  /** What one fixed step of walking costs a path, in tiles of ending away from where the plan in force ends. */
  moveCostTiles: number;
  /** How much a path one layer nearer the end of the window is favoured, in tiles: high finds any clean path fast, 0 finds the cheapest. */
  depthBiasTiles: number;
  /** Path nodes the search may expand before it settles for the path that lasted longest. */
  maxExpansions: number;
}>;

export type Path = Readonly<{
  plan: Map<number, Move>;
  /** The first fixed step on which the path differs from the plan in force. */
  startTick: number;
  /** Whether nothing touches the path up to the end of the recorded window. */
  clean: boolean;
}>;

/** A point on a path: where the player is when layer `layer` begins. */
type PathNode = {
  layer: number;
  position: Vector2;
  /** Cost so far, and the search's priority (cost plus what the rest must add). */
  cost: number;
  estimate: number;
  parent: PathNode | null;
  /** The move that led here: a direction, null to stand, or "base" to keep following the plan in force. */
  move: Move | "base";
  /** Whether every move so far was "base". */
  onBase: boolean;
};

/** Two path nodes of one layer in the same cell of this size count as one. */
const CELL_TILES = 0.25;

const radiusCache = new WeakMap<readonly Vector2[], number>();
export function boundingRadius(vertices: readonly Vector2[]): number {
  let radius = radiusCache.get(vertices);
  if (radius === undefined) {
    radius = Math.max(...vertices.map((vertex) => Math.hypot(vertex.x, vertex.y)));
    radiusCache.set(vertices, radius);
  }
  return radius;
}

const grownConfigs = new WeakMap<EncounterConfig, Map<number, EncounterConfig>>();
/** A circle shot has its own hit area, so it takes the margin itself. */
function grownProjectile(projectile: ProjectileSpec, marginTiles: number): ProjectileSpec {
  if (projectile.type === "bomb" || projectile.hitCircleRadiusTiles === undefined) return projectile;
  return { ...projectile, hitCircleRadiusTiles: projectile.hitCircleRadiusTiles + marginTiles };
}

/** How far from the player a shot's point can be and still hit: the largest hit area of the config. */
function hitReachTiles(config: EncounterConfig): number {
  return Math.max(
    config.player.hitSquareHalfTiles,
    ...Object.values(config.projectiles).map((projectile) =>
      projectile.type === "bullet" ? (projectile.hitCircleRadiusTiles ?? 0) : 0,
    ),
  );
}

/** The same encounter with every vertex of the player's body, and every shot's hit area, pushed `marginTiles` outward. */
function grownPlayerConfig(config: EncounterConfig, marginTiles: number): EncounterConfig {
  if (marginTiles === 0) return config;
  let byMargin = grownConfigs.get(config);
  if (!byMargin) grownConfigs.set(config, (byMargin = new Map()));
  let grown = byMargin.get(marginTiles);
  if (!grown) {
    grown = {
      ...config,
      player: {
        ...config.player,
        hitSquareHalfTiles: config.player.hitSquareHalfTiles + marginTiles,
        verticesTiles: config.player.verticesTiles.map((vertex) => {
          const scale = 1 + marginTiles / Math.hypot(vertex.x, vertex.y);
          return { x: vertex.x * scale, y: vertex.y * scale };
        }),
      },
      projectiles: Object.fromEntries(
        Object.entries(config.projectiles).map(([id, projectile]) => [id, grownProjectile(projectile, marginTiles)]),
      ),
    };
    byMargin.set(marginTiles, grown);
  }
  return grown;
}

/**
 * Searches the recorded frames for a path from the player's position that
 * nothing touches, best-first over (layer, position). A path's cost is its
 * walking plus how far from the plan in force it ends, so among the paths it
 * finds it prefers the smallest disturbance. Yields clean paths as it finds
 * them, then the path that lasted longest. What it yields is a prediction:
 * shots aimed at the player land elsewhere once the player moves, so the
 * caller confirms a path on a full copy of the simulation.
 */
export function* findPaths(search: PathSearch): Generator<Path> {
  const { state, frames, macroSteps, marginTiles } = search;
  const tick = state.ticksElapsed;
  const config = grownPlayerConfig(state.config, marginTiles);
  const hitReach = hitReachTiles(config);
  const vertices = config.player.verticesTiles;
  const playerRadius = boundingRadius(vertices);
  const stepSeconds = config.simulation.fixedStepSeconds;
  const root = state.player.positionTiles;
  const inHoney = honeyAt(config.arena, root);

  // The recorded window, and how far the player can walk on each of its steps (conditions run out on the way).
  let window = 0;
  while (frames.has(tick + window)) window++;
  const layers = Math.floor(window / macroSteps);
  if (layers === 0) return;
  const ghost = { ...state.player, conditionSeconds: { ...state.player.conditionSeconds } };
  ghost.bleeding = ghost.bleeding && { ...ghost.bleeding };
  const travel: number[] = [];
  const reach: number[] = [];
  for (let index = 0; index < layers * macroSteps; index++) {
    tickConditions(ghost, stepSeconds);
    travel.push(playerTravelTiles(ghost, stepSeconds));
    reach.push((reach[index - 1] ?? 0) + travel[index]);
  }
  const totalReach = reach[reach.length - 1];
  const anchor = frames.get(tick + layers * macroSteps)?.playerStart ?? search.aheadPosition;

  // A shard hits once: one that already hit in the real fight is no threat on any path.
  const spent = new Set<number>();
  for (const shard of state.shards) if (shard.hasHitPlayer) spent.add(shard.id);
  // Only projectiles the player could reach by then are tested, found once per step.
  const near: (Segment[] | undefined)[] = [];
  const nearSegments = (index: number): Segment[] => {
    let list = near[index];
    if (!list) {
      const limit = reach[index] + hitReach;
      list = frames.get(tick + index)!.segments.filter(
        (segment) =>
          !spent.has(segment.id) &&
          Math.min(Math.abs(segment.start.x - root.x), Math.abs(segment.end.x - root.x)) <= limit &&
          Math.min(Math.abs(segment.start.y - root.y), Math.abs(segment.end.y - root.y)) <= limit,
      );
      near[index] = list;
    }
    return list;
  };

  /** Walks one layer from `from`. Returns the end position, or the step on which something touched the player. */
  const walk = (from: Vector2, layer: number, move: Move): Vector2 | number => {
    let position = from;
    for (let offset = 0; offset < macroSteps; offset++) {
      const index = layer * macroSteps + offset;
      const frame = frames.get(tick + index)!;
      const next = move
        ? constrainBodyToArena(
            vertices,
            { x: position.x + move.x * travel[index], y: position.y + move.y * travel[index] },
            config.arena,
          )
        : position;
      for (const segment of nearSegments(index)) {
        // A shard that appears on this step is tested where the player ends it, like the simulation's arrival check.
        const arrived = segment.start === segment.end;
        if (
          shardOverlapsPlayer(
            config,
            segment.start,
            segment.end,
            arrived ? next : position,
            next,
            bulletOf(config, segment.projectileId),
          )
        )
          return index;
      }
      for (const blast of frame.blasts)
        if (blastTouchesPlayer(next, blast.center, blast.radiusTiles + marginTiles))
          return index;
      for (const contact of frame.contacts)
        if (Math.hypot(contact.x - next.x, contact.y - next.y) < contact.radius + playerRadius) return index;
      if (!inHoney && honeyAt(config.arena, next)) return index;
      position = next;
    }
    return position;
  };

  const finish = (node: PathNode): { plan: Map<number, Move>; startTick: number } => {
    const moves: (Move | "base")[] = [];
    for (let at: PathNode | null = node; at && at.parent; at = at.parent) moves[at.layer - 1] = at.move;
    const firstOwn = moves.findIndex((move) => move !== "base");
    const startTick = tick + (firstOwn === -1 ? moves.length : firstOwn) * macroSteps;
    const plan = new Map<number, Move>();
    for (const [key, move] of search.plan) if (key >= tick && key < startTick) plan.set(key, move);
    // Past the path's last layer the player stands until the recorded window ends.
    for (let index = startTick - tick; index < window; index++) {
      const move = moves[Math.floor(index / macroSteps)];
      plan.set(tick + index, move === undefined || move === "base" ? null : move);
    }
    return { plan, startTick };
  };

  const estimateOf = (position: Vector2, layer: number, cost: number): number => {
    const walked = layer === 0 ? 0 : reach[layer * macroSteps - 1];
    const distance = Math.hypot(position.x - anchor.x, position.y - anchor.y);
    return (
      cost + Math.max(0, distance - (totalReach - walked)) + (layers - layer) * search.depthBiasTiles
    );
  };

  const open: PathNode[] = [
    { layer: 0, position: root, cost: 0, estimate: estimateOf(root, 0, 0), parent: null, move: "base", onBase: true },
  ];
  const seen = new Map<number, number>();
  let longest: { node: PathNode; move: Move; survived: number } | null = null;
  let expansions = 0;
  while (open.length > 0 && expansions < search.maxExpansions) {
    let best = 0;
    for (let index = 1; index < open.length; index++)
      if (
        open[index].estimate < open[best].estimate ||
        (open[index].estimate === open[best].estimate && open[index].layer > open[best].layer)
      )
        best = index;
    const node = open.splice(best, 1)[0];
    if (node.layer === layers) {
      yield { ...finish(node), clean: true };
      continue;
    }
    expansions++;
    const push = (position: Vector2, move: Move | "base", stepCost: number): void => {
      const layer = node.layer + 1;
      const cost = node.cost + stepCost;
      const onBase = move === "base";
      if (!onBase) {
        const key =
          (layer * 4096 + Math.round(position.x / CELL_TILES) + 2048) * 4096 +
          Math.round(position.y / CELL_TILES) +
          2048;
        const known = seen.get(key);
        if (known !== undefined && known <= cost) return;
        seen.set(key, cost);
      }
      open.push({ layer, position, cost, estimate: estimateOf(position, layer, cost), parent: node, move, onBase });
    };
    if (node.onBase) {
      // The next layer of the plan in force: its positions and hits are on record.
      let hit = false;
      for (let offset = 0; offset < macroSteps; offset++)
        if (frames.get(tick + node.layer * macroSteps + offset)!.hits > 0) hit = true;
      const end = frames.get(tick + (node.layer + 1) * macroSteps)?.playerStart;
      if (!hit && end && !search.aheadDead) push(end, "base", 0);
    }
    for (const move of search.moves) {
      const end = walk(node.position, node.layer, move);
      if (typeof end === "number") {
        if (!longest || end > longest.survived) longest = { node, move, survived: end };
        continue;
      }
      push(end, move, move ? search.moveCostTiles * macroSteps : 0);
    }
  }
  // No clean path (or none that held up): the one that lasted longest, standing after its last move.
  if (longest) {
    const last: PathNode = {
      layer: longest.node.layer + 1,
      position: longest.node.position,
      cost: 0,
      estimate: 0,
      parent: longest.node,
      move: longest.move,
      onBase: false,
    };
    yield { ...finish(last), clean: false };
  }
}
