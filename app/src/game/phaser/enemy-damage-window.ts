/** Sums weapon-zone damage per enemy into one number per window (D-36-4); read from health changes, so the simulation is untouched. */

export interface EnemyDamageNumber {
  enemyId: number;
  archetypeId: string;
  damageHp: number;
  /** The enemy's last known position, where the number is created. */
  positionTiles: TilePoint;
}

import {
  DamageNumberField,
  type HitboxXRange,
  type TilePoint,
} from "./damage-numbers";

interface Window {
  archetypeId: string;
  lastPositionTiles: TilePoint;
  lastHealthHp: number;
  pendingHp: number;
  openedAtSeconds: number | null;
}

export class EnemyDamageWindows {
  private readonly windows = new Map<number, Window>();

  private readonly intervalSeconds: number;

  constructor(intervalSeconds: number) {
    this.intervalSeconds = intervalSeconds;
  }

  /** Records the enemy's health at `elapsedSeconds`; returns a number when its window has closed. */
  observe(
    enemyId: number,
    archetypeId: string,
    healthHp: number | null,
    elapsedSeconds: number,
    positionTiles: TilePoint,
  ): EnemyDamageNumber[] {
    if (healthHp === null) return [];
    const window = this.windows.get(enemyId) ?? {
      archetypeId,
      lastPositionTiles: positionTiles,
      lastHealthHp: healthHp,
      pendingHp: 0,
      openedAtSeconds: null,
    };
    this.windows.set(enemyId, window);
    // Only drops count; healing moves the baseline up but never cancels earlier loss.
    const lost = window.lastHealthHp - healthHp;
    window.lastHealthHp = healthHp;
    window.lastPositionTiles = { x: positionTiles.x, y: positionTiles.y };
    if (lost > 0) {
      window.pendingHp += lost;
      window.openedAtSeconds ??= elapsedSeconds;
    }
    if (
      window.openedAtSeconds === null ||
      elapsedSeconds - window.openedAtSeconds < this.intervalSeconds
    )
      return [];
    const damageHp = Math.max(1, Math.round(window.pendingHp));
    window.pendingHp = 0;
    window.openedAtSeconds = null;
    return [
      {
        enemyId,
        archetypeId,
        damageHp,
        positionTiles: window.lastPositionTiles,
      },
    ];
  }

  /** Forgets enemies that left; returns the damage still pending in their open windows so it is not lost. */
  flushGone(liveIds: ReadonlySet<number>): EnemyDamageNumber[] {
    const flushed: EnemyDamageNumber[] = [];
    for (const [id, window] of [...this.windows]) {
      if (liveIds.has(id)) continue;
      if (window.pendingHp > 0)
        flushed.push({
          enemyId: id,
          archetypeId: window.archetypeId,
          damageHp: Math.max(1, Math.round(window.pendingHp)),
          positionTiles: window.lastPositionTiles,
        });
      this.windows.delete(id);
    }
    return flushed;
  }

  clear(): void {
    this.windows.clear();
  }
}

/** The enemy-number wiring: observes live enemies first, then flushes departed ones at their last known position, adding each number to `field` fixed there (the enemy id is only its cap group). */
export function addEnemyDamageNumbers<T>(
  windows: EnemyDamageWindows,
  field: DamageNumberField<T>,
  enemies: readonly {
    id: number;
    healthHp: number | null;
    archetypeId: string;
    positionTiles: TilePoint;
  }[],
  elapsedSeconds: number,
  rangeOf: (archetypeId: string) => HitboxXRange,
  bottomOf: (archetypeId: string) => number,
  payloadOf: (damageHp: number) => T,
): void {
  const emitted = enemies.flatMap((enemy) =>
    windows.observe(
      enemy.id,
      enemy.archetypeId,
      enemy.healthHp,
      elapsedSeconds,
      enemy.positionTiles,
    ),
  );
  emitted.push(...windows.flushGone(new Set(enemies.map((enemy) => enemy.id))));
  for (const number of emitted)
    field.add({
      capGroupId: number.enemyId,
      positionTiles: number.positionTiles,
      bottomTiles: bottomOf(number.archetypeId),
      range: rangeOf(number.archetypeId),
      payload: payloadOf(number.damageHp),
    });
}
