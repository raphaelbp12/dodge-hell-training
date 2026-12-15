import { describe, expect, test } from "vitest";
import { resolveChallengeEntry } from "../config/challenge-entry";
import { liveShardBoundForEncounter } from "../config/encounter";
import type { Difficulty } from "../config/difficulties";
import { PALADIN_STATS } from "../config/stats";
import type { SimulationInput } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";

/**
 * Plan V59 step 167.1: a simulated soak of the shipped Orrery data at every Challenge difficulty. The owner set no
 * bullet budget for this encounter (DC-V59-6), so the bound is whatever the data derives: live shards stay within
 * `liveShardBoundForEncounter` and live minions within `maxConcurrentMinions` for five simulated minutes with the
 * survive goal removed. It runs in the `soak` Vitest project (`npm run test:soak:sim`), not in `npm test`; each
 * difficulty's derived and observed peaks are printed.
 */

const STRAFE_PERIOD_STEPS = 30;
const STRAFE: readonly SimulationInput[] = [
  { north: false, south: false, east: true, west: false },
  { north: false, south: true, east: false, west: false },
  { north: false, south: false, east: false, west: true },
  { north: true, south: false, east: false, west: false },
];

describe.each(["easy", "normal", "hard"] as const)("Orrery runtime bounds at %s", (difficulty: Difficulty) => {
  test("five simulated minutes stay inside the derived shard and minion bounds", () => {
    const base = resolveChallengeEntry({ encounterId: "orrery", difficulty }).config;
    // The survive goal would end the run at 30 to 60 s; the bounds are about the longest-lived state.
    const config = { ...base, surviveSeconds: undefined };
    const step = config.simulation.fixedStepSeconds;
    const shardBound = liveShardBoundForEncounter(config);
    const state = createSimulation(config, 17);
    let peakShards = 0;
    let peakMinions = 0;
    for (let i = 0; i < 300 * 60; i++) {
      // The player is kept alive so the attempt lasts the whole run; hits still land and count.
      state.player.healthHp = PALADIN_STATS.healthHp;
      advanceSimulation(state, step, STRAFE[Math.floor(i / STRAFE_PERIOD_STEPS) % STRAFE.length]);
      peakShards = Math.max(peakShards, state.shards.length);
      peakMinions = Math.max(peakMinions, state.enemies.filter((enemy) => enemy.spawnedByEnemyId !== null).length);
      expect(state.phase).toBe("playing");
      if (state.shards.length > shardBound || peakMinions > config.maxConcurrentMinions) break;
    }
    console.log(`orrery ${difficulty}: peak shards ${peakShards}/${shardBound}, minions ${peakMinions}/${config.maxConcurrentMinions}`);
    expect(peakShards).toBeLessThanOrEqual(shardBound);
    expect(peakMinions).toBeLessThanOrEqual(config.maxConcurrentMinions);
  }, 300_000);
});
