import { expect, test } from "vitest";
import encounterData from "../data/encounter.json";
import { validateEncounterData } from "../config/data";
import { ENCOUNTER_CONFIG, ENCOUNTER_CONFIGS, encounterConfigOf, validateEncounterConfig, type EncounterConfig } from "../config/encounter";
import { cloneSimulation } from "../bot/bot";
import { advanceSimulation } from "./simulation";
import { isSurviveZoneLit, surviveClockStepTicks } from "./survive-zone";
import { PALADIN_STATS } from "../config/stats";
import { applyConditions } from "./conditions";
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

test("only Orrery, Kitsune Umi, Switchyard, Dancer Miko, Sage Genji and Drummer Kaguya ship zones, and they are their own carriers'", () => {
  for (const [id, config] of Object.entries(ENCOUNTER_CONFIGS))
    if (id !== "orrery" && id !== "kitsune-umi" && id !== "switchyard" && id !== "dancer-miko" && id !== "sage-genji" && id !== "drummer-kaguya") expect("surviveZone" in config).toBe(false);
  expect(ENCOUNTER_CONFIGS["orrery"].surviveZone).toEqual({
    archetype: "orrery-lamp",
    radiusTiles: 2.5,
    chargeSeconds: 2,
    maxChargeSeconds: 3,
    clockMultiplier: 2,
  });
  expect(ENCOUNTER_CONFIGS["kitsune-umi"].surviveZone).toEqual({
    archetype: "umi-lantern",
    radiusTiles: 2.4,
    chargeSeconds: 3,
    maxChargeSeconds: 4.5,
    clockMultiplier: 2,
  });
  expect(ENCOUNTER_CONFIGS["switchyard"].surviveZone).toEqual({
    archetype: "switchyard-signal",
    radiusTiles: 2.5,
    chargeSeconds: 2,
    maxChargeSeconds: 3,
    clockMultiplier: 2,
    healHpPerSecond: 24,
    curesBleeding: true,
  });
  expect(ENCOUNTER_CONFIGS["dancer-miko"].surviveZone).toEqual({
    archetype: "miko-lantern",
    radiusTiles: 1.75,
    chargeSeconds: 0.016666666666666666,
    maxChargeSeconds: 0.016666666666666666,
    clockMultiplier: 1.6666666666666667,
    outer: { radiusTiles: 3.5, clockMultiplier: 1.1111111111111112 },
    healHpPerSecond: 20,
    sickBlocksHealing: true,
    curesBleeding: true,
  });
  expect(ENCOUNTER_CONFIGS["sage-genji"].surviveZone).toEqual({
    archetype: "genji-lantern",
    radiusTiles: 1.75,
    chargeSeconds: 0.016666666666666666,
    maxChargeSeconds: 0.016666666666666666,
    clockMultiplier: 1.6666666666666667,
    outer: { radiusTiles: 3.5, clockMultiplier: 1.1111111111111112 },
    healHpPerSecond: 20,
    sickBlocksHealing: true,
    curesBleeding: true,
  })
  expect(ENCOUNTER_CONFIGS["drummer-kaguya"].surviveZone).toEqual({
    archetype: "kaguya-lantern",
    radiusTiles: 1.75,
    chargeSeconds: 0.016666666666666666,
    maxChargeSeconds: 0.016666666666666666,
    clockMultiplier: 1.6666666666666667,
    outer: { radiusTiles: 3.5, clockMultiplier: 1.1111111111111112 },
    healHpPerSecond: 20,
    sickBlocksHealing: true,
    curesBleeding: true,
  });
});

