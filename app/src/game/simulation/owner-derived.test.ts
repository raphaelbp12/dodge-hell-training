import fc from "fast-check";
import { expect, test } from "vitest";
import {
  primaryArchetype,
  type CadencedAttackSpec,
  type EncounterConfig,
  type EnemyArchetype,
  type MovementSpec,
  type PhaseSpawnSpec,
} from "../config/encounter";
import type { EnemyState, SimulationInput } from "../models";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";
import { validateEncounterConfig } from "../config/encounter";
import { cadenced } from "./test-support";
import { createEnemy } from "./enemies";
import { enterPhase } from "./phases";

// Plan V45 phase 134, steps 134.2 and 134.3: owner-derived spawn resolution
// and the delayed square loop. Example values come from the owned sheet.

const idle: SimulationInput = { north: false, south: false, east: false, west: false };
const STEP = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const BASE_ATTACK = cadenced(PRIMARY.phases[0].attacks[0]);
const CUBE = { x: -1.5, y: 0.5 };

const attack = (id: string, extra: Pick<CadencedAttackSpec, "minimumOwnerDistanceTiles"> = {}, initialDelaySeconds = 1 / 60): CadencedAttackSpec => ({
  ...BASE_ATTACK,
  id,
  cadence: { ...BASE_ATTACK.cadence, initialDelaySeconds },
  ...extra,
});

type Options = Readonly<{
  movement?: MovementSpec;
  attacks?: readonly CadencedAttackSpec[];
  centre?: { x: number; y: number };
}>;

/** An owner at the sheet's cube offset spawning `spec`'s minions. */
function configWith(spawn: Omit<PhaseSpawnSpec, "archetypeId" | "despawnOnExit" | "startPhaseIndex">, options: Options = {}): EncounterConfig {
  const owner: EnemyArchetype = {
    ...PRIMARY,
    phases: [
      {
        ...PRIMARY.phases[0],
        movement: { kind: "stationary" },
        attacks: [],
        spawns: [{ ...spawn, archetypeId: "minion", despawnOnExit: false, startPhaseIndex: 0 }],
      },
    ],
  };
  const minion: EnemyArchetype = {
    ...PRIMARY,
    id: "minion",
    phases: [
      {
        ...PRIMARY.phases[0],
        movement: options.movement ?? { kind: "stationary" },
        attacks: options.attacks ?? [],
        spawns: null,
      },
    ],
  };
  const centre = options.centre ?? SWARM_CONFIG.arena.shape.centerTiles;
  return {
    ...SWARM_CONFIG,
    maxConcurrentMinions: 24,
    arena: { ...SWARM_CONFIG.arena, shape: { ...SWARM_CONFIG.arena.shape, centerTiles: centre } },
    spawns: {
      ...SWARM_CONFIG.spawns,
      placement: { rule: "arena-offset", offsetTiles: CUBE },
    },
    archetypes: { [PRIMARY.id]: owner, minion },
  };
}

const minionsOf = (enemies: readonly EnemyState[]) => enemies.filter((e) => e.spawnedByEnemyId !== null);

function start(config: EncounterConfig) {
  const state = createSimulation(config, 7);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: -12, y: -12 };
  return state;
}
const run = (state: ReturnType<typeof start>, ticks: number) => {
  for (let i = 0; i < ticks; i++) advanceSimulation(state, STEP, idle);
};

const PORTALS = {
  kind: "offsets-from-owner" as const,
  headingFromOwnerBearingOffsetDegrees: -90,
  instances: [
    { offsetTiles: { x: 0, y: 3.5 } },
    { offsetTiles: { x: 4, y: 0.5 } },
    { offsetTiles: { x: 0, y: -3.5 } },
    { offsetTiles: { x: -4, y: 0.5 } },
  ],
};
const portalSpawn = { count: 4, placement: PORTALS };

