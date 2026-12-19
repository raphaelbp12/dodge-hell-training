import { archetypeOf, bombOf } from "../config/encounter/lookup";
import type { Arena, SimulationInput, Vector2 } from "../models";
import { bodyCenterOf } from "../simulation/enemies";
import { advanceSimulation, type AdvanceResult, type SimulationState } from "../simulation/simulation";
import { boundingRadius, findPaths, type Frame, type Move, type Plan, type Segment } from "./path";
import { fieldStrategy, targetOf, type Strategy } from "./strategy";

/**
 * A player that beats encounters by looking ahead. The simulation is
 * deterministic plain data, so the bot keeps a copy that runs `horizonSteps`
 * ahead of the real fight along its current plan, and records where every
 * projectile goes. While that copy takes no hit, the bot does nothing else.
 * When it does, the bot searches the recorded second for a path between the
 * projectiles (`findPaths`, using the game's own collision test), then
 * confirms that path on a full copy before adopting it.
 *
 * Two layers: a `Strategy` says where to stand while nothing threatens, and
 * the look-ahead overrides it with a dodge path.
 */

/** Copies everything a step mutates; the frozen config is shared. */
export function cloneSimulation(state: SimulationState): SimulationState {
  const { player } = state;
  return {
    ...state,
    player: {
      ...player,
      conditionSeconds: { ...player.conditionSeconds },
      bleeding: player.bleeding && { ...player.bleeding },
    },
    enemies: state.enemies.map((enemy) => ({
      ...enemy,
      attackClocks: enemy.attackClocks.map((clock) => ({
        ...clock,
        ...(clock.marks && { marks: { ...clock.marks } }),
      })),
      ...(enemy.spawnWavesFired && { spawnWavesFired: [...enemy.spawnWavesFired] }),
    })),
    shards: state.shards.map((shard) => ({ ...shard })),
    bombs: state.bombs.map((bomb) => ({ ...bomb })),
  };
}

export type BotOptions = Readonly<{
  /** Where to stand while nothing threatens. */
  strategy: Strategy;
  /** The strategy is asked again on every fixed step that is a multiple of this. */
  strategySteps: number;
  /** Fixed steps the bot looks ahead. A multiple of `macroSteps`. */
  horizonSteps: number;
  /** A dodge path holds one move for this many fixed steps. */
  macroSteps: number;
  /** Directions a dodge may take, evenly spaced. */
  directions: number;
  /** Path nodes one search may expand before it settles for the path that lasted longest. */
  maxExpansions: number;
  /**
   * Paths are first looked for with the player's body grown by this much, so
   * they keep clear of projectiles instead of grazing them; the true body is
   * the fallback. 0 turns the first pass off.
   */
  marginTiles: number;
  /** How much the search favours a path one layer nearer the end of the window, in tiles: high values find any clean path fast, 0 finds the cheapest. */
  depthBiasTiles: number;
  /** What one fixed step of walking costs a path, in tiles of ending away from where the strategy stands. */
  moveCostTiles: number;
  /**
   * Whether a hit that takes no HP (the Queen's armour-breaking glaives) is
   * left alone: the bot neither dodges it nor counts it against a plan.
   */
  ignoreZeroDamageHits: boolean;
  /**
   * Whether a bot that stands outside a honey ring (the nest's corners) walks
   * back in across it: from there every way in crosses honey, so honey's touch
   * is left alone from then until the bot is inside the ring's inner edge.
   * Without it the bot sees a hit on every way back and stands there.
   */
  crossHoneyRings: boolean;
  /** What one HP of weapon damage dealt is worth against one HP lost; 0 in a run that is only survived. */
  dealtWeight: number;
  /** Full-copy confirmations one pass of a re-plan may spend. */
  maxVerifications: number;
  /** While a hit is still scheduled, the bot looks for a way out this often, in fixed steps. */
  retrySteps: number;
}>;

export const DEFAULT_BOT_OPTIONS: BotOptions = {
  strategy: fieldStrategy(),
  strategySteps: 6,
  horizonSteps: 60,
  macroSteps: 6,
  directions: 8,
  maxExpansions: 200,
  marginTiles: 0.15,
  depthBiasTiles: 1,
  moveCostTiles: 0.01,
  ignoreZeroDamageHits: false,
  crossHoneyRings: false,
  dealtWeight: 0,
  maxVerifications: 3,
  retrySteps: 6,
};

const NO_KEYS = { north: false, south: false, east: false, west: false };
/** The shard id the simulation gives honey's touch (`advanceSimulation`). */
const HONEY_HIT_SHARD_ID = 0;