test("only Orrery, Kitsune Umi, Leucoryx, Switchyard, Dancer Miko, Sage Genji and Drummer Kaguya carry their own normal-fight survive goals", () => {
  for (const [id, config] of Object.entries(ENCOUNTER_CONFIGS))
    expect(config.surviveSeconds, id).toBe(
      id === "orrery" ? 210 : id === "kitsune-umi" ? 288 : id === "switchyard" ? 240 : id === "leucoryx" ? 60 : id === "dancer-miko" ? 425.6 : id === "sage-genji" ? 425.6 : id === "drummer-kaguya" ? 365.6 : undefined, // the sum of their phases' clocks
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

test("an authored outer ring is read onto the zone with both its fields", () => {
  const outer = { radiusTiles: 3.5, clockMultiplier: 1.5 };
  expect(validateEncounterData(dataWithZone({ ...goodZone, outer })).encounters.loom.surviveZone).toEqual({ ...goodZone, outer });
});

test.each([
  ["radiusTiles", { radiusTiles: 0 }],
  ["chargeSeconds", { chargeSeconds: 0 }],
  ["maxChargeSeconds", { maxChargeSeconds: 1 }],
  ["clockMultiplier", { clockMultiplier: 1 }],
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
  expect(surviveClockStepTicks(NO_ZONE, 0, 1, false)).toBe(1);
  expect(surviveClockStepTicks(NO_ZONE, 0, 3, false)).toBe(3);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS - 1, 1, false)).toBe(1);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS - 1, 3, false)).toBe(3);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS, 1, false)).toBe(2);
  expect(surviveClockStepTicks(WITH_ZONE, LIT_STEPS, 3, false)).toBe(3);
  expect(surviveClockStepTicks({ ...WITH_ZONE, surviveZone: { ...ZONE, clockMultiplier: 4 } }, LIT_STEPS, 3, false)).toBe(4);
  const training: EncounterConfig = { ...BASE, surviveZone: ZONE };
  expect(surviveClockStepTicks(training, LIT_STEPS, 3, false)).toBe(1);
  expect(surviveClockStepTicks(BASE, 0, 3, false)).toBe(1);
});

// Plan V61 DC-V61-9, DC-V61-10: a lit zone heals and cures, with or without a survive goal.
const HEAL_PER_SECOND = 30;
const START_HP = 100;
const SECOND_STEPS = Math.round(1 / STEP);

/** Health after `steps` steps from `START_HP`, with `dxOf` placing the player and `setup` run once at the start. */
function healthAfter(
  config: EncounterConfig,
  dxOf: (step: number) => number,
  steps: number,
  setup: (state: State) => void = () => undefined,
): number {
  const state = startGodMode(config, SEED);
  state.player.healthHp = START_HP;
  setup(state);
  for (let i = 1; i <= steps; i++) stepAt(state, dxOf(i));
  return state.player.healthHp;
}

const zoneWith = (patch: object): EncounterConfig => ({ ...WITH_ZONE, surviveZone: { ...ZONE, ...patch } });
const HEALING = zoneWith({ healHpPerSecond: HEAL_PER_SECOND });

test("a lit zone heals the authored amount over one second on top of natural healing", () => {
  const steps = LIT_STEPS + SECOND_STEPS - 1;
  const gain = healthAfter(HEALING, () => INSIDE, steps) - healthAfter(WITH_ZONE, () => INSIDE, steps);
  expect(gain).toBeCloseTo(HEAL_PER_SECOND, 6);
});

test("the zone heals nothing before it is lit", () => {
  expect(healthAfter(HEALING, () => INSIDE, LIT_STEPS - 1)).toBe(healthAfter(WITH_ZONE, () => INSIDE, LIT_STEPS - 1));
});

test("after the player leaves, the zone keeps healing until its charge falls below chargeSeconds", () => {
  const dxOf = (step: number) => (step <= MAX_STEPS ? INSIDE : OUTSIDE);
  const steps = MAX_STEPS + 100;
  const litSteps = MAX_STEPS - LIT_STEPS + 1 + (MAX_STEPS - LIT_STEPS);
  const gain = healthAfter(HEALING, dxOf, steps) - healthAfter(WITH_ZONE, dxOf, steps);
  expect(gain).toBeCloseTo((HEAL_PER_SECOND * litSteps) / SECOND_STEPS, 6);
});

