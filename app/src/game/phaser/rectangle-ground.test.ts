import type Phaser from "phaser";
import { expect, test } from "vitest";
import { pixelsPerTile as px } from "./presentation";
import { drawRectangleGround } from "./rectangle-ground";

test("a rectangle's floor, inner grid lines and boundary follow its own width and height, with hazards under the grid", () => {
  const calls: [string, ...number[]][] = [];
  const ground = new Proxy({}, {
    get: (_target, name) => (...args: number[]) => {
      calls.push([String(name), ...args]);
      return ground;
    },
  }) as Phaser.GameObjects.Graphics;
  drawRectangleGround(
    ground,
    { kind: "rectangle", centerTiles: { x: 1, y: -2 }, halfWidthTiles: 2, halfHeightTiles: 3 },
    (x, y) => calls.push(["hazards", x, y]),
  );
  const box = [-px, -5 * px, 4 * px, 6 * px];
  expect(calls.find(([name]) => name === "fillRect")).toEqual(["fillRect", ...box]);
  expect(calls.find(([name]) => name === "strokeRect")).toEqual(["strokeRect", ...box]);
  const lines = calls.filter(([name]) => name === "lineBetween");
  expect(lines.filter(([, x1, , x2]) => x1 === x2).map(([, x]) => x / px)).toEqual([0, 1, 2]);
  expect(lines.filter(([, , y1, , y2]) => y1 === y2).map(([, , y]) => y / px)).toEqual([-4, -3, -2, -1, 0]);
  const names = calls.map(([name]) => name);
  expect(calls[names.indexOf("hazards")]).toEqual(["hazards", px, -2 * px]);
  expect(names.indexOf("hazards")).toBeGreaterThan(names.indexOf("fillRect"));
  expect(names.indexOf("hazards")).toBeLessThan(names.indexOf("lineBetween"));
});