test("an arena-offset opening places the primary at the arena centre plus its offset", () => {
  const centre = { x: 2, y: 1 };
  const state = start({
    ...configWith(portalSpawn, { centre }),
    spawns: {
      ...SWARM_CONFIG.spawns,
      placement: { rule: "arena-offset", offsetTiles: CUBE },
    },
  });
  expect(state.enemies[0].positionTiles).toEqual({ x: 2 + CUBE.x, y: 1 + CUBE.y });
});

test("owner-radial portals face their owner bearing minus 90 degrees, normalized to [0, 360)", () => {
  const state = start(configWith(portalSpawn, { attacks: [] }));
  const degrees = minionsOf(state.enemies).map((m) => (m.headingRadians * 180) / Math.PI);
  const expected = [180, 97.125016, 0, 262.874984];
  degrees.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 5));
  for (const minion of minionsOf(state.enemies)) {
    expect(minion.headingRadians).toBeGreaterThanOrEqual(0);
    expect(minion.headingRadians).toBeLessThan(2 * Math.PI);
  }
});

const LOOP: MovementSpec = {
  kind: "square-loop",
  speedFromInitialOwnerDistancePerSecond: 0.6,
  startAfterSeconds: 100 / 60,
  firstTurnAfterSeconds: 200 / 60,
  turnIntervalSeconds: 200 / 60,
};

test("a square-loop portal stores speed = exact initial owner distance * factor, once", () => {
  const state = start(configWith(portalSpawn, { movement: LOOP }));
  const speeds = minionsOf(state.enemies).map((m) => m.squareLoopSpeedTilesPerSecond);
  expect(speeds[0]).toBeCloseTo(3.5 * 0.6, 12);
  expect(speeds[2]).toBeCloseTo(2.1, 12);
  expect(speeds[1]).toBeCloseTo(Math.sqrt(4 ** 2 + 0.5 ** 2) * 0.6, 12);
  expect(speeds[1]).toBeCloseTo(2.418677, 6);
  run(state, 250);
  expect(minionsOf(state.enemies).map((m) => m.squareLoopSpeedTilesPerSecond)).toEqual(speeds);
});

test("an enemy without a square-loop or an owner stores no resolved speed", () => {
  const state = start(configWith(portalSpawn));
  expect(state.enemies.every((e) => e.squareLoopSpeedTilesPerSecond === undefined)).toBe(true);
});

test("two instances of one archetype take different initial attack delays", () => {
  const spawn = {
    count: 3,
    placement: {
      kind: "offsets-from-owner" as const,
      instances: [
        { offsetTiles: { x: 1, y: 0 }, initialAttackDelaySeconds: 5 / 60 },
        { offsetTiles: { x: 2, y: 0 } },
        { offsetTiles: { x: 3, y: 0 }, initialAttackDelaySeconds: 0 },
      ],
    },
  };
  const state = start(configWith(spawn, { attacks: [attack("gun", {}, 1 / 60)] }));
  expect(minionsOf(state.enemies).map((m) => m.attackClocks[0].initialDelaySeconds)).toEqual([5 / 60, 1 / 60, 0]);
});

const gate = (threshold: number) => attack("gated", { minimumOwnerDistanceTiles: threshold }, 0);

test("the distance gate is strict: exactly the threshold is excluded, and it is read once at spawn", () => {
  const spawn = {
    count: 3,
    placement: {
      kind: "offsets-from-owner" as const,
      instances: [
        { offsetTiles: { x: 0, y: 8.75 } },
        { offsetTiles: { x: 0, y: 9 } },
        { offsetTiles: { x: 0, y: 7 } },
      ],
    },
  };
  const state = start(configWith(spawn, { attacks: [gate(8.75)] }));
  const minions = minionsOf(state.enemies);
  expect(minions.map((m) => m.attackClocks[0].disabled === true)).toEqual([true, false, true]);
  run(state, 5);
  expect(minions.map((m) => m.attackClocks[0].volleysFired > 0)).toEqual([false, true, false]);
});

