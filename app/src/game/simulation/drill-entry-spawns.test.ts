import { expect, test } from "vitest";
import { archetypeOf, ENCOUNTER_CONFIGS } from "../config/encounter";
import type { EnemyState } from "../models";
import { enterDrillPhase } from "./phases";
import { advanceSimulation, createSimulation } from "./simulation";

const TEST_SEED = 20261028;

// Issue #177: the opening spawn already entered phase 0, so a phase-0 drill
// must not resolve that phase's entry spawns a second time.
test.each(Object.keys(ENCOUNTER_CONFIGS))(
  "%s: a phase-0 drill starts with the same enemies as the full fight",
  (encounterId) => {
    const config = ENCOUNTER_CONFIGS[encounterId];
    const fullFight = createSimulation(config, TEST_SEED);
    const drill = createSimulation(config, TEST_SEED, {
      drill: { phaseIndices: [0], loop: true },
    });
    expect(drill.enemies).toEqual(fullFight.enemies);
  },
);

// A looped drill re-enters its phase through enterDrillPhase; that must not
// pile up a second copy of the phase's entry minions. Only phases that can
// exit (health or a timer) ever loop.
const LOOPABLE_PHASES = Object.entries(ENCOUNTER_CONFIGS).flatMap(([encounterId, config]) => {
  const archetype = archetypeOf(config, config.primaryArchetypeId);
  return archetype.phases.flatMap((phase, phaseIndex) =>
    archetype.health !== undefined ||
    phase.exitAfterSeconds !== null ||
    phase.exitAfterClockSeconds !== undefined
      ? [{ encounterId, config, archetype, phaseIndex }]
      : [],
  );
});

for (const { encounterId, config, archetype, phaseIndex } of LOOPABLE_PHASES) {
  test(`${encounterId} phase ${phaseIndex}: a drill loop re-entry keeps the same minions`, () => {
    const state = createSimulation(config, TEST_SEED, {
      drill: { phaseIndices: [phaseIndex], loop: true },
    });
    const boss = state.enemies.find((enemy) => enemy.archetypeId === archetype.id) as EnemyState;
    const minionCounts = () => {
      const counts: Record<string, number> = {};
      for (const enemy of state.enemies)
        if (enemy !== boss) counts[enemy.archetypeId] = (counts[enemy.archetypeId] ?? 0) + 1;
      return counts;
    };
    const before = minionCounts();
    enterDrillPhase(state, boss, archetype, phaseIndex);
    expect(minionCounts()).toEqual(before);
  });
}

// Issue #177 follow-up (owner decision 2026-12-17): a loop restart removes the previous set,
// nests' own workers included, and spawns a fresh one.
test("a Queen phase-6 drill loop re-entry replaces its nests and their workers", () => {
  const config = ENCOUNTER_CONFIGS["killer-bee-queen"];
  const archetype = archetypeOf(config, config.primaryArchetypeId);
  const state = createSimulation(config, TEST_SEED, { drill: { phaseIndices: [5], loop: true } });
  const boss = state.enemies[0];
  const idle = { north: false, south: false, east: false, west: false };
  state.debugSettings = { ...state.debugSettings, godMode: true };
  // Plan V61: the hives spawn at 2.4 s, then their workers immediately after.
  const spawnTicks = Math.ceil(2.6 / config.simulation.fixedStepSeconds);
  for (let tick = 0; tick < spawnTicks && state.enemies.length === 1; tick++)
    advanceSimulation(state, config.simulation.fixedStepSeconds, idle);
  for (let tick = 0; tick < 3; tick++)
    advanceSimulation(state, config.simulation.fixedStepSeconds, idle);
  const oldMinionIds = state.enemies.filter((enemy) => enemy !== boss).map((enemy) => enemy.id);
  expect(oldMinionIds.length).toBeGreaterThan(0);
  enterDrillPhase(state, boss, archetype, 5);
  const ids = state.enemies.map((enemy) => enemy.id);
  expect(ids.filter((id) => oldMinionIds.includes(id))).toEqual([]);
  // The fresh phase spawns its hives and workers again on the 2.4 s schedule.
  for (let tick = 0; tick < spawnTicks && state.enemies.length === 1; tick++)
    advanceSimulation(state, config.simulation.fixedStepSeconds, idle);
  expect(state.enemies.some((enemy) => enemy !== boss)).toBe(true);
  expect(state.enemies.map((enemy) => enemy.id).filter((id) => oldMinionIds.includes(id))).toEqual([]);
});
