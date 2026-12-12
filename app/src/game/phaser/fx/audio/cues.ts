import type { SimulationState } from "../../../simulation/simulation";
import { PALADIN_STATS } from "../../../config/stats";
import type { FxFrame } from "../types";
import { AUDIO_POLICY } from "./policy";

export type Cue =
  | { kind: "tick"; second: number }
  | { kind: "go" }
  | { kind: "detonation" }
  | { kind: "phase" }
  | { kind: "spawn" }
  | { kind: "death" }
  | { kind: "weapon"; bossHealthFraction: number }
  | { kind: "volley" }
  | { kind: "graze"; step: number }
  | { kind: "defeat" }
  | { kind: "victory" };

/** Counts grazes in quick succession so each tick rises a step; resets after a quiet spell. */
export class GrazeRun {
  private last = -Infinity;
  private step = 0;

  next(now: number): number {
    this.step = now - this.last > AUDIO_POLICY.graze.runResetSeconds ? 0 : Math.min(this.step + 1, AUDIO_POLICY.graze.maxSteps);
    this.last = now;
    return this.step;
  }

  reset(): void {
    this.last = -Infinity;
    this.step = 0;
  }
}

/** Allows one event per `gapSeconds` of audio time; the rest are dropped, never queued. */
export class RateLimiter {
  private last = -Infinity;
  private gapSeconds: number;

  constructor(gapSeconds: number) {
    this.gapSeconds = gapSeconds;
  }

  allow(now: number): boolean {
    if (now - this.last < this.gapSeconds) return false;
    this.last = now;
    return true;
  }

  reset(): void {
    this.last = -Infinity;
  }
}

export function primaryEnemy(state: SimulationState) {
  return state.enemies.find(
    (enemy) => enemy.archetypeId === state.config.primaryArchetypeId,
  );
}

/** The primary boss's health as 0..1, or null when it has no health bar (Crystal Worm). */
export function bossHealthFraction(state: SimulationState): number | null {
  const boss = primaryEnemy(state);
  if (!boss || boss.healthHp === null || !boss.maxHealthHp) return null;
  return Math.min(1, Math.max(0, boss.healthHp / boss.maxHealthHp));
}

export function isLowHealth(healthHp: number): boolean {
  return healthHp > 0 && healthHp < PALADIN_STATS.healthHp * AUDIO_POLICY.heartbeat.healthFraction;
}

/** Maps one frame to the sound cues it calls for, before any rate limiting. */
export function cuesOf(frame: FxFrame): Cue[] {
  const { derived } = frame;
  const cues: Cue[] = [];
  if (derived.countdownTick !== null) cues.push({ kind: "tick", second: derived.countdownTick });
  if (derived.started) cues.push({ kind: "go" });
  if (frame.detonations.length > 0) cues.push({ kind: "detonation" });
  if (derived.phaseChange) cues.push({ kind: "phase" });
  if (derived.enemiesSpawned.length > 0) cues.push({ kind: "spawn" });
  if (derived.enemiesRemoved.length > 0) cues.push({ kind: "death" });
  if (frame.events.some((event) => event.kind === "enemy-damaged" && event.source === "weapon")) {
    cues.push({ kind: "weapon", bossHealthFraction: bossHealthFraction(frame.state) ?? 1 });
  }
  if (derived.grazes.length > 0) cues.push({ kind: "graze", step: 0 });
  if (derived.shotsFired > 0) cues.push({ kind: "volley" });
  if (derived.ended) {
    cues.push({ kind: derived.ended.outcome === "cleared" ? "victory" : "defeat" });
  }
  return cues;
}
