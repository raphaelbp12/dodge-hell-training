import { expect, test } from "vitest";
import {
  ENCOUNTER_CONFIG,
  primaryArchetype,
  type EncounterConfig,
  type EnemyArchetype,
  type PhaseSpec,
} from "../config/encounter";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, ownerConfig, PRIMARY_ATTACK, STEP_SECONDS as stepSeconds, TEST_CONFIG } from "./test-support";

const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);
const TEST_SEED = 20261028;

/** Advances ticks with no aim, so nothing damages the enemy. */
function runTicksUnaimed(state: ReturnType<typeof createSimulation>, ticks: number): void {
  for (let i = 0; i < ticks; i++) advanceSimulation(state, stepSeconds, idle);
}

/** `ownerConfig` with a one-second sub-phase per stop and a phase attack that waits 0.25 s before its one volley per sub-phase. */
function stopsConfig(): EncounterConfig {
  const config = ownerConfig(
    { durationSeconds: 1, movement: { kind: "move-to-point", target: { x: 1.5, y: 0 }, speedTilesPerSecond: 3 } },
    { durationSeconds: 1, movement: { kind: "move-to-point", target: { x: 0, y: 1.5 }, speedTilesPerSecond: 3 } },
  );
  const archetype = config.archetypes[PRIMARY.id];
  const phaseAttack = {
    ...PRIMARY_ATTACK,
    id: "owner-attack",
    cadence: {
      shotsPerBurst: 1,
      shotIntervalSeconds: 0.1,
      cooldownAfterLastShotSeconds: 100,
      initialDelaySeconds: 0.25,
    },
  };
  return {
    ...config,
    archetypes: {
      [PRIMARY.id]: { ...archetype, phases: [{ ...archetype.phases[0], attacks: [phaseAttack] }] },
    },
  };
}

test("a boss with two stops walks to each in turn, rests there, and its phase attack fires at the same moment of every stop", () => {
  const state = createSimulation(stopsConfig(), TEST_SEED);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.enemies[0].positionTiles = { x: 0, y: 0 };
  const stopTicks = Math.round(1 / stepSeconds);
  const firedAfterTicks: number[] = [];
  let entryTick = 0;
  let subPhase = 0;
  const restingAt: { x: number; y: number }[] = [];
  for (let tick = 1; tick <= 4 * stopTicks; tick++) {
    advanceSimulation(state, stepSeconds, idle);
    const enemy = state.enemies[0];
    if (enemy.subPhaseIndex !== subPhase) {
      subPhase = enemy.subPhaseIndex;
      entryTick = tick;
    }
    if (enemy.attackClocks[0].volleysFired === 1 && firedAfterTicks.length === Math.floor((tick - 1) / stopTicks))
      firedAfterTicks.push(tick - entryTick);
    if (tick % stopTicks === stopTicks - 1) restingAt.push({ ...enemy.positionTiles });
  }
  // Stops: (1.5, 0), (0, 1.5), (1.5, 0), (0, 1.5), each reached before its sub-phase ends.
  expect(restingAt[0].x).toBeCloseTo(1.5, 9);
  expect(restingAt[0].y).toBeCloseTo(0, 9);
  expect(restingAt[1].x).toBeCloseTo(0, 9);
  expect(restingAt[1].y).toBeCloseTo(1.5, 9);
  expect(restingAt[2]).toEqual(restingAt[0]);
  expect(restingAt[3]).toEqual(restingAt[1]);
  expect(firedAfterTicks).toHaveLength(4);
  expect(new Set(firedAfterTicks).size).toBe(1);
  expect(firedAfterTicks[0] * stepSeconds).toBeCloseTo(0.25, 1);
});

test("a new phase that begins between two points walks on from where the enemy stands", () => {
  const phase = (id: string, enterAtHpFraction: number, exitAfterSeconds: number | null, target: { x: number; y: number }): PhaseSpec => ({
    id,
    enterAtHpFraction,
    exitAfterSeconds,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    telegraphColor: "amber",
    movement: { kind: "move-to-point", target, speedTilesPerSecond: 3 },
    progression: null,
    subPhases: null,
    spawns: null,
    attacks: [],
  });
  const archetype: EnemyArchetype = {
    ...PRIMARY,
    health: { maxHealthHp: 100, progression: { kind: "none" } },
    phases: [phase("first", 1, 0.5, { x: 3, y: 0 }), phase("second", 0.99, null, { x: 0, y: 3 })],
  };
  const state = createSimulation({ ...TEST_CONFIG, archetypes: { [PRIMARY.id]: archetype } }, TEST_SEED);
  state.enemies[0].positionTiles = { x: 0, y: 0 };
  const ticksBeforeExit = Math.round(0.5 / stepSeconds) - 1;
  runTicksUnaimed(state, ticksBeforeExit);
  expect(state.enemies[0].phaseIndex).toBe(0);
  const between = { ...state.enemies[0].positionTiles };
  expect(between.x).toBeGreaterThan(1);
  expect(between.x).toBeLessThan(3);
  runTicksUnaimed(state, 1);
  expect(state.enemies[0].phaseIndex).toBe(1);
  // The step that enters the phase still moves under the first phase's point;
  // the next step moves under the second's, from where the enemy stands.
  const atEntry = { ...state.enemies[0].positionTiles };
  expect(Math.hypot(atEntry.x - between.x, atEntry.y - between.y)).toBeCloseTo(3 * stepSeconds, 9);
  runTicksUnaimed(state, 1);
  const after = state.enemies[0].positionTiles;
  expect(Math.hypot(after.x - atEntry.x, after.y - atEntry.y)).toBeCloseTo(3 * stepSeconds, 9);
  expect(after.y).toBeGreaterThan(atEntry.y);
});
