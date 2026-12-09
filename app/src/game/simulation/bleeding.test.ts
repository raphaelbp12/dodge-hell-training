import { expect, test } from "vitest";
import { ENCOUNTER_CONFIG, type EncounterConfig } from "../config/encounter";
import { calculateDamageHp, PALADIN_DERIVED_STATS, PALADIN_STATS } from "../config/stats";
import { applyAcceptedHit } from "./combat";
import {
  applyConditions,
  CONDITION_DESCRIPTIONS,
  CONDITION_LABELS,
  hasCondition,
  tickConditions,
  visibleConditions,
  type ConditionApplication,
} from "./conditions";
import { advanceSimulation, createSimulation } from "./simulation";

const idle = { north: false, south: false, east: false, west: false } as const;
const stepSeconds = ENCOUNTER_CONFIG.simulation.fixedStepSeconds;
const TICK_RAW = (20 * 775) / 900;
const BLEED: ConditionApplication = { key: "bleeding", seconds: 3, tickDamageHp: TICK_RAW };
// The Paladin's total defence is 32, so 17.22 falls back to the 10% floor and rounds up to 2.
const TICK_HP = 2;

// Every enemy is suppressed so only the condition rules are observed.
const QUIET: EncounterConfig = {
  ...ENCOUNTER_CONFIG,
  spawns: { ...ENCOUNTER_CONFIG.spawns, maxConcurrent: 0 },
};
const SICK_QUIET: EncounterConfig = { ...QUIET, permanentConditions: ["sick"] };

/** Advances n fixed updates; returns the HP lost during each, 1-indexed by update. */
function run(state: ReturnType<typeof createSimulation>, updates: number): number[] {
  const losses: number[] = [0];
  for (let update = 1; update <= updates; update++) {
    const before = state.player.healthHp;
    advanceSimulation(state, stepSeconds, idle);
    losses.push(before - state.player.healthHp);
  }
  return losses;
}

function ticksAt(losses: readonly number[]): number[] {
  return losses.flatMap((loss, update) => (loss > 0 ? [update] : []));
}

test("the unrefreshed lifecycle ticks at exactly updates 59, 119 and 179 and expires at 180", () => {
  expect(calculateDamageHp(TICK_RAW, PALADIN_STATS.defense)).toBe(TICK_HP);
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [BLEED]);
  const losses = run(state, 400);
  expect(ticksAt(losses)).toEqual([59, 119, 179]);
  expect(losses[59]).toBe(TICK_HP);
  expect(losses[119]).toBe(TICK_HP);
  expect(losses[179]).toBe(TICK_HP);
  expect(state.player.healthHp).toBe(PALADIN_STATS.healthHp - 3 * TICK_HP);
  expect(hasCondition(state.player, "bleeding")).toBe(false);
  expect(state.player.bleeding).toBeNull();
});

test("there is no immediate tick and the effect is still active at update 179, gone at 180", () => {
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [BLEED]);
  expect(state.player.healthHp).toBe(PALADIN_STATS.healthHp);
  run(state, 58);
  expect(state.player.healthHp).toBe(PALADIN_STATS.healthHp);
  run(state, 121);
  expect(hasCondition(state.player, "bleeding")).toBe(true);
  expect(state.player.bleeding?.updatesProcessed).toBe(179);
  run(state, 1);
  expect(hasCondition(state.player, "bleeding")).toBe(false);
});

test("a hit applies its direct damage before the bleeding it carries, with no same-step tick", () => {
  const state = createSimulation(SICK_QUIET, 1);
  const hits: Parameters<typeof applyAcceptedHit>[5] = [];
  applyAcceptedHit(state, 7, 100, false, [BLEED], hits);
  const direct = calculateDamageHp(100, PALADIN_STATS.defense);
  expect(hits).toEqual([expect.objectContaining({ shardId: 7, damageHp: direct })]);
  expect(state.player.healthHp).toBe(PALADIN_STATS.healthHp - direct);
  expect(state.hitsTaken).toBe(1);
  expect(state.player.bleeding).toEqual({ updatesProcessed: 0, tickDamageHp: TICK_RAW });
  expect(state.player.conditionSeconds.bleeding).toBe(3);
});

