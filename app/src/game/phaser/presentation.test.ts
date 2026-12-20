import { describe, expect, test } from "vitest";
import { ENCOUNTER_CONFIG } from "../config/encounter";
import { PLAYER_SQUARE_TILES } from "./presentation";

const half = ENCOUNTER_CONFIG.player.hitSquareHalfTiles;

describe("the drawn player", () => {
  test("its hull is the hit square: every vertex is at +-hitSquareHalfTiles on both axes", () => {
    expect(PLAYER_SQUARE_TILES).toHaveLength(4);
    for (const { x, y } of PLAYER_SQUARE_TILES) {
      expect(Math.abs(x)).toBeCloseTo(half, 9);
      expect(Math.abs(y)).toBeCloseTo(half, 9);
    }
  });
});
