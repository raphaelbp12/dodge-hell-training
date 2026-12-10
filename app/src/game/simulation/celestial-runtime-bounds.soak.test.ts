import { expect, test } from "vitest";
import { encounterConfigOf, liveShardBoundForEncounter, liveShardBoundPerEnemy } from "../config/encounter";
import { PALADIN_STATS } from "../config/stats";
import type { SimulationInput } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";

/**
 * Plan V51 phase 151: a simulated soak of the shipped Celestial data. Shots, minions and portals stay inside
 * the derived bounds for five simulated minutes, with every volley and every portal wave at its worst case
 * (the prism fires all three rings every volley and the largest pattern may be drawn), and the serialized
 * state size settles. It runs in the `soak` Vitest project (`npm run test:soak:sim`, CI `Simulated Soak`),
 * not in `npm test`. Each measure's peak is printed.
 */

const config = encounterConfigOf("celestial");
const STEP = config.simulation.fixedStepSeconds;
const STRAFE_PERIOD_STEPS = 30;
const STRAFE: readonly SimulationInput[] = [
  { north: false, south: false, east: true, west: false },
  { north: false, south: true, east: false, west: false },
  { north: false, south: false, east: false, west: true },
  { north: true, south: false, east: false, west: false },
];
/** The prism keeps 13 overlapping volleys of 24 alive (5 s at one volley per 24 steps) and each gunner two 65-shot bursts. */
const PRISM_BOUND = 13 * 24;
const GUNNER_BOUND = 2 * 5 * 13;
const OWN_BOUND = PRISM_BOUND + 4 * GUNNER_BOUND;
const MINION_BOUND = 36;
const PORTAL_BOUND = 31;
/** The serialized size at the end may exceed the early maximum by this factor (plan V22 A25). */
const SIZE_GROWTH_FACTOR = 1.1;

const serializedSize = (state: ReturnType<typeof createSimulation>) => {
  const { config: _config, ...own } = state;
  return JSON.stringify(own).length;
};

test("the derived per-archetype bounds are the ones the soak asserts", () => {
  expect(liveShardBoundPerEnemy(config, config.archetypes["celestial-prism"])).toBe(PRISM_BOUND);
  expect(liveShardBoundPerEnemy(config, config.archetypes["celestial-gunner"])).toBe(GUNNER_BOUND);
  expect(config.maxConcurrentMinions).toBe(MINION_BOUND);
});

test("five simulated minutes stay inside the derived bounds with a steady state size", () => {
  const state = createSimulation(config, 17);
  const bound = liveShardBoundForEncounter(config);
  const sizes: { second: number; size: number }[] = [];
  let peakShards = 0;
  let peakPrism = 0;
  let peakGunner = 0;
  let peakMinions = 0;
  let peakPortals = 0;
  for (let step = 0; step < 300 * 60; step++) {
    // The player is kept alive so the attempt lasts the whole run; hits still land and count.
    state.player.healthHp = PALADIN_STATS.healthHp;
    advanceSimulation(state, STEP, STRAFE[Math.floor(step / STRAFE_PERIOD_STEPS) % STRAFE.length]);
    const gunners = state.shards.filter((shard) => shard.projectileId === "celestial-gunner").length;
    peakShards = Math.max(peakShards, state.shards.length);
    peakGunner = Math.max(peakGunner, gunners);
    peakPrism = Math.max(peakPrism, state.shards.length - gunners);
    peakMinions = Math.max(peakMinions, state.enemies.filter((e) => e.spawnedByEnemyId !== null).length);
    peakPortals = Math.max(peakPortals, state.enemies.filter((e) => e.archetypeId === "celestial-portal").length);
    if (step % 60 !== 59) continue;
    expect(state.phase).toBe("playing");
    expect(state.shards.length).toBeLessThanOrEqual(OWN_BOUND);
    expect(state.shards.length).toBeLessThanOrEqual(bound);
    expect(state.bombs).toHaveLength(0);
    sizes.push({ second: (step + 1) / 60, size: serializedSize(state) });
  }
  console.log(`celestial: peak shards ${peakShards}/${OWN_BOUND}, minions ${peakMinions}/${MINION_BOUND}, portals ${peakPortals}/${PORTAL_BOUND}`);
  expect(peakMinions).toBeLessThanOrEqual(MINION_BOUND);
  expect(peakPortals).toBeLessThanOrEqual(PORTAL_BOUND);
  // The worst cases are driven, not just bounded: the prism reaches its 13 overlapping volleys exactly, the gunners
  // their schedule's 115 live shots each, and the 36-minion cap and the 31-portal bound are both touched.
  expect(peakPrism).toBe(PRISM_BOUND);
  expect(peakGunner).toBe(4 * 115);
  expect(peakGunner).toBeLessThanOrEqual(4 * GUNNER_BOUND);
  expect(peakMinions).toBe(MINION_BOUND);
  expect(peakPortals).toBe(PORTAL_BOUND);
  // Once the longest lifetime has passed, state size is steady.
  const early = Math.max(...sizes.filter((s) => s.second >= 60 && s.second <= 120).map((s) => s.size));
  expect(sizes[sizes.length - 1].size).toBeLessThanOrEqual(early * SIZE_GROWTH_FACTOR);
});