test("ticks never count as hits taken or produce accepted-hit records", () => {
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [BLEED]);
  let records = 0;
  for (let update = 0; update < 200; update++)
    records += advanceSimulation(state, stepSeconds, idle).acceptedHits.length;
  expect(records).toBe(0);
  expect(state.hitsTaken).toBe(0);
  expect(state.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

test("reapplying while active resets only the duration: no stack, no phase reset, no new damage", () => {
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [BLEED]);
  const losses = run(state, 100);
  expect(ticksAt(losses)).toEqual([59]);
  applyConditions(state.player, [{ key: "bleeding", seconds: 3, tickDamageHp: 999 }]);
  expect(state.player.conditionSeconds.bleeding).toBe(3);
  expect(state.player.bleeding).toEqual({ updatesProcessed: 100, tickDamageHp: TICK_RAW });
  const after = run(state, 300);
  // Refreshed at 100: ticks continue at 119, 179, 239, then it expires at 280, before 299.
  expect(ticksAt(after).map((update) => update + 100)).toEqual([119, 179, 239]);
  expect(after.filter((loss) => loss > 0)).toEqual([TICK_HP, TICK_HP, TICK_HP]);
  expect(hasCondition(state.player, "bleeding")).toBe(false);
});

test("a refresh at update 100 expires 180 updates later, not at absolute update 180", () => {
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [BLEED]);
  run(state, 100);
  applyConditions(state.player, [BLEED]);
  run(state, 179);
  expect(hasCondition(state.player, "bleeding")).toBe(true);
  expect(state.player.bleeding?.updatesProcessed).toBe(279);
  run(state, 1);
  expect(hasCondition(state.player, "bleeding")).toBe(false);
});

test("a refresh on an update that is not a tick boundary keeps the phase: first later tick at 239", () => {
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [BLEED]);
  run(state, 170);
  applyConditions(state.player, [BLEED]);
  // Remaining restarts at 170 -> expires at 350; ticks 179, 239, 299, 359 is too late.
  const losses = run(state, 400);
  expect(ticksAt(losses).map((update) => update + 170)).toEqual([179, 239, 299]);
});

test("after expiry a new application starts fresh at update zero", () => {
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [BLEED]);
  run(state, 190);
  expect(state.player.bleeding).toBeNull();
  const other = { key: "bleeding", seconds: 3, tickDamageHp: 40 } as const;
  applyConditions(state.player, [other]);
  expect(state.player.bleeding).toEqual({ updatesProcessed: 0, tickDamageHp: 40 });
  const losses = run(state, 60);
  expect(ticksAt(losses)).toEqual([59]);
  expect(losses[59]).toBe(calculateDamageHp(40, PALADIN_STATS.defense));
});

test("bleeding duration is canonical: expired seconds with leftover state are not active", () => {
  const { player } = createSimulation(QUIET, 1);
  applyConditions(player, [BLEED]);
  expect(hasCondition(player, "bleeding")).toBe(true);
  expect(Object.keys(player.bleeding ?? {}).sort()).toEqual(["tickDamageHp", "updatesProcessed"]);
  player.conditionSeconds.bleeding = 0;
  expect(player.bleeding).not.toBeNull();
  expect(hasCondition(player, "bleeding")).toBe(false);
  expect(visibleConditions(player)).toEqual([]);
  player.conditionSeconds.bleeding = 3;
  expect(hasCondition(player, "bleeding")).toBe(true);
  expect(visibleConditions(player)).toEqual([
    { key: "bleeding", remainingSeconds: 3, inert: false },
  ]);
});

test("tickConditions reports the tick damage only on the boundary update", () => {
  const { player } = createSimulation(SICK_QUIET, 1);
  applyConditions(player, [BLEED]);
  const results = Array.from({ length: 60 }, () => tickConditions(player, stepSeconds));
  expect(results.slice(0, 58).every((result) => result === null)).toBe(true);
  expect(results[58]).toBe(TICK_RAW);
  expect(results[59]).toBeNull();
});

test("ticks use the current defence, Exposed and Cursed", () => {
  const damageFor = (conditions: ConditionApplication[]) => {
    const state = createSimulation(SICK_QUIET, 1);
    applyConditions(state.player, [BLEED, ...conditions]);
    return run(state, 59)[59];
  };
  expect(damageFor([])).toBe(2);
  expect(damageFor([{ key: "armorBroken", seconds: 5 }])).toBe(18);
  expect(damageFor([{ key: "exposed", seconds: 5 }])).toBe(6);
  expect(damageFor([{ key: "cursed", seconds: 5 }])).toBe(3);
  expect(damageFor([{ key: "armorBroken", seconds: 5 }, { key: "cursed", seconds: 5 }])).toBe(22);
});

