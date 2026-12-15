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
const PORTAL_COLUMNS = [-11, -9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 11];
const PORTAL_ROW_LISTS = [
  [-15, -9, -3, 3, 9, 15],
  [-12, -6, 0, 6, 12],
] as const;
const PORTAL_PATTERNS = PORTAL_ROW_LISTS.map((rows) =>
  rows.flatMap((y) => PORTAL_COLUMNS.map((x) => ({ x, y }))),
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
    const expectedPattern = PORTAL_PATTERNS[(second - 1) % PORTAL_PATTERNS.length]!;
    expect(fresh, `second ${second}`).toHaveLength(expectedPattern.length);
    expect(
      fresh.map((portal) => portal.positionTiles),
      `second ${second}`,
    ).toEqual(expectedPattern);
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
