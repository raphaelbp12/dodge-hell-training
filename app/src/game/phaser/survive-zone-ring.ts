import type Phaser from "phaser";
import type { SimulationState } from "../simulation/state";
import { isSurviveZoneLit } from "../simulation/survive-zone";
import { decorColours } from "./fx/decor/palette";
import { pixelsPerTile } from "./presentation";
import { ICON_SIZE_TILES, particleAlpha, stepParticles, type Particle, type ParticleField } from "./survive-zone-particles";

const LINE_WIDTH_CSS_PIXELS = 1.5;
/** Stacked discs, widest first: their opacity sums to the centre opacity and fades outward. */
export const GLOW_RADII_TILES = [1, 0.82, 0.64, 0.46, 0.28];
const ICON_HALF_TILES = ICON_SIZE_TILES / 2;
const PLUS_WIDTH_TILES = 0.12;
const MAX_FRAME_SECONDS = 0.25;

/** The disk's and the edge's opacity: faint idle, growing with the charge, strongest lit. The lit fill stays under 0.25 so bullets read. */
export function zoneLook(chargeFraction: number, lit: boolean): { fillAlpha: number; edgeAlpha: number } {
  if (lit) return { fillAlpha: 0.22, edgeAlpha: 0.8 };
  return { fillAlpha: 0.04 + 0.1 * chargeFraction, edgeAlpha: 0.15 + 0.35 * chargeFraction };
}

/** The player's soft glow: none unless the zone is lit; steady under reduced motion, a slow pulse otherwise. */
export function playerGlowAlpha(lit: boolean, seconds: number, reducedMotion: boolean): number {
  if (!lit) return 0;
  return 0.42 + (reducedMotion ? 0 : 0.06 * Math.sin(seconds * 3));
}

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
 * Plan V59 DC-V59-24: a translucent greenish disk of the zone's radius under each live enemy of its archetype, with
 * a thin edge in the same green, small "+" and hourglass icons rising inside it, and a soft glow on the player while
 * it is lit. Drawn on the floor under bodies and bullets. Reduced motion keeps the disk and a steady glow, no icons.
 */
export function drawSurviveZone(
  graphics: Phaser.GameObjects.Graphics,
  { config, enemies, player, elapsedSeconds, surviveZoneChargeSteps }: SimulationState,
  zoom: number,
  field: ParticleField,
  reducedMotion: boolean,
): void {
  const zone = config.surviveZone;
  if (zone === undefined) return;
  const stepSeconds = config.simulation.fixedStepSeconds;
  const fraction = Math.min(1, (surviveZoneChargeSteps * stepSeconds) / zone.chargeSeconds);
  const lit = isSurviveZoneLit(zone, surviveZoneChargeSteps, stepSeconds);
  const { fillAlpha, edgeAlpha } = zoneLook(fraction, lit);
  const green = decorColours.zoneGreen;
  const centres = enemies.filter((enemy) => enemy.archetypeId === zone.archetype).map((enemy) => enemy.positionTiles);
  for (const { x, y } of centres) {
    graphics.fillStyle(green, fillAlpha).fillCircle(x * pixelsPerTile, y * pixelsPerTile, zone.radiusTiles * pixelsPerTile);
    graphics.lineStyle(LINE_WIDTH_CSS_PIXELS / zoom, green, edgeAlpha);
    graphics.strokeCircle(x * pixelsPerTile, y * pixelsPerTile, zone.radiusTiles * pixelsPerTile);
  }
  const frameSeconds = Number.isNaN(field.lastElapsedSeconds) ? 0 : elapsedSeconds - field.lastElapsedSeconds;
  field.lastElapsedSeconds = elapsedSeconds;
  // Visual randomness only: the simulation's seeded generator is never read here.
  stepParticles(field, Math.min(Math.max(frameSeconds, 0), MAX_FRAME_SECONDS), { centres, radiusTiles: zone.radiusTiles, lit }, reducedMotion, Math.random);
  for (const particle of field.particles) drawIcon(graphics, particle);
  const glow = playerGlowAlpha(lit, elapsedSeconds, reducedMotion);
  if (glow > 0)
    for (const radius of GLOW_RADII_TILES)
      graphics.fillStyle(decorColours.zoneGlow, 1 - (1 - glow) ** (1 / GLOW_RADII_TILES.length)).fillCircle(player.positionTiles.x * pixelsPerTile, player.positionTiles.y * pixelsPerTile, radius * pixelsPerTile);
}

function drawIcon(graphics: Phaser.GameObjects.Graphics, { x, y, ageSeconds, kind }: Particle): void {
  const [px, py, half] = [x * pixelsPerTile, y * pixelsPerTile, ICON_HALF_TILES * pixelsPerTile];
  graphics.fillStyle(decorColours.zoneGlow, particleAlpha(ageSeconds));
  if (kind === "plus") {
    const width = PLUS_WIDTH_TILES * pixelsPerTile;
    graphics.fillRect(px - half, py - width / 2, half * 2, width).fillRect(px - width / 2, py - half, width, half * 2);
  } else {
    graphics.fillTriangle(px - half, py - half, px + half, py - half, px, py).fillTriangle(px - half, py + half, px + half, py + half, px, py);
  }
}
