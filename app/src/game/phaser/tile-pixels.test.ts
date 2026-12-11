import { expect, test, vi } from "vitest";

// Phaser needs a browser window to load, so only the vector class is stood in.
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

import { pixelsPerTile } from "./presentation";
import { tilesToPixelPoints } from "./tile-pixels";

test("each tile-space point becomes a Phaser vector in world pixels, in order", () => {
  const points = tilesToPixelPoints([
    { x: 1, y: 2 },
    { x: -0.5, y: 0 },
  ]);
  expect(points.map((point) => [point.x, point.y])).toEqual([
    [pixelsPerTile, 2 * pixelsPerTile],
    [-0.5 * pixelsPerTile, 0],
  ]);
});
