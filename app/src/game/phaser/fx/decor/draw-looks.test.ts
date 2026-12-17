import { expect, it } from "vitest";
import { type DecorContext, drawingOf } from "./draw-looks";
import type { LookKind } from "./looks";
import type { Pen } from "./pen";
import { drawCarapace } from "./player-look";

/** Records the largest |u| or |v| drawn, every coordinate and how many shapes were drawn. */
function recordingPen() {
  const seen = { reach: 0, shapes: 0, coordinates: [] as number[] };
  const note = (...coordinates: number[]) => {
    seen.shapes++;
    seen.coordinates.push(...coordinates);
    seen.reach = Math.max(seen.reach, ...coordinates.map(Math.abs));
  };
  const pen = {
    circle: (u: number, v: number, r: number) => (note(Math.abs(u) + r, Math.abs(v) + r), pen),
    ellipse: (u: number, v: number, ru: number, rv: number) => (note(Math.abs(u) + ru, Math.abs(v) + rv), pen),
    triangle: (...p: number[]) => (note(...p.slice(0, 6)), pen),
    quad: (...p: number[]) => (note(...p.slice(0, 8)), pen),
    line: (...p: number[]) => (note(...p.slice(0, 4)), pen),
  };
  return { pen: pen as unknown as Pen, seen };
}

const KINDS: Exclude<LookKind, "none">[] = [
  "queen", "bee", "nest", "crystal", "portal", "cube", "king", "shade", "loom", "turret", "generic", "sun", "planet", "lamp",
];
const context = (t: number): DecorContext => ({ t, lookX: 0.6, lookY: -0.8, accent: 0x123456, seed: 3 });

it.each(KINDS)("the %s details stay inside the hull at any time", (kind) => {
  for (const t of [0, 0.37, 1.9, 12.5]) {
    const { pen, seen } = recordingPen();
    drawingOf(kind).over(pen, context(t));
    // Over-body layers use detail-box units: the box spans -1..1.
    expect(seen.reach).toBeLessThanOrEqual(1);
  }
});

it.each(KINDS)("the %s under-body layer draws something", (kind) => {
  const { pen, seen } = recordingPen();
  drawingOf(kind).under(pen, context(1));
  expect(seen.shapes).toBeGreaterThan(0);
});

it.each(["sun", "planet"] as const)("the %s draws markings over its body", (kind) => {
  const { pen, seen } = recordingPen();
  drawingOf(kind).over(pen, context(1));
  expect(seen.shapes).toBeGreaterThan(1);
});

// DC-V59-24: the Lamp is one solid circle with no stacked-disc halo.
it("the Lamp's body is one solid circle and its under layer is only the shadow", () => {
  const over = recordingPen();
  drawingOf("lamp").over(over.pen, context(1));
  expect(over.seen.shapes).toBe(1);
  const under = recordingPen();
  drawingOf("lamp").under(under.pen, context(1));
  expect(under.seen.shapes).toBe(1);
});

it("the Sun's arcs turn clockwise", () => {
  const first = (t: number) => {
    const points: number[][] = [];
    const pen = { circle: () => pen, line: (...p: number[]) => (points.push(p), pen) };
    drawingOf("sun").over(pen as unknown as Pen, context(t));
    return Math.atan2(points[0]![1]!, points[0]![0]!);
  };
  // Screen y points down, so a clockwise turn increases the angle.
  expect(first(1)).toBeGreaterThan(first(0));
});

it("an unknown archetype gets no markings over its body", () => {
  const { pen, seen } = recordingPen();
  drawingOf("generic").over(pen, context(1));
  expect(seen.shapes).toBe(0);
});

function carapace(facingX: number, facingY: number, motion: number, stride: number): number[] {
  const { pen, seen } = recordingPen();
  drawCarapace(pen, { facingX, facingY, motion, stride });
  return seen.coordinates;
}

it("the Carapace stays inside the hitbox octagon whichever way and however fast it moves", () => {
  for (const [facingX, facingY] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, -0.7], [-0.7, 0.7], [0, 0]])
    for (const motion of [0, 0.5, 1])
      for (let stride = 0; stride < Math.PI * 2; stride += Math.PI / 8) {
        const drawn = carapace(facingX, facingY, motion, stride).map(Math.abs);
        expect(drawn.length).toBeGreaterThan(0);
        expect(Math.max(...drawn)).toBeLessThanOrEqual(1);
        // The octagon's bevels: |u| + |v| <= 1.6.
        for (let i = 0; i < drawn.length; i += 2) expect(drawn[i] + drawn[i + 1]).toBeLessThanOrEqual(1.6);
      }
});

it("the Carapace's wing cases move with each step and rest while it stands", () => {
  expect(carapace(1, 0, 1, Math.PI / 2)).not.toEqual(carapace(1, 0, 1, (3 * Math.PI) / 2));
  expect(carapace(1, 0, 0, Math.PI / 2)).toEqual(carapace(1, 0, 0, (3 * Math.PI) / 2));
});
