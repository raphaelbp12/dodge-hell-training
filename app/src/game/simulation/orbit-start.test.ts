import { expect, test } from "vitest";
import {
  primaryArchetype,
  type EncounterConfig,
  type EnemyArchetype,
  type MovementSpec,
  type PhaseSpawnSpec,
} from "../config/encounter";
import type { EnemyState, SimulationInput } from "../models";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";
import { enterPhase } from "./phases";
import { archetypeOf } from "../config/encounter/lookup";

// Plan V51 phase 148, steps 148.2 and 148.3: orbit start delay, initial phase
// and the per-instance phase override. Timings follow the Celestial sheet.

const idle: SimulationInput = { north: false, south: false, east: false, west: false };
const STEP = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const CENTRE = SWARM_CONFIG.arena.shape.centerTiles;
const RADIUS = 6;
const RATE = 81.8182;
const OWNER = { x: CENTRE.x - 1.5, y: CENTRE.y + 0.5 };

const orbit = (extra: object = {}): MovementSpec => ({
  kind: "orbit",
  radiusTiles: RADIUS,
  degreesPerSecond: RATE,
  direction: "cw",
  approachSpeedTilesPerSecond: 3,
  ...extra,
});

/** Offset from the owner of the ring point at `degrees`. */
const ringOffset = (degrees: number) => ({
  x: CENTRE.x + Math.cos((degrees * Math.PI) / 180) * RADIUS - OWNER.x,
  y: CENTRE.y + Math.sin((degrees * Math.PI) / 180) * RADIUS - OWNER.y,
});

function configWith(movement: MovementSpec, phases: readonly (number | undefined)[]): EncounterConfig {
  const instances = phases.map((phase, index) => ({
    offsetTiles: ringOffset(phase ?? 90 * index),
    ...(phase === undefined ? {} : { orbitPhaseDegrees: phase }),
  }));
  const spawn: PhaseSpawnSpec = {
    archetypeId: "minion",
    count: instances.length,
    despawnOnExit: false,
    startPhaseIndex: 0,
    placement: { kind: "offsets-from-owner", instances },
  };
  const owner: EnemyArchetype = {
    ...PRIMARY,
    phases: [{ ...PRIMARY.phases[0], movement: { kind: "stationary" }, attacks: [], spawns: [spawn] }],
  };
  const minion: EnemyArchetype = {
    ...PRIMARY,
    id: "minion",
    phases: [{ ...PRIMARY.phases[0], movement, attacks: [], spawns: null }],
  };
  return {
    ...SWARM_CONFIG,
    maxConcurrentMinions: 24,
    spawns: { ...SWARM_CONFIG.spawns, placement: { rule: "arena-offset", offsetTiles: { x: -1.5, y: 0.5 } } },
    archetypes: { [PRIMARY.id]: owner, minion },
  };
}

function start(config: EncounterConfig) {
  const state = createSimulation(config, 7);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: -12, y: -12 };
  return state;
}
const run = (state: ReturnType<typeof start>, ticks: number) => {
  for (let i = 0; i < ticks; i++) advanceSimulation(state, STEP, idle);
};
const minionsOf = (state: ReturnType<typeof start>): EnemyState[] =>
  state.enemies.filter((enemy) => enemy.spawnedByEnemyId !== null);
const bearingDegrees = (enemy: EnemyState) =>
  (Math.atan2(enemy.positionTiles.y - CENTRE.y, enemy.positionTiles.x - CENTRE.x) * 180) / Math.PI;
const wrap = (degrees: number) => ((degrees % 360) + 540) % 360 - 180;

test("an orbit holds its spawn position through step 90 and moves on step 91", () => {
  const state = start(configWith(orbit({ startAfterSeconds: 91 / 60, initialPhaseDegrees: 270 }), [270]));
  const spawn = { ...minionsOf(state)[0].positionTiles };
  // Steps are counted from spawn age 0, so steps 0-90 are the first 91 ticks.
  run(state, 91);
  expect(minionsOf(state)[0].positionTiles).toEqual(spawn);
  run(state, 1);
  const moved = minionsOf(state)[0];
  expect(moved.positionTiles).not.toEqual(spawn);
  // Exactly one step of orbit from the authored 270-degree phase.
  expect(wrap(bearingDegrees(moved) - 270)).toBeCloseTo(RATE / 60, 6);
  expect(Math.hypot(moved.positionTiles.x - CENTRE.x, moved.positionTiles.y - CENTRE.y)).toBeCloseTo(RADIUS, 9);
});

test("the authored initial phase is stored at spawn", () => {
  const state = start(configWith(orbit({ initialPhaseDegrees: 270 }), [undefined]));
  expect(minionsOf(state)[0].movementPhaseRadians).toBeCloseTo((270 * Math.PI) / 180, 12);
});

test("per-instance phases replace the archetype phase and give distinct positions", () => {
  const phases = [89.4231, 179.4231, 269.4231, 359.4231];
  const state = start(configWith(orbit({ initialPhaseDegrees: 0 }), phases));
  const minions = minionsOf(state);
  minions.forEach((minion, index) =>
    expect(minion.movementPhaseRadians).toBeCloseTo((phases[index] * Math.PI) / 180, 12),
  );
  const keys = new Set(minions.map((m) => `${m.positionTiles.x.toFixed(6)},${m.positionTiles.y.toFixed(6)}`));
  expect(keys.size).toBe(4);
  run(state, 1);
  minionsOf(state).forEach((minion, index) =>
    expect(wrap(bearingDegrees(minion) - phases[index])).toBeCloseTo(RATE / 60, 4),
  );
});

test("a phase entry keeps the per-instance phase instead of resetting it to zero", () => {
  const state = start(configWith(orbit({ initialPhaseDegrees: 10 }), [123]));
  const minion = minionsOf(state)[0];
  minion.movementPhaseRadians = 0;
  enterPhase(state, minion, archetypeOf(state.config, minion.archetypeId), 0);
  expect(minion.movementPhaseRadians).toBeCloseTo((123 * Math.PI) / 180, 12);
});

test("an orbit without either field moves from its first step as before", () => {
  const state = start(configWith(orbit(), [undefined]));
  const spawn = { ...minionsOf(state)[0].positionTiles };
  run(state, 1);
  const minion = minionsOf(state)[0];
  expect(minion.positionTiles).not.toEqual(spawn);
  expect(wrap(bearingDegrees(minion) - 0)).toBeCloseTo(RATE / 60, 6);
});
