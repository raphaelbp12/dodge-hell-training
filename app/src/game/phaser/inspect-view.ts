import type Phaser from "phaser";
import { archetypeOf } from "../config/encounter";
import { currentPhaseOf } from "../simulation/phases";
import type { SimulationState } from "../simulation/simulation";
import type { DamageNumberEntry } from "./damage-numbers";
import { pixelsPerTile } from "./presentation";

export interface DamageNumberLabel {
  /** The shard that hit the player; null for an enemy number. */
  shardId: number | null;
  damageHp: number;
  text: Phaser.GameObjects.Text;
}

/** What the test inspector reports for each live damage number. */
export function hitNumberInspection(entries: readonly DamageNumberEntry<DamageNumberLabel>[], zoom: number) {
  return entries.map((number) => ({
    shardId: number.payload.shardId,
    damageHp: number.payload.damageHp,
    ageSeconds: number.ageSeconds,
    text: number.payload.text.text,
    color: number.payload.text.style.color,
    capGroupId: number.capGroupId,
    anchorWorldY: number.positionTiles.y * pixelsPerTile,
    textWorldY: number.payload.text.y,
    widthCssPixels: number.payload.text.displayWidth * zoom,
    heightCssPixels: number.payload.text.displayHeight * zoom,
  }));
}

/** Per-enemy facts the test inspector adds to the cloned state. */
export function enemyInspection(state: SimulationState) {
  return {
    // phaseIndex and phaseEnteredAtSeconds are already on each cloned enemy; this adds the authored phase id.
    enemyPhaseIds: state.enemies.map(
      (enemy) => currentPhaseOf(archetypeOf(state.config, enemy.archetypeId), enemy).id,
    ),
    volleysFired: state.enemies.reduce(
      (total, enemy) => total + enemy.attackClocks.reduce((sum, clock) => sum + clock.volleysFired, 0),
      0,
    ),
  };
}
