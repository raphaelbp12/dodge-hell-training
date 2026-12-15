import type Phaser from "phaser";
import type { SimulationState } from "../simulation/simulation";
import { decorColours } from "./fx/decor/palette";
import { pixelsPerTile } from "./presentation";

const LINE_WIDTH_CSS_PIXELS = 1.5;
const MIN_ALPHA = 0.2;
const MAX_ALPHA = 0.8;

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
  const lit = charge >= zone.chargeSeconds - config.simulation.fixedStepSeconds / 2;
  const alpha = MIN_ALPHA + (MAX_ALPHA - MIN_ALPHA) * fraction;
  graphics.lineStyle(LINE_WIDTH_CSS_PIXELS / zoom, lit ? decorColours.paleGold : decorColours.brass, alpha);
  for (const enemy of enemies)
    if (enemy.archetypeId === zone.archetype)
      graphics.strokeCircle(enemy.positionTiles.x * pixelsPerTile, enemy.positionTiles.y * pixelsPerTile, zone.radiusTiles * pixelsPerTile);
}
