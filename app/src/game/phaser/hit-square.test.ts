import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { createSimulation } from "../simulation/simulation";
import { drawHitSquare, hitSquareHalfOf } from "./hit-square";
import { pixelsPerTile } from "./presentation";

function drawn(id: string) {
  const state = createSimulation(encounterConfigOf(id), 1);
  state.player.positionTiles = { x: 2, y: -3 };
  const made: { method: string; args: number[] }[] = [];
  const graphics: object = new Proxy({}, { get: (_target, method: string) => (...args: number[]) => { made.push({ method, args }); return graphics; } });
  drawHitSquare(graphics as never, state, 2);
  return made;
}

test("a fight that fires no point shot has no square", () => {
  expect(hitSquareHalfOf(encounterConfigOf("loom"))).toBe(0);
  expect(drawn("loom")).toEqual([]);
});

test("a fight with point shots outlines a one tile square around the player", () => {
  expect(hitSquareHalfOf(encounterConfigOf("dancer-miko"))).toBe(0.5);
  const stroke = drawn("dancer-miko").find((call) => call.method === "strokeRect")!;
  expect(stroke.args).toEqual([1.5, -3.5, 1, 1].map((tiles) => tiles * pixelsPerTile));
});
