import { expect, test } from "vitest";
import { ENCOUNTER_CONFIG } from "../config/encounter";
import { pixelsPerTile, tilesToPixels } from "./presentation";

test("tile positions scale to world pixels by the camera's pixels per tile", () => {
  expect(pixelsPerTile).toBe(ENCOUNTER_CONFIG.camera.cssPixelsPerTile);
  expect(tilesToPixels({ x: 1.5, y: -2 })).toEqual({ x: 1.5 * pixelsPerTile, y: -2 * pixelsPerTile });
});
