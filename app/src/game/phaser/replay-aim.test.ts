import { expect, test } from "vitest";
import { replayAimPixels, replayAimShown } from "./replay-aim";
import { pixelsPerTile } from "./presentation";

test("the aim overlay needs a numeric aim (zero counts) and visible overlays", () => {
  expect(replayAimShown(0, true)).toBe(true);
  expect(replayAimShown(1.5, true)).toBe(true);
  expect(replayAimShown(1.5, false)).toBe(false);
  expect(replayAimShown(null, true)).toBe(false);
  expect(replayAimShown(undefined, true)).toBe(false);
});

test("the aim line runs from the player to one weapon length along the aim, in pixels", () => {
  const { from, to } = replayAimPixels({ x: 2, y: 3 }, Math.PI / 2, 4);
  expect(from).toEqual({ x: 2 * pixelsPerTile, y: 3 * pixelsPerTile });
  expect(to.x).toBeCloseTo(2 * pixelsPerTile);
  expect(to.y).toBeCloseTo(7 * pixelsPerTile);
  expect(replayAimPixels({ x: 0, y: 0 }, 0, 2).to.x).toBeCloseTo(2 * pixelsPerTile);
});
