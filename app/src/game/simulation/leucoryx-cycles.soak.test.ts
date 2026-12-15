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
// Sheet section 5 (v7): 17 columns x = -11.76 + 1.47i, rows y = -17.25 + 1.5k, phase k mod 3.
const PORTAL_PATTERNS = [0, 1, 2].map((phase) =>
  Array.from({ length: 24 }, (_, k) => -17.25 + 1.5 * k)
    .filter((_, k) => k % 3 === phase)
    .flatMap((y) => Array.from({ length: 17 }, (_, i) => ({ x: Number((-11.76 + 1.47 * i).toFixed(2)) + 0, y }))),
);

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
    expect(fresh, `second ${second}`).toHaveLength(136);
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
