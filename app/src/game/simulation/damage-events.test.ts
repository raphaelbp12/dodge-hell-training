import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf } from "../config/encounter";
import type { EncounterConfig } from "../config/encounter";
import type { SimulationEvent, SimulationInput } from "../models";
import { applyPhaseTransitions, enterDrillPhase } from "./phases";
import { advanceSimulation, createSimulation } from "./simulation";

// Plan V38 D-38-1 to D-38-6: simulation damage and heal events.
const queen = encounterConfigOf("killer-bee-queen");
const STEP = queen.simulation.fixedStepSeconds;
const { dpsHpPerSecond } = queen.player.weapon;
const idle: SimulationInput = { north: false, south: false, east: false, west: false };
const aimed = (aimRadians: number | null): SimulationInput => ({ ...idle, aimRadians });

function setup(config: EncounterConfig = queen) {
  const state = createSimulation(config, 12345);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const enemy = state.enemies[0];
  enemy.invulnerableUntilSeconds = 0;
  state.player.positionTiles = {
    x: enemy.positionTiles.x - config.player.weapon.lengthTiles / 2,
    y: enemy.positionTiles.y,
  };
  return { state, enemy };
}

test("a weapon hit emits one enemy-damaged event with every field", () => {
  const { state, enemy } = setup();
  const before = enemy.healthHp as number;
  const result = advanceSimulation(state, STEP, aimed(0));
  expect(result.events).toEqual([
    {
      kind: "enemy-damaged",
      enemyId: enemy.id,
      archetypeId: enemy.archetypeId,
      amountHp: before - (enemy.healthHp as number),
      source: "weapon",
      positionTiles: enemy.positionTiles,
      killed: false,
      elapsedSeconds: state.elapsedSeconds,
    },
  ]);
  expect(result.events[0]).toMatchObject({ amountHp: expect.closeTo(dpsHpPerSecond * STEP, 9) });
});

test("the event position is a copy, not the live enemy position", () => {
  const { state, enemy } = setup();
  const result = advanceSimulation(state, STEP, aimed(0));
  const event = result.events[0] as Extract<SimulationEvent, { kind: "enemy-damaged" }>;
  expect(event.positionTiles).not.toBe(enemy.positionTiles);
});

test("a one-hit kill emits the remaining health and killed", () => {
  const { state, enemy } = setup();
  enemy.healthHp = 0.001;
  const result = advanceSimulation(state, STEP, aimed(0));
  expect(result.events).toHaveLength(1);
  expect(result.events[0]).toMatchObject({ amountHp: 0.001, killed: true });
});

test("a kill after earlier damage emits only the last hit's loss", () => {
  const { state, enemy } = setup();
  advanceSimulation(state, STEP, aimed(0));
  const remaining = 0.5 * dpsHpPerSecond * STEP;
  enemy.healthHp = remaining;
  const result = advanceSimulation(state, STEP, aimed(0));
  expect(result.events[0]).toMatchObject({ amountHp: remaining, killed: true });
});

test("overkill is clamped to the remaining health", () => {
  const { state, enemy } = setup();
  enemy.healthHp = dpsHpPerSecond * STEP * 0.25;
  const result = advanceSimulation(state, STEP, aimed(0));
  expect((result.events[0] as { amountHp: number }).amountHp).toBeCloseTo(
    dpsHpPerSecond * STEP * 0.25,
    12,
  );
});

test("a respawn-on-death kill emits its event and the replacement emits none", () => {
  const worm = encounterConfigOf("crystal-worm");
  const id = worm.primaryArchetypeId;
  const health = { maxHealthHp: 100, progression: { kind: "none" } as const, respawnOnDeath: true };
  const config = {
    ...worm,
    archetypes: { ...worm.archetypes, [id]: { ...worm.archetypes[id], health } },
  };
  const { state, enemy } = setup(config);
  enemy.healthHp = 0.001;
  const oldId = enemy.id;
  const result = advanceSimulation(state, STEP, aimed(0));
  expect(state.enemies[0].id).not.toBe(oldId);
  expect(result.events).toHaveLength(1);
  expect(result.events[0]).toMatchObject({ enemyId: oldId, killed: true });
});

