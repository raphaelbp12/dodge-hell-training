import type Phaser from "phaser";
import { bulletOf, primaryArchetype, type EncounterConfig } from "../config/encounter";
import { phaseDossier } from "../config/phaseDossier";
import type { SimulationState } from "../simulation/state";
import { pixelsPerTile, presentation } from "./presentation";

const LINE_WIDTH_CSS_PIXELS = 1.5;
const LINE_ALPHA = 0.6;
const halfByConfig = new WeakMap<EncounterConfig, number>();

/** Half the side of the square in which this fight's point shots hit the player, or 0 when it fires none. */
export function hitSquareHalfOf(config: EncounterConfig): number {
  const known = halfByConfig.get(config);
  if (known !== undefined) return known;
  let half = 0;
  for (const index of primaryArchetype(config).phases.keys())
    for (const projectile of phaseDossier(config, index).projectiles) {
      if (projectile.type === "bomb") continue;
      const hitting =
        projectile.motion.kind === "staged" ? bulletOf(config, projectile.motion.nextProjectileId) : projectile;
      half = Math.max(half, hitting.hitSquareHalfTiles ?? 0);
    }
  halfByConfig.set(config, half);
  return half;
}

/** Outlines that square on the arena's axes: it turns with the camera like the arena, because the rule does. */
export function drawHitSquare(
  graphics: Phaser.GameObjects.Graphics,
  { config, player }: SimulationState,
  zoom: number,
): void {
  const half = hitSquareHalfOf(config) * pixelsPerTile;
  if (half === 0) return;
  graphics
    .lineStyle(LINE_WIDTH_CSS_PIXELS / zoom, presentation.player, LINE_ALPHA)
    .strokeRect(
      player.positionTiles.x * pixelsPerTile - half,
      player.positionTiles.y * pixelsPerTile - half,
      2 * half,
      2 * half,
    );
}
