import { expect, it } from "vitest";
import type { Pen } from "./pen";
import { drawCarapace, type PlayerPose } from "./player-look";

/**
 * The beveled octagon in half-extent units: |u| <= 1, |v| <= 1 and the bevels
 * |u| + |v| <= 1.6 (shapes.json corners at 0.3 and 0.5 of the 1x1 box).
 */
function insideOctagon(u: number, v: number): boolean {
  const eps = 1e-9;
  return Math.abs(u) <= 1 + eps && Math.abs(v) <= 1 + eps && Math.abs(u) + Math.abs(v) <= 1.6 + eps;
}

/** Records every drawn corner, by colour, and refuses shapes whose extent the check cannot see. */
function recordingPen() {
  const points: { u: number; v: number; colour: number }[] = [];
  const corners = (count: number, p: number[]) => {
    for (let i = 0; i < count * 2; i += 2) points.push({ u: p[i], v: p[i + 1], colour: p[count * 2] });
  };
  const refuse = () => {
    throw new Error("the Carapace draws only triangles and quads: other shapes' extent is not checked");
  };
  const pen = {
    circle: refuse,
    ellipse: refuse,
    line: refuse,
    triangle: (...p: number[]) => (corners(3, p), pen),
    quad: (...p: number[]) => (corners(4, p), pen),
  };
  return { pen: pen as unknown as Pen, points };
}

const pose = (overrides: Partial<PlayerPose>): PlayerPose => ({
  facingX: 0, facingY: 1, motion: 0, t: 0, stride: 0, ...overrides,
});

it("the Carapace draws every corner inside its hitbox octagon, whichever way and however fast it moves", () => {
  const facings = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, -0.7], [-0.7, 0.7], [0, 0]];
  for (const [facingX, facingY] of facings)
    for (const motion of [0, 0.5, 1])
      for (let stride = 0; stride < Math.PI * 2; stride += Math.PI / 8) {
        const { pen, points } = recordingPen();
        drawCarapace(pen, pose({ facingX, facingY, motion, stride }));
        expect(points.length).toBeGreaterThan(0);
        for (const { u, v } of points) expect(insideOctagon(u, v), `(${u}, ${v})`).toBe(true);
      }
});

it("the Carapace's wing cases flutter in turn as it moves and rest level while it stands", () => {
  /** The top of each wing case (its lowest v), left then right. */
  const tops = (motion: number, stride: number) => {
    const { pen, points } = recordingPen();
    drawCarapace(pen, pose({ facingX: 1, facingY: 0, motion, stride }));
    const top = (side: number) =>
      Math.min(...points.filter((p) => p.colour === 0x2f7c80 && Math.sign(p.u) === side).map((p) => p.v));
    return [top(-1), top(1)];
  };
  const [leftA, rightA] = tops(1, Math.PI / 4);
  const [leftB, rightB] = tops(1, (3 * Math.PI) / 4);
  expect(leftA).toBeLessThan(rightA);
  expect(leftB).toBeGreaterThan(rightB);
  const [leftRest, rightRest] = tops(0, Math.PI / 4);
  expect(leftRest).toBeCloseTo(rightRest, 9);
});
