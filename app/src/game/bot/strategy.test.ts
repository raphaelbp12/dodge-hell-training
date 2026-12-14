import { describe, expect, test } from "vitest";
import { resolveChallengeEntry } from "../config/challenge-entry";
import { createSimulation, type SimulationState } from "../simulation/simulation";
import { fieldStrategy, fitsArena, isDefeatRun, targetOf } from "./strategy";

function start(encounterId: string): SimulationState {
  const { config, drill } = resolveChallengeEntry({ encounterId, difficulty: "easy" });
  return createSimulation(config, 1, { drill });
}

describe("fieldStrategy", () => {
  test("walks away from an enemy that is close", () => {
    const state = start("crystal-worm");
    state.player.positionTiles = { x: 0, y: 0 };
    state.enemies[0].positionTiles = { x: 1.5, y: 0 };
    const goal = fieldStrategy()(state);
    expect(goal!.x).toBeLessThan(0);
  });

  test("stands still when nothing crowds it", () => {
    const state = start("celestial");
    state.player.positionTiles = { x: 0, y: 0 };
    state.enemies = [];
    expect(fieldStrategy()(state)).toBeNull();
  });

  test("closes in on the enemy a defeat run has to kill", () => {
    const state = start("killer-bee-queen");
    const queen = state.enemies[0];
    queen.invulnerableUntilSeconds = 0;
    state.player.positionTiles = { x: queen.positionTiles.x - 8, y: queen.positionTiles.y };
    const goal = fieldStrategy()(state);
    expect(goal!.x).toBeGreaterThan(state.player.positionTiles.x);
  });
});

describe("run helpers", () => {
  test("isDefeatRun tells a fight to win from a timer to survive", () => {
    expect(isDefeatRun(start("killer-bee-queen"))).toBe(true);
    expect(isDefeatRun(start("loom"))).toBe(false);
  });

  test("targetOf skips an enemy that is still invulnerable", () => {
    const state = start("killer-bee-queen");
    const queen = state.enemies[0];
    queen.invulnerableUntilSeconds = state.elapsedSeconds + 1;
    expect(targetOf(state)).toBeNull();
    queen.invulnerableUntilSeconds = 0;
    expect(targetOf(state)).toBe(queen);
  });

  test("fitsArena accepts the arena centre and rejects a point far outside", () => {
    const state = start("crystal-worm");
    expect(fitsArena(state, { x: 0, y: 0 })).toBe(true);
    expect(fitsArena(state, { x: 500, y: 0 })).toBe(false);
  });
});
