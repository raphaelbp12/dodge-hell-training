/** Sums weapon-zone damage per enemy into one number per window (D-36-4), read from the simulation's `enemy-damaged` events (D-38-7 to D-38-9). */

export interface EnemyDamageNumber {
  enemyId: number;
  archetypeId: string;
  damageHp: number;
  /** The last event's position in the window, where the number is created. */
  positionTiles: TilePoint;
}

import type { SimulationEvent } from "../models";
import {
  DamageNumberField,
  type HitboxXRange,
  type TilePoint,
} from "./damage-numbers";

interface Window {
  archetypeId: string;
  lastPositionTiles: TilePoint;
  pendingHp: number;
  openedAtSeconds: number;
}

export class EnemyDamageWindows {
  private readonly windows = new Map<number, Window>();

  private readonly intervalSeconds: number;

  constructor(intervalSeconds: number) {
    this.intervalSeconds = intervalSeconds;
  }

  /** Adds a weapon `enemy-damaged` event; returns the numbers it closes (an expired earlier window, or this one when it is a killing blow). */
  record(event: SimulationEvent): EnemyDamageNumber[] {
    if (event.kind !== "enemy-damaged" || event.source !== "weapon") return [];
    const closed: EnemyDamageNumber[] = [];
    let window = this.windows.get(event.enemyId);
    if (
      window &&
      event.elapsedSeconds - window.openedAtSeconds >= this.intervalSeconds
    ) {
      closed.push(this.close(event.enemyId, window));
      window = undefined;
    }
    if (!window) {
      window = {
        archetypeId: event.archetypeId,
        lastPositionTiles: event.positionTiles,
        pendingHp: 0,
        openedAtSeconds: event.elapsedSeconds,
      };
      this.windows.set(event.enemyId, window);
    }
    window.pendingHp += event.amountHp;
    window.lastPositionTiles = {
      x: event.positionTiles.x,
      y: event.positionTiles.y,
    };
    if (event.killed) closed.push(this.close(event.enemyId, window));
    return closed;
  }

  /** Closes every window that has been open for the interval at `elapsedSeconds`. */
  flushDue(elapsedSeconds: number): EnemyDamageNumber[] {
    const due: EnemyDamageNumber[] = [];
    for (const [id, window] of [...this.windows])
      if (elapsedSeconds - window.openedAtSeconds >= this.intervalSeconds)
        due.push(this.close(id, window));
    return due;
  }

  private close(enemyId: number, window: Window): EnemyDamageNumber {
    this.windows.delete(enemyId);
    return {
      enemyId,
      archetypeId: window.archetypeId,
      damageHp: Math.max(1, Math.round(window.pendingHp)),
      positionTiles: window.lastPositionTiles,
    };
  }

  clear(): void {
    this.windows.clear();
  }
}

/** The enemy-number wiring: records this update's events, then closes due windows, adding each number to `field` fixed at its event position (the enemy id is only its cap group). */
export function addEnemyDamageNumbers<T>(
  windows: EnemyDamageWindows,
  field: DamageNumberField<T>,
  events: readonly SimulationEvent[],
  elapsedSeconds: number,
  rangeOf: (archetypeId: string) => HitboxXRange,
  bottomOf: (archetypeId: string) => number,
  payloadOf: (damageHp: number) => T,
): void {
  const emitted = events.flatMap((event) => windows.record(event));
  emitted.push(...windows.flushDue(elapsedSeconds));
  for (const number of emitted)
    field.add({
      capGroupId: number.enemyId,
      positionTiles: number.positionTiles,
      bottomTiles: bottomOf(number.archetypeId),
      range: rangeOf(number.archetypeId),
      payload: payloadOf(number.damageHp),
    });
}
