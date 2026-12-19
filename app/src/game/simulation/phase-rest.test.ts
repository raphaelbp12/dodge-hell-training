import { expect, test } from "vitest";
import { cloneSimulation } from "../bot/bot";
import { archetypeOf, primaryArchetype, type AttackSpec, type EncounterConfig, type EnemyArchetype, type PhaseSpec } from "../config/encounter";
import { validateEncounterConfig } from "../config/encounter/validate";
import { SWARM_CONFIG } from "../../test/swarm-config";
import type { EnemyState, SimulationInput } from "../models";
import { weaponTouchesEnemy } from "./combat";
import { activeAttacks, isResting } from "./phase-queries";
import { forceNextSubPhase } from "./phases";
import { advanceSimulation, createSimulation, type SimulationState } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP } from "./test-support";

// Gap E19 of docs/exalted-sanctum/engine-gaps.md: `restSeconds`, a pause between two phases that is no phase.

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const HELPER = "helper";

const attack = (id: string): AttackSpec => ({
  id,
  projectileId: PRIMARY.phases[0].attacks[0].projectileId,
  tuningSource: "trainer-authored",
  pattern: { kind: "spread", shots: 1, arcDegrees: 0, emitterRadiusTiles: 0, aim: "fixed", fixedBearingDegrees: 90 },
  cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.25, cooldownAfterLastShotSeconds: 0.25, initialDelaySeconds: 0.25 },
});

/** A phase of two seconds of the survive clock in which the enemy walks slowly west and fires four times a second. */
const phase = (id: string, extra: Partial<PhaseSpec> = {}): PhaseSpec => ({
  ...PRIMARY.phases[0],
  id,
  exitAfterClockSeconds: 2,
  movement: { kind: "move-to-point", target: { x: -10, y: 0 }, speedTilesPerSecond: 0.5 },
  attacks: [attack(id)],
  spawns: null,
  ...extra,
});

const WITH_REST = [phase("a", { restSeconds: 1 }), phase("b"), phase("c")];

function configWith(phases: readonly PhaseSpec[], extra: Partial<EncounterConfig> = {}, boss: Partial<EnemyArchetype> = {}, helper = phases): EncounterConfig {
  const config: EncounterConfig = {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, everySeconds: null, placement: { rule: "arena-center" } },
    archetypes: {
      [PRIMARY.id]: { ...PRIMARY, ...boss, phases },
      [HELPER]: { ...PRIMARY, id: HELPER, phases: helper.map((entry) => ({ ...entry, spawns: null })) },
    },
    ...extra,
  };
  validateEncounterConfig(config);
  return config;
}

function start(config: EncounterConfig, options?: Parameters<typeof createSimulation>[2]): SimulationState {
  const state = createSimulation(config, 5, options);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: 1.5, y: 0 };
  return state;
}

const bossOf = (state: SimulationState): EnemyState => state.enemies.find((enemy) => enemy.archetypeId === PRIMARY.id)!;

/** Steps until `seconds` of elapsed time, calling `each` after every step; returns the times shots were fired at. */
function run(state: SimulationState, seconds: number, each: () => void = () => {}, input: SimulationInput = idle): number[] {
  const times: number[] = [];
  let nextId = state.nextShardId;
  while (state.elapsedSeconds < seconds - STEP / 2 && state.phase === "playing") {
    advanceSimulation(state, STEP, input);
    for (; nextId < state.nextShardId; nextId++) times.push(Math.round(state.elapsedSeconds * 100) / 100);
    each();
  }
  return times;
}

/** What one attack of `phase` fires, for a phase entered at `from` and left at `to`. */
const shotsBetween = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) / 0.25) - 1 }, (_, index) => from + 0.25 * (index + 1));

