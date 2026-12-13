import type { Vector2 } from "../../../models";
import type { FxFrame } from "../types";
import { juicePalette } from "./juice-palette";
import type { BurstSpec, ParticleField } from "./particle-field";

const WEAPON_SPARK_INTERVAL_SECONDS = 0.12;
const TRAIL_MIN_STEP_TILES = 0.015;
const TRAIL_MAX_STEP_TILES = 2; // a larger jump is a teleport or reset, not movement
const CONFETTI_SECONDS = 1.6;
const CONFETTI_PER_SECOND = 90;
const GRAZE_SPARKS = 3;
const GRAZE_SPREAD_RADIANS = 0.4;
const GRAZE_SPARK_SPEED = 6; // tiles per second
const MAX_SHAKE_CSS_PIXELS = 6;

/** Particle counts shrink under reduced motion. */
const REDUCED_COUNT_SCALE = 0.3;

export function shakeStrengthCssPixels(damageHp: number): number {
  return Math.min(MAX_SHAKE_CSS_PIXELS, 1.5 + damageHp / 15);
}

/**
 * Turns frame events into particles. Pure: it only writes into the two
 * fields, so it is testable without Phaser. `over` draws above shots,
 * `under` below the bodies.
 */
export class EventEffects {
  private weaponCooldownSeconds = 0;
  private lastPlayer: Vector2 | null = null;
  private lastBoss: Vector2 | null = null;
  private confettiSecondsLeft = 0;
  /** Confetti pieces due but not yet emitted, kept fractional. */
  private confettiOwed = 0;
  private confettiSources: Vector2[] = [];

  private readonly over: ParticleField;
  private readonly under: ParticleField;
  private readonly reducedMotion: boolean;
  /** Called with the strength (CSS pixels) of a screen shake to start. */
  private readonly onShake: (strengthCssPixels: number) => void;

  constructor(
    over: ParticleField,
    under: ParticleField,
    reducedMotion: boolean,
    onShake: (strengthCssPixels: number) => void,
  ) {
    this.over = over;
    this.under = under;
    this.reducedMotion = reducedMotion;
    this.onShake = onShake;
  }

  reset(): void {
    this.weaponCooldownSeconds = 0;
    this.lastPlayer = null;
    this.lastBoss = null;
    this.confettiSecondsLeft = 0;
    this.confettiOwed = 0;
    this.confettiSources = [];
  }

  frame(frame: FxFrame): void {
    const { state, derived } = frame;
    const dt = frame.deltaSeconds;
    this.weaponCooldownSeconds -= dt;
    const player = state.player.positionTiles;
    const boss =
      state.enemies.find((e) => e.archetypeId === state.config.primaryArchetypeId)
        ?.positionTiles ?? null;
    if (boss) this.lastBoss = { x: boss.x, y: boss.y };

    if (derived.started) {
      this.ring(player, 2.4, juicePalette.go, 0.5, 0.7, 0.07);
      this.dots(player, 10, 2, 5, juicePalette.hitSparks, 0.45, 0.06);
    }
    for (const hit of frame.hits) {
      const at = hit.positionTiles;
      this.dots(at, 16, 3, 8, juicePalette.hitSparks, 0.4, 0.1);
      this.ring(at, 1.7, juicePalette.hitRing, 0.28, 0.9, 0.1);
      if (!this.reducedMotion) this.onShake(shakeStrengthCssPixels(hit.damageHp));
    }
    for (const at of derived.grazes) this.graze(at, player);
    if (derived.grazes.length > 0) this.ring(player, 0.75, juicePalette.grazeRing, 0.18, 0.7, 0.3);
    for (const bomb of frame.detonations) {
      const at = bomb.positionTiles;
      this.ring(at, bomb.radiusTiles, juicePalette.bombRing, 0.45, 0.8, 0.12);
      this.dots(at, 14, 1.5, 6, juicePalette.bombDebris, 0.7, 0.1, 2);
    }
    for (const event of frame.events) {
      if (event.kind !== "enemy-damaged" || event.source !== "weapon") continue;
      if (event.killed) {
        this.dots(event.positionTiles, 24, 2, 8, juicePalette.killBurst, 0.5, 0.09);
      } else if (this.weaponCooldownSeconds <= 0) {
        this.weaponCooldownSeconds = WEAPON_SPARK_INTERVAL_SECONDS;
        this.dots(event.positionTiles, 3, 1, 3, juicePalette.weaponSparks, 0.25, 0.05);
      }
    }
    for (const gone of derived.enemiesRemoved)
      this.dots(gone.positionTiles, 14, 0.5, 2.5, juicePalette.deathPuff, 0.7, 0.14, 2.5);
    for (const born of derived.enemiesSpawned)
      this.ring(born.positionTiles, 0.2, juicePalette.spawnRing, 0.3, 0.7, 1.1);
    if (derived.phaseChange && this.lastBoss) {
      const tint =
        juicePalette.telegraph[derived.phaseChange.telegraphColor] ??
        juicePalette.telegraph.white!;
      this.ring(this.lastBoss, 7, tint, 0.8, 0.7, 0.35);
      this.ring(this.lastBoss, 4.5, tint, 0.55, 0.5, 0.3);
    }
    if (derived.ended?.outcome === "death") this.playerDeath(player);
    if (derived.ended?.outcome === "cleared") {
      this.confettiSecondsLeft = CONFETTI_SECONDS;
      this.confettiOwed = 0;
      this.confettiSources = [{ ...player }];
      if (this.lastBoss) this.confettiSources.push(this.lastBoss);
    }
    this.confetti(dt);
    this.trail(frame, player);
  }

