import { describe, expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import type { SimulationInput } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";

// Plan V35, phase 116: the Crystal Worm has 15,000 HP, respawns on death and
// lives in an arena of half the radius (DC-V35-1 to DC-V35-9).
const config = encounterConfigOf("crystal-worm");
const primary = config.archetypes[config.primaryArchetypeId];
const attack = primary.phases[0].attacks[0];
const shape = config.arena.shape;
const stepSeconds = config.simulation.fixedStepSeconds;
const seed = 20261204;
const spawnRingTiles = 3.647109375;

function aimed(aimRadians: number): SimulationInput {
  return { north: false, south: false, east: false, west: false, aimRadians };
}

function centreDistance(position: { x: number; y: number }): number {
  return Math.hypot(
    position.x - shape.centerTiles.x,
    position.y - shape.centerTiles.y,
  );
}

/**
 * Holds the player beside the worm, aimed at it, until the worm instance
 * changes. Returns the ids of the shards that cannot have expired on the
 * killing step, listed just before it.
 */
function drainUntilReplaced(
  state: ReturnType<typeof createSimulation>,
  lengthTiles: number,
): number[] {
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const wormId = state.enemies[0].id;
  const maxSteps = Math.ceil(60 / stepSeconds);
  for (let step = 0; step < maxSteps; step++) {
    const worm = state.enemies[0];
    state.player.positionTiles = {
      x: worm.positionTiles.x - lengthTiles / 2,
      y: worm.positionTiles.y,
    };
    const survivors = state.shards
      .filter((shard) => shard.ageSeconds + 2 * stepSeconds < shard.lifetimeSeconds)
      .map((shard) => shard.id);
    advanceSimulation(state, stepSeconds, aimed(0));
    if (state.phase !== "playing" || state.enemies[0]?.id !== wormId)
      return survivors;
  }
  throw new Error("the worm was never drained");
}

describe("Crystal Worm health and arena (DC-V35-1 to DC-V35-3)", () => {
  test("the worm has 15000 HP", () => {
    expect(primary.health?.maxHealthHp).toBe(15000);
    expect(createSimulation(config, seed).enemies[0].healthHp).toBe(15000);
  });

  test("the arena radius is 4.3225, 35 percent of the shard's reach", () => {
    if (shape.kind !== "circle") throw new Error("expected a circle arena");
    if (attack.pattern.kind !== "ring") throw new Error("expected a ring");
    const projectile = config.projectiles[attack.projectileId];
    if (projectile.type !== "bullet" || projectile.motion.kind !== "boomerang")
      throw new Error("expected a boomerang bullet");
    const reachTiles =
      attack.pattern.emitterRadiusTiles +
      projectile.speedTilesPerSecond * projectile.motion.reversalAgeSeconds;
    expect(shape.radiusTiles).toBe(4.3225);
    expect(Math.abs(shape.radiusTiles - 0.35 * reachTiles)).toBeLessThan(1e-9);
  });

  test("the opening worm spawns 3.647109375 tiles from the centre", () => {
    const [worm] = createSimulation(config, seed).enemies;
    expect(Math.abs(centreDistance(worm.positionTiles) - spawnRingTiles)).toBeLessThan(1e-9);
    expect(primary.spawnTiles).toEqual({ x: 0, y: -spawnRingTiles });
  });
});

describe("Crystal Worm respawn (DC-V35-4, DC-V35-6, DC-V35-7)", () => {
  test("a drained worm is replaced on the same step, twice, and the run goes on", () => {
    const state = createSimulation(config, seed);
    for (let round = 0; round < 2; round++) {
      const oldId = state.enemies[0].id;
      drainUntilReplaced(state, config.player.weapon.lengthTiles);
      expect(state.phase).toBe("playing");
      expect(state.enemies).toHaveLength(1);
      const [worm] = state.enemies;
      expect(worm.id).not.toBe(oldId);
      expect(worm.healthHp).toBe(15000);
      expect(Math.abs(centreDistance(worm.positionTiles) - spawnRingTiles)).toBeLessThan(1e-9);
      expect(worm.attackClocks[0].initialDelaySeconds).toBe(
        attack.cadence?.initialDelaySeconds,
      );
      expect(worm.attackClocks[0].epochSeconds).toBe(state.elapsedSeconds);
    }
  });

  test("the death removes no shard in flight", () => {
    const state = createSimulation(config, seed);
    const survivors = drainUntilReplaced(state, config.player.weapon.lengthTiles);
    expect(survivors.length).toBeGreaterThan(0);
    const afterIds = new Set(state.shards.map((shard) => shard.id));
    for (const id of survivors) expect(afterIds.has(id)).toBe(true);
  });
});

describe("Queen and identity (DC-V35-5, DC-V35-9)", () => {
  test("draining the Queen still clears the run", () => {
    const queenConfig = encounterConfigOf("killer-bee-queen");
    const state = createSimulation(queenConfig, seed);
    state.debugSettings = { ...state.debugSettings, godMode: true };
    const queen = state.enemies[0];
    queen.healthHp = 1;
    queen.invulnerableUntilSeconds = 0;
    state.player.positionTiles = {
      x: queen.positionTiles.x - queenConfig.player.weapon.lengthTiles / 2,
      y: queen.positionTiles.y,
    };
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, aimed(0));
    expect(state.phase).toBe("cleared");
  });

  test("the rules version is crystal-worm-child-solo-paladin-v2", () => {
    expect(config.rulesVersion).toBe("crystal-worm-child-solo-paladin-v2");
  });
});
