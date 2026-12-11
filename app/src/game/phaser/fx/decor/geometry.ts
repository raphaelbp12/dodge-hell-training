import type { Vector2 } from "../../../models";

/** Half extents of a body outline, in tiles, plus the inner box detail may cover. */
export type BodyExtents = Readonly<{
  halfWidthTiles: number;
  halfHeightTiles: number;
  /** Half extents of the centred box that keeps `DETAIL_MARGIN_FRACTION` clear of every edge. */
  detailHalfWidthTiles: number;
  detailHalfHeightTiles: number;
}>;

/** Clear band of flat body colour kept between inner detail and the outline, as a share of the smaller half extent. */
export const DETAIL_MARGIN_FRACTION = 0.14;
const DETAIL_SCALE_STEP = 0.02;

/** Signed distance of `point` inside the convex polygon (positive inside), in tiles. */
export function insideDistanceTiles(
  vertices: readonly Vector2[],
  point: Vector2,
): number {
  let area = 0;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    area += a.x * b.y - b.x * a.y;
  }
  const winding = Math.sign(area) || 1;
  let nearest = Infinity;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length === 0) continue;
    const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
    nearest = Math.min(nearest, (winding * cross) / length);
  }
  return nearest;
}

/** Extents of a centred convex body and the largest detail box with a clear margin to its outline. */
export function bodyExtentsOf(vertices: readonly Vector2[]): BodyExtents {
  let halfWidthTiles = 0;
  let halfHeightTiles = 0;
  for (const vertex of vertices) {
    halfWidthTiles = Math.max(halfWidthTiles, Math.abs(vertex.x));
    halfHeightTiles = Math.max(halfHeightTiles, Math.abs(vertex.y));
  }
  const margin = DETAIL_MARGIN_FRACTION * Math.min(halfWidthTiles, halfHeightTiles);
  let scale = 1;
  // Convex body: the box is inside with the margin once its four corners are.
  while (
    scale > 0 &&
    [-1, 1].some((sx) =>
      [-1, 1].some(
        (sy) =>
          insideDistanceTiles(vertices, {
            x: sx * scale * halfWidthTiles,
            y: sy * scale * halfHeightTiles,
          }) < margin,
      ),
    )
  )
    scale -= DETAIL_SCALE_STEP;
  scale = Math.max(scale, 0);
  return {
    halfWidthTiles,
    halfHeightTiles,
    detailHalfWidthTiles: scale * halfWidthTiles,
    detailHalfHeightTiles: scale * halfHeightTiles,
  };
}

/**
 * Unit direction of the world vector (`dx`, `dy`) in the body's drawn frame
 * (rotated by `orientation`), written into `out`; zero when too short to aim.
 */
export function localDirection(
  dx: number,
  dy: number,
  orientation: number,
  out: { x: number; y: number },
): void {
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) {
    out.x = 0;
    out.y = 0;
    return;
  }
  const cos = Math.cos(orientation);
  const sin = Math.sin(orientation);
  out.x = (dx * cos + dy * sin) / length;
  out.y = (-dx * sin + dy * cos) / length;
}

/** Decoration time per drawn frame while the simulation clock stands still (countdown, end screen). */
export const STILL_FRAME_SECONDS = 1 / 60;

/**
 * Decoration animation clock: follows the simulation clock, and creeps by a
 * fixed step on frames where it stands still. Only advanced from drawn
 * frames, so it freezes in pause, when no frame is drawn.
 */
export class DecorClock {
  seconds = 0;
  private lastElapsedSeconds: number | null = null;

  advance(elapsedSeconds: number): number {
    const last = this.lastElapsedSeconds;
    if (last !== null && elapsedSeconds > last) this.seconds += elapsedSeconds - last;
    else this.seconds += STILL_FRAME_SECONDS;
    this.lastElapsedSeconds = elapsedSeconds;
    return this.seconds;
  }
}

/** Seconds between blinks, and how long the eyes stay shut. */
export const BLINK_PERIOD_SECONDS = 3.7;
export const BLINK_SECONDS = 0.13;

/** Whether eyes keyed by `seed` are shut at decoration time `seconds`; seeds spread blinks apart. */
export function isBlinking(seconds: number, seed: number): boolean {
  const phase = (seconds + seed * 0.618 * BLINK_PERIOD_SECONDS) % BLINK_PERIOD_SECONDS;
  return phase < BLINK_SECONDS;
}
