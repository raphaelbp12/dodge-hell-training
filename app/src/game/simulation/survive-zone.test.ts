import { expect, test } from "vitest";
import encounterData from "../data/encounter.json";
import { validateEncounterData } from "../config/data";
import { ENCOUNTER_CONFIGS, encounterConfigOf, validateEncounterConfig, type EncounterConfig } from "../config/encounter";
import { cloneSimulation } from "../bot/bot";
import { advanceSimulation } from "./simulation";
import { isSurviveZoneLit, surviveClockStepTicks } from "./survive-zone";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP, startGodMode } from "./test-support";

// Plan V59 step 164.1: the survive clock and its optional zone (DC-V59-13 to DC-V59-15).
const GOAL_STEPS = 600;
const LIT_STEPS = 120;
const MAX_STEPS = 180;
const BASE: EncounterConfig = encounterConfigOf("loom");
const ZONE = {
  archetype: BASE.primaryArchetypeId,
  radiusTiles: 2.5,
  chargeSeconds: LIT_STEPS * STEP,
  maxChargeSeconds: MAX_STEPS * STEP,
  clockMultiplier: 2,
};
const WITH_ZONE: EncounterConfig = { ...BASE, surviveSeconds: GOAL_STEPS * STEP, surviveZone: ZONE };
const NO_ZONE: EncounterConfig = { ...BASE, surviveSeconds: GOAL_STEPS * STEP };
const SEED = 20261215;
const INSIDE = 0;
const OUTSIDE = 10;

type State = ReturnType<typeof startGodMode>;

/** Puts the player `dx` tiles east of the zone enemy, then runs one idle step. */
function stepAt(state: State, dx: number): void {
  const enemy = state.enemies.find((e) => e.archetypeId === ZONE.archetype)!;
  state.player.positionTiles = { x: enemy.positionTiles.x + dx, y: enemy.positionTiles.y };
  advanceSimulation(state, STEP, idle);
}

function run(config: EncounterConfig, dxOf: (step: number) => number, steps: number): State {
  const state = startGodMode(config, SEED);
  for (let i = 1; i <= steps; i++) stepAt(state, dxOf(i));
  return state;
}

test("an encounter without a zone adds one tick per step and clears as before", () => {
  const state = run(NO_ZONE, () => INSIDE, GOAL_STEPS - 1);
  expect(state.surviveClockTicks).toBe(state.ticksElapsed);
  expect(state.phase).toBe("playing");
  stepAt(state, INSIDE);
  expect(state.phase).toBe("cleared");
  expect(state.elapsedSeconds).toBe(GOAL_STEPS * STEP);
});

test("only Orrery and Kitsune Umi ship zones, and they are their own carriers'", () => {
  for (const [id, config] of Object.entries(ENCOUNTER_CONFIGS))
    if (id !== "orrery" && id !== "kitsune-umi") expect("surviveZone" in config).toBe(false);
  expect(ENCOUNTER_CONFIGS["orrery"].surviveZone).toEqual({
    archetype: "orrery-lamp",
    radiusTiles: 2.5,
    chargeSeconds: 2,
    maxChargeSeconds: 3,
    clockMultiplier: 2,
  });
  expect(ENCOUNTER_CONFIGS["kitsune-umi"].surviveZone).toEqual({
    archetype: "umi-lantern",
    radiusTiles: 3,
    chargeSeconds: 3,
    maxChargeSeconds: 4.5,
    clockMultiplier: 2,
  });
});

test("only Orrery, Kitsune Umi and Leucoryx carry their own normal-fight survive goals", () => {
  for (const [id, config] of Object.entries(ENCOUNTER_CONFIGS))
    expect(config.surviveSeconds, id).toBe(
      id === "orrery" ? 210 : id === "kitsune-umi" ? 240 : id === "leucoryx" ? 60 : undefined,
    );
});

test("charge rises inside, falls outside by one step per step, and stays clamped", () => {
  const state = run(WITH_ZONE, () => INSIDE, 10);
  expect(state.surviveZoneChargeSteps).toBe(10);
  for (let i = 0; i < 4; i++) stepAt(state, OUTSIDE);
  expect(state.surviveZoneChargeSteps).toBe(6);
  for (let i = 0; i < 20; i++) stepAt(state, OUTSIDE);
  expect(state.surviveZoneChargeSteps).toBe(0);
  for (let i = 0; i < MAX_STEPS + 40; i++) stepAt(state, INSIDE);
  expect(state.surviveZoneChargeSteps).toBe(MAX_STEPS);
});

