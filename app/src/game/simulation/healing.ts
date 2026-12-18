import type { SimulationEvent } from "../models";
import { archetypeOf } from "../config/encounter/lookup";
import { currentPhaseOf } from "./phase-queries";
import { healthFraction } from "./phases";
import { pushSimulationEvent } from "./state";
import type { SimulationState } from "./state";
import { roundingToleranceSeconds } from "./float-tolerance";

/**
 * Applies each enemy's archetype `selfHeal` thresholds once each. A live enemy
 * whose health fraction has reached the next authored threshold heals one
 * threshold per fixed step, clamped to its maximum HP.
 */
export function applyEnemyHeals(
  state: SimulationState,
  events: SimulationEvent[],
): void {
  for (const enemy of state.enemies) {
    if (
      enemy.healthHp === null ||
      enemy.maxHealthHp === null ||
      enemy.healthHp <= 0
    )
      continue;
    const archetype = archetypeOf(state.config, enemy.archetypeId);
    const selfHeal = archetype.selfHeal;
    if (selfHeal === undefined) continue;
    const nextIndex = enemy.selfHealIndex ?? 0;
    if (nextIndex >= selfHeal.atHpFractions.length) continue;
    if (healthFraction(enemy) > selfHeal.atHpFractions[nextIndex]!) continue;
    const healthBeforeHp = enemy.healthHp;
    enemy.healthHp = Math.min(
      enemy.maxHealthHp,
      enemy.healthHp + selfHeal.amountHp,
    );
    enemy.selfHealIndex = nextIndex + 1;
    const amountHp = enemy.healthHp - healthBeforeHp;
    if (amountHp > 0)
      pushSimulationEvent(events, {
        kind: "enemy-healed",
        enemyId: enemy.id,
        archetypeId: enemy.archetypeId,
        amountHp,
        positionTiles: { ...enemy.positionTiles },
        elapsedSeconds: state.elapsedSeconds,
      });
  }
}

/**
 * Applies each phase's `healPerLivingMinion` on its phase-relative schedule.
 * One trigger runs per fixed step even when several intervals have passed.
 */
export function applyPhaseHeals(
  state: SimulationState,
  events: SimulationEvent[],
): void {
  for (const enemy of state.enemies) {
    if (
      enemy.healthHp === null ||
      enemy.maxHealthHp === null ||
      enemy.healthHp <= 0
    )
      continue;
    const archetype = archetypeOf(state.config, enemy.archetypeId);
    const phase = currentPhaseOf(archetype, enemy);
    const heal = phase.healPerLivingMinion;
    if (heal === undefined) continue;
    const dueSeconds = enemy.phaseHealNextSeconds;
    if (dueSeconds === undefined) continue;
    const tolerance = roundingToleranceSeconds(
      Math.max(state.elapsedSeconds, dueSeconds),
    );
    if (state.elapsedSeconds + tolerance < dueSeconds) continue;
    enemy.phaseHealNextSeconds = dueSeconds + heal.everySeconds;
    const archetypeIds = new Set(heal.archetypeIds);
    let living = 0;
    for (const candidate of state.enemies) {
      if (candidate.spawnedByEnemyId !== enemy.id) continue;
      if (!archetypeIds.has(candidate.archetypeId)) continue;
      living++;
    }
    if (living === 0) continue;
    const healthBeforeHp = enemy.healthHp;
    enemy.healthHp = Math.min(
      enemy.maxHealthHp,
      enemy.healthHp + heal.amountHp * living,
    );
    const amountHp = enemy.healthHp - healthBeforeHp;
    if (amountHp > 0)
      pushSimulationEvent(events, {
        kind: "enemy-healed",
        enemyId: enemy.id,
        archetypeId: enemy.archetypeId,
        amountHp,
        positionTiles: { ...enemy.positionTiles },
        elapsedSeconds: state.elapsedSeconds,
      });
  }
}
