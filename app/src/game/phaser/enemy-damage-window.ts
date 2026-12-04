/** Sums weapon-zone damage per enemy into one number per window (D-36-4); read from health changes, so the simulation is untouched. */

export interface EnemyDamageNumber {
  enemyId: number;
  archetypeId: string;
  damageHp: number;
}

import { DamageNumberField, type HitboxXRange } from "./damage-numbers";

interface Window {
  archetypeId: string;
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
  ): EnemyDamageNumber[] {
    if (healthHp === null) return [];
    const window = this.windows.get(enemyId) ?? {
      archetypeId,
      lastHealthHp: healthHp,
      pendingHp: 0,
      openedAtSeconds: null,
    };
    this.windows.set(enemyId, window);
    // Only drops count; healing moves the baseline up but never cancels earlier loss.
    const lost = window.lastHealthHp - healthHp;
    window.lastHealthHp = healthHp;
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
    return [{ enemyId, archetypeId, damageHp }];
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
        });
      this.windows.delete(id);
    }
    return flushed;
  }

  clear(): void {
    this.windows.clear();
  }
}

/** The enemy-number wiring: observes live enemies first, then flushes departed ones, adding each number to `field` keyed by enemy id with its archetype's X range. */
export function addEnemyDamageNumbers<T>(
  windows: EnemyDamageWindows,
  field: DamageNumberField<T>,
  enemies: readonly {
    id: number;
    healthHp: number | null;
    archetypeId: string;
  }[],
  elapsedSeconds: number,
  rangeOf: (archetypeId: string) => HitboxXRange,
  payloadOf: (damageHp: number) => T,
): void {
  const emitted = enemies.flatMap((enemy) =>
    windows.observe(
      enemy.id,
      enemy.archetypeId,
      enemy.healthHp,
      elapsedSeconds,
    ),
  );
  emitted.push(...windows.flushGone(new Set(enemies.map((enemy) => enemy.id))));
  for (const number of emitted)
    field.add(
      number.enemyId,
      rangeOf(number.archetypeId),
      payloadOf(number.damageHp),
    );
}