test("a disabled clock keeps its authored index and never fires", () => {
  const spawn = {
    count: 2,
    placement: {
      kind: "offsets-from-owner" as const,
      instances: [{ offsetTiles: { x: 0, y: 3 } }, { offsetTiles: { x: 0, y: 12 } }],
    },
  };
  const state = start(configWith(spawn, { attacks: [gate(8.75), attack("plain", {}, 0)] }));
  const [near, far] = minionsOf(state.enemies);
  expect(near.attackClocks.map((c) => c.attackId)).toEqual(["gated", "plain"]);
  expect(near.attackClocks.map((c) => c.disabled === true)).toEqual([true, false]);
  expect(far.attackClocks.map((c) => c.disabled === true)).toEqual([false, false]);
  run(state, 5);
  expect(near.attackClocks[0].volleysFired).toBe(0);
  expect(near.attackClocks[1].volleysFired).toBeGreaterThan(0);
});

test("the sheet's offsets give 12 eligible portals: indices 3, 4 and 5 of each arm", () => {
  const arms = [
    (i: number) => ({ x: 0, y: 3.5 + 2 * i }),
    (i: number) => ({ x: 4 + 2 * i, y: 0.5 }),
    (i: number) => ({ x: 0, y: -3.5 - 2 * i }),
    (i: number) => ({ x: -4 - 2 * i, y: 0.5 }),
  ];
  const instances = arms.flatMap((arm) => [0, 1, 2, 3, 4, 5].map((i) => ({ offsetTiles: arm(i) })));
  const state = start(
    configWith({ count: 24, placement: { kind: "offsets-from-owner", instances } }, { attacks: [gate(8.75)] }),
  );
  const enabled = minionsOf(state.enemies).map((m) => m.attackClocks[0].disabled !== true);
  expect(enabled.filter(Boolean)).toHaveLength(12);
  arms.forEach((_arm, armIndex) =>
    expect(enabled.slice(armIndex * 6, armIndex * 6 + 6)).toEqual([false, false, false, true, true, true]),
  );
});

test("existing placements are unchanged: no derived heading, delay, gate or speed", () => {
  const spawn = {
    count: 1,
    placement: {
      kind: "offsets-from-owner" as const,
      instances: [{ offsetTiles: { x: 0, y: 12 }, headingDegrees: 90 }],
    },
  };
  const state = start(configWith(spawn, { attacks: [attack("plain", {}, 0.5)] }));
  const [minion] = minionsOf(state.enemies);
  expect(minion.headingRadians).toBeCloseTo(Math.PI / 2, 12);
  expect(minion.attackClocks[0].initialDelaySeconds).toBe(0.5);
  expect(minion.attackClocks[0].disabled).toBeUndefined();
  expect(minion.squareLoopSpeedTilesPerSecond).toBeUndefined();
});

// ---- Step 134.3: square-loop movement ------------------------------------

/** The bottom portal of the sheet: 3.5 tiles south of the cube, speed 2.1, facing west. */
function bottomPortal() {
  const state = start(
    configWith(
      { count: 1, placement: { ...PORTALS, instances: [PORTALS.instances[0]] } },
      { movement: LOOP },
    ),
  );
  return { state, portal: minionsOf(state.enemies)[0], origin: { ...minionsOf(state.enemies)[0].positionTiles } };
}
const headingDegrees = (enemy: EnemyState) =>
  ((((enemy.headingRadians * 180) / Math.PI) % 360) + 360) % 360;

test("the portal stays still through step 99 and moves from step 100 along its heading", () => {
  const { state, portal, origin } = bottomPortal();
  run(state, 100);
  expect(portal.positionTiles).toEqual(origin);
  run(state, 1);
  expect(portal.positionTiles.x).toBeCloseTo(origin.x - 2.1 * STEP, 9);
  expect(portal.positionTiles.y).toBeCloseTo(origin.y, 9);
});

