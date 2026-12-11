import { archetypeOf } from "../../config/encounter";
import type { Vector2 } from "../../models";
import type { AttemptResult } from "../../session/session";
import { currentPhaseOf } from "../../simulation/phases";
import type { SimulationState } from "../../simulation/simulation";
import type { FrameEvents, SessionPhase } from "./types";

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

  /** Forgets the previous attempt, so the next frame is a baseline with no events. */
  reset(): void {
    this.seenEnemies = null;
    this.phaseIndex = null;
    this.countdownWhole = null;
    this.sessionPhase = null;
    this.endReported = false;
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

    return {
      countdownTick,
      started,
      phaseChange,
      enemiesSpawned,
      enemiesRemoved,
      shotsFired,
      ended,
    };
  }
}
