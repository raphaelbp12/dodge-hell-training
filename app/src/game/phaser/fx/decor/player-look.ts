import { shadow } from "./draw-looks";
import { decorColours as c } from "./palette";
import type { Pen } from "./pen";

/**
 * Player facing in its drawn frame (unit, or zero), how fast it moves (0..1)
 * and the gait phase in radians, which advances with distance walked: each
 * half turn is one step.
 */
export type PlayerPose = { facingX: number; facingY: number; motion: number; t: number; stride: number };

/** Paladin under-body: shadow and a short cape trailing opposite to the movement. */
export function drawPaladinUnder(pen: Pen, pose: PlayerPose): void {
  shadow(pen);
  const flutter = 0.06 * Math.sin(pose.t * (4 + 6 * pose.motion));
  const trailU = -pose.facingX * 0.55 * pose.motion + flutter;
  const length = 1.3 + 0.25 * pose.motion * Math.max(0, -pose.facingY);
  pen.quad(-1.08, -0.4, 1.08, -0.4, 1.3 + trailU, length, -1.3 + trailU, length, c.cape);
  pen.triangle(-1.3 + trailU, length, 1.3 + trailU, length, trailU, length + 0.2, c.cape);
  // Helm plume, leaning back against the movement.
  pen.triangle(-0.22, -0.85, 0.22, -0.85, -pose.facingX * 0.4 * pose.motion, -1.42, c.cape);
}

/** A heater shield: a band `halfWidth` wide from `top`, closing to a point below. */
function shield(pen: Pen, halfWidth: number, top: number, colour: number): void {
  const shoulder = top + halfWidth * 0.7;
  pen.quad(-halfWidth, top, halfWidth, top, halfWidth, shoulder, -halfWidth, shoulder, colour);
  pen.triangle(-halfWidth, shoulder, halfWidth, shoulder, 0, top + halfWidth * 1.7, colour);
}

/** Paladin over-body: a helm visor glancing toward the movement and a gold-rimmed shield bearing a small cross. */
export function drawPaladinOver(pen: Pen, pose: PlayerPose): void {
  const glance = pose.facingX * 0.18;
  pen.quad(-0.75 + glance, -0.62, 0.75 + glance, -0.62, 0.75 + glance, -0.36, -0.75 + glance, -0.36, c.ink);
  shield(pen, 0.5, 0.02, c.gold);
  shield(pen, 0.38, 0.12, c.cape);
  pen.quad(-0.06, 0.2, 0.06, 0.2, 0.06, 0.62, -0.06, 0.62, c.gold);
  pen.quad(-0.2, 0.3, 0.2, 0.3, 0.2, 0.42, -0.2, 0.42, c.gold);
}

/**
 * Scout boot pads, flat so the pair never reads as eyes: inner and outer edge
 * and top and bottom, in half-extent units, and how high a stepping boot lifts.
 */
const SCOUT_BOOT_INNER_U = 0.14;
const SCOUT_BOOT_OUTER_U = 0.58;
const SCOUT_BOOT_TOP_V = 0.68;
const SCOUT_BOOT_BOTTOM_V = 0.92;
const SCOUT_BOOT_LIFT = 0.22;
/** How far the upper body rises at each step and leans toward the movement. */
const SCOUT_BOB = 0.08;
const SCOUT_LEAN = 0.1;

/**
 * The Scout, drawn in the hull frame (half extents of the hitbox, not the
 * detail box): every shape stays inside the hitbox octagon, so what is drawn
 * is exactly what can be hit. Moving, its feet step in turn, the body bobs
 * once per step and the visor and emblem lean toward the movement.
 */
export function drawScoutOver(pen: Pen, pose: PlayerPose): void {
  const step = Math.sin(pose.stride);
  const leanU = SCOUT_LEAN * pose.motion * pose.facingX;
  const leanV = SCOUT_LEAN * 0.5 * pose.motion * pose.facingY - SCOUT_BOB * pose.motion * Math.abs(step);
  const glance = leanU + 0.12 * pose.facingX;
  // Visor band across the upper hull, turned toward the movement.
  pen.quad(
    -0.55 + glance, -0.66 + leanV, 0.55 + glance, -0.66 + leanV,
    0.55 + glance, -0.3 + leanV, -0.55 + glance, -0.3 + leanV,
    c.ink,
  );
  pen.quad(
    -0.36 + glance, -0.52 + leanV, 0.36 + glance, -0.52 + leanV,
    0.36 + glance, -0.44 + leanV, -0.36 + glance, -0.44 + leanV,
    c.moonBlue,
  );
  // A small gold diamond emblem on the chest.
  const emblemV = 0.08 + leanV;
  pen.quad(leanU, emblemV - 0.2, leanU + 0.16, emblemV, leanU, emblemV + 0.2, leanU - 0.16, emblemV, c.gold);
  // Boots: one lifts while the other is planted; both rest while standing.
  scoutBoot(pen, -1, SCOUT_BOOT_LIFT * pose.motion * Math.max(0, step));
  scoutBoot(pen, 1, SCOUT_BOOT_LIFT * pose.motion * Math.max(0, -step));
}

function scoutBoot(pen: Pen, side: -1 | 1, lift: number): void {
  const inner = side * SCOUT_BOOT_INNER_U;
  const outer = side * SCOUT_BOOT_OUTER_U;
  const top = SCOUT_BOOT_TOP_V - lift;
  const bottom = SCOUT_BOOT_BOTTOM_V - lift;
  pen.quad(inner, top, outer, top, outer, bottom, inner, bottom, c.ink);
}