/** Where `position` lies against the arena's honey rings: beyond one's outer edge, within every inner edge, or neither. */
export function honeyRingSide(arena: Arena, position: Vector2): "outside" | "inside" | "between" {
  const distance = Math.hypot(position.x - arena.shape.centerTiles.x, position.y - arena.shape.centerTiles.y);
  let inside = true;
  for (const { region } of arena.hazards) {
    if (region.shape !== "annulus") continue;
    if (distance > region.outerRadiusTiles) return "outside";
    if (distance >= region.innerRadiusTiles) inside = false;
  }
  return inside ? "inside" : "between";
}
const DEATH_PENALTY = 1e6;
const HIT_PENALTY = 50;
const GOAL_TOLERANCE_TILES = 0.25;
function toward(from: Vector2, goal: Vector2 | null): Move {
  if (!goal) return null;
  const x = goal.x - from.x;
  const y = goal.y - from.y;
  const distance = Math.hypot(x, y);
  return distance <= GOAL_TOLERANCE_TILES ? null : { x: x / distance, y: y / distance };
}

function step(state: SimulationState, input: SimulationInput): AdvanceResult {
  state.accumulatorSeconds = 0;
  return advanceSimulation(state, state.config.simulation.fixedStepSeconds, input);
}

/** A call, so TypeScript does not keep `phase` narrowed across a step that reassigns it. */
function isDead(state: SimulationState): boolean {
  return state.phase === "ended";
}

/**
 * A plan's worth over the frames from `fromTick` on: death is worst, then
 * each counted hit and the HP it took, less the weapon damage dealt.
 */
function planScore(
  frames: ReadonlyMap<number, Frame>,
  fromTick: number,
  end: SimulationState,
  dealtWeight: number,
): number {
  if (end.phase === "ended") return -DEATH_PENALTY + end.ticksElapsed;
  let score = 0;
  for (const [tick, frame] of frames)
    if (tick >= fromTick)
      score += dealtWeight * frame.dealtHp - HIT_PENALTY * frame.hits - frame.damageHp;
  return score;
}

function hitsFrom(frames: ReadonlyMap<number, Frame>, fromTick: number): number {
  let hits = 0;
  for (const [tick, frame] of frames) if (tick >= fromTick) hits += frame.hits;
  return hits;
}

/** The move with the weapon aimed at the nearest enemy it can hurt. */
function inputFor(state: SimulationState, move: Move): SimulationInput {
  const target = targetOf(state);
  const { x, y } = state.player.positionTiles;
  const body = target && bodyCenterOf(state.config, target);
  return {
    ...NO_KEYS,
    ...(move && { moveVector: move }),
    aimRadians: body ? Math.atan2(body.y - y, body.x - x) : null,
  };
}

export class Bot {
  private readonly options: BotOptions;
  private readonly moves: readonly Move[];
  /** Overrides of the strategy, by fixed step. */
  private plan: Plan = new Map();
  private frames = new Map<number, Frame>();
  /** Full copies along the look-ahead, by fixed step, so a dodge is confirmed from where it starts. */
  private snapshots = new Map<number, SimulationState>();
  private ahead: SimulationState | null = null;
  /** The strategy's last answer per full copy. */
  private readonly goals = new WeakMap<SimulationState, { goal: Vector2 | null }>();
  /** Counters for the lab. */
  replans = 0;
  verifications = 0;
  cleanVerifications = 0;
  /** Re-plans that found no clean path, and those whose clean paths all failed confirmation. */
  trapped = 0;
  mismatched = 0;
  /** Set outside a honey ring, cleared inside it (`crossHoneyRings`). */
  private crossingHoney = false;

  constructor(options: BotOptions = DEFAULT_BOT_OPTIONS) {
    this.options = options;
    const moves: Move[] = [null];
    for (let index = 0; index < options.directions; index++) {
      const angle = (index / options.directions) * 2 * Math.PI;
      moves.push({ x: Math.cos(angle), y: Math.sin(angle) });
    }
    this.moves = moves;
  }

