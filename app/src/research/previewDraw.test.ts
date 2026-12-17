import { expect, test } from "vitest";
import { drawPreviewFrame } from "./previewDraw";
import { fitView } from "./previewView";
import type { PreviewFrame } from "./previewModel";
import type { ArenaShape } from "../game/models";

const CANVAS = 480;

/** Records the arena outline's path points; every other call is ignored. */
function outlineOf(
  arena: ArenaShape,
  count = 4,
): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  const recorder: Record<string, unknown> = {
    moveTo: (x: number, y: number) => points.push({ x, y }),
    lineTo: (x: number, y: number) => points.push({ x, y }),
  };
  const context = new Proxy(
    recorder,
    { get: (target, key: string) => target[key] ?? (() => undefined) },
  );
  const frame: PreviewFrame = {
    timeSeconds: 0,
    arena,
    emitterTiles: arena.centerTiles,
    playerTiles: arena.centerTiles,
    headingRadians: 0,
    projectiles: [],
    detonations: [],
  };
  drawPreviewFrame(context as never, frame, fitView(arena), CANVAS, []);
  // The first path built is the arena outline; later moveTo/lineTo calls belong to the arrow.
  return points.slice(0, count);
}

test("a square arena is outlined as four corners at its full width", () => {
  const points = outlineOf({
    kind: "square",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12,
  });
  expect(points).toEqual([
    { x: 0, y: 0 },
    { x: CANVAS, y: 0 },
    { x: CANVAS, y: CANVAS },
    { x: 0, y: CANVAS },
  ]);
});

test("a rectangle arena is outlined as four corners at its independent width and height", () => {
  const points = outlineOf({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12,
    halfHeightTiles: 8,
  });
  expect(points).toEqual([
    { x: 0, y: 80 },
    { x: CANVAS, y: 80 },
    { x: CANVAS, y: 400 },
    { x: 0, y: 400 },
  ]);
});

test("an octagon arena is still outlined by its own eight vertices", () => {
  const points = outlineOf(
    {
      kind: "octagon",
      centerTiles: { x: 0, y: 0 },
      flatHalfWidthTiles: 12,
      cornerSumTiles: 16,
    },
    8,
  );
  // 20 px per tile, centre (240, 240), corner offset 16 - 12 = 4 tiles.
  expect(points).toEqual([
    { x: 480, y: 160 },
    { x: 480, y: 320 },
    { x: 320, y: 480 },
    { x: 160, y: 480 },
    { x: 0, y: 320 },
    { x: 0, y: 160 },
    { x: 160, y: 0 },
    { x: 320, y: 0 },
  ]);
});

test("a circle arena is outlined by one arc at its centre and full radius", () => {
  const arcs: number[][] = [];
  const recorder: Record<string, unknown> = {
    arc: (...args: number[]) => arcs.push(args),
  };
  const context = new Proxy(recorder, {
    get: (target, key: string) => target[key] ?? (() => undefined),
  });
  const arena: ArenaShape = {
    kind: "circle",
    centerTiles: { x: 0, y: 0 },
    radiusTiles: 12,
  };
  const frame: PreviewFrame = {
    timeSeconds: 0,
    arena,
    emitterTiles: arena.centerTiles,
    playerTiles: arena.centerTiles,
    headingRadians: 0,
    projectiles: [],
    detonations: [],
  };
  drawPreviewFrame(context as never, frame, fitView(arena), CANVAS, []);
  expect(arcs[0]).toEqual([CANVAS / 2, CANVAS / 2, CANVAS / 2, 0, 2 * Math.PI]);
});
