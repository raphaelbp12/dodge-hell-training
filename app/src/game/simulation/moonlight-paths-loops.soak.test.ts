import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { SLOW } from "./moonlight-paths-test-support";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// A looped drill enters the same phase again with the dancer already on the circle: she walks to the point that has turned meanwhile
// (at 8 tiles/s, the script's `Follow`) and never jumps to the start angle.
test.concurrent.each([
  ["sage-genji", "genji-sage", 5],
  ["drummer-kaguya", "kaguya-drummer", 1],
  ["drummer-kaguya", "kaguya-drummer", 2],
  ["drummer-kaguya", "kaguya-drummer", 4],
  ["drummer-kaguya", "kaguya-drummer", 5],
] as const)("%s %s phase index %s of a looped drill: no step moves the dancer farther than 8 tiles/s", { timeout: SLOW }, (encounter, bossId, phase) => {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219, { drill: { phaseIndices: [phase], loop: true } });
  let previous = { ...state.enemies.find((enemy) => enemy.archetypeId === bossId)!.positionTiles };
  let farthest = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 140) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 };
    advanceSimulation(state, step, IDLE_INPUT);
    const at = state.enemies.find((enemy) => enemy.archetypeId === bossId)!.positionTiles;
    farthest = Math.max(farthest, Math.hypot(at.x - previous.x, at.y - previous.y));
    previous = { ...at };
  }
  expect(state.elapsedSeconds).toBeGreaterThan(100);
  expect(farthest).toBeLessThanOrEqual(8 * step + 1e-6);
});