test("the first turn is at step 200: a 100-step partial leg of exactly the initial distance", () => {
  const { state, portal, origin } = bottomPortal();
  run(state, 199);
  expect(headingDegrees(portal)).toBeCloseTo(180, 6);
  run(state, 1);
  expect(portal.positionTiles.x).toBeCloseTo(origin.x - 3.5, 9);
  expect(portal.positionTiles.y).toBeCloseTo(origin.y, 9);
  expect(headingDegrees(portal)).toBeCloseTo(270, 6);
  run(state, 1);
  expect(portal.positionTiles.y).toBeCloseTo(origin.y - 2.1 * STEP, 9);
});

test("later legs turn +90 degrees every 200 steps and are twice the initial distance long", () => {
  const { state, portal, origin } = bottomPortal();
  run(state, 400);
  expect(portal.positionTiles.x).toBeCloseTo(origin.x - 3.5, 9);
  expect(portal.positionTiles.y).toBeCloseTo(origin.y - 7, 9);
  expect(headingDegrees(portal)).toBeCloseTo(0, 6);
  run(state, 200);
  expect(portal.positionTiles.x).toBeCloseTo(origin.x - 3.5 + 7, 9);
  expect(headingDegrees(portal)).toBeCloseTo(90, 6);
});

test("the moving state repeats after 800 steps", () => {
  const { state, portal, origin } = bottomPortal();
  run(state, 900);
  expect(portal.positionTiles.x).toBeCloseTo(origin.x, 6);
  expect(portal.positionTiles.y).toBeCloseTo(origin.y, 6);
  expect(headingDegrees(portal)).toBeCloseTo(180, 6);
});

test("a step crossing a turn spends its residual time on the new heading", () => {
  // One tile per step; the turn falls halfway through the second step.
  const movement: MovementSpec = {
    kind: "square-loop",
    speedFromInitialOwnerDistancePerSecond: 60,
    startAfterSeconds: 0,
    firstTurnAfterSeconds: 1.5 * STEP,
    turnIntervalSeconds: 10,
  };
  const state = start(
    configWith(
      {
        count: 1,
        placement: { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 1, y: 0 }, headingDegrees: 0 }] },
      },
      { movement },
    ),
  );
  const [portal] = minionsOf(state.enemies);
  const origin = { ...portal.positionTiles };
  run(state, 1);
  expect(portal.positionTiles.x).toBeCloseTo(origin.x + 1, 9);
  run(state, 1);
  expect(portal.positionTiles.x).toBeCloseTo(origin.x + 1.5, 9);
  expect(portal.positionTiles.y).toBeCloseTo(origin.y + 0.5, 9);
  expect(headingDegrees(portal)).toBeCloseTo(90, 6);
});

test("square-loop travel never exceeds speed times elapsed active time", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 20 }),
      fc.integer({ min: 1, max: 40 }),
      fc.integer({ min: 1, max: 40 }),
      fc.integer({ min: 1, max: 120 }),
      (startSteps, firstOffset, intervalSteps, ticks) => {
        const movement: MovementSpec = {
          kind: "square-loop",
          speedFromInitialOwnerDistancePerSecond: 0.6,
          startAfterSeconds: startSteps * STEP,
          firstTurnAfterSeconds: (startSteps + firstOffset + 0.37) * STEP,
          turnIntervalSeconds: (intervalSteps + 0.21) * STEP,
        };
        const state = start(
          configWith(
            { count: 1, placement: { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 0, y: 5 }, headingDegrees: 30 }] } },
            { movement },
          ),
        );
        const [portal] = minionsOf(state.enemies);
        const speed = portal.squareLoopSpeedTilesPerSecond!;
        let travelled = 0;
        for (let i = 0; i < ticks; i++) {
          const before = { ...portal.positionTiles };
          run(state, 1);
          travelled += Math.hypot(portal.positionTiles.x - before.x, portal.positionTiles.y - before.y);
        }
        const activeSeconds = Math.max(0, ticks * STEP - startSteps * STEP);
        expect(travelled).toBeLessThanOrEqual(speed * activeSeconds + 1e-9);
      },
    ),
    { numRuns: 40 },
  );
});