test("the clock adds the multiplier only once the charge reaches the lit threshold", () => {
  const state = run(WITH_ZONE, () => INSIDE, LIT_STEPS - 1);
  expect(state.surviveClockTicks).toBe(LIT_STEPS - 1);
  stepAt(state, INSIDE);
  expect(state.surviveClockTicks).toBe(LIT_STEPS - 1 + 2);
  expect(state.ticksElapsed).toBe(LIT_STEPS);
});

test("a player who never enters clears on the same step as without a zone", () => {
  const state = run(WITH_ZONE, () => OUTSIDE, GOAL_STEPS - 1);
  expect(state.phase).toBe("playing");
  stepAt(state, OUTSIDE);
  expect(state.phase).toBe("cleared");
  expect(state.ticksElapsed).toBe(GOAL_STEPS);
});

test("a player who stays inside from the start clears early by the steps the lit zone added", () => {
  // Ticks after step k (k >= 120) are 2k - 119, so the goal of 600 is reached on step 360.
  const state = run(WITH_ZONE, () => INSIDE, 359);
  expect(state.phase).toBe("playing");
  expect(state.surviveClockTicks).toBe(2 * 359 - 119);
  stepAt(state, INSIDE);
  expect(state.phase).toBe("cleared");
  expect(state.ticksElapsed).toBe(360);
});

test("a player who leaves after lighting the zone clears on the step after the charge drops", () => {
  const state = run(WITH_ZONE, (i) => (i <= LIT_STEPS ? INSIDE : OUTSIDE), LIT_STEPS);
  expect(state.surviveClockTicks).toBe(LIT_STEPS - 1 + 2);
  stepAt(state, OUTSIDE);
  expect(state.surviveZoneChargeSteps).toBe(LIT_STEPS - 1);
  expect(state.surviveClockTicks).toBe(LIT_STEPS + 2);
  // From here every step adds one tick, so ticks after step k are k + 1 and the goal falls on step 599.
  for (let k = LIT_STEPS + 2; k < 599; k++) stepAt(state, OUTSIDE);
  expect(state.phase).toBe("playing");
  stepAt(state, OUTSIDE);
  expect(state.phase).toBe("cleared");
  expect(state.ticksElapsed).toBe(599);
});

test("the boundary distance counts as inside and just past it does not", () => {
  const probe = startGodMode(WITH_ZONE, SEED);
  stepAt(probe, 3);
  const enemy = probe.enemies.find((e) => e.archetypeId === ZONE.archetype)!;
  const distance = Math.hypot(
    probe.player.positionTiles.x - enemy.positionTiles.x,
    probe.player.positionTiles.y - enemy.positionTiles.y,
  );
  const at = run({ ...WITH_ZONE, surviveZone: { ...ZONE, radiusTiles: distance } }, () => 3, 1);
  expect(at.surviveZoneChargeSteps).toBe(1);
  const past = run({ ...WITH_ZONE, surviveZone: { ...ZONE, radiusTiles: distance - 1e-6 } }, () => 3, 1);
  expect(past.surviveZoneChargeSteps).toBe(0);
});

test("no live enemy of the archetype means the player is outside", () => {
  const state = startGodMode(WITH_ZONE, SEED);
  state.enemies = [];
  advanceSimulation(state, STEP, idle);
  expect(state.surviveZoneChargeSteps).toBe(0);
  expect(state.surviveClockTicks).toBe(1);
});

test("a death on the clearing step still wins", () => {
  const state = run({ ...WITH_ZONE, surviveZone: undefined }, () => OUTSIDE, GOAL_STEPS - 1);
  state.debugSettings = { ...state.debugSettings, godMode: false };
  state.player.healthHp = 1;
  state.shards.push({
    id: 100,
    projectileId: Object.keys(BASE.projectiles)[0],
    damageHp: 10_000,
    orientationRadians: 0,
    positionTiles: { ...state.player.positionTiles },
    velocityTilesPerSecond: { x: 0, y: 0 },
    ageSeconds: 0,
    reversalAgeSeconds: 1.2,
    lifetimeSeconds: 2.4,
    hasReversed: false,
    hasHitPlayer: false,
    spawnPositionTiles: { ...state.player.positionTiles },
    spawnOrientationRadians: 0,
  });
  advanceSimulation(state, STEP, idle);
  expect(state.phase).toBe("ended");
});

