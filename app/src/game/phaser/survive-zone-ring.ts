import type Phaser from "phaser";
import type { SurviveZone } from "../config/encounter/types";
import type { SimulationState } from "../simulation/state";
import { isSurviveZoneLit, zoneClockMultiplier } from "../simulation/survive-zone";
import { decorColours } from "./fx/decor/palette";
import { pixelsPerTile } from "./presentation";
import { ICON_SIZE_TILES, particleAlpha, stepParticles, type Particle, type ParticleField } from "./survive-zone-particles";

const LINE_WIDTH_CSS_PIXELS = 1.5;
/** Stacked discs, widest first: their opacity sums to the centre opacity and fades outward. */
export const GLOW_RADII_TILES = [1, 0.82, 0.64, 0.46, 0.28];
const ICON_HALF_TILES = ICON_SIZE_TILES / 2;
const PLUS_WIDTH_TILES = 0.12;
/** The outer ring's edge opacity as a fraction of the inner edge's. */
const OUTER_EDGE_FRACTION = 0.7;
/** The outer ring is drawn this many times as thick as the inner edge, so it reads on the dark floor. */
const OUTER_EDGE_WIDTH_FACTOR = 2;
const MAX_FRAME_SECONDS = 0.25;

/** The disk's and the edge's opacity: faint idle, growing with the charge, strongest lit. The lit fill stays under 0.25 so bullets read. */
export function zoneLook(chargeFraction: number, lit: boolean): { fillAlpha: number; edgeAlpha: number } {
  if (lit) return { fillAlpha: 0.22, edgeAlpha: 0.8 };
  return { fillAlpha: 0.04 + 0.1 * chargeFraction, edgeAlpha: 0.15 + 0.35 * chargeFraction };
}

/** A zone with an outer ring has its own, brighter inner edge, so the outer one reads on the dark floor and stays weaker. */
function ringedEdgeAlpha(chargeFraction: number, lit: boolean): number {
  return lit ? 0.8 : 0.3 + 0.2 * chargeFraction;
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
  surviveZone: { chargeFraction: number; lit: boolean; clockMultiplier: number | null } | null;
};

function workingMultiplier(zone: SurviveZone, state: SimulationState): number | null {
  const multiplier = zoneClockMultiplier(zone, state.surviveZoneChargeSteps, state.config.simulation.fixedStepSeconds, state.surviveZoneInOuter);
  return multiplier > 1 ? multiplier : null;
}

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
            // Gap E17: the multiplier that works now (the lit zone's, or the outer ring's), for the HUD.
            clockMultiplier: workingMultiplier(zone, state),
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
  cameraRotation = 0,
  particles = true,
): void {
  const zone = config.surviveZone;
  if (zone === undefined) return;
  const stepSeconds = config.simulation.fixedStepSeconds;
  const fraction = Math.min(1, (surviveZoneChargeSteps * stepSeconds) / zone.chargeSeconds);
  const lit = isSurviveZoneLit(zone, surviveZoneChargeSteps, stepSeconds);
  const { fillAlpha, edgeAlpha: plainEdgeAlpha } = zoneLook(fraction, lit);
  const edgeAlpha = zone.outer === undefined ? plainEdgeAlpha : ringedEdgeAlpha(fraction, lit);
  const green = decorColours.zoneGreen;
  const centres = enemies.filter((enemy) => enemy.archetypeId === zone.archetype).map((enemy) => enemy.positionTiles);
  for (const { x, y } of centres) {
    graphics.fillStyle(green, fillAlpha).fillCircle(x * pixelsPerTile, y * pixelsPerTile, zone.radiusTiles * pixelsPerTile);
    graphics.lineStyle(LINE_WIDTH_CSS_PIXELS / zoom, green, edgeAlpha);
    graphics.strokeCircle(x * pixelsPerTile, y * pixelsPerTile, zone.radiusTiles * pixelsPerTile);
    // Gap E17: the outer ring is a thicker circle only, weaker than the inner disk's edge.
    if (zone.outer === undefined) continue;
    graphics.lineStyle((LINE_WIDTH_CSS_PIXELS * OUTER_EDGE_WIDTH_FACTOR) / zoom, green, edgeAlpha * OUTER_EDGE_FRACTION);
    graphics.strokeCircle(x * pixelsPerTile, y * pixelsPerTile, zone.outer.radiusTiles * pixelsPerTile);
  }
  const frameSeconds = Number.isNaN(field.lastElapsedSeconds) ? 0 : elapsedSeconds - field.lastElapsedSeconds;
  field.lastElapsedSeconds = elapsedSeconds;
  // Visual randomness only: the simulation's seeded generator is never read here.
  stepParticles(field, Math.min(Math.max(frameSeconds, 0), MAX_FRAME_SECONDS), { centres, radiusTiles: zone.radiusTiles, lit }, reducedMotion || !particles, Math.random, cameraRotation);
  for (const particle of field.particles) drawIcon(graphics, particle, cameraRotation);
  const glow = playerGlowAlpha(lit, elapsedSeconds, reducedMotion);
  if (glow > 0)
    for (const radius of GLOW_RADII_TILES)
      graphics.fillStyle(decorColours.zoneGlow, 1 - (1 - glow) ** (1 / GLOW_RADII_TILES.length)).fillCircle(player.positionTiles.x * pixelsPerTile, player.positionTiles.y * pixelsPerTile, radius * pixelsPerTile);
}

/** An icon's polygons as tile offsets from its centre, turned by the inverse of the camera rotation so it stands upright on screen. */
export function iconPolygons(kind: Particle["kind"], cameraRotation: number): { x: number; y: number }[][] {
  const [h, w] = [ICON_HALF_TILES, PLUS_WIDTH_TILES / 2];
  const shapes: { x: number; y: number }[][] =
    kind === "plus"
      ? [
          [{ x: -h, y: -w }, { x: h, y: -w }, { x: h, y: w }, { x: -h, y: w }],
          [{ x: -w, y: -h }, { x: w, y: -h }, { x: w, y: h }, { x: -w, y: h }],
        ]
      : [
          [{ x: -h, y: -h }, { x: h, y: -h }, { x: 0, y: 0 }],
          [{ x: -h, y: h }, { x: h, y: h }, { x: 0, y: 0 }],
        ];
  const [cos, sin] = [Math.cos(cameraRotation), Math.sin(cameraRotation)];
  return shapes.map((shape) => shape.map(({ x, y }) => ({ x: x * cos + y * sin, y: -x * sin + y * cos })));
}

function drawIcon(graphics: Phaser.GameObjects.Graphics, { x, y, ageSeconds, kind }: Particle, cameraRotation: number): void {
  graphics.fillStyle(decorColours.zoneGlow, particleAlpha(ageSeconds));
  for (const polygon of iconPolygons(kind, cameraRotation))
    // Phaser reads only x and y, so plain points stand in for its Vector2 here (the module imports Phaser as a type only).
    graphics.fillPoints(polygon.map((p) => ({ x: (x + p.x) * pixelsPerTile, y: (y + p.y) * pixelsPerTile })) as Phaser.Math.Vector2[], true);
}
