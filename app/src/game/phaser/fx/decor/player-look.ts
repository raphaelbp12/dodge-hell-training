import { decorColours as c } from "./palette";
import type { Pen } from "./pen";

/**
 * Player facing in its drawn frame (unit, or zero), how fast it moves (0..1),
 * the decor clock and the gait phase (radians, half a turn per step).
 */
export type PlayerPose = { facingX: number; facingY: number; motion: number; t: number; stride: number };

/** The beveled-octagon hitbox in half-extent units, corner by corner: |u|, |v| <= 1 and |u| + |v| <= 1.6. */
const OCTAGON = [1, -0.6, 1, 0.6, 0.6, 1, -0.6, 1, -1, 0.6, -1, -0.6, -0.6, -1, 0.6, -1] as const;
/** Share of the half extents the white hull rim keeps around the dark body. */
const RIM = 0.12;
/** One wing case (right side), corner by corner from the seam; the left one is its mirror. */
const PLATE = [0, -0.74, 0.42, -0.78, 0.84, -0.48, 0.84, 0.4, 0.5, 0.78, 0, 0.74] as const;
/** The light ridge along each case's outer edge. */
const RIDGE = [0.66, -0.4, 0.76, -0.3, 0.76, 0.25, 0.66, 0.25] as const;
/** How far the plates may reach up or down, inside the octagon whatever the seam gap. */
const PLATE_LIMIT_V = 0.88;
/** Seam gap at rest and the most it opens while moving (half-extent units). */
const SEAM_REST = 0.05;
const SEAM_OPEN = 0.2;
/**
 * How far each case flutters along v per step, and leans toward the movement.
 * Their sum stays under 0.32, where a case's outer corner would cross the octagon's bevel.
 */
const FLUTTER = 0.22;
const LEAN = 0.06;
/** How far the gold emblem shifts toward the movement, as |u| + |v|. */
const EMBLEM_SHIFT = 0.1;

const clampPlate = (v: number) => Math.max(-PLATE_LIMIT_V, Math.min(PLATE_LIMIT_V, v));

/** Fills a convex polygon given as flat (u, v) pairs, as a fan from its first corner. */
function fan(pen: Pen, points: readonly number[], scale: number, colour: number): void {
  for (let i = 2; i + 3 < points.length; i += 2) {
    pen.triangle(
      points[0] * scale, points[1] * scale,
      points[i] * scale, points[i + 1] * scale,
      points[i + 2] * scale, points[i + 3] * scale,
      colour,
    );
  }
}

/** One wing case on `side`, its seam edge at `gap` and shifted by `dv` along v. */
function plate(pen: Pen, side: -1 | 1, gap: number, dv: number): void {
  const u = (i: number) => side * (i === 0 || i === 10 ? gap : PLATE[i]);
  const v = (i: number) => clampPlate(PLATE[i + 1] * 0.9 + dv);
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
 * of the hitbox): every shape stays inside the hitbox octagon, so what is
 * drawn is exactly what can be hit. Two wing cases part at the seam and
 * flutter in turn with each step; the gold emblem leans toward the movement.
 */
export function drawCarapace(pen: Pen, pose: PlayerPose): void {
  const length = Math.hypot(pose.facingX, pose.facingY);
  const fu = length < 0.01 ? 0 : pose.facingX / length;
  const fv = length < 0.01 ? 1 : pose.facingY / length;
  const m = pose.motion;
  const swing = Math.sin(pose.stride * 2) * m;
  const gap = SEAM_REST + SEAM_OPEN * m * (0.5 + 0.5 * Math.abs(swing));
  fan(pen, OCTAGON, 1 - RIM, c.carapaceBody);
  plate(pen, -1, gap, -swing * FLUTTER + fv * LEAN * m);
  plate(pen, 1, gap, swing * FLUTTER + fv * LEAN * m);
  let eu = fu * EMBLEM_SHIFT * m;
  let ev = fv * EMBLEM_SHIFT * m;
  const reach = Math.abs(eu) + Math.abs(ev);
  if (reach > EMBLEM_SHIFT) {
    eu *= EMBLEM_SHIFT / reach;
    ev *= EMBLEM_SHIFT / reach;
  }
  // Not paleGold: it is one step from an Orrery shot colour, and CI's renderer drew it as that shot (PR #185).
  pen.quad(eu, ev - 0.2, eu + 0.14, ev, eu, ev + 0.2, eu - 0.14, ev, c.gold);
}