  /** A few quick sparks leap from the shot toward the player; small, so no bullet is hidden. */
  private graze(from: Vector2, to: Vector2): void {
    const toward = Math.atan2(to.y - from.y, to.x - from.x);
    const count = this.reducedMotion ? 1 : GRAZE_SPARKS;
    for (let i = 0; i < count; i++) {
      const angle = toward + (i - (GRAZE_SPARKS - 1) / 2) * GRAZE_SPREAD_RADIANS;
      this.over.emit({
        xTiles: from.x,
        yTiles: from.y,
        vxTilesPerSecond: Math.cos(angle) * GRAZE_SPARK_SPEED,
        vyTilesPerSecond: Math.sin(angle) * GRAZE_SPARK_SPEED,
        dragPerSecond: 5,
        lifeSeconds: 0.16,
        color: juicePalette.grazeSparks[i % juicePalette.grazeSparks.length]!,
        startSizeTiles: 0.06,
        endSizeTiles: 0.02,
        alpha: 0.9,
      });
    }
  }

  private playerDeath(at: Vector2): void {
    this.dots(at, 30, 1.5, 7, juicePalette.shatter, 1.2, 0.1, 2.2);
    this.ring(at, 3.5, juicePalette.deathRing, 1.4, 0.8, 0.2);
  }

  private confetti(dt: number): void {
    if (this.confettiSecondsLeft <= 0) return;
    this.confettiSecondsLeft -= dt;
    // Carry the fraction between frames, so the rate does not depend on the display's frame rate.
    this.confettiOwed += CONFETTI_PER_SECOND * dt * this.scale(1);
    const perSource = Math.floor(this.confettiOwed / this.confettiSources.length);
    this.confettiOwed -= perSource * this.confettiSources.length;
    for (const source of this.confettiSources)
      this.over.burst(
        this.spec(source, perSource, 2, 7, juicePalette.confetti, 1.4, 0.09, 1.6),
      );
  }

  private trail(frame: FxFrame, player: Vector2): void {
    const last = this.lastPlayer;
    this.lastPlayer = { x: player.x, y: player.y };
    if (!last || frame.activeSeconds <= 0 || this.reducedMotion) return;
    const step = Math.hypot(player.x - last.x, player.y - last.y);
    if (step < TRAIL_MIN_STEP_TILES || step > TRAIL_MAX_STEP_TILES) return;
    this.under.emit({
      xTiles: last.x,
      yTiles: last.y,
      lifeSeconds: 0.35,
      color: juicePalette.trail,
      startSizeTiles: 0.16,
      endSizeTiles: 0.03,
      alpha: 0.28,
    });
  }

  private scale(count: number): number {
    return this.reducedMotion ? count * REDUCED_COUNT_SCALE : count;
  }

  private spec(
    at: Vector2,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    colors: readonly number[],
    life: number,
    size: number,
    drag = 3,
  ): BurstSpec {
    return {
      xTiles: at.x,
      yTiles: at.y,
      count,
      speedMinTilesPerSecond: minSpeed,
      speedMaxTilesPerSecond: maxSpeed,
      lifeMinSeconds: life * 0.6,
      lifeMaxSeconds: life,
      sizeTiles: size,
      dragPerSecond: drag,
      alpha: 0.85,
      colors,
    };
  }

  private dots(
    at: Vector2,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    colors: readonly number[],
    life: number,
    size: number,
    drag = 3,
  ): void {
    const n = this.reducedMotion
      ? Math.max(1, Math.round(count * REDUCED_COUNT_SCALE))
      : count;
    this.over.burst(this.spec(at, n, minSpeed, maxSpeed, colors, life, size, drag));
  }

  /** `fromTiles` and `toTiles` are ring radii; a converging ring has from > to. */
  private ring(
    at: Vector2,
    toTiles: number,
    color: number,
    life: number,
    alpha: number,
    fromTiles: number,
  ): void {
    this.over.emit({
      kind: "ring",
      xTiles: at.x,
      yTiles: at.y,
      lifeSeconds: life,
      color,
      alpha,
      startSizeTiles: fromTiles,
      endSizeTiles: toTiles,
    });
  }
}
