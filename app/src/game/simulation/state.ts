import type {
  AcceptedHit,
  BombState,
  DrillSelection,
  EnemyState,
  PlayerState,
  ShardState,
  SimulationEvent,
  Vector2,
} from "../models";
import type { DebugSettings } from "../config/debug";
import type { EncounterConfig } from "../config/encounter/types";
import { nextSeed, unitFromSeed } from "./random";

export type SimulationState = {
  config: EncounterConfig;
  debugSettings: DebugSettings;
  collisionBoundingRadiusTiles: number;
  nextShardId: number;
  nextEnemyId: number;
  /** Elapsed time of the next scheduled spawn. */
  nextSpawnSeconds: number;
  /** Generator cursor. Plain data, so the state stays structuredClone-able. */
  randomSeed: number;
  rulesVersion: string;
  /**
   * The active drill selection: a sorted set of top-level phases plus a Loop
   * flag. `null` is the normal full fight. Only the primary enemy is drilled.
   */
  drill: DrillSelection | null;
  /** "ended" means the player died; "cleared" means a drained boss's health reached zero. */
  phase: "playing" | "ended" | "cleared";
  hitsTaken: number;
  player: PlayerState;
  /** Insertion-ordered so a fixed input sequence stays reproducible. */
  enemies: EnemyState[];
  shards: ShardState[];
  /** Bombs live apart from shards (N22) but share their id sequence (N23). */
  bombs: BombState[];
  ticksElapsed: number;
  elapsedSeconds: number;
  /** Plan V59: the clock the survive goal reads; runs faster than `ticksElapsed` while a zone is lit. */
  surviveClockTicks: number;
  surviveZoneChargeSteps: number;
  /** Gap E17: the player stood within the zone's outer radius on the last step (false without an outer ring or at rest). */
  surviveZoneInOuter: boolean;
  /** Plan V61 DC-V61-6: the strike multiplier the last step's survive clock used; 1 when the sword touched nothing. */
  strikeClockMultiplier: number;
  accumulatorSeconds: number;
};

export type DetonationEvent = Readonly<{
  projectileId: string;
  positionTiles: Vector2;
  radiusTiles: number;
}>;

export type AdvanceResult = Readonly<{
  stepsExecuted: number;
  discardedSeconds: number;
  acceptedHits: readonly AcceptedHit[];
  detonations: readonly DetonationEvent[];
  /** Plan V38 D-38-1: this update's damage and heal events, in emission order. */
  events: readonly SimulationEvent[];
}>;

/** The one place events are appended, so later kinds reuse it (plan V38 D-38-1). */
export function pushSimulationEvent(
  events: SimulationEvent[],
  event: SimulationEvent,
): void {
  events.push(Object.freeze(event));
}
export const fullTurnRadians = 2 * Math.PI;

/**
 * Places and appends one enemy on the spawn ring.
 *
 * The chosen bearing is the one diametrically opposite the player's bearing
 * from the arena centre, offset by the golden angle per concurrent spawn so two
 * enemies never land on the same point (G12, G15). When the player stands
 * exactly at the centre that bearing is undefined - which is the case at t = 0,
 * the default opening - so the bearing is drawn from the injected generator
 * (G13, G14).
 */
/** Advances the simulation's generator cursor and returns a value in [0, 1). */
export function nextUnitRandom(state: SimulationState): number {
  state.randomSeed = nextSeed(state.randomSeed);
  return unitFromSeed(state.randomSeed);
}

/** Picks one item with exactly one generator draw. */
export function pickRandom<T>(state: SimulationState, items: readonly T[]): T {
  return items[Math.floor(nextUnitRandom(state) * items.length)];
}

/**
 * Reads `state.phase` through an opaque call so TS does not keep narrowing
 * it to an earlier-checked literal across the fixed-step loop below, where
 * the weapon step can reassign it mid-iteration.
 */
export function currentPhase(state: SimulationState): SimulationState["phase"] {
  return state.phase;
}
