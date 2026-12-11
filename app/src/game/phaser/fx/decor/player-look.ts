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

/** Paladin over-body: a helm visor glancing toward the movement and a gold cross. */
export function drawPaladinOver(pen: Pen, pose: PlayerPose): void {
  const glance = pose.facingX * 0.18;
  pen.quad(-0.75 + glance, -0.62, 0.75 + glance, -0.62, 0.75 + glance, -0.36, -0.75 + glance, -0.36, c.ink);
  pen.quad(-0.12, 0.05, 0.12, 0.05, 0.12, 0.85, -0.12, 0.85, c.gold);
  pen.quad(-0.45, 0.25, 0.45, 0.25, 0.45, 0.45, -0.45, 0.45, c.gold);
}