test("the turned heading is what a front-aimed attack would read", () => {
  const { state, portal } = bottomPortal();
  run(state, 200);
  expect(Math.cos(portal.headingRadians)).toBeCloseTo(0, 9);
  expect(Math.sin(portal.headingRadians)).toBeCloseTo(-1, 9);
});

/** A two-phase minion: phase 0 stationary, phase 1 the given movement; both carry the gated attack. */
function twoPhaseMinion(laterMovement: MovementSpec) {
  const config = configWith(portalSpawn);
  const base = config.archetypes.minion;
  const phase = { ...base.phases[0], attacks: [gate(8.75)], spawns: null };
  const archetype: EnemyArchetype = {
    ...base,
    phases: [
      { ...phase, movement: { kind: "stationary" }, exitAfterSeconds: 1 },
      { ...phase, id: "later", movement: laterMovement, exitAfterSeconds: null },
    ],
  };
  const twoPhase = { ...config, archetypes: { ...config.archetypes, minion: archetype } };
  return { config: twoPhase, archetype, state: start(twoPhase) };
}

test("a phase change keeps the spawn-time distance gate and the instance's initial delay", () => {
  const { config, archetype, state } = twoPhaseMinion({ kind: "stationary" });
  const minion = createEnemy(config, "minion", 99, 0, { x: 0, y: 3 }, {
    ownerPositionTiles: { x: 0, y: 0 },
    initialAttackDelaySeconds: 7 / 60,
  });
  expect(minion.attackClocks[0].disabled).toBe(true);
  enterPhase(state, minion, archetype, 1);
  expect(minion.attackClocks[0].disabled).toBe(true);
  expect(minion.attackClocks[0].initialDelaySeconds).toBe(7 / 60);
  const far = createEnemy(config, "minion", 100, 0, { x: 0, y: 12 }, { ownerPositionTiles: { x: 0, y: 0 } });
  enterPhase(state, far, archetype, 1);
  expect(far.attackClocks[0].disabled).toBeUndefined();
});

test("a minion entering a square loop in a later phase resolves its speed on entry", () => {
  const { config, archetype, state } = twoPhaseMinion(LOOP);
  const minion = createEnemy(config, "minion", 99, 0, { x: 0, y: 3.5 }, { ownerPositionTiles: { x: 0, y: 0 } });
  expect(minion.squareLoopSpeedTilesPerSecond).toBeUndefined();
  enterPhase(state, minion, archetype, 1);
  expect(minion.squareLoopSpeedTilesPerSecond).toBeCloseTo(3.5 * 0.6, 12);
});

/** The primary alone, with nothing spawning anything, authoring `movement` and `attacks`. */
function ownerlessConfig(movement: MovementSpec, attacks: readonly CadencedAttackSpec[]): EncounterConfig {
  const lone: EnemyArchetype = {
    ...PRIMARY,
    phases: [{ ...PRIMARY.phases[0], movement, attacks, spawns: null }],
  };
  return { ...SWARM_CONFIG, archetypes: { [PRIMARY.id]: lone } };
}

test("owner-derived values that can never be resolved are rejected", () => {
  expect(() => validateEncounterConfig(ownerlessConfig({ kind: "stationary" }, [attack("plain", {}, 0)]))).not.toThrow();
  expect(() => validateEncounterConfig(ownerlessConfig(LOOP, [attack("plain", {}, 0)]))).toThrow(/square-loop.*never spawned by an owner/);
  expect(() => validateEncounterConfig(ownerlessConfig({ kind: "stationary" }, [gate(3)]))).toThrow(/owner-distance gate.*never spawned by an owner/);
});

test("an owned minion may author a square loop and an owner-distance gate", () => {
  expect(() => validateEncounterConfig(configWith(portalSpawn, { movement: LOOP, attacks: [gate(3)] }))).not.toThrow();
});
