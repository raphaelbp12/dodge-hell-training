import { expect, it } from "vitest";
import type { Pen } from "./pen";
import { drawScoutOver, type PlayerPose } from "./player-look";

/**
 * The beveled octagon in half-extent units: |u| <= 1, |v| <= 1 and the bevels
 * |u| + |v| <= 1.6 (shapes.json corners at 0.3 and 0.5 of the 1x1 box).
 */
function insideOctagon(u: number, v: number, radius = 0): boolean {
  const eps = 1e-9;
  return (
    Math.abs(u) + radius <= 1 + eps &&
    Math.abs(v) + radius <= 1 + eps &&
    Math.abs(u) + Math.abs(v) + radius * Math.SQRT2 <= 1.6 + eps
  );
}

/** Records every drawn point (circles with their radius) and the shapes drawn. */
function recordingPen() {
  const points: { u: number; v: number; r: number }[] = [];
  let shapes = 0;
  const corners = (p: number[]) => {
    shapes++;
    for (let i = 0; i < p.length; i += 2) points.push({ u: p[i], v: p[i + 1], r: 0 });
  };
  const pen = {
    circle: (u: number, v: number, r: number) => (shapes++, points.push({ u, v, r }), pen),
    ellipse: () => {
      throw new Error("the Scout draws no ellipses: the inside check covers circles and polygons only");
    },
    triangle: (...p: number[]) => (corners(p.slice(0, 6)), pen),
    quad: (...p: number[]) => (corners(p.slice(0, 8)), pen),
    line: () => {
      throw new Error("the Scout draws no lines: their width is not checked");
    },
  };
  return { pen: pen as unknown as Pen, points, shapesDrawn: () => shapes };
}

const pose = (overrides: Partial<PlayerPose>): PlayerPose => ({
  facingX: 0,
  facingY: 1,
  motion: 0,
  t: 0,
  stride: 0,
  ...overrides,
});

it("the Scout draws every detail inside its hitbox octagon, whichever way and however fast it moves", () => {
  const facings = [[1, 0], [-1, 0], [0, 1], [0, -1], [Math.SQRT1_2, -Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2]];
  for (const [facingX, facingY] of facings)
    for (const motion of [0, 0.5, 1])
      for (let stride = 0; stride < Math.PI * 2; stride += Math.PI / 8) {
        const { pen, points, shapesDrawn } = recordingPen();
        drawScoutOver(pen, pose({ facingX, facingY, motion, stride }));
        expect(shapesDrawn()).toBeGreaterThan(0);
        for (const { u, v, r } of points) expect(insideOctagon(u, v, r), `(${u}, ${v}) r=${r}`).toBe(true);
      }
});

it("the Scout's boots alternate as it moves and stay planted while it stands", () => {
  /** The top edge of each boot, left then right: the last two quads drawn. */
  const feet = (motion: number, stride: number) => {
    const { pen, points } = recordingPen();
    drawScoutOver(pen, pose({ motion, stride }));
    const boots = points.slice(-8);
    return [boots.slice(0, 4), boots.slice(4)].map((corners) => Math.min(...corners.map((corner) => corner.v)));
  };
  const [leftUp, rightDown] = feet(1, Math.PI / 2);
  const [leftDown, rightUp] = feet(1, (3 * Math.PI) / 2);
  expect(leftUp).toBeLessThan(rightDown);
  expect(rightUp).toBeLessThan(leftDown);
  expect(feet(0, Math.PI / 2)).toEqual(feet(0, (3 * Math.PI) / 2));
});
