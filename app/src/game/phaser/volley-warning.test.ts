import { expect, test } from "vitest";
import { pixelsPerTile, presentation } from "./presentation";
import { CLOSING_FROM_TILES, SPOT_RADIUS_TILES, drawVolleyWarnings } from "./volley-warning";

// DC-V59-29: a warned origin is a red spot on the floor with a ring closing on it as the volley comes due.
type Call = { method: string; args: number[] };

function draw(progress: number, reducedMotion = false) {
  const calls: Call[] = [];
  const graphics: object = new Proxy({}, {
    get: (_target, method: string) => (...args: number[]) => {
      calls.push({ method, args });
      return graphics;
    },
  });
  drawVolleyWarnings(graphics as never, [{ positionTiles: { x: 5, y: -2 }, progress }], reducedMotion);
  return calls;
}
const circles = (calls: Call[], method: string) => calls.filter((call) => call.method === method).map((call) => call.args);
const at = [5 * pixelsPerTile, -2 * pixelsPerTile];

test("nothing is drawn without a warning", () => {
  const calls: Call[] = [];
  const graphics: object = new Proxy({}, { get: (_t, method: string) => (...args: number[]) => (calls.push({ method, args }), graphics) });
  drawVolleyWarnings(graphics as never, [], false);
  expect(calls).toEqual([]);
});

test("the spot is a disc and an edge of the spot radius at the origin, in the telegraph red", () => {
  const calls = draw(0.5);
  expect(circles(calls, "fillCircle")).toEqual([[...at, SPOT_RADIUS_TILES * pixelsPerTile]]);
  expect(circles(calls, "strokeCircle")[0]).toEqual([...at, SPOT_RADIUS_TILES * pixelsPerTile]);
  const fill = calls.find((call) => call.method === "fillStyle")!;
  expect(fill.args[0]).toBe(presentation.lobTelegraph.color);
  for (const line of calls.filter((call) => call.method === "lineStyle"))
    expect(line.args.slice(0, 2)).toEqual([presentation.lobTelegraph.lineWidthCssPixels, presentation.lobTelegraph.color]);
});

test("the disc grows more opaque as the volley comes due, and stays translucent", () => {
  const alpha = (progress: number) => draw(progress).find((call) => call.method === "fillStyle")!.args[1];
  expect(alpha(0)).toBeCloseTo(0.1, 9);
  expect(alpha(0.5)).toBeCloseTo(0.25, 9);
  expect(alpha(1)).toBeCloseTo(0.4, 9);
});

test("a second ring closes from the outer radius onto the spot", () => {
  const ring = (progress: number) => circles(draw(progress), "strokeCircle")[1];
  expect(ring(0)).toEqual([...at, CLOSING_FROM_TILES * pixelsPerTile]);
  expect(ring(0.5)[2]).toBeCloseTo(((CLOSING_FROM_TILES + SPOT_RADIUS_TILES) / 2) * pixelsPerTile, 9);
  expect(ring(1)[2]).toBeCloseTo(SPOT_RADIUS_TILES * pixelsPerTile, 9);
});

test("reduced motion keeps the spot and drops the closing ring", () => {
  const calls = draw(0.5, true);
  expect(circles(calls, "fillCircle")).toHaveLength(1);
  expect(circles(calls, "strokeCircle")).toEqual([[...at, SPOT_RADIUS_TILES * pixelsPerTile]]);
});
