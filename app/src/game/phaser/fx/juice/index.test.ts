// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { DEFAULT_GAME_OPTIONS, type GraphicsOptions } from "../../../config/options";
import type { FxFrame } from "../types";
import { createJuiceFx } from ".";

vi.mock("phaser", () => ({ default: { BlendModes: { ADD: 1 } } }));

/** A scene whose every graphics call is recorded by the layer's creation order. */
function setup(change: Partial<GraphicsOptions>) {
  const layers: string[][] = [];
  const graphics = () => {
    const calls: string[] = [];
    layers.push(calls);
    const g: object = new Proxy({}, {
      get: (_target, method: string) => () => {
        calls.push(method);
        return g;
      },
    });
    return g;
  };
  const scene = {
    add: { graphics },
    cameras: { main: { worldView: { x: 0, y: 0, width: 100, height: 100 } } },
    textures: { remove: () => {} },
  };
  const animate = vi.fn(() => ({ cancel: () => {} }));
  const host = { querySelector: () => ({ animate }) };
  const fx = createJuiceFx(scene as never, host as never);
  fx.setGraphics!({ ...DEFAULT_GAME_OPTIONS.graphics, ...change });
  const circles = () => layers.flat().filter((call) => call === "fillCircle" || call === "strokeCircle").length;
  return { fx, animate, circles };
}

const hit = {
  state: {
    player: { positionTiles: { x: 0, y: 0 } },
    enemies: [],
    shards: [],
    config: { primaryArchetypeId: "boss" },
  },
  sessionPhase: "playing",
  zoom: 1,
  cameraRotation: 0,
  activeSeconds: 0.016,
  deltaSeconds: 0.016,
  hits: [{ shardId: 1, damageHp: 45, positionTiles: { x: 1, y: 1 } }],
  detonations: [],
  events: [],
  aimRadians: null,
  derived: { started: false, phaseChange: null, enemiesSpawned: [], enemiesRemoved: [], grazes: [], ended: null },
} as unknown as FxFrame;

test("a hit draws particles and shakes by default", () => {
  const { fx, animate, circles } = setup({});
  fx.frame(hit);
  expect(circles()).toBeGreaterThan(0);
  expect(animate).toHaveBeenCalledTimes(1);
});

test("with particles off nothing is drawn and a hit still shakes", () => {
  const { fx, animate, circles } = setup({ particles: false });
  fx.frame(hit);
  expect(circles()).toBe(0);
  expect(animate).toHaveBeenCalledTimes(1);
});

test("with screen shake off a hit still draws particles", () => {
  const { fx, animate, circles } = setup({ screenShake: false });
  fx.frame(hit);
  expect(circles()).toBeGreaterThan(0);
  expect(animate).not.toHaveBeenCalled();
});