test("nothing is fired in a rest, and the next phase counts from its real start", () => {
  expect(run(start(configWith([phase("a"), phase("b"), phase("c")])), 4)).toEqual([...shotsBetween(0, 2), ...shotsBetween(2, 4)]);
  const state = start(configWith(WITH_REST));
  const entered: [number, number][] = [];
  const times = run(state, 5.5, () => {
    const boss = bossOf(state);
    if (entered[entered.length - 1]?.[0] !== boss.phaseIndex) entered.push([boss.phaseIndex, state.ticksElapsed]);
  });
  expect(times).toEqual([...shotsBetween(0, 2), ...shotsBetween(3, 5), 5.25, 5.5]);
  // Phase b starts 1 s after a ended and then lasts its full 2 s: the rest is no phase of its own.
  expect(entered).toEqual([[0, 1], [1, 180], [2, 300]]);
  expect(bossOf(state).restUntilTick).toBeUndefined();
});

test("a rest is a whole number of steps, whatever the time it starts at", () => {
  const state = start(configWith([phase("a", { exitAfterClockSeconds: 0.7, restSeconds: 5.2 }), phase("b"), phase("c")]));
  let resting = 0;
  run(state, 7, () => {
    if (isResting(bossOf(state))) resting++;
  });
  expect(resting).toBe(5.2 * 60);
  expect(bossOf(state).phaseIndex).toBe(1);
});

test("the resting enemy stands still while its shots fly on", () => {
  const state = start(configWith(WITH_REST));
  run(state, 2);
  const boss = bossOf(state);
  expect(isResting(boss)).toBe(true);
  expect(activeAttacks(archetypeOf(state.config, PRIMARY.id), boss)).toEqual([]);
  const at = { ...boss.positionTiles };
  expect(at.x).toBeLessThan(-0.9);
  const last = state.shards[state.shards.length - 1];
  const shotAt = { ...last.positionTiles };
  run(state, 2.9);
  expect(boss.positionTiles).toEqual(at);
  expect(state.shards).toContain(last);
  expect(last.positionTiles.y).toBeGreaterThan(shotAt.y + 1);
  run(state, 3.5);
  expect(boss.positionTiles.x).toBeLessThan(at.x - 0.2);
});

test("in a rest the enemy cannot be struck, the phase's conditions are off and the clock stands still", () => {
  const strike = { strikeClockMultiplier: 3, playerConditions: ["sick"] } as const;
  const zone = { archetype: PRIMARY.id, radiusTiles: 20, chargeSeconds: 0.5, maxChargeSeconds: 1.5, clockMultiplier: 2, healHpPerSecond: 10 };
  const config = configWith(
    [phase("a", { ...strike, exitAfterClockSeconds: 3, restSeconds: 1 }), phase("b", { ...strike, exitAfterClockSeconds: 3 }), phase("c")],
    { surviveSeconds: 60, surviveZone: zone },
  );
  const state = start(config);
  const aim = { ...idle, aimRadians: Math.PI };
  const rest: { clock: number; charge: number; strike: number }[] = [];
  run(state, 1.9, () => {
    const boss = bossOf(state);
    const resting = isResting(boss);
    expect(weaponTouchesEnemy(state, boss, Math.PI)).toBe(!resting);
    expect(state.player.phaseConditions).toEqual(resting ? [] : ["sick"]);
    if (resting) rest.push({ clock: state.surviveClockTicks, charge: state.surviveZoneChargeSteps, strike: state.strikeClockMultiplier });
  }, aim);
  // 3 s of clock at three times the speed take 1 s; the step that ends the phase still belongs to it.
  expect(rest[0]).toEqual({ clock: 180, charge: 60, strike: 3 });
  // Steps 60 to 114, both included.
  expect(rest).toHaveLength(55);
  for (const step of rest.slice(1)) expect(step).toEqual({ clock: 180, charge: 0, strike: 1 });
  run(state, 2.1, () => {}, aim);
  expect(bossOf(state).phaseIndex).toBe(1);
  expect(state.surviveClockTicks).toBe(180 + 6 * 3);
});

test("surviveSeconds stays the sum of the phases: the fight lasts longer by its rests", () => {
  const state = start(configWith([phase("a", { restSeconds: 1 }), phase("b", { restSeconds: 0.5 }), phase("c")], { surviveSeconds: 6 }));
  run(state, 20);
  expect(state.phase).toBe("cleared");
  expect(state.ticksElapsed).toBe(7.5 * 60);
});

