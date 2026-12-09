import { expect, test } from "vitest";
import { ENCOUNTER_CONFIG, primaryArchetype, type EncounterConfig } from "../config/encounter";
import { createBomb } from "./bombs";
import { applyWeaponDamage, advanceProjectiles } from "./combat";
import { createShard } from "./projectiles";
import { createSimulation } from "./simulation";
import { SHIPPED_BOMBS, shippedBullets } from "./test-support";

/** Plan V43 step 132.4 (DC-V43-2): survivors of combat.ts lines 98, 113, 114 and 187. */
const STEP = 0.1;

test.each(["cleared", "ended"] as const)("a shard is kept untouched once the run is %s", (phase) => {
  const entry = shippedBullets("linear")[0];
  const state = createSimulation(entry.config, 1);
  state.phase = phase;
  state.shards = [createShard(entry.projectile, 1000, { x: 0, y: 0 }, 0)];
  advanceProjectiles(state, STEP, state.player.positionTiles, [], []);
  expect(state.shards).toHaveLength(1);
  expect(state.shards[0].ageSeconds).toBe(0);
  expect(state.shards[0].positionTiles).toEqual({ x: 0, y: 0 });
});

test.each(["cleared", "ended"] as const)("a bomb is kept untouched once the run is %s", (phase) => {
  const entry = SHIPPED_BOMBS[0];
  const state = createSimulation(entry.config, 1);
  state.phase = phase;
  state.bombs = [createBomb(entry.projectile, 1001, { x: 0, y: 0 }, 0)];
  const detonations: unknown[] = [];
  advanceProjectiles(state, STEP, state.player.positionTiles, [], detonations as never);
  expect(state.bombs).toHaveLength(1);
  expect(state.bombs[0].ageSeconds).toBe(0);
  expect(state.bombs[0].positionTiles).toEqual({ x: 0, y: 0 });
  expect(detonations).toHaveLength(0);
});

test("a primary enemy whose archetype has no health object clears the run at zero HP", () => {
  const primary = primaryArchetype(ENCOUNTER_CONFIG);
  const config: EncounterConfig = {
    ...ENCOUNTER_CONFIG,
    archetypes: { ...ENCOUNTER_CONFIG.archetypes, [primary.id]: { ...primary, health: undefined } },
  };
  const state = createSimulation(config, 1);
  const enemy = state.enemies[0];
  enemy.healthHp = 1;
  enemy.invulnerableUntilSeconds = 0;
  state.player.positionTiles = {
    x: enemy.positionTiles.x - config.player.weapon.lengthTiles / 2,
    y: enemy.positionTiles.y,
  };
  expect(() => applyWeaponDamage(state, 0, 1, [])).not.toThrow();
  expect(enemy.healthHp).toBe(0);
  expect(state.phase).toBe("cleared");
});

function killingBlowState(respawnOnDeath: boolean | undefined) {
  const primary = primaryArchetype(ENCOUNTER_CONFIG);
  const config: EncounterConfig = {
    ...ENCOUNTER_CONFIG,
    archetypes: {
      ...ENCOUNTER_CONFIG.archetypes,
      [primary.id]: {
        ...primary,
        health: {
          maxHealthHp: 1,
          progression: { kind: "none" },
          ...(respawnOnDeath === undefined ? {} : { respawnOnDeath }),
        },
      },
    },
  };
  const state = createSimulation(config, 1);
  const enemy = state.enemies[0];
  enemy.healthHp = 1;
  enemy.invulnerableUntilSeconds = 0;
  state.player.positionTiles = {
    x: enemy.positionTiles.x - config.player.weapon.lengthTiles / 2,
    y: enemy.positionTiles.y,
  };
  return { state, enemy };
}

// Step 132.4: combat.ts:187 (`archetype.health?.respawnOnDeath`).
test("a primary enemy that respawns on death is replaced and the run goes on", () => {
  const { state, enemy } = killingBlowState(true);
  applyWeaponDamage(state, 0, 1, []);
  expect(state.phase).not.toBe("cleared");
  expect(state.enemies).not.toContain(enemy);
  expect(state.enemies).toHaveLength(1);
  expect(state.enemies[0].healthHp).toBeGreaterThan(0);
});

test.each([false, undefined])(
  "a primary enemy with health whose respawnOnDeath is %s clears the run at zero HP",
  (respawnOnDeath) => {
    const { state, enemy } = killingBlowState(respawnOnDeath);
    applyWeaponDamage(state, 0, 1, []);
    expect(enemy.healthHp).toBe(0);
    expect(state.phase).toBe("cleared");
    expect(state.enemies).toContain(enemy);
  },
);

// Step 132.4: combat.ts:153 (aim null, undefined, a number).
test.each([null, undefined])("an aim of %s deals no weapon damage", (aim) => {
  const { state, enemy } = killingBlowState(false);
  applyWeaponDamage(state, aim, 1, []);
  expect(enemy.healthHp).toBe(1);
  expect(state.phase).not.toBe("cleared");
});

test("a finite numeric aim over the enemy deals weapon damage", () => {
  const { state, enemy } = killingBlowState(false);
  const events: never[] = [];
  applyWeaponDamage(state, 0, 0.001, events);
  expect(enemy.healthHp).toBeLessThan(1);
});