test("the zone never heals above the maximum", () => {
  const huge = zoneWith({ healHpPerSecond: 1_000_000 });
  expect(healthAfter(huge, () => INSIDE, LIT_STEPS)).toBe(PALADIN_STATS.healthHp);
});

test("the zone heals a Sick player by exactly the authored amount, and natural healing stays stopped", () => {
  const sick = (state: State) => applyConditions(state.player, [{ key: "sick", seconds: 100 }]);
  const steps = LIT_STEPS + SECOND_STEPS - 1;
  expect(healthAfter(WITH_ZONE, () => INSIDE, steps, sick)).toBe(START_HP);
  expect(healthAfter(HEALING, () => INSIDE, steps, sick)).toBeCloseTo(START_HP + HEAL_PER_SECOND, 6);
});

test("sickBlocksHealing stops the zone's healing while Sick, not otherwise, and does not stop curing Bleeding", () => {
  const blocking = zoneWith({ healHpPerSecond: HEAL_PER_SECOND, sickBlocksHealing: true });
  const sick = (state: State) => applyConditions(state.player, [{ key: "sick", seconds: 100 }]);
  const steps = LIT_STEPS + SECOND_STEPS - 1;
  expect(healthAfter(blocking, () => INSIDE, steps, sick)).toBe(START_HP);
  expect(healthAfter(blocking, () => INSIDE, steps) - healthAfter(WITH_ZONE, () => INSIDE, steps)).toBeCloseTo(HEAL_PER_SECOND, 6);
  const state = run(zoneWith({ healHpPerSecond: HEAL_PER_SECOND, sickBlocksHealing: true, curesBleeding: true }), () => INSIDE, LIT_STEPS);
  applyConditions(state.player, [{ key: "bleeding", seconds: 3, tickDamageHp: 10 }]);
  stepAt(state, INSIDE);
  expect(state.player.conditionSeconds.bleeding).toBe(0);
});

test("the zone heals without a survive goal", () => {
  const training = (config: EncounterConfig): EncounterConfig => ({ ...config, surviveSeconds: undefined });
  const steps = LIT_STEPS + SECOND_STEPS - 1;
  const gain = healthAfter(training(HEALING), () => INSIDE, steps) - healthAfter(training(WITH_ZONE), () => INSIDE, steps);
  expect(gain).toBeCloseTo(HEAL_PER_SECOND, 6);
});

test("a lit zone does not bring back a player who died on the same step", () => {
  const state = run(zoneWith({ healHpPerSecond: HEAL_PER_SECOND, curesBleeding: true }), () => INSIDE, LIT_STEPS);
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
  expect(state.player.healthHp).toBe(0);
  expect(state.phase).toBe("ended");
});

const BLEED = { key: "bleeding", seconds: 3, tickDamageHp: 10 } as const;
const CURING = zoneWith({ curesBleeding: true });

test("a lit zone ends Bleeding on that step, and a new Bleeding hit can start again", () => {
  const state = run(CURING, () => INSIDE, LIT_STEPS);
  applyConditions(state.player, [BLEED]);
  stepAt(state, INSIDE);
  expect(state.player.conditionSeconds.bleeding).toBe(0);
  expect(state.player.bleeding).toBeNull();
  applyConditions(state.player, [BLEED]);
  expect(state.player.bleeding).not.toBeNull();
  stepAt(state, INSIDE);
  expect(state.player.bleeding).toBeNull();
});

test("an unlit zone does not cure, so Bleeding keeps ticking", () => {
  const state = run(CURING, () => INSIDE, LIT_STEPS - 2);
  applyConditions(state.player, [BLEED]);
  stepAt(state, INSIDE);
  expect(state.player.conditionSeconds.bleeding).toBeGreaterThan(0);
  expect(state.player.bleeding).not.toBeNull();
});

