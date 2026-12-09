import { expect, test } from "vitest";
import {
  primaryArchetype,
  validateEncounterConfig,
  type EncounterConfig,
  type EnemyArchetype,
} from "../config/encounter";
import type { SimulationInput } from "../models";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";
import { cadenced } from "./test-support";

// Plan V45 phase 135, step 135.1: an owner-aimed minion attack, end to end.

const idle: SimulationInput = { north: false, south: false, east: false, west: false };
const STEP = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const BASE_ATTACK = cadenced(PRIMARY.phases[0].attacks[0]);
const OWNER_AIMED = {
  ...BASE_ATTACK,
  id: "owner-aimed",
  pattern: { kind: "spread", shots: 1, arcDegrees: 0, aim: "owner", emitterRadiusTiles: 0 },
  cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 0.5, initialDelaySeconds: 0.25 },
} as const;

function configWith(spawned: boolean): EncounterConfig {
  const owner: EnemyArchetype = {
    ...PRIMARY,
    phases: [
      {
        ...PRIMARY.phases[0],
        movement: { kind: "stationary" },
        attacks: [],
        spawns: spawned
          ? [
              {
                archetypeId: "minion",
                count: 1,
                despawnOnExit: false,
                startPhaseIndex: 0,
                placement: { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 5, y: 0 } }] },
              },
            ]
          : null,
      },
    ],
  };
  const minion: EnemyArchetype = {
    ...PRIMARY,
    id: "minion",
    phases: [{ ...PRIMARY.phases[0], movement: { kind: "stationary" }, attacks: [OWNER_AIMED], spawns: null }],
  };
  return {
    ...SWARM_CONFIG,
    maxConcurrentMinions: 4,
    archetypes: { [PRIMARY.id]: owner, minion },
  };
}

function start(config: EncounterConfig) {
  const state = createSimulation(config, 3);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: -12, y: 12 };
  return state;
}

const runUntilShard = (state: ReturnType<typeof start>) => {
  const before = state.shards.length;
  for (let i = 0; i < 600 && state.shards.length === before; i++) advanceSimulation(state, STEP, idle);
  return state.shards[state.shards.length - 1];
};

test("a minion's owner-aimed shot flies at the owner, then follows it after it moves", () => {
  const state = start(configWith(true));
  const owner = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  const minion = state.enemies.find((enemy) => enemy.spawnedByEnemyId !== null)!;
  const first = runUntilShard(state);
  expect(Math.atan2(first.velocityTilesPerSecond.y, first.velocityTilesPerSecond.x)).toBeCloseTo(Math.PI, 5);
  owner.positionTiles = { x: minion.positionTiles.x, y: minion.positionTiles.y + 4 };
  const second = runUntilShard(state);
  expect(Math.atan2(second.velocityTilesPerSecond.y, second.velocityTilesPerSecond.x)).toBeCloseTo(Math.PI / 2, 5);
});

test("an owner-aimed attack on an archetype nothing spawns is rejected by validation", () => {
  expect(() => validateEncounterConfig(configWith(true))).not.toThrow();
  const unattached = configWith(false);
  expect(() => validateEncounterConfig(unattached)).toThrow(/owner-aimed/);
});

test("an owner-aimed volley whose owner is gone fires nothing instead of aiming elsewhere", () => {
  const state = start(configWith(true));
  state.enemies = state.enemies.filter((enemy) => enemy.spawnedByEnemyId !== null);
  for (let i = 0; i < 120; i++) advanceSimulation(state, STEP, idle);
  expect(state.shards).toHaveLength(0);
});
