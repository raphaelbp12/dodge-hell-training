import { expect, test } from "vitest";
import { encounterConfigOf, primaryArchetype } from "../config/encounter";
import type { DrillSelection } from "../models";
import { createSimulation } from "../simulation/simulation";
import { phaseProgressOf, phaseViewOf } from "./view";

test("phaseViewOf follows the primary enemy's phase and the active drill", () => {
  const config = encounterConfigOf("killer-bee-queen");
  const drill = { phaseIndices: [2], loop: true };
  const state = createSimulation(config, 7, { drill });
  const primary = state.enemies.find(
    (enemy) => enemy.archetypeId === config.primaryArchetypeId,
  )!;
  primary.phaseIndex = 2;

  expect(phaseViewOf(state)).toEqual({
    phaseIndex: 2,
    phaseLabel: "Phase 3 - Pond Barrage",
    phaseCount: 8,
    drill,
    bossHealthFraction: expect.any(Number),
    phaseProgress: expect.any(Number),
    phaseEndsAtFraction: 0.6,
    phaseTimedSeconds: null,
    phaseClockSeconds: null,
    surviveClockMultiplier: 1,
    subPhaseId: null,
  });
});

test("phaseViewOf reports phase 1 when the primary enemy is absent", () => {
  const config = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(config, 7);
  state.enemies = [];

  expect(phaseViewOf(state)).toEqual({
    phaseIndex: 0,
    phaseLabel: "Phase 1 - Honey Pond",
    phaseCount: primaryArchetype(config).phases.length,
    drill: null,
    bossHealthFraction: null,
    phaseProgress: 0,
    phaseEndsAtFraction: null,
    phaseTimedSeconds: null,
    phaseClockSeconds: null,
    surviveClockMultiplier: 1,
    subPhaseId: null,
  });
});

const queen = primaryArchetype(encounterConfigOf("killer-bee-queen"));

test.each([
  [2, 0.675, 0, 0.5],
  // Plan V23 Q13: phase 6 lasts its measured 33.133 s.
  [5, 0.25, 33.133 / 2, 0.5],
  [6, 0.1875, 0, 0.5],
  [7, 0.0625, 0, 0.5],
])("phaseProgressOf phase index %i", (index, fraction, seconds, expected) => {
  expect(phaseProgressOf(queen, index, fraction, seconds)).toBeCloseTo(expected);
});

test("phaseProgressOf clamps and handles a boss without health", () => {
  expect(phaseProgressOf(queen, 2, 0.9, 0)).toBe(0);
  expect(phaseProgressOf(queen, 2, 0.1, 0)).toBe(1);
  expect(phaseProgressOf(queen, 5, 0.25, 999)).toBe(1);
  const worm = primaryArchetype(encounterConfigOf("crystal-worm"));
  expect(phaseProgressOf(worm, 0, null, 3)).toBe(0);
});

test("the Crystal Worm view has a full boss health fraction (DC-V35-1) and zero progress", () => {
  const state = createSimulation(encounterConfigOf("crystal-worm"), 7);
  const view = phaseViewOf(state);
  expect(view.bossHealthFraction).toBe(1);
  expect(view.phaseProgress).toBe(0);
});

test("an encounter whose primary has no health has no boss bar, and the Crystal Worm still has one (DC-V40-19)", () => {
  const loom = phaseViewOf(createSimulation(encounterConfigOf("loom"), 7));
  expect(loom.bossHealthFraction).toBeNull();
  expect(loom.phaseCount).toBe(1);
  expect(loom.phaseEndsAtFraction).toBeNull();
  const worm = phaseViewOf(createSimulation(encounterConfigOf("crystal-worm"), 7));
  expect(worm.bossHealthFraction).toBe(1);
});

test("a rest shows the next phase at its start, in a drill the next drilled one", () => {
  const config = encounterConfigOf("killer-bee-queen");
  const resting = (phaseIndex: number, drill: DrillSelection | null) => {
    const state = createSimulation(config, 7);
    state.drill = drill;
    const primary = state.enemies.find((enemy) => enemy.archetypeId === config.primaryArchetypeId)!;
    Object.assign(primary, { phaseIndex, healthHp: 0.3 * primary.maxHealthHp!, restUntilTick: 60 });
    return phaseViewOf(state);
  };
  expect(resting(1, null)).toMatchObject({ phaseIndex: 2, phaseLabel: "Phase 3 - Pond Barrage", phaseCount: 8, phaseProgress: 0, phaseEndsAtFraction: 0.6, subPhaseId: null });
  expect(resting(1, { phaseIndices: [1, 5], loop: false })).toMatchObject({ phaseIndex: 5, phaseProgress: 0 });
  expect(resting(5, { phaseIndices: [1, 5], loop: true }).phaseIndex).toBe(1);
});
