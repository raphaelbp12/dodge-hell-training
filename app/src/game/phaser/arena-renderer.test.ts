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

// Scenery and body decoration draw on their own objects and are tested apart.
vi.mock("./fx/backdrop", () => ({
  Backdrop: class {
    drawStatic() {}
    draw() {}
    destroy() {}
  },
}));
vi.mock("./fx/entity-decor", () => ({
  EntityDecor: class {
    draw() {}
    destroy() {}
  },
}));

import { encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "../simulation/simulation";
import { ArenaRenderer } from "./arena-renderer";
import { pixelsPerTile, presentation } from "./presentation";

type Call = { method: string; args: number[]; points?: { x: number; y: number }[] };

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
        points: args.find((arg) => Array.isArray(arg)),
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

test("a rectangular arena fills, grids and outlines its independent width and height", () => {
  const base = encounterConfigOf("loom");
  const shape = {
    kind: "rectangle" as const,
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12,
    halfHeightTiles: 8,
  };
  const state = createSimulation(
    { ...base, arena: { shape, hazards: [] } },
    1,
  );
  const { scene, calls: raw } = recordingScene();
  new ArenaRenderer(scene as never, () => state).drawGround();
  const calls = raw.filter((call) => call.method !== "setDepth");
  const halfWidth = 12 * pixelsPerTile;
  const halfHeight = 8 * pixelsPerTile;
  const fills = calls.filter((call) => call.method === "fillRect");
  expect(fills).toHaveLength(1);
  expect(fills[0].args).toEqual([
    -halfWidth,
    -halfHeight,
    2 * halfWidth,
    2 * halfHeight,
  ]);
  const gridLines = calls.filter((call) => call.method === "lineBetween");
  expect(gridLines).toHaveLength(23 + 15);
  for (const call of gridLines) {
    const [x1, y1, x2, y2] = call.args;
    expect(Math.abs(x1)).toBeLessThanOrEqual(halfWidth);
    expect(Math.abs(x2)).toBeLessThanOrEqual(halfWidth);
    expect(Math.abs(y1)).toBeLessThanOrEqual(halfHeight);
    expect(Math.abs(y2)).toBeLessThanOrEqual(halfHeight);
  }
  const boundary = calls.filter((call) => call.method === "strokeRect");
  expect(boundary).toHaveLength(1);
  expect(boundary[0].args).toEqual([
    -halfWidth,
    -halfHeight,
    2 * halfWidth,
    2 * halfHeight,
  ]);
  expect(calls.some((call) => call.method === "fillPoints")).toBe(false);
});

test("Celestial's ground hazards are circles under every body, and its hidden spawner is not drawn", () => {
  const state = createSimulation(encounterConfigOf("celestial"), 1);
  const idle = { north: false, south: false, east: false, west: false };
  // The first portal wave arrives at step 26.
  for (let step = 0; step < 30; step++) advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
  state.shards = [];
  const { scene, calls } = recordingScene();
  new ArenaRenderer(scene as never, () => state).drawWorld(1);
  const indexes = (method: string) => calls.flatMap((call, index) => (call.method === method ? [index] : []));
  const portals = state.enemies.filter((enemy) => enemy.archetypeId === "celestial-portal");
  expect(portals.length).toBeGreaterThan(0);
  expect(indexes("strokeCircle")).toHaveLength(portals.length);
  // The four gunners and the player: the prism is a sprite, which `EntityDecor` draws.
  expect(indexes("fillPoints")).toHaveLength(5);
  expect(Math.max(...indexes("strokeCircle"))).toBeLessThan(Math.min(...indexes("fillPoints")));
});

test("Dancer Miko has no body polygon, because her sprite stands in for it", () => {
  const state = createSimulation(encounterConfigOf("dancer-miko"), 1);
  advanceSimulation(state, state.config.simulation.fixedStepSeconds, { north: false, south: false, east: false, west: false });
  state.shards = [];
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toContain("miko-dancer");
  const { scene, calls } = recordingScene();
  new ArenaRenderer(scene as never, () => state).drawWorld(1);
  // Only the player.
  expect(calls.filter((call) => call.method === "fillPoints")).toHaveLength(1);
});

test("a body polygon is drawn at the enemy's hit area, below or above its position", () => {
  const config = encounterConfigOf("celestial");
  const gunner = config.archetypes["celestial-gunner"];
  const topOf = (bodyOffsetYTiles?: number) => {
    const state = createSimulation({ ...config, archetypes: { ...config.archetypes, [gunner.id]: { ...gunner, bodyOffsetYTiles } } }, 1);
    state.enemies = [{ ...state.enemies[0], archetypeId: gunner.id, positionTiles: { x: 1, y: 2 } }];
    const { scene, calls } = recordingScene();
    new ArenaRenderer(scene as never, () => state).drawWorld(1);
    return Math.min(...calls.find((call) => call.method === "fillPoints")!.points!.map((point) => point.y));
  };
  expect(topOf(-1.5)).toBeCloseTo(topOf() - 1.5 * pixelsPerTile, 6);
});

test("an octagon arena still draws the honeycomb", () => {
  const calls = groundCalls("killer-bee-queen");
  expect(calls.some((call) => call.method === "fillPoints")).toBe(true);
});

test("every honeycomb cell of an octagon lies on its filled floor", () => {
  // Celestial has no hazards, so every filled polygon is a honeycomb cell.
  const calls = groundCalls("celestial");
  const floor = calls.filter((call) => call.method === "fillRect").map((call) => call.args);
  const points = calls.flatMap((call) => call.points ?? []);
  expect(points.length).toBeGreaterThan(0);
  const outside = points.filter(
    ({ x, y }) => !floor.some(([left, top, width, height]) => x >= left && x <= left + width && y >= top && y <= top + height),
  );
  expect(outside).toEqual([]);
});