test("marks due at the phase's end are fired, and a minion that leaves with the phase stays through the rest", () => {
  const spawn = (despawnOnExit: boolean) => ({ archetypeId: HELPER, count: 1, despawnOnExit, startPhaseIndex: 0, placement: { kind: "arena-ring" as const, ringRadiusFraction: 0.5 } });
  const marked = { ...attack("end"), cadence: undefined, marks: { bursts: [[2]] } };
  const config = configWith(
    [phase("a", { restSeconds: 1, attacks: [marked], spawns: [spawn(true), spawn(false)] }), phase("b", { attacks: [] }), phase("c")],
    {}, {}, [phase("idle", { exitAfterClockSeconds: undefined, attacks: [] })],
  );
  const state = start(config);
  expect(run(state, 1.9)).toEqual([]);
  expect(state.enemies).toHaveLength(3);
  expect(run(state, 2.5)).toEqual([2]);
  expect(state.enemies).toHaveLength(3);
  run(state, 4);
  expect(state.enemies).toHaveLength(2);
});

/** A boss whose phase a rests 1 s and spawns one helper that fires and walks; phase b spawns another. Only one helper may live. */
const keptConfig = (restSeconds?: number) => {
  const spawn = { archetypeId: HELPER, count: 1, despawnOnExit: true, startPhaseIndex: 0, placement: { kind: "arena-ring" as const, ringRadiusFraction: 0.5 } };
  const helper = [phase("h", { exitAfterClockSeconds: undefined })];
  return configWith(
    [phase("a", { restSeconds, spawns: [spawn] }), phase("b", { spawns: [spawn] }), phase("c")],
    { maxConcurrentMinions: 1 }, {}, helper,
  );
};
const helperOf = (state: SimulationState) => state.enemies.find((enemy) => enemy.archetypeId === HELPER);

test("a minion that leaves with the phase stays drawn, idle and untouchable through the rest, and goes when it ends", () => {
  const state = start(keptConfig(1));
  run(state, 1.9);
  const helper = helperOf(state)!;
  expect(isResting(helper)).toBe(false);
  expect(state.shards.length).toBeGreaterThan(0);
  run(state, 2);
  expect(helperOf(state)).toBe(helper);
  expect(isResting(helper)).toBe(true);
  expect(activeAttacks(archetypeOf(state.config, HELPER), helper)).toEqual([]);
  const at = { ...helper.positionTiles };
  const shotsAt = state.nextShardId;
  const hpAt = helper.healthHp;
  const seen = new Set<number>();
  run(state, 2.95, () => {
    const live = helperOf(state);
    if (!live) return;
    seen.add(live.id);
    expect(weaponTouchesEnemy(state, live, Math.PI)).toBe(false);
  }, { ...idle, aimRadians: Math.PI });
  expect(helper.positionTiles).toEqual(at);
  expect(helper.healthHp).toBe(hpAt);
  expect(state.nextShardId).toBe(shotsAt);
  expect(seen).toEqual(new Set([helper.id]));
  // Rest over at 3 s: the old helper goes, the next phase's own helper stands in its place, within a cap of one.
  run(state, 3.1);
  const next = helperOf(state)!;
  expect(next.id).not.toBe(helper.id);
  expect(state.enemies.filter((enemy) => enemy.archetypeId === HELPER)).toHaveLength(1);
  expect(isResting(next)).toBe(false);
  expect(bossOf(state).phaseIndex).toBe(1);
});

test("without restSeconds a phase's minion leaves with the phase, as before", () => {
  const state = start(keptConfig());
  run(state, 1.9);
  const helper = helperOf(state)!;
  run(state, 2.1);
  expect(state.enemies).not.toContain(helper);
  expect(helperOf(state)).toBeDefined();
});

test("a copy made while a minion rests goes on exactly like the original", () => {
  const state = start(keptConfig(1));
  run(state, 2.5);
  const copies = [cloneSimulation(state), structuredClone(state)];
  run(state, 5);
  for (const copy of copies) {
    run(copy, 5);
    expect(copy).toEqual(state);
  }
});

