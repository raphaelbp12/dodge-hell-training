import { describe, expect, test } from "vitest";
import { ENCOUNTER_CONFIG } from "../config/encounter";
import { bodyExtentsOf } from "./fx/decor/geometry";
import { PLAYER_DRAWN_VERTICES_TILES, playerDrawnVerticesOf } from "./presentation";

describe("the player's drawn body per skin", () => {
  const hitbox = ENCOUNTER_CONFIG.player.verticesTiles;
  test("the Scout is drawn 1:1 with the hitbox", () => {
    expect(playerDrawnVerticesOf("scout", hitbox)).toBe(hitbox);
  });
  test("the Paladin keeps its taller figure", () => {
    expect(playerDrawnVerticesOf("paladin", hitbox)).toBe(PLAYER_DRAWN_VERTICES_TILES);
  });
});

describe("the drawn player", () => {
  test("keeps its 0.556 x 0.778-tile figure while the hitbox is 60% of that height", () => {
    const drawn = bodyExtentsOf(PLAYER_DRAWN_VERTICES_TILES);
    const hitbox = bodyExtentsOf(ENCOUNTER_CONFIG.player.verticesTiles);
    expect(drawn.halfWidthTiles * 2).toBeCloseTo(0.556, 3);
    expect(drawn.halfHeightTiles * 2).toBeCloseTo(0.778, 3);
    expect(hitbox.halfWidthTiles).toBeCloseTo(drawn.halfWidthTiles, 6);
    expect(hitbox.halfHeightTiles * 2).toBeCloseTo(0.467, 3);
  });
});
