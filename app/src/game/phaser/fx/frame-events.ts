import { archetypeOf } from "../../config/encounter";
import type { Vector2 } from "../../models";
import type { AttemptResult } from "../../session/session";
import { currentPhaseOf } from "../../simulation/phases";
import type { SimulationState } from "../../simulation/simulation";
import type { FrameEvents, SessionPhase } from "./types";

/** Centre distance under which a passing shard counts as a graze (the hit square reaches 0.5 on each axis, 0.71 at its corners). */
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
  /** Shards inside the graze radius that have not hit, with their latest position there. */
  private nearMisses = new Map<number, Vector2>();

  /** Forgets the previous attempt, so the next frame is a baseline with no events. */
  reset(): void {
    this.seenEnemies = null;
    this.phaseIndex = null;
    this.countdownWhole = null;
    this.sessionPhase = null;
    this.endReported = false;
    this.grazed = new Set();
    this.nearMisses = new Map();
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

    const whole = sessionPhase === "countdown" ? Math.ceil(countdownRemainingSeconds) : null;
    const countdownTick =
      whole !== null && whole > 0 && whole !== this.countdownWhole ? whole : null;
    this.countdownWhole = whole;
    const started = this.sessionPhase === "countdown" && sessionPhase === "playing";
    this.sessionPhase = sessionPhase;

    const ended = result && !this.endReported ? result : null;
    if (result) this.endReported = true;

    const grazes = this.findGrazes(state, sessionPhase);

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

  /**
   * A shard grazes once in its life, at its last position inside the radius, when it leaves the
   * radius or expires there without having hit: a shard still inside may yet hit. The sets are
   * rebuilt from live shards each frame so they cannot grow.
   * shortcut: a shard that hits and expires within one rendered frame counts as a graze; rare, as
   * shards expire only by lifetime.
   */
  private findGrazes(state: SimulationState, sessionPhase: SessionPhase): Vector2[] {
    // No baseline check: after a reset nearMisses is empty, so the first frame can only record.
    const playing = sessionPhase === "playing";
    const player = state.player.positionTiles;
    const grazes: Vector2[] = [];
    const grazed = new Set<number>();
    const nearMisses = new Map<number, Vector2>();
    const live = new Set<number>();
    const graze = (id: number, at: Vector2) => {
      grazed.add(id);
      if (grazes.length < MAX_GRAZES_PER_FRAME) grazes.push(at);
    };
    for (const shard of state.shards) {
      live.add(shard.id);
      if (this.grazed.has(shard.id)) grazed.add(shard.id);
      else if (playing && !shard.hasHitPlayer) {
        const { x, y } = shard.positionTiles;
        const last = this.nearMisses.get(shard.id);
        if (Math.hypot(x - player.x, y - player.y) <= GRAZE_RADIUS_TILES) nearMisses.set(shard.id, { x, y });
        else if (last) graze(shard.id, last);
      }
    }
    if (playing) for (const [id, at] of this.nearMisses) if (!live.has(id)) graze(id, at);
    this.grazed = grazed;
    this.nearMisses = nearMisses;
    return grazes;
  }
}