  /** The input for the fixed step `state` is about to take. Call once per step. */
  next(state: SimulationState): SimulationInput {
    const tick = state.ticksElapsed;
    const expected = this.frames.get(tick)?.playerStart;
    const { x, y } = state.player.positionTiles;
    const wasCrossing = this.crossingHoney;
    if (this.options.crossHoneyRings) {
      const side = honeyRingSide(state.config.arena, state.player.positionTiles);
      if (side === "outside") this.crossingHoney = true;
      else if (side === "inside") this.crossingHoney = false;
    }
    // The real fight left the predicted timeline (or this is the first step), or honey now counts differently: start over from it.
    if (!this.ahead || !expected || expected.x !== x || expected.y !== y || wasCrossing !== this.crossingHoney) {
      this.ahead = cloneSimulation(state);
      this.frames.clear();
      this.snapshots.clear();
      this.plan = new Map();
    }
    for (const key of this.frames.keys()) if (key < tick) this.frames.delete(key);
    for (const key of this.snapshots.keys()) if (key < tick) this.snapshots.delete(key);

    const sawHit = this.extend(
      this.ahead,
      tick + this.options.horizonSteps,
      this.plan,
      this.frames,
      this.snapshots,
    );
    const hitScheduled = isDead(this.ahead) || hitsFrom(this.frames, tick) > 0;
    if (sawHit || (hitScheduled && tick % this.options.retrySteps === 0)) this.replan(state);
    return this.frames.get(tick)!.input;
  }

  private goalOf(state: SimulationState): Vector2 | null {
    const cached = this.goals.get(state);
    if (cached && state.ticksElapsed % this.options.strategySteps !== 0) return cached.goal;
    const goal = this.options.strategy(state);
    this.goals.set(state, { goal });
    return goal;
  }

  /** Runs a full copy along `plan` up to `untilTick`, recording frames and snapshots. Returns whether a new hit landed. */
  private extend(
    state: SimulationState,
    untilTick: number,
    plan: Plan,
    frames: Map<number, Frame>,
    snapshots: Map<number, SimulationState>,
  ): boolean {
    let sawHit = false;
    while (state.ticksElapsed < untilTick && state.phase === "playing") {
      const tick = state.ticksElapsed;
      // On the steps the strategy is asked again, so a copy resumed from here replays this timeline exactly.
      if (tick % this.options.strategySteps === 0) snapshots.set(tick, cloneSimulation(state));
      const goal = this.goalOf(state);
      const playerStart = state.player.positionTiles;
      // The step moves each shard in place, so the shards of before the step and their old positions give every shard's travel, expired ones included.
      const before = state.shards.map((shard) => ({ shard, start: shard.positionTiles }));
      const bombs = state.bombs;
      const firstNewId = state.nextShardId;
      const planned = plan.get(tick);
      const input = inputFor(state, planned !== undefined ? planned : toward(playerStart, goal));
      const result = step(state, input);

      const segments: Segment[] = before.map(({ shard, start }) => ({
        id: shard.id,
        projectileId: shard.projectileId,
        orientationRadians: shard.orientationRadians,
        start,
        end: shard.positionTiles,
      }));
      for (const shard of state.shards)
        if (shard.id >= firstNewId)
          segments.push({
            id: shard.id,
            projectileId: shard.projectileId,
            orientationRadians: shard.orientationRadians,
            start: shard.positionTiles,
            end: shard.positionTiles,
          });
      const blasts: Frame["blasts"] = [];
      for (const bomb of bombs)
        if (bomb.ageSeconds >= bomb.lifetimeSeconds)
          blasts.push({
            center: bomb.detonationTargetTiles,
            radiusTiles: bombOf(state.config, bomb.projectileId).detonationRadiusTiles,
          });
      const contacts: Frame["contacts"] = [];
      for (const enemy of state.enemies) {
        const archetype = archetypeOf(state.config, enemy.archetypeId);
        const phase = archetype.phases[enemy.phaseIndex];
        const damage = phase?.contactDamageHp ?? archetype.contactDamageHp;
        if (damage === 0 && archetype.contactConditions.length === 0) continue;
        contacts.push({
          ...bodyCenterOf(state.config, enemy),
          radius: boundingRadius(archetype.verticesTiles),
        });
      }
      let hits = 0;
      let damageHp = 0;
      for (const hit of result.acceptedHits) {
        if (this.options.ignoreZeroDamageHits && hit.damageHp === 0) continue;
        if (this.crossingHoney && hit.shardId === HONEY_HIT_SHARD_ID) continue;
        hits++;
        damageHp += hit.damageHp;
      }
      let dealtHp = 0;
      for (const event of result.events) if (event.kind === "enemy-damaged") dealtHp += event.amountHp;
      frames.set(tick, { playerStart, input, segments, blasts, contacts, hits, damageHp, dealtHp });
      if (hits > 0 || isDead(state)) sawHit = true;
    }
    return sawHit;
  }

