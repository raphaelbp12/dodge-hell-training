import { expect, test, vi } from "vitest";

vi.mock("phaser", () => ({
  default: {
    Math: {
      Vector2: class {
        x: number;
        y: number;
        constructor(x: number, y: number) {
          this.x = x;
          this.y = y;
        }
      },
    },
  },
}));

import { drawHazards, drawRectangleGround } from "./arena-ground";

type Call = { method: string; args: unknown[] };

function recordingGraphics() {
  const calls: Call[] = [];
  const graphics: Record<string, unknown> = {};
  for (const method of ["fillStyle", "lineStyle", "fillRect", "strokeRect", "fillPoints", "strokePoints", "strokeCircle", "lineBetween"])
    graphics[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return graphics;
    };
  return { graphics: graphics as never, calls };
}

test("drawRectangleGround fills, grids and outlines the independent extents", () => {
  const { graphics, calls } = recordingGraphics();
  const hazards = [
    { kind: "honey" as const, region: { shape: "diamond" as const, halfDiagonalTiles: 2 } },
  ];
  drawRectangleGround(
    graphics,
    { kind: "rectangle", centerTiles: { x: 0, y: 0 }, halfWidthTiles: 4, halfHeightTiles: 2 },
    hazards,
  );
  expect(calls.find((call) => call.method === "fillRect")?.args).toEqual([-128, -64, 256, 128]);
  expect(calls.filter((call) => call.method === "lineBetween")).toHaveLength(7 + 3);
  expect(calls.find((call) => call.method === "strokeRect")?.args).toEqual([-128, -64, 256, 128]);
  expect(calls.some((call) => call.method === "fillPoints")).toBe(true);
});

test("drawHazards draws a diamond as a filled polygon and an annulus as stroked circles", () => {
  const { graphics, calls } = recordingGraphics();
  drawHazards(graphics, 0, 0, [
    { kind: "honey", region: { shape: "diamond", halfDiagonalTiles: 2 } },
    { kind: "honey", region: { shape: "annulus", innerRadiusTiles: 2, outerRadiusTiles: 4 } },
  ]);
  expect(calls.filter((call) => call.method === "fillPoints")).toHaveLength(1);
  expect(calls.filter((call) => call.method === "strokePoints")).toHaveLength(1);
  expect(calls.filter((call) => call.method === "strokeCircle")).toHaveLength(3);
  expect(calls.find((call) => call.method === "strokeCircle")?.args).toEqual([0, 0, 96]);
});