test("sub-phases do not turn in a rest, by time or by the debug action", () => {
  const subPhase = (id: string) => ({ id, durationSeconds: 0.3, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, movement: null, spawns: null, attacks: [attack(id)] });
  const state = start(configWith([phase("a", { restSeconds: 1, subPhases: [subPhase("one"), subPhase("two")] }), phase("b"), phase("c")]));
  run(state, 2);
  const boss = bossOf(state);
  const at = boss.subPhaseIndex;
  run(state, 2.9, () => expect(boss.subPhaseIndex).toBe(at));
  forceNextSubPhase(state, boss, archetypeOf(state.config, PRIMARY.id));
  expect(boss.subPhaseIndex).toBe(at);
  expect(boss.attackClocks).toEqual([]);
});

test("a helper with the same phases and rests stays in step with the boss, and its own rest does not hold the clock", () => {
  const spawns = [{ archetypeId: HELPER, count: 1, despawnOnExit: false, startPhaseIndex: 0, placement: { kind: "arena-ring" as const, ringRadiusFraction: 0.5 } }];
  const phases = [phase("a", { restSeconds: 0.7, spawns }), phase("b", { restSeconds: 0.4 }), phase("c")];
  const state = start(configWith(phases));
  let rested = 0;
  run(state, 6, () => {
    const [boss, helper] = state.enemies;
    expect([helper.phaseIndex, helper.restUntilTick]).toEqual([boss.phaseIndex, boss.restUntilTick]);
    if (isResting(helper)) rested++;
  });
  expect(rested).toBe(66);
  const alone = start(configWith([phase("a", { exitAfterClockSeconds: 5, spawns }), phase("b"), phase("c")], {}, {}, phases));
  run(alone, 3);
  expect(alone.surviveClockTicks).toBe(180);
});

test("a drill starts at its phase, rests only between two phases, and a one-shot ends without a rest", () => {
  const phases = [phase("a", { restSeconds: 1 }), phase("b", { restSeconds: 1 }), phase("c")];
  const drill = (phaseIndices: number[], loop: boolean) => start(configWith(phases), { drill: { phaseIndices, loop } });
  expect(run(drill([1], false), 9)).toEqual(shotsBetween(0, 2));
  const once = drill([0, 1], false);
  expect(run(once, 9)).toEqual([...shotsBetween(0, 2), ...shotsBetween(3, 5)]);
  expect([once.phase, once.ticksElapsed]).toEqual(["cleared", 300]);
  expect(run(drill([1], true), 5)).toEqual([...shotsBetween(0, 2), ...shotsBetween(3, 5)]);
});

test("a phase that ends by health rests too, also when a looping drill took the last health", () => {
  const health = { maxHealthHp: 100, progression: { kind: "none" as const } };
  const byHealth = { exitAfterClockSeconds: undefined };
  const phases = [phase("a", { ...byHealth, restSeconds: 1 }), phase("b", { ...byHealth, enterAtHpFraction: 0.5 })];
  const config = configWith(phases, {}, { health });
  const state = start(config);
  bossOf(state).healthHp = 50;
  run(state, 0.5);
  expect([bossOf(state).phaseIndex, isResting(bossOf(state))]).toEqual([0, true]);
  run(state, 1.1);
  expect([bossOf(state).phaseIndex, isResting(bossOf(state))]).toEqual([1, false]);

  const loop = start(config, { drill: { phaseIndices: [0], loop: true } });
  bossOf(loop).healthHp = 0.001;
  const aim = { ...idle, aimRadians: Math.PI };
  advanceSimulation(loop, STEP, aim);
  expect([loop.phase, bossOf(loop).healthHp, isResting(bossOf(loop))]).toEqual(["playing", 0, true]);
  run(loop, 0.9, () => {}, aim);
  expect(loop.phase).toBe("playing");
  run(loop, 1.2, () => {});
  expect([loop.phase, bossOf(loop).healthHp, isResting(bossOf(loop))]).toEqual(["playing", 100, false]);
});