  private replan(state: SimulationState): void {
    this.replans++;
    const tick = state.ticksElapsed;
    const untilTick = tick + this.options.horizonSteps;
    // Every search sees the world and the plan it started from, whatever is adopted on the way.
    const searchFrames = this.frames;
    const searchSnapshots = this.snapshots;
    const searchPlan = this.plan;
    const searchAhead = this.ahead!;
    const { dealtWeight, macroSteps, moveCostTiles, depthBiasTiles, maxExpansions } = this.options;
    let bestScore = planScore(this.frames, tick, this.ahead!, dealtWeight);

    const verify = (plan: Plan, startTick: number): boolean => {
      // Resume from the last full copy at or before the dodge starts: the timeline is unchanged up to there.
      let originTick = -1;
      for (const key of searchSnapshots.keys())
        if (key <= startTick && key > originTick) originTick = key;
      const copy = cloneSimulation(originTick > tick ? searchSnapshots.get(originTick)! : state);
      const frames = new Map<number, Frame>();
      for (const [key, frame] of searchFrames) if (key < copy.ticksElapsed) frames.set(key, frame);
      const snapshots = new Map<number, SimulationState>();
      for (const [key, snapshot] of searchSnapshots)
        if (key < copy.ticksElapsed) snapshots.set(key, snapshot);
      this.extend(copy, untilTick, plan, frames, snapshots);
      const score = planScore(frames, tick, copy, dealtWeight);
      if (score > bestScore) {
        bestScore = score;
        this.plan = plan;
        this.ahead = copy;
        this.frames = frames;
        this.snapshots = snapshots;
      }
      const clean = hitsFrom(frames, tick) === 0 && !isDead(copy);
      this.verifications++;
      if (clean) this.cleanVerifications++;
      // A clean plan ends the search only once it is the one in force: it may deal too little to be worth it.
      return clean && this.plan === plan;
    };

    const margins = this.options.marginTiles > 0 ? [this.options.marginTiles, 0] : [0];
    let sawClean = false;
    for (const margin of margins) {
      let verifications = 0;
      const paths = findPaths({
        state,
        frames: searchFrames,
        plan: searchPlan,
        aheadPosition: searchAhead.player.positionTiles,
        aheadDead: isDead(searchAhead),
        moves: this.moves,
        marginTiles: margin,
        macroSteps,
        moveCostTiles,
        depthBiasTiles,
        maxExpansions,
      });
      for (const path of paths) {
        // With a margin, a path that is not clean may only graze: the true body's pass decides.
        if (!path.clean && margin > 0) continue;
        if (path.clean) sawClean = true;
        verifications++;
        if (verify(path.plan, path.startTick)) return;
        if (verifications >= this.options.maxVerifications) break;
      }
    }
    if (sawClean) this.mismatched++;
    else this.trapped++;
  }
}

export type BotRun = Readonly<{
  outcome: "cleared" | "death" | "timeout";
  elapsedSeconds: number;
  hitsTaken: number;
  healthHp: number;
  /** The input of every fixed step, in order: enough to replay the run. */
  inputs: readonly SimulationInput[];
  /** Every hit taken: the fixed step, and the source (a shard id, 0 for honey, negative for an enemy's touch). */
  hits: readonly Readonly<{ tick: number; shardId: number; damageHp: number }>[];
  bot: Bot;
}>;

/** Plays `state` to its end (or `maxSeconds`, or until `stop` holds before a step), mutating it. */
export function runBot(
  state: SimulationState,
  maxSeconds: number,
  options: BotOptions = DEFAULT_BOT_OPTIONS,
  stop: (state: SimulationState) => boolean = () => false,
): BotRun {
  const bot = new Bot(options);
  const inputs: SimulationInput[] = [];
  const hits: { tick: number; shardId: number; damageHp: number }[] = [];
  while (state.phase === "playing" && state.elapsedSeconds < maxSeconds && !stop(state)) {
    const input = bot.next(state);
    inputs.push(input);
    const tick = state.ticksElapsed;
    for (const hit of step(state, input).acceptedHits)
      hits.push({ tick, shardId: hit.shardId, damageHp: hit.damageHp });
  }
  return {
    outcome: state.phase === "cleared" ? "cleared" : state.phase === "ended" ? "death" : "timeout",
    elapsedSeconds: state.elapsedSeconds,
    hitsTaken: state.hitsTaken,
    healthHp: state.player.healthHp,
    inputs,
    hits,
    bot,
  };
}
