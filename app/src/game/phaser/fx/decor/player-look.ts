import { decorColours as c } from "./palette";
import type { Pen } from "./pen";

/**
 * Player facing in its drawn frame (unit, or zero), how fast it moves (0..1)
 * and the gait phase (radians, one turn per step).
 */
export type PlayerPose = { facingX: number; facingY: number; motion: number; stride: number };

/** Share of the half extents the white hull rim keeps round the dark body: an even band on all four sides. */
const RIM = 0.1;
/** One wing case (right side), corner by corner from the seam; the left one is its mirror. */
const PLATE = [0, -0.7, 0.58, -0.7, 0.74, -0.54, 0.74, 0.54, 0.58, 0.7, 0, 0.7] as const;
/** The light ridge along each case's outer edge. */
const RIDGE = [0.6, -0.4, 0.68, -0.4, 0.68, 0.4, 0.6, 0.4] as const;
/** Seam gap at rest and the most it opens while moving (half-extent units). */
const SEAM_REST = 0.05;
const SEAM_OPEN = 0.2;
/** How far each case flutters along v per step, and leans toward the movement; the plates stay inside the body whatever the sum. */
const FLUTTER = 0.14;
const LEAN = 0.04;
/** How far the gold emblem shifts toward the movement, as |u| + |v|. */
const EMBLEM_SHIFT = 0.1;

/** One wing case on `side`, its seam edge at `gap` and shifted by `dv` along v. */
function plate(pen: Pen, side: -1 | 1, gap: number, dv: number): void {
  const u = (i: number) => side * (i === 0 || i === 10 ? gap : PLATE[i]);
  const v = (i: number) => PLATE[i + 1] + dv;
  for (let i = 2; i + 3 < PLATE.length; i += 2) {
    pen.triangle(u(0), v(0), u(i), v(i), u(i + 2), v(i + 2), c.carapace);
  }
  const ridgeDv = dv * 0.7;
  pen.quad(
    side * RIDGE[0], RIDGE[1] + ridgeDv, side * RIDGE[2], RIDGE[3] + ridgeDv,
    side * RIDGE[4], RIDGE[5] + ridgeDv, side * RIDGE[6], RIDGE[7] + ridgeDv,
    c.carapaceRidge,
  );
}

/**
 * The Carapace, the player's only look, drawn in the hull frame (half extents
 * of the hit square): every shape stays inside the square's dark body, so the
 * white rim shows the exact area a shot can hit. Two wing cases part at the
 * seam and flutter in turn with each step; the gold emblem leans toward the movement.
 */
export function drawCarapace(pen: Pen, pose: PlayerPose): void {
  const length = Math.hypot(pose.facingX, pose.facingY);
  const fu = length < 0.01 ? 0 : pose.facingX / length;
  const fv = length < 0.01 ? 1 : pose.facingY / length;
  const m = pose.motion;
  const swing = Math.sin(pose.stride) * m;
  const gap = SEAM_REST + SEAM_OPEN * m * (0.5 + 0.5 * Math.abs(swing));
  const body = 1 - RIM;
  pen.quad(-body, -body, body, -body, body, body, -body, body, c.carapaceBody);
  plate(pen, -1, gap, -swing * FLUTTER + fv * LEAN * m);
  plate(pen, 1, gap, swing * FLUTTER + fv * LEAN * m);
  let eu = fu * EMBLEM_SHIFT * m;
  let ev = fv * EMBLEM_SHIFT * m;
  const reach = Math.abs(eu) + Math.abs(ev);
  if (reach > EMBLEM_SHIFT) {
    eu *= EMBLEM_SHIFT / reach;
    ev *= EMBLEM_SHIFT / reach;
  }
  // Not paleGold: it is one step from an Orrery shot colour.
  pen.quad(eu, ev - 0.2, eu + 0.14, ev, eu, ev + 0.2, eu - 0.14, ev, c.gold);
}