test("a cured Bleeding does no later tick damage, while a zone without the cure lets it hit", () => {
  const hpAfterBleeding = (config: EncounterConfig): number => {
    const state = startGodMode(config, SEED, false);
    for (let i = 1; i <= LIT_STEPS; i++) stepAt(state, INSIDE);
    state.player.healthHp = START_HP;
    applyConditions(state.player, [BLEED]);
    // Shards would add damage of their own: clear them so only Bleeding is measured.
    for (let i = 1; i <= 2 * SECOND_STEPS; i++) {
      state.shards.length = 0;
      state.player.healthHp = Math.min(state.player.healthHp, START_HP);
      stepAt(state, INSIDE);
    }
    return state.player.healthHp;
  };
  expect(hpAfterBleeding(CURING)).toBeGreaterThan(hpAfterBleeding(WITH_ZONE));
});

test("a zone without the new fields changes nothing, and each field works without the other", () => {
  const steps = LIT_STEPS + SECOND_STEPS - 1;
  const bled = (config: EncounterConfig) => {
    const state = run(config, () => INSIDE, LIT_STEPS);
    applyConditions(state.player, [BLEED]);
    stepAt(state, INSIDE);
    return state.player.bleeding !== null;
  };
  expect(bled(WITH_ZONE)).toBe(true);
  expect(bled(HEALING)).toBe(true);
  expect(bled(CURING)).toBe(false);
  expect(healthAfter(CURING, () => INSIDE, steps)).toBe(healthAfter(WITH_ZONE, () => INSIDE, steps));
});

// Authored data and hand-built configurations: DC-V61-9 validation.
test("an authored zone reads healHpPerSecond and curesBleeding, and leaves absent keys out", () => {
  const read = validateEncounterData(dataWithZone({ ...goodZone, healHpPerSecond: 30, curesBleeding: true }));
  expect(read.encounters.loom.surviveZone).toEqual({ ...goodZone, healHpPerSecond: 30, curesBleeding: true });
  expect(Object.keys(validateEncounterData(dataWithZone(goodZone)).encounters.loom.surviveZone!)).not.toContain(
    "healHpPerSecond",
  );
});

test.each([
  ["healHpPerSecond", { healHpPerSecond: 0 }],
  ["healHpPerSecond", { healHpPerSecond: -5 }],
  ["curesBleeding", { curesBleeding: false }],
  ["sickBlocksHealing", { healHpPerSecond: 20, sickBlocksHealing: false }],
  ["sickBlocksHealing", { sickBlocksHealing: true }],
])("an authored zone with a bad %s is rejected", (field, patch) => {
  expect(() => validateEncounterData(dataWithZone({ ...goodZone, ...patch }))).toThrow(field);
});

// Most shipped configurations do not pass the whole-configuration validator on their own; the default one does.
const defaultZoneWith = (patch: object): EncounterConfig => ({
  ...ENCOUNTER_CONFIG,
  surviveZone: { ...ZONE, archetype: ENCOUNTER_CONFIG.primaryArchetypeId, ...patch },
});

test.each([
  ["healHpPerSecond", { healHpPerSecond: 0 }],
  ["healHpPerSecond", { healHpPerSecond: -5 }],
  ["curesBleeding", { curesBleeding: false }],
  ["sickBlocksHealing", { healHpPerSecond: 20, sickBlocksHealing: false }],
  ["sickBlocksHealing", { sickBlocksHealing: true }],
])("a hand-built zone with a bad %s is rejected", (field, patch) => {
  expect(() => validateEncounterConfig(defaultZoneWith(patch))).toThrow(field);
});

test("a zone that blocks healing while Sick is read and passes", () => {
  const patch = { healHpPerSecond: 20, sickBlocksHealing: true };
  expect(validateEncounterData(dataWithZone({ ...goodZone, ...patch })).encounters.loom.surviveZone).toEqual({ ...goodZone, ...patch });
  expect(() => validateEncounterConfig(defaultZoneWith(patch))).not.toThrow();
});

test("a hand-built zone with valid healing and cure passes", () => {
  expect(() => validateEncounterConfig(defaultZoneWith({ healHpPerSecond: 30, curesBleeding: true }))).not.toThrow();
});

