import type { TelegraphColorName } from "../config/validate/monster";
import { archetypeOf } from "../config/encounter/lookup";
import type { EnemyState } from "../models";
import { currentPhaseOf } from "../simulation/phases";
import type { SimulationState } from "../simulation/simulation";

/** The colour that warns of the phase an enemy has just entered, while its telegraph lasts; null outside it. */
export function telegraphColourOf(state: SimulationState, enemy: EnemyState): TelegraphColorName | null {
  const phase = currentPhaseOf(archetypeOf(state.config, enemy.archetypeId), enemy);
  return state.elapsedSeconds < enemy.phaseEnteredAtSeconds + phase.telegraphSeconds ? phase.telegraphColor : null;
}