test("a re-run with the same seed and inputs is identical", () => {
  const pattern = (i: number) => (i % 7 < 4 ? INSIDE : OUTSIDE);
  const a = run(WITH_ZONE, pattern, 300);
  const b = run(WITH_ZONE, pattern, 300);
  expect(b.surviveClockTicks).toBe(a.surviveClockTicks);
  expect(b.surviveZoneChargeSteps).toBe(a.surviveZoneChargeSteps);
});

test("cloneSimulation copies the survive clock fields", () => {
  const state = run(WITH_ZONE, () => INSIDE, 30);
  const copy = cloneSimulation(state);
  expect(copy.surviveClockTicks).toBe(state.surviveClockTicks);
  expect(copy.surviveZoneChargeSteps).toBe(30);
});

// Authored data: DC-V59-13..15 validation.
function dataWithZone(zone: unknown): unknown {
  const data = structuredClone(encounterData) as { encounters: Record<string, Record<string, unknown>> };
  data.encounters.loom.surviveZone = zone;
  return data;
}
const goodZone = {
  archetype: "loom",
  radiusTiles: 2.5,
  chargeSeconds: 2,
  maxChargeSeconds: 3,
  clockMultiplier: 2,
};

test("an authored zone is read onto the entry", () => {
  expect(validateEncounterData(dataWithZone(goodZone)).encounters.loom.surviveZone).toEqual(goodZone);
});

test.each([
  ["radiusTiles", { radiusTiles: 0 }],
  ["chargeSeconds", { chargeSeconds: 0 }],
  ["maxChargeSeconds", { maxChargeSeconds: 1 }],
  ["clockMultiplier", { clockMultiplier: 1 }],
  ["clockMultiplier", { clockMultiplier: 2.5 }],
])("an authored zone with a bad %s is rejected", (field, patch) => {
  expect(() => validateEncounterData(dataWithZone({ ...goodZone, ...patch }))).toThrow(field);
});

test("a zone naming an archetype the encounter does not have is rejected", () => {
  expect(() => validateEncounterConfig({ ...WITH_ZONE, surviveZone: { ...ZONE, archetype: "nope" } })).toThrow(
    "surviveZone.archetype",
  );
});

test("without a survive goal (Training) the zone charges and lights but the clock never speeds up", () => {
  const state = run({ ...BASE, surviveZone: ZONE }, () => INSIDE, LIT_STEPS + 30);
  expect(state.surviveZoneChargeSteps).toBe(LIT_STEPS + 30);
  expect(isSurviveZoneLit(ZONE, state.surviveZoneChargeSteps, STEP)).toBe(true);
  expect(state.surviveClockTicks).toBe(state.ticksElapsed);
});

test("isSurviveZoneLit is true from the threshold step on", () => {
  expect(isSurviveZoneLit(ZONE, LIT_STEPS - 1, STEP)).toBe(false);
  expect(isSurviveZoneLit(ZONE, LIT_STEPS, STEP)).toBe(true);
});

// Plan V61 DC-V61-7, DC-V61-8: a strike multiplier and the zone's never multiply; the larger applies.
test("surviveClockStepTicks returns the larger of the strike multiplier and a lit zone's, and 1 without a goal", () => {
  expect(surviveClockStepTicks(NO_ZONE, 0, 1)).toBe(1);
  expect(surviveClockStepTicks(NO_ZONE, 0, 3)).toBe(3);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS - 1, 1)).toBe(1);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS - 1, 3)).toBe(3);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS, 1)).toBe(2);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS, 3)).toBe(3);
  expect(surviveClockStepTicks({ ...WITH_ZONE, surviveZone: { ...ZONE, clockMultiplier: 4 } }, LIT_STEPS, 3)).toBe(4);
  const training: EncounterConfig = { ...BASE, surviveZone: ZONE };
  expect(surviveClockStepTicks(training, LIT_STEPS, 3)).toBe(1);
  expect(surviveClockStepTicks(BASE, 0, 3)).toBe(1);
});
