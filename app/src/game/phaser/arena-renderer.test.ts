import { describe, expect, test, vi } from "vitest";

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
    Display: { Color: { HexStringToColor: () => ({ color: 0 }) } },
  },
}));
vi.mock("./projectile-textures", () => ({
  createAppearanceTextures: () => new Map(),
  destroyAppearanceTextures: () => undefined,
}));

import { encounterConfigOf } from "../config/encounter";
import { createSimulation } from "../simulation/simulation";
import { ArenaRenderer } from "./arena-renderer";
import { pixelsPerTile, presentation } from "./presentation";

type Call = { method: string; args: number[] };

/** A Graphics stand-in that records every drawing call in order. */
function recordingScene() {
  const calls: Call[] = [];
  const graphics: Record<string, unknown> = {};
  for (const method of [
    "fillStyle",
    "lineStyle",
    "fillRect",
    "strokeRect",
    "fillPoints",
    "strokePoints",
    "fillCircle",
    "strokeCircle",
    "lineBetween",
    "clear",
    "setDepth",
  ]) {
    graphics[method] = (...args: unknown[]) => {
      calls.push({
        method,
        args: args.filter((arg): arg is number => typeof arg === "number"),
      });
      return graphics;
    };
  }
  const scene = { add: { graphics: () => graphics } };
  return { scene, calls };
}

function groundCalls(encounterId: string): Call[] {
  const state = createSimulation(encounterConfigOf(encounterId), 1);
  const { scene, calls } = recordingScene();
  new ArenaRenderer(scene as never, () => state).drawGround();
  return calls.filter((call) => call.method !== "setDepth");
}

describe("Loom square floor", () => {
  const halfPixels = 12 * pixelsPerTile;

  test("fills exactly the 24 x 24 tile square and nothing beyond it", () => {
    const calls = groundCalls("loom");
    const fills = calls.filter((call) => call.method === "fillRect");
    expect(fills).toHaveLength(1);
    expect(fills[0].args).toEqual([
      -halfPixels,
      -halfPixels,
      2 * halfPixels,
      2 * halfPixels,
    ]);
    for (const call of calls) {
      if (call.method === "lineBetween") {
        const [x1, y1, x2, y2] = call.args;
        for (const value of [x1, y1, x2, y2])
          expect(Math.abs(value)).toBeLessThanOrEqual(halfPixels);
      }
    }
  });

  test("draws the tile grid inside and the thick boundary on the four edges, with no honeycomb", () => {
    const calls = groundCalls("loom");
    expect(calls.some((call) => call.method === "fillPoints")).toBe(false);
    const gridLines = calls.filter((call) => call.method === "lineBetween");
    expect(gridLines).toHaveLength(2 * 23);
    const boundary = calls.filter((call) => call.method === "strokeRect");
    expect(boundary).toHaveLength(1);
    expect(boundary[0].args).toEqual([
      -halfPixels,
      -halfPixels,
      2 * halfPixels,
      2 * halfPixels,
    ]);
    const boundaryStyleIndex = calls.findIndex(
      (call) =>
        call.method === "lineStyle" &&
        call.args[0] === 3 &&
        call.args[1] === presentation.boundary,
    );
    expect(boundaryStyleIndex).toBeGreaterThan(-1);
    expect(boundaryStyleIndex).toBeLessThan(calls.indexOf(boundary[0]));
  });
});

test("an octagon arena still draws the honeycomb", () => {
  const calls = groundCalls("killer-bee-queen");
  expect(calls.some((call) => call.method === "fillPoints")).toBe(true);
});