test("a tick large enough to matter starts the in-combat regeneration timer", () => {
  const heavy = { ...BLEED, tickDamageHp: 60 };
  const state = createSimulation(SICK_QUIET, 1);
  applyConditions(state.player, [heavy, { key: "armorBroken", seconds: 5 }]);
  run(state, 58);
  expect(state.player.combatRemainingSeconds).toBe(0);
  run(state, 1);
  // 60 HP is above the combat trigger for the Paladin's defence.
  expect(state.player.combatRemainingSeconds).toBeGreaterThan(0);
  const quiet = createSimulation(SICK_QUIET, 1);
  applyConditions(quiet.player, [BLEED]);
  run(quiet, 59);
  expect(quiet.player.combatRemainingSeconds).toBe(0);
});

test("without Sick, regeneration continues around ticks and the tick still lands", () => {
  const state = createSimulation(QUIET, 1);
  applyConditions(state.player, [BLEED]);
  state.player.healthHp = 500;
  const losses = run(state, 59);
  expect(losses.slice(1, 59).every((loss) => loss < 0)).toBe(true);
  const regenerated = 59 * PALADIN_DERIVED_STATS.regenerationHpPerSecond * stepSeconds;
  expect(state.player.healthHp).toBeCloseTo(500 - TICK_HP + regenerated, 6);
});

test("a lethal tick ends the run at the death step and no later tick fires", () => {
  const state = createSimulation(SICK_QUIET, 1);
  state.player.healthHp = 3;
  applyConditions(state.player, [BLEED]);
  let steps = 0;
  for (; steps < 400 && state.phase === "playing"; steps++)
    advanceSimulation(state, stepSeconds, idle);
  expect(state.phase).toBe("ended");
  expect(steps).toBe(119);
  expect(state.player.healthHp).toBe(0);
  const frozen = structuredClone(state.player);
  advanceSimulation(state, stepSeconds, idle);
  expect(state.player).toEqual(frozen);
  expect(state.hitsTaken).toBe(0);
});

test("god mode takes no bleeding damage", () => {
  const state = createSimulation(SICK_QUIET, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  applyConditions(state.player, [BLEED]);
  run(state, 200);
  expect(state.player.healthHp).toBe(PALADIN_STATS.healthHp);
});

test("uneven frame lengths leave the same state as steady stepping at every frame boundary", () => {
  const uneven = createSimulation(SICK_QUIET, 1);
  applyConditions(uneven.player, [BLEED]);
  // Frames of fractional length (the step cap is 8) carry remainders, so frame
  // ends land before, on and after the tick updates 59 and 119.
  const frameUpdates = [7.4, 0.9, 6.6, 1.1, 7.7, 2.3, 5.9, 0.6];
  let total = 0;
  for (let frame = 0; total < 125; frame++) {
    const updates = frameUpdates[frame % frameUpdates.length];
    total += advanceSimulation(uneven, updates * stepSeconds, idle).stepsExecuted;
    const steady = createSimulation(SICK_QUIET, 1);
    applyConditions(steady.player, [BLEED]);
    run(steady, total);
    expect(uneven.player.healthHp).toBe(steady.player.healthHp);
    expect(uneven.player.bleeding).toEqual(steady.player.bleeding);
    expect(uneven.player.conditionSeconds.bleeding).toBe(steady.player.conditionSeconds.bleeding);
  }
  expect(total).toBeGreaterThanOrEqual(125);
  expect(uneven.player.healthHp).toBe(PALADIN_STATS.healthHp - 2 * TICK_HP);
});

test("existing timed conditions tick exactly as before, and bleeding is labelled and described", () => {
  const { player } = createSimulation(SICK_QUIET, 1);
  applyConditions(player, [{ key: "slowed", seconds: 0.05 }]);
  expect(tickConditions(player, 0.02)).toBeNull();
  expect(player.conditionSeconds.slowed).toBeCloseTo(0.03, 12);
  tickConditions(player, 0.03);
  expect(player.conditionSeconds.slowed).toBe(0);
  expect(CONDITION_LABELS.bleeding).toBe("Bleeding");
  expect(CONDITION_DESCRIPTIONS.bleeding).toBe(
    "Deals its authored damage once per 60 effect updates; does not stack.",
  );
});

