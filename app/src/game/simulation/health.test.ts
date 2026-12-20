import { expect, test } from "vitest";
import { PALADIN_STATS } from "../config/stats";
import type { PlayerState } from "../models";
import { applyPlayerHit, healPlayer, regeneratePlayer } from "./health.ts";
import { createConditionSeconds } from "./conditions";

function player(): PlayerState {
  return {
    positionTiles: { x: 0, y: 0 },
    healthHp: 700,
    combatRemainingSeconds: 0,
    conditionSeconds: createConditionSeconds(),
    speedTilesPerSecond: 7,
    honeyContactSeconds: 0,
    nextHoneyDamageAtSeconds: 0,
    permanentConditions: [],
    phaseConditions: [],
    bleeding: null,
  };
}

test.each([
  [0, 0],
  [0.1, 1],
  [1, 1],
  [32, 4],
  [35, 4],
  [36, 4],
  [37, 5],
  [160, 128],
] as const)(
  "applies raw damage %s through the approved defense/minimum/ceiling rules",
  (rawDamageHp, expectedDamageHp) => {
    const state = player();
    applyPlayerHit(state, rawDamageHp, PALADIN_STATS.defense, false);
    expect(state.healthHp).toBe(700 - expectedDamageHp);
  },
);

test.each([
  [58, 0],
  [59, 5.32],
  [60, 5.32],
] as const)(
  "raw damage %s enters combat only at the inclusive 27 HP trigger",
  (rawDamageHp, expectedCombatSeconds) => {
    const state = player();
    applyPlayerHit(state, rawDamageHp, PALADIN_STATS.defense, false);
    expect(state.combatRemainingSeconds).toBe(expectedCombatSeconds);
  },
);

test("passes defense and cursed through to calculateDamageHp", () => {
  const state = player();
  const damageHp = applyPlayerHit(state, 100, -20, true);
  expect(damageHp).toBe(150);
  expect(state.healthHp).toBe(700 - 150);
});

test("subthreshold damage does not clear or refresh existing combat", () => {
  const state = player();
  state.combatRemainingSeconds = 1;
  applyPlayerHit(state, 58, PALADIN_STATS.defense, false);
  expect(state.combatRemainingSeconds).toBe(1);
  applyPlayerHit(state, 59, PALADIN_STATS.defense, false);
  expect(state.combatRemainingSeconds).toBe(5.32);
});

test("uses half-rate regeneration until combat expires and the full rate afterwards", () => {
  const state = player();
  state.combatRemainingSeconds = 0.25;
  regeneratePlayer(state, 1);
  expect(state.healthHp).toBeCloseTo(700 + 6.0547 * 0.25 + 12.1094 * 0.75, 10);
  expect(state.combatRemainingSeconds).toBe(0);
});

test("combat expires exactly at the boundary and never becomes negative", () => {
  const state = player();
  state.combatRemainingSeconds = 0.25;
  regeneratePlayer(state, 0.25);
  expect(state.healthHp).toBeCloseTo(700 + 6.0547 * 0.25, 10);
  expect(state.combatRemainingSeconds).toBe(0);
  regeneratePlayer(state, 0.25);
  expect(state.healthHp).toBeCloseTo(700 + 6.0547 * 0.25 + 12.1094 * 0.25, 10);
});

test("caps fractional regeneration without rounding internal HP", () => {
  const state = player();
  regeneratePlayer(state, 1 / 60);
  expect(state.healthHp).toBeCloseTo(700 + 12.1094 / 60, 10);
  regeneratePlayer(state, 100);
  expect(state.healthHp).toBe(PALADIN_STATS.healthHp);
});

test("clamps lethal damage to zero and never damages or regenerates a dead player", () => {
  const state = player();
  state.healthHp = 1;
  applyPlayerHit(state, 160, PALADIN_STATS.defense, false);
  expect(state.healthHp).toBe(0);
  const dead = structuredClone(state);
  regeneratePlayer(state, 100);
  applyPlayerHit(state, 160, PALADIN_STATS.defense, false);
  expect(state).toEqual(dead);
});

test("a sick player regenerates nothing while the combat timer still counts down", () => {
  const state = player();
  state.healthHp = 500;
  state.combatRemainingSeconds = 0.25;
  state.conditionSeconds.sick = 10;
  regeneratePlayer(state, 1);
  expect(state.healthHp).toBe(500);
  expect(state.combatRemainingSeconds).toBe(0);
});

// Plan V61 DC-V61-9: one heal, shared by natural regeneration and the survive zone.
test("healPlayer adds HP up to the maximum and never revives a dead player", () => {
  const state = player();
  state.healthHp = 500;
  healPlayer(state, 25.5);
  expect(state.healthHp).toBe(525.5);
  healPlayer(state, 10_000);
  expect(state.healthHp).toBe(PALADIN_STATS.healthHp);
  state.healthHp = 0;
  healPlayer(state, 10);
  expect(state.healthHp).toBe(0);
});
