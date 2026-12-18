import { describe, expect, test } from "vitest";
import { resolveChallengeEntry } from "../config/challenge-entry";
import { createSimulation, type SimulationState } from "../simulation/simulation";
import { DEFAULT_BOT_OPTIONS } from "./bot";
import { botOptionsFor, crystalWormStrategy, killerBeeQueenStrategy } from "./profiles";

function start(encounterId: string): SimulationState {
  const { config, drill } = resolveChallengeEntry({ encounterId, difficulty: "easy" });
  return createSimulation(config, 1, { drill });
}

describe("botOptionsFor", () => {
  test("gives an encounter without a profile the defaults", () => {
    expect(botOptionsFor("loom")).toEqual(DEFAULT_BOT_OPTIONS);
  });

  test("overrides only what the encounter's profile names", () => {
    expect(botOptionsFor("killer-bee-queen")).toEqual({
      ...DEFAULT_BOT_OPTIONS,
      strategy: killerBeeQueenStrategy,
      ignoreZeroDamageHits: true,
      crossHoneyRings: true,
      dealtWeight: 0.2,
      maxExpansions: 400,
    });
    expect(botOptionsFor("celestial").horizonSteps).toBeGreaterThan(DEFAULT_BOT_OPTIONS.horizonSteps);
  });

  test("gives the Queen's phase 4 drill its wider search over the glaive fans", () => {
    expect(botOptionsFor("killer-bee-queen", 3)).toEqual({
      ...botOptionsFor("killer-bee-queen"),
      horizonSteps: 120,
      macroSteps: 12,
      maxExpansions: 5000,
    });
    expect(botOptionsFor("killer-bee-queen", 2)).toEqual(botOptionsFor("killer-bee-queen"));
  });
});

describe("crystalWormStrategy", () => {
  test("stands still while the worm is far", () => {
    const state = start("crystal-worm");
    state.player.positionTiles = { x: -3, y: 0 };
    state.enemies[0].positionTiles = { x: 3, y: 0 };
    expect(crystalWormStrategy(state)).toBeNull();
  });

  test("walks straight away from a close worm, staying inside the arena", () => {
    const state = start("crystal-worm");
    state.player.positionTiles = { x: -2.5, y: 0 };
    state.enemies[0].positionTiles = { x: 0, y: 0 };
    const goal = crystalWormStrategy(state)!;
    expect(goal.y).toBeCloseTo(0);
    expect(goal.x).toBeLessThan(-2.5);
    expect(Math.hypot(goal.x, goal.y)).toBeLessThanOrEqual(3.4);
  });
});

describe("killerBeeQueenStrategy", () => {
  test("stands west of the Queen inside sword reach, on the player's side of her", () => {
    const state = start("killer-bee-queen");
    const queen = state.enemies[0].positionTiles;
    state.player.positionTiles = { x: queen.x + 6, y: queen.y - 2 };
    const spot = killerBeeQueenStrategy(state)!;
    expect(spot.x).toBeLessThan(queen.x);
    expect(spot.y).toBeLessThan(queen.y);
    expect(Math.hypot(spot.x - queen.x, spot.y - queen.y)).toBeLessThan(
      state.config.player.weapon.lengthTiles,
    );

    state.player.positionTiles = spot;
    expect(killerBeeQueenStrategy(state)).toBeNull();
  });
});
