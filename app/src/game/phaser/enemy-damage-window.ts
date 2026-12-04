/** Sums weapon-zone damage per enemy into one number per window (D-36-4); read from health changes, so the simulation is untouched. */

export interface EnemyDamageNumber {
  enemyId: number;
  damageHp: number;
}

interface Window {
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
  observe(enemyId: number, healthHp: number | null, elapsedSeconds: number): EnemyDamageNumber[] {
    if (healthHp === null) return [];
    const window = this.windows.get(enemyId) ?? {
      lastHealthHp: healthHp,
      pendingHp: 0,
      openedAtSeconds: null,
    };
    this.windows.set(enemyId, window);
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
    return [{ enemyId, damageHp }];
  }

  retainOnly(liveIds: ReadonlySet<number>): void {
    for (const id of [...this.windows.keys()]) if (!liveIds.has(id)) this.windows.delete(id);
  }

  clear(): void {
    this.windows.clear();
  }
}
