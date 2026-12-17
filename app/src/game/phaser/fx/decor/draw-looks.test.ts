import { expect, it } from "vitest";
import { type DecorContext, drawingOf } from "./draw-looks";
import type { LookKind } from "./looks";
import type { Pen } from "./pen";
import { drawPaladinOver, drawPaladinUnder } from "./player-look";

/** Records the largest |u| or |v| drawn and how many shapes were drawn. */
function recordingPen() {
  const seen = { reach: 0, shapes: 0 };
  const note = (...coordinates: number[]) => {
    seen.shapes++;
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

it("the Paladin's visor and shield stay inside the hull whichever way it moves", () => {
  for (const facingX of [-1, 0, 1]) {
    const { pen, seen } = recordingPen();
    drawPaladinOver(pen, { facingX, facingY: 0, motion: 1, t: 2, stride: 0 });
    expect(seen.shapes).toBeGreaterThan(0);
    expect(seen.reach).toBeLessThanOrEqual(1);
  }
});

it("the Paladin's cape trails behind the movement", () => {
  const { pen, seen } = recordingPen();
  drawPaladinUnder(pen, { facingX: 1, facingY: 0, motion: 1, t: 2, stride: 0 });
  expect(seen.shapes).toBeGreaterThan(0);
  expect(seen.reach).toBeGreaterThan(1);
});
