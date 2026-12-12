import { shadow } from "./draw-looks";
import { decorColours as c } from "./palette";
import type { Pen } from "./pen";

/** Player facing in its drawn frame (unit, or zero) and how fast it moves, 0..1. */
export type PlayerPose = { facingX: number; facingY: number; motion: number; t: number };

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
