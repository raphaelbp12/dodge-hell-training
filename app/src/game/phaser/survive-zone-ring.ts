import type Phaser from "phaser";
import type { SimulationState } from "../simulation/state";
import { isSurviveZoneLit } from "../simulation/survive-zone";
import { decorColours } from "./fx/decor/palette";
import { pixelsPerTile } from "./presentation";

const LINE_WIDTH_CSS_PIXELS = 1.5;
const MIN_ALPHA = 0.2;
const MAX_ALPHA = 0.8;

/** Plan V59 DC-V59-16: the survive clock and the zone's state, as the HUD shows them. */
export type SurviveView = {
  /** The clock the survive goal reads; `elapsedSeconds` runs at real speed. */
  surviveClockSeconds: number;
  /** The zone's charge as a fraction of its lit threshold (at most 1) and whether it is lit; `null` without a zone. */
  surviveZone: { chargeFraction: number; lit: boolean } | null;
};

export function surviveView(state: SimulationState): SurviveView {
  const { fixedStepSeconds } = state.config.simulation;
  const zone = state.config.surviveZone;
  return {
    surviveClockSeconds: state.surviveClockTicks * fixedStepSeconds,
    surviveZone:
      zone === undefined
        ? null
        : {
            chargeFraction: Math.min(1, (state.surviveZoneChargeSteps * fixedStepSeconds) / zone.chargeSeconds),
            lit: isSurviveZoneLit(zone, state.surviveZoneChargeSteps, fixedStepSeconds),
          },
  };
}

/**
 * Plan V59 step 164.3: a thin guide ring of the zone's radius on each live enemy of its archetype. Opacity follows
 * the charge and the lit colour shows the clock running double. A stroke only: it must never read as a damaging area.
 * It changes state without animation, so reduced motion needs no branch.
 */
export function drawSurviveZone(
  graphics: Phaser.GameObjects.Graphics,
  { config, enemies, surviveZoneChargeSteps }: SimulationState,
  zoom: number,
): void {
  const zone = config.surviveZone;
  if (zone === undefined) return;
  const charge = surviveZoneChargeSteps * config.simulation.fixedStepSeconds;
  const fraction = Math.min(1, charge / zone.chargeSeconds);
  const lit = isSurviveZoneLit(zone, surviveZoneChargeSteps, config.simulation.fixedStepSeconds);
  const alpha = MIN_ALPHA + (MAX_ALPHA - MIN_ALPHA) * fraction;
  graphics.lineStyle(LINE_WIDTH_CSS_PIXELS / zoom, lit ? decorColours.paleGold : decorColours.brass, alpha);
  for (const enemy of enemies)
    if (enemy.archetypeId === zone.archetype)
      graphics.strokeCircle(enemy.positionTiles.x * pixelsPerTile, enemy.positionTiles.y * pixelsPerTile, zone.radiusTiles * pixelsPerTile);
}
