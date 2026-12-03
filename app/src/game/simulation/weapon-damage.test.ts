import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import type { EnemyState, SimulationInput } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";

const config = encounterConfigOf("killer-bee-queen");
const STEP = config.simulation.fixedStepSeconds;
const { dpsHpPerSecond, lengthTiles } = config.player.weapon;
const SEED = 12345;

const idle: SimulationInput = { north: false, south: false, east: false, west: false };
const aimed = (aimRadians: number | null): SimulationInput => ({ ...idle, aimRadians });

/** A Queen simulation with the player just left of her, in reach. */
function setup() {
  const state = createSimulation(config, SEED);
  const enemy = state.enemies[0];
  enemy.invulnerableUntilSeconds = 0;
  state.player.positionTiles = {
    x: enemy.positionTiles.x - lengthTiles / 2,
    y: enemy.positionTiles.y,
  };
  return { state, enemy };
}

/** Angle from the player to the enemy, so the zone points at its centre. */
function aimAt(state: ReturnType<typeof createSimulation>, enemy: EnemyState): number {
  return Math.atan2(
    enemy.positionTiles.y - state.player.positionTiles.y,
    enemy.positionTiles.x - state.player.positionTiles.x,
  );
}

test("an overlapped enemy loses dps times the step each step", () => {
  const { state, enemy } = setup();
  const before = enemy.healthHp as number;
  advanceSimulation(state, STEP, aimed(aimAt(state, enemy)));
  expect(before - (enemy.healthHp as number)).toBeCloseTo(dpsHpPerSecond * STEP, 9);
});

test("the Queen's phase 1 loses 375 HP in one second while the zone covers her body", () => {
  const { state, enemy } = setup();
  const before = enemy.healthHp as number;
  const ticks = Math.round(1 / STEP);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let tick = 0; tick < ticks; tick++) {
    // The Queen may drift and her sub-phases open invulnerability windows
    // (K08), so each step keeps the zone on her body with the window closed.
    enemy.invulnerableUntilSeconds = 0;
    state.player.positionTiles = {
      x: enemy.positionTiles.x - lengthTiles / 2,
      y: enemy.positionTiles.y,
    };
    advanceSimulation(state, STEP, aimed(0));
  }
  expect(state.enemies[0].phaseIndex).toBe(0);
  expect(before - (enemy.healthHp as number)).toBeCloseTo(375, 6);
});

test("a null aim deals no damage", () => {
  const { state, enemy } = setup();
  const before = enemy.healthHp;
  advanceSimulation(state, STEP, aimed(null));
  expect(enemy.healthHp).toBe(before);
});

test("an absent aim deals no damage", () => {
  const { state, enemy } = setup();
  const before = enemy.healthHp;
  advanceSimulation(state, STEP, idle);
  expect(enemy.healthHp).toBe(before);
});

test("an enemy beyond the weapon length takes no damage", () => {
  const { state, enemy } = setup();
  state.player.positionTiles = {
    x: enemy.positionTiles.x - lengthTiles * 4,
    y: enemy.positionTiles.y,
  };
  const before = enemy.healthHp;
  advanceSimulation(state, STEP, aimed(aimAt(state, enemy)));
  expect(enemy.healthHp).toBe(before);
});

test("no damage while the enemy is invulnerable", () => {
  const { state, enemy } = setup();
  enemy.invulnerableUntilSeconds = 5;
  const before = enemy.healthHp;
  advanceSimulation(state, STEP, aimed(aimAt(state, enemy)));
  expect(enemy.healthHp).toBe(before);
});

test("an enemy at zero health is cleared and the run stops", () => {
  const { state, enemy } = setup();
  enemy.healthHp = dpsHpPerSecond * STEP * 0.5;
  advanceSimulation(state, STEP, aimed(aimAt(state, enemy)));
  expect(enemy.healthHp).toBe(0);
  expect(state.phase).toBe("cleared");
});

test("an enemy already at zero health takes no further damage and is not cleared again", () => {
  const { state, enemy } = setup();
  enemy.healthHp = 0;
  state.phase = "playing";
  advanceSimulation(state, STEP, aimed(aimAt(state, enemy)));
  expect(enemy.healthHp).toBe(0);
  expect(state.phase).toBe("playing");
});

test("two overlapped enemies are both damaged", () => {
  const { state, enemy } = setup();
  const second: EnemyState = {
    ...enemy,
    id: enemy.id + 1000,
    attackClocks: enemy.attackClocks.map((clock) => ({ ...clock })),
  };
  state.enemies.push(second);
  const before = enemy.healthHp as number;
  advanceSimulation(state, STEP, aimed(aimAt(state, enemy)));
  expect(before - (enemy.healthHp as number)).toBeCloseTo(dpsHpPerSecond * STEP, 9);
  expect(before - (second.healthHp as number)).toBeCloseTo(dpsHpPerSecond * STEP, 9);
});

test("the same aim sequence replays to identical state", () => {
  const run = () => {
    const { state, enemy } = setup();
    for (let step = 0; step < 30; step++)
      advanceSimulation(state, STEP, aimed(step % 3 === 0 ? null : aimAt(state, enemy)));
    return JSON.stringify(state);
  };
  expect(run()).toBe(run());
});

test("clearing the run ends the update after that step and discards the remaining time", () => {
  const { state, enemy } = setup();
  enemy.healthHp = dpsHpPerSecond * STEP * 0.5;
  const result = advanceSimulation(state, STEP * 3, aimed(aimAt(state, enemy)));
  expect(state.phase).toBe("cleared");
  expect(result.stepsExecuted).toBe(1);
  expect(result.discardedSeconds).toBeCloseTo(STEP * 2, 9);
  expect(state.accumulatorSeconds).toBe(0);
});
