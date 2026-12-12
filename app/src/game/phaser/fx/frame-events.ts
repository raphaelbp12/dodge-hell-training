import { archetypeOf } from "../../config/encounter";
import type { Vector2 } from "../../models";
import type { AttemptResult } from "../../session/session";
import { currentPhaseOf } from "../../simulation/phases";
import type { SimulationState } from "../../simulation/simulation";
import type { FrameEvents, SessionPhase } from "./types";

/** Centre distance under which a passing shard counts as a graze (player hitbox is about 0.56 x 0.78 tiles). */
export const GRAZE_RADIUS_TILES = 0.75;
export const MAX_GRAZES_PER_FRAME = 4;

type SeenEnemy = { archetypeId: string; positionTiles: Vector2 };

/**
 * Derives per-frame events by comparing the state with the previous frame's.
 * Pure bookkeeping: it reads the state and never changes it.
 */
export class FrameEventTracker {
  private seenEnemies: Map<number, SeenEnemy> | null = null;
  private nextShotId = 0;
  private phaseIndex: number | null = null;
  private countdownWhole: number | null = null;
  private sessionPhase: SessionPhase | null = null;
  private endReported = false;
  private grazed = new Set<number>();

  /** Forgets the previous attempt, so the next frame is a baseline with no events. */
  reset(): void {
    this.seenEnemies = null;
    this.phaseIndex = null;
    this.countdownWhole = null;
    this.sessionPhase = null;
    this.endReported = false;
    this.grazed = new Set();
  }

  step(
    state: SimulationState,
    sessionPhase: SessionPhase,
    countdownRemainingSeconds: number,
    result: AttemptResult | null,
  ): FrameEvents {
    const baseline = this.seenEnemies === null;
    const previous = this.seenEnemies ?? new Map<number, SeenEnemy>();
    const current = new Map<number, SeenEnemy>();
    const enemiesSpawned = [];
    for (const enemy of state.enemies) {
      current.set(enemy.id, {
        archetypeId: enemy.archetypeId,
        positionTiles: { ...enemy.positionTiles },
      });
      if (!baseline && !previous.has(enemy.id)) enemiesSpawned.push(enemy);
    }
    const enemiesRemoved = [];
    for (const [id, enemy] of previous)
      if (!current.has(id)) enemiesRemoved.push({ id, ...enemy });
    this.seenEnemies = current;

    const shotsFired = baseline ? 0 : Math.max(0, state.nextShardId - this.nextShotId);
    this.nextShotId = state.nextShardId;

    const primary = state.enemies.find(
      (enemy) => enemy.archetypeId === state.config.primaryArchetypeId,
    );
    let phaseChange: FrameEvents["phaseChange"] = null;
    if (primary) {
      if (this.phaseIndex !== null && primary.phaseIndex !== this.phaseIndex)
        phaseChange = {
          phaseIndex: primary.phaseIndex,
          telegraphColor: currentPhaseOf(
            archetypeOf(state.config, primary.archetypeId),
            primary,
          ).telegraphColor,
        };
      this.phaseIndex = primary.phaseIndex;
    }

    const whole = sessionPhase === "home" ? Math.ceil(countdownRemainingSeconds) : null;
    const countdownTick =
      whole !== null && whole > 0 && whole !== this.countdownWhole ? whole : null;
    this.countdownWhole = whole;
    const started = this.sessionPhase === "home" && sessionPhase === "playing";
    this.sessionPhase = sessionPhase;

    const ended = result && !this.endReported ? result : null;
    if (result) this.endReported = true;

    const grazes = this.findGrazes(state, sessionPhase, baseline);

    return {
      countdownTick,
      started,
      phaseChange,
      enemiesSpawned,
      enemiesRemoved,
      shotsFired,
      grazes,
      ended,
    };
  }

  /** Each shard grazes once in its life; the set is pruned to live shards so it cannot grow. */
  private findGrazes(state: SimulationState, sessionPhase: SessionPhase, baseline: boolean): Vector2[] {
    const grazes: Vector2[] = [];
    const alive = new Set<number>();
    const player = state.player.positionTiles;
    for (const shard of state.shards) {
      if (this.grazed.has(shard.id)) alive.add(shard.id);
      else if (
        !baseline &&
        sessionPhase === "playing" &&
        !shard.hasHitPlayer &&
        grazes.length < MAX_GRAZES_PER_FRAME &&
        Math.hypot(shard.positionTiles.x - player.x, shard.positionTiles.y - player.y) <=
          GRAZE_RADIUS_TILES
      ) {
        alive.add(shard.id);
        grazes.push({ x: shard.positionTiles.x, y: shard.positionTiles.y });
      }
    }
    this.grazed = alive;
    return grazes;
  }
}
