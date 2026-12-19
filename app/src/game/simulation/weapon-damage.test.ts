import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf } from "../config/encounter";
import type { EnemyState, SimulationInput } from "../models";
import { applyWeaponDamage, weaponTouchesEnemy } from "./combat";
import { weaponHitZone } from "./geometry";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

const config = encounterConfigOf("killer-bee-queen");
const STEP = config.simulation.fixedStepSeconds;
const { dpsHpPerSecond, lengthTiles } = config.player.weapon;
const SEED = 12345;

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

test("killing a minion removes it, does not clear the run and leaves the boss alive", () => {
  const { state, enemy } = setup();
  const bossHp = enemy.healthHp;
  const minion: EnemyState = {
    ...enemy,
    id: enemy.id + 1000,
    archetypeId: "red-killer-bee",
    healthHp: 1,
    invulnerableUntilSeconds: 0,
    attackClocks: enemy.attackClocks.map((clock) => ({ ...clock })),
  };
  state.enemies.push(minion);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  advanceSimulation(state, 0.5, aimed(0));
  expect(minion.healthHp).toBe(0);
  // A dead minion leaves play, so it no longer moves, fires, touches or counts toward a cap.
  expect(state.enemies).not.toContain(minion);
  expect(state.phase).toBe("playing");
  expect(enemy.healthHp as number).toBeGreaterThan(0);
  expect(enemy.healthHp as number).toBeLessThanOrEqual(bossHp as number);
});

test("the weapon removes only the minion it kills: the boss and a live minion out of reach stay in play", () => {
  const { state, enemy } = setup();
  const bee = (id: number, x: number): EnemyState => ({
    ...enemy,
    id,
    archetypeId: "red-killer-bee",
    healthHp: 1,
    invulnerableUntilSeconds: 0,
    positionTiles: { x, y: enemy.positionTiles.y },
  });
  const dying = bee(enemy.id + 1000, enemy.positionTiles.x);
  const bystander = bee(enemy.id + 2000, state.player.positionTiles.x - 2 * lengthTiles);
  state.enemies.push(dying, bystander);
  applyWeaponDamage(state, 0, STEP, []);
  expect(dying.healthHp).toBe(0);
  expect(state.enemies).toHaveLength(2);
  expect(state.enemies[0]).toBe(enemy);
  expect(state.enemies[1]).toBe(bystander);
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

// Plan V32 D-32-3 to D-32-5: the documented 3.5-tile reach is measured from the
// body edge, so the zone (which starts at the player's centre) is 3.5 plus half
// the 0.556-tile body width = 3.778 tiles.
test("the sword is 3.778 tiles and its zone's far edge lies 3.778 tiles from the player centre", () => {
  expect(lengthTiles).toBeCloseTo(3.778, 9);
  const aim = Math.PI / 3;
  const zone = weaponHitZone({ x: 0, y: 0 }, aim, lengthTiles, 1);
  const farEdge = { x: (zone[1].x + zone[2].x) / 2, y: (zone[1].y + zone[2].y) / 2 };
  expect(Math.hypot(farEdge.x, farEdge.y)).toBeCloseTo(3.778, 9);
  expect(Math.atan2(farEdge.y, farEdge.x)).toBeCloseTo(aim, 9);
});

test("the Paladin sword reaches a body edge 3.7 tiles away but not 3.85", () => {
  const { state, enemy } = setup();
  const archetype = archetypeOf(config, enemy.archetypeId);
  const westEdge = enemy.positionTiles.x + Math.min(...archetype.verticesTiles.map((vertex) => vertex.x));
  const hpAt = (gapTiles: number): number => {
    const probe = createSimulation(config, SEED);
    const target = probe.enemies[0];
    target.invulnerableUntilSeconds = 0;
    probe.player.positionTiles = { x: westEdge - gapTiles, y: target.positionTiles.y };
    const before = target.healthHp as number;
    advanceSimulation(probe, STEP, aimed(0));
    return before - (target.healthHp as number);
  };
  expect(state.enemies[0]).toBe(enemy);
  expect(hpAt(3.7)).toBeCloseTo(dpsHpPerSecond * STEP, 9);
  expect(hpAt(3.85)).toBe(0);
});

// Plan V61 DC-V61-6: the one overlap test weapon damage and the strike clock share.
test("weaponTouchesEnemy is true for an enemy in reach and false for no aim, a non-finite aim, a miss or an invulnerable enemy", () => {
  const { state, enemy } = setup();
  const aim = aimAt(state, enemy);
  expect(weaponTouchesEnemy(state, enemy, aim)).toBe(true);
  expect(weaponTouchesEnemy(state, enemy, null)).toBe(false);
  expect(weaponTouchesEnemy(state, enemy, undefined)).toBe(false);
  expect(weaponTouchesEnemy(state, enemy, Number.NaN)).toBe(false);
  expect(weaponTouchesEnemy(state, enemy, aim + Math.PI)).toBe(false);
  enemy.invulnerableUntilSeconds = state.elapsedSeconds + 1;
  expect(weaponTouchesEnemy(state, enemy, aim)).toBe(false);
  enemy.invulnerableUntilSeconds = state.elapsedSeconds;
  expect(weaponTouchesEnemy(state, enemy, aim)).toBe(true);
});

test("a strike multiplier on the enemy's phase does not change weapon damage", () => {
  const queen = config.archetypes[config.primaryArchetypeId];
  const phases = queen.phases.map((phase) => ({ ...phase, strikeClockMultiplier: 3 }));
  const struck = { ...config, archetypes: { ...config.archetypes, [queen.id]: { ...queen, phases } } };
  const state = createSimulation(struck, SEED);
  const target = state.enemies[0];
  target.invulnerableUntilSeconds = 0;
  state.player.positionTiles = { x: target.positionTiles.x - lengthTiles / 2, y: target.positionTiles.y };
  const before = target.healthHp as number;
  advanceSimulation(state, STEP, aimed(aimAt(state, target)));
  expect(before - (target.healthHp as number)).toBeCloseTo(dpsHpPerSecond * STEP, 9);
});
