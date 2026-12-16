import { archetypeOf } from "../config/encounter/lookup";
import { clampUnit } from "../math";
import type { Vector2 } from "../models";
import { activeAttacks } from "./phase-queries";
import type { SimulationState } from "./state";

/** DC-V59-29: where a volley is about to fire from, and how far through its warning it is (0 to 1). */
export type VolleyWarning = Readonly<{ positionTiles: Vector2; progress: number }>;

/**
 * DC-V59-29: the origins whose volley is due within their `warningSeconds`. A read-only query for the
 * renderer: it draws nothing from the seeded stream and changes no state. Validation keeps a warned
 * attack on a cadence with one fixed cooldown and no jitter, so the due time below is the one
 * `updateAttackClock` fires at and the position is the one `volleyOriginTiles` returns.
 */
export function volleyWarningsOf(state: SimulationState): VolleyWarning[] {
  const warnings: VolleyWarning[] = [];
  const centre = state.config.arena.shape.centerTiles;
  for (const enemy of state.enemies) {
    const attacks = activeAttacks(archetypeOf(state.config, enemy.archetypeId), enemy);
    for (let index = 0; index < attacks.length; index++) {
      const { volleyOrigins: origins, cadence } = attacks[index];
      const clock = enemy.attackClocks[index];
      if (origins?.warningSeconds === undefined || cadence === undefined || cadence.kind === "probabilistic") continue;
      if (clock.disabled) continue;
      const { shotsPerBurst, shotIntervalSeconds } = cadence;
      const volleys = clock.volleysFired - clock.volleysAtEpoch;
      const burstSeconds = (shotsPerBurst - 1) * shotIntervalSeconds + (cadence.cooldownAfterLastShotSeconds ?? 0);
      const dueSeconds =
        clock.epochSeconds +
        clock.initialDelaySeconds +
        Math.floor(volleys / shotsPerBurst) * burstSeconds +
        (volleys % shotsPerBurst) * shotIntervalSeconds;
      const remainingSeconds = dueSeconds - state.elapsedSeconds;
      if (remainingSeconds > origins.warningSeconds) continue;
      const position = origins.positionsTiles[clock.volleysFired % origins.positionsTiles.length];
      warnings.push({
        positionTiles: { x: centre.x + position.x, y: centre.y + position.y },
        progress: clampUnit(1 - remainingSeconds / origins.warningSeconds),
      });
    }
  }
  return warnings;
}
