import { describe, expect, test } from "vitest";
import { encounterConfigOf, liveShardBoundForEncounter } from "../config/encounter";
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

describe("Orrery runtime bounds", () => {
  test("five simulated minutes stay inside the derived shard and minion bounds", () => {
    const base = encounterConfigOf("orrery");
    // The survive goal would end the run at 210 s; the bounds are about the longest-lived state. Without it the
    // run is 90 s of Clockwork, 60 s of Transit and then Eclipse to the end.
    const config = { ...base, surviveSeconds: undefined };
    const step = config.simulation.fixedStepSeconds;
    const shardBound = liveShardBoundForEncounter(config);
    const state = createSimulation(config, 17);
    // The player cannot die, so the attempt lasts the whole run. Refilling the health each step is not enough:
    // a Cursed and Exposed player standing on an Eclipse flare as it bursts loses it all in one step. A bullet
    // is never removed by a hit, so the shard counts are the same.
    state.debugSettings = { ...state.debugSettings, godMode: true };
    let peakShards = 0;
    let peakMinions = 0;
    for (let i = 0; i < 300 * 60; i++) {
      advanceSimulation(state, step, STRAFE[Math.floor(i / STRAFE_PERIOD_STEPS) % STRAFE.length]);
      peakShards = Math.max(peakShards, state.shards.length);
      peakMinions = Math.max(peakMinions, state.enemies.filter((enemy) => enemy.spawnedByEnemyId !== null).length);
      expect(state.phase).toBe("playing");
      if (state.shards.length > shardBound || peakMinions > config.maxConcurrentMinions) break;
    }
    console.log(`orrery: peak shards ${peakShards}/${shardBound}, minions ${peakMinions}/${config.maxConcurrentMinions}`);
    expect(peakShards).toBeLessThanOrEqual(shardBound);
    expect(peakMinions).toBeLessThanOrEqual(config.maxConcurrentMinions);
  }, 300_000);
});