test("touching a resting enemy does nothing", () => {
  const state = start(configWith(WITH_REST, {}, { contactDamageHp: 10, contactCooldownSeconds: 0 }));
  state.debugSettings = { ...state.debugSettings, godMode: false };
  const hits: boolean[] = [];
  run(state, 3.2, () => {
    const boss = bossOf(state);
    const before = state.hitsTaken;
    state.player.positionTiles = { ...boss.positionTiles };
    state.player.healthHp = 700;
    state.shards = [];
    const wasResting = isResting(boss);
    advanceSimulation(state, STEP, idle);
    if (wasResting === isResting(boss)) hits.push(state.hitsTaken > before === !wasResting);
  });
  expect(hits.length).toBeGreaterThan(80);
  expect(hits.every(Boolean)).toBe(true);
});

test("a copy made in a rest goes on exactly like the original", () => {
  const state = start(configWith(WITH_REST));
  run(state, 2.5);
  const copies = [cloneSimulation(state), structuredClone(state)];
  run(state, 5);
  for (const copy of copies) {
    run(copy, 5);
    expect(copy).toEqual(state);
  }
});

test("a rest needs a positive length and a phase after it", () => {
  for (const restSeconds of [0, -1, Number.NaN])
    expect(() => configWith([phase("a", { restSeconds }), phase("b")])).toThrow("restSeconds");
  expect(() => configWith([phase("a"), phase("b", { restSeconds: 1 })])).toThrow("restSeconds must be absent on the last phase");
});

/** Runs a boss whose first phase rests after 2 s of the clock, with one helper of `helperPhase`; reads the helper at the first step the boss rests, and its rest end just before it. */
function helperAtBossRest(helperPhase: PhaseSpec, despawnOnExit = false) {
  const spawns = [{ archetypeId: HELPER, count: 1, despawnOnExit, startPhaseIndex: 0, placement: { kind: "arena-ring" as const, ringRadiusFraction: 0.5 } }];
  const state = start(configWith([phase("a", { restSeconds: 1, spawns }), phase("b"), phase("c")], {}, {}, [helperPhase, phase("i"), phase("j")]));
  let before: number | undefined;
  let atRest: { helperResting: boolean; helperUntil: number | undefined; bossUntil: number | undefined } | undefined;
  run(state, 4, () => {
    const helper = helperOf(state)!;
    if (atRest !== undefined) return;
    if (!isResting(bossOf(state))) before = isResting(helper) ? helper.restUntilTick : undefined;
    else atRest = { helperResting: isResting(helper), helperUntil: helper.restUntilTick, bossUntil: bossOf(state).restUntilTick };
  });
  return { before, atRest: atRest! };
}
const stepOf = (seconds: number) => Math.round(seconds / STEP);

const { exitAfterClockSeconds: _clock, ...timedHelper } = phase("h", { exitAfterSeconds: 50, restSeconds: 3 });

test("a helper rests with the primary only if it does not rest already and its phase ends on the clock and has a rest", () => {
  // The control: a clock exit and a rest of 3 s; it rests for those 3 s from the step the boss's rest begins.
  const control = helperAtBossRest(phase("h", { exitAfterClockSeconds: 5, restSeconds: 3 })).atRest;
  expect(control.helperResting).toBe(true);
  expect(control.helperUntil).toBe(control.bossUntil! - stepOf(1) + stepOf(3));
  // No restSeconds on its phase: it goes on.
  expect(helperAtBossRest(phase("h", { exitAfterClockSeconds: 5 })).atRest.helperResting).toBe(false);
  // No clock exit on its phase: it goes on, whatever its rest.
  expect(helperAtBossRest(timedHelper).atRest.helperResting).toBe(false);
});

test("a helper that already rests keeps its own rest when the primary's begins", () => {
  // Its phase ends at 1 s of the clock and rests for 5 s; the boss's rest of 1 s begins at 2 s.
  const { before, atRest } = helperAtBossRest(phase("h", { exitAfterClockSeconds: 1, restSeconds: 5 }));
  expect(before).toBeDefined();
  expect(atRest.helperUntil).toBe(before);
});

test("a helper that leaves with the phase and already rests keeps its own rest when the primary's begins", () => {
  const { before, atRest } = helperAtBossRest(phase("h", { exitAfterClockSeconds: 1, restSeconds: 5 }), true);
  expect(before).toBeDefined();
  expect(atRest.helperUntil).toBe(before);
});
