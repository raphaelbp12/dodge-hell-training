import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// A minion that leaves with its owner's phase takes what it spawned only when that phase had a rest (the minions rest with it and
// go on leaving together). Without a rest the spawned enemies live their own lives: Orrery's stars are spawned by `orrery-sky`,
// which leaves at the end of Clockwork, and they live until 87.0 s.
test("Orrery's stars live on after the sky that spawned them leaves, until 87.0 s", { timeout: 120_000 }, () => {
  const config = encounterConfigOf("orrery");
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219);
  let lastStar = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 120) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, step, IDLE_INPUT);
    if (state.enemies.some((enemy) => enemy.archetypeId === "orrery-star")) lastStar = state.elapsedSeconds;
  }
  expect(lastStar).toBeCloseTo(87, 0);
});
