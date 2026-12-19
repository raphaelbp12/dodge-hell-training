import { expect, it } from "vitest";
import { type DecorContext, drawingOf } from "./draw-looks";
import type { LookKind } from "./looks";
import { decorColours as c } from "./palette";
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
  "queen", "bee", "nest", "crystal", "portal", "cube", "king", "shade", "loom", "turret", "generic", "sun", "planet", "lamp", "crucible", "furnace", "shunter", "signal", "wagon",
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

// Plan V60 "Look": no faces. A disc with a ring and a bright centre reads as an eye, so the Crucible's
// disc is cut by radial vents with nothing at its centre, and the Furnace glows through a grate.
it("the Crucible is a copper ring round a heat disc cut by six vents, with no circle at its centre", () => {
  const circles: number[][] = [];
  const lines: number[][] = [];
  const pen = { circle: (...p: number[]) => (circles.push(p), pen), line: (...p: number[]) => (lines.push(p), pen) };
  drawingOf("crucible").over(pen as unknown as Pen, context(1));
  expect(circles.map((p) => p[3])).toEqual([context(1).accent, c.heat]);
  expect(lines).toHaveLength(6);
  for (const [fromU, fromV] of lines) expect(Math.hypot(fromU!, fromV!)).toBeGreaterThan(0.1);
  for (const [u, v] of circles) expect([u, v]).toEqual([0, 0]);
});

it("the Furnace is an iron disc with a grate of three heat slots and no second circle at its centre", () => {
  const circles: number[][] = [];
  const quads: number[][] = [];
  const pen = { circle: (...p: number[]) => (circles.push(p), pen), quad: (...p: number[]) => (quads.push(p), pen) };
  drawingOf("furnace").over(pen as unknown as Pen, context(1));
  expect(quads.map((p) => p[8])).toEqual([c.heat, c.heat, c.heat]);
  for (let i = 1; i < quads.length; i++) expect(quads[i]![0]!).toBeGreaterThan(quads[i - 1]![2]!);
  expect(circles.filter((p) => p[0] === 0 && p[1] === 0)).toHaveLength(1);
});

it("the Crucible and the Furnace stand still, whatever the time", () => {
  for (const kind of ["crucible", "furnace"] as const) {
    const shapes = (t: number) => {
      const { pen, seen } = recordingPen();
      drawingOf(kind).over(pen, context(t));
      return seen.coordinates;
    };
    expect(shapes(0)).toEqual(shapes(7.3));
  }
});

/** Records every shape of the over layer with its colour, which is the last number of a circle, a quad or a line. */
function overShapes(kind: Exclude<LookKind, "none">, t = 1) {
  const quads: number[][] = [];
  const circles: number[][] = [];
  const lines: number[][] = [];
  const pen = {
    circle: (...p: number[]) => (circles.push(p), pen),
    quad: (...p: number[]) => (quads.push(p), pen),
    line: (...p: number[]) => (lines.push(p), pen),
  };
  drawingOf(kind).over(pen as unknown as Pen, context(t));
  return { quads, circles, lines };
}

// Plan V61 "Look": no faces. The Shunter is a steel block with three pale bars, the wagon the same with one bar.
it("the Shunter is a steel block with three pale horizontal bars and no circle", () => {
  const { quads, circles } = overShapes("shunter");
  expect(circles).toHaveLength(0);
  expect(quads.map((p) => p[8])).toEqual([context(1).accent, c.paleSteel, c.paleSteel, c.paleSteel]);
  for (const bar of quads.slice(1)) {
    expect(bar[2]! - bar[0]!).toBeGreaterThan(bar[5]! - bar[1]!);
    expect(bar[2]! - bar[0]!).toBeLessThan(quads[0]![2]! - quads[0]![0]!);
  }
});

it("the wagon is a steel block with one pale bar and no circle", () => {
  const { quads, circles } = overShapes("wagon");
  expect(circles).toHaveLength(0);
  expect(quads.map((p) => p[8])).toEqual([context(1).accent, c.paleSteel]);
});

// The lamp's ring is a loop of amber line segments with nothing filled at its centre but a bar across it,
// so that it does not read as an eye.
it("the signal lamp is an amber ring crossed by one horizontal bar, with no circle at its centre", () => {
  const { quads, circles, lines } = overShapes("signal");
  expect(circles).toHaveLength(0);
  expect(lines.length).toBeGreaterThanOrEqual(12);
  expect(lines.every((p) => p[5] === context(1).accent)).toBe(true);
  expect(quads).toHaveLength(1);
  const [u0, v0, u1, v1, , v2] = quads[0]!;
  expect(quads[0]![8]).toBe(context(1).accent);
  expect(v0).toBe(v1);
  expect(u0).toBeLessThan(0);
  expect(u1).toBeGreaterThan(0);
  expect(v0! * v2!).toBeLessThan(0);
});

it("the Shunter, the lamp and the wagon stand still, whatever the time", () => {
  for (const kind of ["shunter", "signal", "wagon"] as const) {
    const shapes = (t: number) => {
      const { pen, seen } = recordingPen();
      drawingOf(kind).over(pen, context(t));
      return seen.coordinates;
    };
    expect(shapes(0)).toEqual(shapes(7.3));
  }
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
