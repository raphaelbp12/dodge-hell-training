import type Phaser from "phaser";
import { archetypeOf } from "../config/encounter";
import type { EnemyState, Vector2 } from "../models";
import { bodyCenterOf } from "../simulation/enemies";
import { currentPhaseOf, isResting } from "../simulation/phases";
import type { SimulationState } from "../simulation/simulation";
import { pixelsPerTile, presentation } from "./presentation";

/** Radius of the circle with the polygon's area, so a drawn circle stands for its polygon hitbox. */
function equalAreaRadiusTiles(vertices: readonly Vector2[]): number {
  const twiceArea = vertices.reduce((sum, a, index) => {
    const b = vertices[(index + 1) % vertices.length];
    return sum + a.x * b.y - b.x * a.y;
  }, 0);
  return Math.sqrt(Math.abs(twiceArea) / 2 / Math.PI);
}

/**
 * Draws a timed hazard as a marking on the floor: before the strike a ring
 * with a translucent disc that shrinks to nothing, the whole circle filled
 * while it deals damage, then a fading ring.
 */
export function drawGroundHazard(
  graphics: Phaser.GameObjects.Graphics,
  { config, elapsedSeconds }: SimulationState,
  enemy: EnemyState,
  zoom: number,
): void {
  const archetype = archetypeOf(config, enemy.archetypeId);
  const phase = currentPhaseOf(archetype, enemy);
  const progress = phase.exitAfterSeconds
    ? Math.min(1, (elapsedSeconds - enemy.phaseEnteredAtSeconds) / phase.exitAfterSeconds)
    : 0;
  const { lineWidthCssPixels, warningAlpha, strikeAlpha, fadingAlpha } = presentation.groundHazard;
  const color = presentation.telegraphColors[phase.telegraphColor];
  const center = bodyCenterOf(config, enemy);
  const x = center.x * pixelsPerTile;
  const y = center.y * pixelsPerTile;
  const radius = equalAreaRadiusTiles(archetype.verticesTiles) * pixelsPerTile;
  const damages = ({ contactDamageHp = archetype.contactDamageHp }: typeof phase) => contactDamageHp > 0;
  const striking = damages(phase) && !isResting(enemy);
  const warning = !striking && archetype.phases.slice(enemy.phaseIndex).some(damages);
  if (striking) graphics.fillStyle(color, strikeAlpha).fillCircle(x, y, radius);
  if (warning) graphics.fillStyle(color, warningAlpha).fillCircle(x, y, radius * (1 - progress));
  graphics
    .lineStyle(lineWidthCssPixels / zoom, color, striking || warning ? 1 : fadingAlpha * (1 - progress))
    .strokeCircle(x, y, radius);
}
