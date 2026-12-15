import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

/**
 * Leucoryx counter cycles: the owner asked that the number of waves not depend on the fight
 * duration, so the cylinder, portals, tank columns and guns must keep repeating seamlessly even
 * if the fight runs for 10 simulated minutes. This runs in the `soak` project (`npm run
 * test:soak:sim`, CI `Simulated Soak`), not in `npm test` or the mutation dry run.
 */

const shipped = encounterConfigOf("leucoryx");
const config = { ...shipped, surviveSeconds: undefined };
const STEP = config.simulation.fixedStepSeconds;
const PORTAL_PATTERNS = (() => {
  const pattern = (phase: number) => {
    const positions: { x: number; y: number }[] = [];
    for (let j = -1; j <= 3; j++)
      for (let i = -6; i <= 6; i++)
        positions.push({ x: 2 * i, y: -10.5 + 6 * j + 2 * phase });
    return positions;
  };
  return [0, 1, 2].map(pattern);
})();

test("waves, tanks and guns persist and cycle seamlessly for 10 simulated minutes", () => {
  const state = createSimulation(config, 13);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const initialSeed = state.randomSeed;
  let lastWaveSecond = 0;
  for (let step = 1; step <= 36_000; step++) {
    advanceSimulation(state, STEP, idle);
    if (step % 60 !== 0) continue;
    const second = step / 60;
    lastWaveSecond = second;
    const fresh = state.enemies.filter(
      (portal) =>
        portal.archetypeId === "leucoryx-portal" &&
        portal.spawnedAtSeconds === state.elapsedSeconds,
    );
    expect(fresh, `second ${second}`).toHaveLength(65);
    expect(
      fresh.map((portal) => portal.positionTiles),
      `second ${second}`,
    ).toEqual(PORTAL_PATTERNS[(second - 1) % 3]);
    expect(state.enemies.filter((enemy) => enemy.archetypeId === "leucoryx-gun"), `second ${second}`).toHaveLength(16);
    expect(
      state.enemies.filter((enemy) => enemy.archetypeId === "leucoryx-tank-column"),
      `second ${second}`,
    ).toHaveLength(25);
  }
  expect(lastWaveSecond).toBe(600);
  expect(state.phase).toBe("playing");
  expect(state.ticksElapsed).toBe(36_000);
  expect(state.randomSeed).toBe(initialSeed);
  expect(state.enemies.length).toBeLessThanOrEqual(1 + config.maxConcurrentMinions);
  expect(state.shards.length).toBeGreaterThan(0);
}, 300_000);
