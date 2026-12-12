import { describe, expect, test } from "vitest";
import { createSimulation, advanceSimulation } from "../simulation/simulation";
import { IDLE_INPUT, STEP_SECONDS } from "../simulation/test-support";
import { DIFFICULTY_IDS } from "./difficulties";
import { applyDifficulty, applyDifficultyMultipliers } from "./difficulty-transform";
import { ENCOUNTER_CONFIGS } from "./encounter";
import { liveCollisionPartBoundForEncounter, liveShardBoundForEncounter } from "./encounter/bounds";
import type { AttackSpec, EncounterConfig } from "./encounter/types";
import { CONDITION_KEYS } from "../simulation/conditions";
import { validateAttackTiming } from "./validate/attack";

// Plan V54 step 156.5 (DC-V54-31): every encounter at every difficulty stays inside the existing bounds.
// Owner decision (2026-12-12): easy and normal stay inside the baseline (untransformed) encounter's bounds;
// hard may exceed the live-shard and collision-part ceiling, so hard is checked against its own recalculated bound.
const RUN_STEPS = 1200; // 20 seconds of fixed steps
const SEED = 20261212;

type Peaks = Readonly<{ shards: number; bombs: number; enemies: number; conditions: number; parts: number; phase: string; elapsed: number }>;

function run(config: EncounterConfig): Peaks {
  const state = createSimulation(config, SEED);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  let shards = 0;
  let parts = 0;
  let bombs = 0;
  let enemies = 0;
  let conditions = 0;
  for (let step = 0; step < RUN_STEPS && state.phase === "playing"; step++) {
    advanceSimulation(state, STEP_SECONDS, IDLE_INPUT);
    shards = Math.max(shards, state.shards.length);
    bombs = Math.max(bombs, state.bombs.length);
    enemies = Math.max(enemies, state.enemies.length);
    conditions = Math.max(
      conditions,
      CONDITION_KEYS.filter((key) => state.player.conditionSeconds[key] > 0).length,
    );
    parts = Math.max(
      parts,
      state.shards.reduce((sum, shard) => sum + config.projectiles[shard.projectileId].collisionPartsTiles.length, 0),
    );
  }
  return { shards, bombs, enemies, conditions, parts, phase: state.phase, elapsed: state.elapsedSeconds };
}

/** Bounds comparison for a run. `bounds` is the configuration whose derived bounds apply (the baseline for easy and normal). */
function boundViolations(peaks: Peaks, bounds: EncounterConfig): string[] {
  const shardBound = liveShardBoundForEncounter(bounds);
  const partBound = liveCollisionPartBoundForEncounter(bounds);
  const checks: [string, number, number][] = [
    ["shards", peaks.shards, shardBound],
    ["parts", peaks.parts, partBound],
    ["bombs", peaks.bombs, shardBound],
    ["enemies", peaks.enemies, bounds.spawns.maxConcurrent + bounds.maxConcurrentMinions],
    ["conditions", peaks.conditions, CONDITION_KEYS.length],
  ];
  return checks.filter(([, peak, bound]) => peak > bound).map(([name, peak, bound]) => `${name} ${peak} > ${bound}`);
}

const isWhole =(value: number): boolean => Number.isFinite(value) && Number.isInteger(value);

/** Every attack of every phase and sub-phase, with a path for failure messages. */
function attacksOf(config: EncounterConfig): { attack: AttackSpec; path: string }[] {
  const found: { attack: AttackSpec; path: string }[] = [];
  for (const [id, archetype] of Object.entries(config.archetypes))
    archetype.phases.forEach((phase, index) => {
      const base = `${id}.phases[${index}]`;
      phase.attacks.forEach((attack, i) => found.push({ attack, path: `${base}.attacks[${i}]` }));
      phase.subPhases?.forEach((sub, subIndex) =>
        sub.attacks.forEach((attack, i) => found.push({ attack, path: `${base}.subPhases[${subIndex}].attacks[${i}]` })),
      );
    });
  return found;
}

/**
 * Walks the whole configuration. Scaled combinations (easy, hard) are asserted fully. At normal the
 * transform leaves values as authored, and shipped values are not all whole (damage 77.5) nor all
 * authored-rule clean, so only finiteness and signs are asserted there.
 */
function assertScaledConfig(config: EncounterConfig, scaled: boolean): void {
  const damages: number[] = Object.values(config.projectiles).map((projectile) => projectile.damageHp);
  for (const archetype of Object.values(config.archetypes)) {
    damages.push(archetype.contactDamageHp);
    for (const phase of archetype.phases) if (phase.contactDamageHp !== undefined) damages.push(phase.contactDamageHp);
    if (archetype.health !== undefined) {
      const max = archetype.health.maxHealthHp;
      expect(Number.isFinite(max) && max > 0).toBe(true);
      if (scaled) expect(isWhole(max)).toBe(true);
    }
  }
  for (const damage of damages) {
    expect(Number.isFinite(damage) && damage >= 0).toBe(true);
    if (scaled) expect(isWhole(damage)).toBe(true);
  }
  if (!scaled) return;
  for (const { attack, path } of attacksOf(config))
    expect(() => validateAttackTiming(attack as unknown as Record<string, unknown>, path)).not.toThrow();
}

describe.each(Object.keys(ENCOUNTER_CONFIGS))("%s", (id) => {
  test.each(DIFFICULTY_IDS)("%s builds, stays inside the live bounds and is reproducible", (difficulty) => {
    const config = applyDifficulty(ENCOUNTER_CONFIGS[id], id, difficulty);
    const shardBound = liveShardBoundForEncounter(config);
    expect(Number.isFinite(shardBound) && shardBound > 0).toBe(true);
    assertScaledConfig(config, difficulty !== "normal");
    const first = run(config);
    // easy and normal: baseline bounds. hard: own recalculated bound (owner decision 2026-12-12, DC-V54-31).
    const bounds = difficulty === "hard" ? config : ENCOUNTER_CONFIGS[id];
    expect(boundViolations(first, bounds)).toEqual([]);
    expect(run(config)).toEqual(first);
  });
});

test("the bounds check reports a violation when a run exceeds the bound it is measured against", () => {
  const worm = ENCOUNTER_CONFIGS["crystal-worm"];
  const oversized = applyDifficultyMultipliers(worm, { fireRateMultiplier: 50, damageMultiplier: 1, healthMultiplier: 1 });
  const peaks = run(oversized);
  // The same helper the real test uses: passes against the oversized configuration's own derived bound (the hard rule)...
  expect(boundViolations(peaks, oversized)).toEqual([]);
  // ...and fails when the oversized run is measured against the baseline's bound.
  expect(boundViolations(peaks, worm).some((message) => message.startsWith("shards"))).toBe(true);
});