// Gap E17: the lantern's clock, fractions and an outer ring.
const LANTERN_INNER = 5 / 3;
const LANTERN_OUTER = 10 / 9;
const lantern = (seconds: number): EncounterConfig => ({
  ...BASE,
  surviveSeconds: seconds,
  surviveZone: { ...ZONE, radiusTiles: 1.75, chargeSeconds: STEP, maxChargeSeconds: STEP, clockMultiplier: LANTERN_INNER, outer: { radiusTiles: 3.5, clockMultiplier: LANTERN_OUTER }, healHpPerSecond: 24, curesBleeding: true },
});

function stepsToClear(config: EncounterConfig, dx: number): number {
  const state = startGodMode(config, SEED);
  let steps = 0;
  while (state.phase === "playing" && steps < 10_000) {
    stepAt(state, dx);
    steps++;
  }
  return steps;
}

test("60 s at 5/3 ends after exactly 36.0 s, and 54.0 s at 10/9 after exactly 48.6 s", () => {
  expect(stepsToClear(lantern(60), 1)).toBe(2160);
  expect(stepsToClear(lantern(54), 3)).toBe(Math.round(48.6 / STEP));
  expect(stepsToClear(lantern(60), OUTSIDE)).toBe(3600);
});

test("the outer ring runs the clock without charging, and heals and cures Bleeding there", () => {
  const state = startGodMode(lantern(60), SEED);
  state.player.healthHp = START_HP;
  applyConditions(state.player, [BLEED]);
  stepAt(state, 3);
  expect(state.surviveZoneChargeSteps).toBe(0);
  expect(state.surviveZoneInOuter).toBe(true);
  expect(state.surviveClockTicks).toBeCloseTo(LANTERN_OUTER, 12);
  expect(state.player.bleeding).toBeNull();
  expect(state.player.healthHp).toBeGreaterThan(START_HP - 1);
  stepAt(state, OUTSIDE);
  expect(state.surviveZoneInOuter).toBe(false);
});

test("without an outer ring nothing works outside the lit zone", () => {
  const plain = { ...lantern(60), surviveZone: { ...lantern(60).surviveZone!, outer: undefined } };
  const state = startGodMode(plain, SEED);
  stepAt(state, 3);
  expect(state.surviveClockTicks).toBe(1);
  expect(state.surviveZoneInOuter).toBe(false);
});

test("zone multipliers accept fractions and an outer ring is checked against the zone", () => {
  const zone = { ...goodZone, clockMultiplier: 1.5 };
  expect(() => validateEncounterData(dataWithZone(zone))).not.toThrow();
  expect(() => validateEncounterData(dataWithZone({ ...zone, clockMultiplier: 1 }))).toThrow("must be above 1");
  const outer = { radiusTiles: zone.radiusTiles + 1, clockMultiplier: 1.2 };
  expect(() => validateEncounterData(dataWithZone({ ...zone, outer }))).not.toThrow();
  expect(() => validateEncounterData(dataWithZone({ ...zone, outer: { ...outer, radiusTiles: zone.radiusTiles } }))).toThrow("must exceed");
  expect(() => validateEncounterData(dataWithZone({ ...zone, outer: { ...outer, clockMultiplier: 1.5 } }))).toThrow("must be below");
});

test("outside both rings the clock runs at 1 and the outer flag is false, also right after leaving the outer ring", () => {
  const fresh = startGodMode(lantern(60), SEED);
  stepAt(fresh, OUTSIDE);
  expect([fresh.surviveClockTicks, fresh.surviveZoneInOuter, fresh.surviveZoneChargeSteps]).toEqual([1, false, 0]);
  const left = startGodMode(lantern(60), SEED);
  stepAt(left, 3);
  const inOuter = left.surviveClockTicks;
  stepAt(left, OUTSIDE);
  expect(left.surviveClockTicks - inOuter).toBe(1);
  expect(left.surviveZoneInOuter).toBe(false);
  // The zone's own ring is not the outer one: inside it the lit multiplier applies and the outer flag is set too.
  stepAt(left, 1);
  expect(left.surviveZoneInOuter).toBe(true);
});
