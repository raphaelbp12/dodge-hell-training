import { expect, test } from "vitest";
import {
  encounterConfigOf,
  liveShardBoundForEncounter,
  liveShardBoundPerEnemy,
  type AttackSpec,
  type EncounterConfig,
} from "../config/encounter";
import { PALADIN_STATS } from "../config/stats";
import type { SimulationInput } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";

/**
 * Plan V47 phase 144: a simulated soak of the shipped Patience data. Runtime resources stay inside the
 * derived bounds under the worst case (every turret attempt succeeding) and under the shipped 1/12 chance
 * over five simulated minutes. It runs in the `soak` Vitest project (`npm run test:soak:sim`, CI
 * `Simulated Soak`), not in `npm test`. Each measure's peak is printed.
 */

const shipped = encounterConfigOf("patience");
const STEP = shipped.simulation.fixedStepSeconds;
const STRAFE_PERIOD_STEPS = 30;
const STRAFE: readonly SimulationInput[] = [
  { north: false, south: false, east: true, west: false },
  { north: false, south: true, east: false, west: false },
  { north: false, south: false, east: false, west: true },
  { north: true, south: false, east: false, west: false },
];
/** Every turret may keep 43 shots alive (18 s at 26 steps each, plus the pending one) and every Shade 64 (two overlapping 16-arm rings of each colour). */
const TURRET_BOUND = 43;
const SHADE_BOUND = 64;
const OWN_BOUND = 116 * TURRET_BOUND + 4 * SHADE_BOUND;
/** The serialized size at the end may exceed the early maximum by this factor (plan V22 A25). */
const SIZE_GROWTH_FACTOR = 1.1;

/** The shipped encounter with every turret decision succeeding: the worst case the bound assumes. */
function allSuccess(): EncounterConfig {
  const turret = shipped.archetypes["patience-turret"];
  const attacks = turret.phases[0].attacks.map((attack): AttackSpec => {
    const { cadence } = attack;
    if (cadence?.kind !== "probabilistic") throw new Error("probabilistic turret expected");
    return { ...attack, marks: undefined, cadence: { ...cadence, successChance: 1 - 1e-12 } };
  });
  return {
    ...shipped,
    archetypes: {
      ...shipped.archetypes,
      "patience-turret": { ...turret, phases: [{ ...turret.phases[0], attacks }] },
    },
  };
}

function serializedSize(state: ReturnType<typeof createSimulation>): number {
  const { config: _config, ...own } = state;
  return JSON.stringify(own).length;
}

function soak(config: EncounterConfig, seconds: number, label: string) {
  const state = createSimulation(config, 17);
  const bound = liveShardBoundForEncounter(config);
  const perTurret = new Map<string, number>();
  let peak = 0;
  let peakTurret = 0;
  const sizes: { second: number; size: number }[] = [];
  for (let step = 0; step < seconds * 60; step++) {
    // The player is kept alive so the attempt lasts the whole run; hits still land and count.
    state.player.healthHp = PALADIN_STATS.healthHp;
    advanceSimulation(state, STEP, STRAFE[Math.floor(step / STRAFE_PERIOD_STEPS) % STRAFE.length]);
    if (step % 60 !== 59) continue;
    expect(state.phase).toBe("playing");
    expect(state.enemies).toHaveLength(121);
    expect(state.shards.length).toBeLessThanOrEqual(bound);
    expect(state.shards.length).toBeLessThanOrEqual(OWN_BOUND);
    expect(state.bombs).toHaveLength(0);
    perTurret.clear();
    for (const shard of state.shards)
      if (shard.projectileId.startsWith("patience-turret-")) {
        const key = `${shard.spawnPositionTiles.x},${shard.spawnPositionTiles.y}`;
        perTurret.set(key, (perTurret.get(key) ?? 0) + 1);
      }
    peak = Math.max(peak, state.shards.length);
    peakTurret = Math.max(peakTurret, ...perTurret.values(), 0);
    expect(peakTurret).toBeLessThanOrEqual(TURRET_BOUND);
    sizes.push({ second: (step + 1) / 60, size: serializedSize(state) });
  }
  console.log(
    `${label}: peak shards ${peak}/${bound} (own ${OWN_BOUND}), peak per turret ${peakTurret}/${TURRET_BOUND}, enemies ${state.enemies.length}`,
  );
  return { sizes, peak, peakTurret, state };
}

test("the derived per-archetype bounds are the ones the soak asserts", () => {
  expect(liveShardBoundPerEnemy(shipped, shipped.archetypes["patience-turret"])).toBe(TURRET_BOUND);
  expect(liveShardBoundPerEnemy(shipped, shipped.archetypes["patience-shade"])).toBe(SHADE_BOUND);
});

test("every turret attempt succeeding for 90 simulated seconds stays inside the derived bounds and settles", () => {
  const { sizes, peak, peakTurret } = soak(allSuccess(), 90, "patience all-success");
  // Worst-case fire really does reach the long-lived regime: the 36-tile shots at speed 2 live 18 s.
  expect(peakTurret).toBeGreaterThan(20);
  expect(peak).toBeGreaterThan(3000);
  // Once the longest lifetime has passed, state size is steady.
  const early = Math.max(...sizes.filter((s) => s.second >= 50 && s.second <= 60).map((s) => s.size));
  expect(sizes[sizes.length - 1].size).toBeLessThanOrEqual(early * SIZE_GROWTH_FACTOR);
});

test("the shipped 1/12 chance for five simulated minutes stays bounded with a steady state size", () => {
  const { sizes } = soak(shipped, 300, "patience shipped");
  const early = Math.max(...sizes.filter((s) => s.second >= 60 && s.second <= 120).map((s) => s.size));
  expect(sizes[sizes.length - 1].size).toBeLessThanOrEqual(early * SIZE_GROWTH_FACTOR);
});