test("an invulnerable or out-of-zone enemy emits nothing", () => {
  const { state, enemy } = setup();
  enemy.invulnerableUntilSeconds = 1000;
  expect(advanceSimulation(state, STEP, aimed(0)).events).toEqual([]);
  enemy.invulnerableUntilSeconds = 0;
  expect(advanceSimulation(state, STEP, aimed(Math.PI)).events).toEqual([]);
  expect(advanceSimulation(state, STEP, aimed(null)).events).toEqual([]);
});

test("events are not part of the simulation state", () => {
  const { state } = setup();
  advanceSimulation(state, STEP, aimed(0));
  expect("events" in state).toBe(false);
});

function phaseEntry(healthHp: number | "entry") {
  const { state, enemy } = setup();
  const archetype = archetypeOf(queen, enemy.archetypeId);
  const index = 1;
  const entryHp = archetype.phases[index].enterAtHpFraction * (enemy.maxHealthHp as number);
  enemy.healthHp = healthHp === "entry" ? entryHp : healthHp;
  const events: SimulationEvent[] = [];
  enterDrillPhase(state, enemy, archetype, index, events);
  return { enemy, events, entryHp };
}

test("a phase-entry reset that lowers health emits an other-source damage event", () => {
  const { enemy, events, entryHp } = phaseEntry(1e9);
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({
    kind: "enemy-damaged",
    source: "other",
    killed: false,
    enemyId: enemy.id,
  });
  expect((events[0] as { amountHp: number }).amountHp).toBeCloseTo(1e9 - entryHp, 3);
});

test("a phase-entry reset that raises health emits a positive heal event", () => {
  const { enemy, events, entryHp } = phaseEntry(1);
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ kind: "enemy-healed", enemyId: enemy.id });
  expect((events[0] as { amountHp: number }).amountHp).toBeCloseTo(entryHp - 1, 6);
  expect(events[0]).not.toHaveProperty("source");
  expect(events[0]).not.toHaveProperty("killed");
});

test("an unchanged phase-entry reset emits nothing", () => {
  expect(phaseEntry("entry").events).toEqual([]);
});

// The real path (step 119.2 rework): a drill jump from phase 1 to phase 3 runs
// advanceSimulation -> applyPhaseTransitions -> tryAdvancePhase -> enterDrillPhase,
// so a break that stops passing `events` along that chain is caught here.
function driveDrillJump(
  healthFromEntries: (thresholdHp: number, entryHp: number) => number,
  run: "advanceSimulation" | "applyPhaseTransitions",
) {
  const state = createSimulation(queen, 12345, { drill: { phaseIndices: [1, 3], loop: false } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const enemy = state.enemies[0];
  const archetype = archetypeOf(queen, enemy.archetypeId);
  const max = enemy.maxHealthHp as number;
  const thresholdHp = archetype.phases[2].enterAtHpFraction * max;
  const entryHp = archetype.phases[3].enterAtHpFraction * max;
  expect(enemy.phaseIndex).toBe(1);
  expect(thresholdHp).toBeGreaterThan(entryHp);
  enemy.healthHp = healthFromEntries(thresholdHp, entryHp);
  const before = enemy.healthHp;
  let events: readonly SimulationEvent[];
  if (run === "advanceSimulation") {
    state.elapsedSeconds += 1000; // clear any minimum dwell of phase 1
    events = advanceSimulation(state, STEP, aimed(null)).events;
  } else {
    state.elapsedSeconds += 1000;
    const collected: SimulationEvent[] = [];
    applyPhaseTransitions(state, collected);
    events = collected;
  }
  expect(enemy.phaseIndex).toBe(3);
  return { enemy, events, before, entryHp };
}

for (const run of ["advanceSimulation", "applyPhaseTransitions"] as const) {
  test(`${run}: a real drill jump that lowers health reports an other-source damage event`, () => {
    const { enemy, events, before, entryHp } = driveDrillJump((threshold) => threshold, run);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ kind: "enemy-damaged", source: "other", enemyId: enemy.id });
    expect((events[0] as { amountHp: number }).amountHp).toBeCloseTo(before - entryHp, 3);
  });

  test(`${run}: a real drill jump that raises health reports a heal event`, () => {
    const { enemy, events, before, entryHp } = driveDrillJump((_, entry) => entry - 1, run);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ kind: "enemy-healed", enemyId: enemy.id });
    expect((events[0] as { amountHp: number }).amountHp).toBeCloseTo(entryHp - before, 6);
  });

  test(`${run}: a real drill jump that leaves health unchanged reports nothing`, () => {
    expect(driveDrillJump((_, entry) => entry, run).events).toEqual([]);
  });
}
