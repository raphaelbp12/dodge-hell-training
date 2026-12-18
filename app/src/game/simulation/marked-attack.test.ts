import { expect, test } from "vitest";
import {
  ENCOUNTER_CONFIG,
  encounterConfigOf,
  primaryArchetype,
  validateEncounterConfig,
  type AttackMarks,
  type AttackSpec,
  type EncounterConfig,
  type PhaseSpec,
  type SubPhaseSpec,
} from "../config/encounter";
import { DEFAULT_DEBUG_SETTINGS } from "../config/debug";
import { advanceSimulation, createSimulation, setDebugSettings } from "./simulation";
import { derivedMarkPeriod } from "./marks";
import { cadenced } from "./test-support";
import { IDLE_INPUT as idle, STEP_SECONDS as stepSeconds } from "./test-support";

/** Plan V23 step 97.3: a marked attack fires its marks from the segment's entry. */
const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);
const CADENCE_ATTACK = cadenced(PRIMARY.phases[0].attacks[0]);

function markedAttack(id: string, marks: AttackMarks): AttackSpec {
  const { cadence: _cadence, ...rest } = CADENCE_ATTACK;
  return { ...rest, id, marks };
}

const basePhase: PhaseSpec = {
  ...PRIMARY.phases[0],
  id: "p",
  enterAtHpFraction: 1,
  exitAfterSeconds: null,
  telegraphSeconds: 1,
  invulnerableOnEnterSeconds: 0,
  movement: { kind: "stationary" },
  progression: null,
  subPhases: null,
  spawns: null,
};

function configWith(phase: Partial<PhaseSpec>): EncounterConfig {
  const config = {
    ...ENCOUNTER_CONFIG,
    archetypes: {
      [PRIMARY.id]: { ...PRIMARY, health: undefined, phases: [{ ...basePhase, ...phase }] },
    },
  };
  validateEncounterConfig(config);
  return config;
}

/** The simulation time of every volley the clock at `index` fires within `seconds`. */
function volleyTimes(config: EncounterConfig, seconds: number, index = 0): number[] {
  const state = createSimulation(config, 1);
  const times: number[] = [];
  const steps = Math.round(seconds / stepSeconds);
  const fullHealthHp = state.player.healthHp;
  for (let step = 0; step < steps; step++) {
    const before = state.enemies[0].attackClocks[index]?.volleysFired ?? 0;
    state.player.healthHp = fullHealthHp;
    advanceSimulation(state, stepSeconds, idle);
    const after = state.enemies[0].attackClocks[index]?.volleysFired ?? 0;
    for (let volley = before; volley < after; volley++) times.push(state.elapsedSeconds);
  }
  return times;
}

/** The first step time at or after `seconds`. */
const stepAt = (seconds: number) => Math.ceil(seconds / stepSeconds - 1e-9) * stepSeconds;

test("volleys fire on the step that reaches each marked offset from entry", () => {
  const times = volleyTimes(configWith({ attacks: [markedAttack("m", { bursts: [[1.5], [2.25]] })] }), 4); // the derived cycle (3 s) repeats from 4.5 s
  expect(times).toHaveLength(2);
  expect(times[0]).toBeCloseTo(stepAt(1.5), 9);
  expect(times[1]).toBeCloseTo(stepAt(2.25), 9);
});

test("the derived cycle repeats the marks of a once-only attack (original 5 s window)", () => {
  const times = volleyTimes(configWith({ attacks: [markedAttack("m", { bursts: [[1.5], [2.25]] })] }), 5);
  expect(times).toHaveLength(3);
  expect(times[2]).toBeCloseTo(stepAt(1.5 + 3), 9);
});

test("a mark inside the telegraph fires before the epoch, and a mark at 0 fires at entry", () => {
  const times = volleyTimes(configWith({ attacks: [markedAttack("m", { bursts: [[0, 0.5]] })] }), 0.9); // the derived cycle (1 s) repeats from 1 s
  expect(times).toHaveLength(2);
  // The derived cycle (1 s) repeats both marks: a 1.9 s window sees four volleys.
  expect(volleyTimes(configWith({ attacks: [markedAttack("m", { bursts: [[0, 0.5]] })] }), 1.9)).toHaveLength(4);
  // The first step after entry, exactly as a cadence attack with no delay.
  expect(times[0]).toBeCloseTo(stepSeconds, 9);
  expect(times[1]).toBeLessThan(basePhase.telegraphSeconds);
});

test("two marks inside one step both fire on that step", () => {
  const times = volleyTimes(
    configWith({ attacks: [markedAttack("m", { bursts: [[1, 1 + stepSeconds / 4, 1 + stepSeconds / 4]] })] }),
    2,
  );
  expect(times).toHaveLength(3);
  expect(new Set(times.slice(1)).size).toBe(1);
});

test("a periodic attack repeats every period and starts no cycle after its stop", () => {
  const times = volleyTimes(
    configWith({
      attacks: [markedAttack("m", { bursts: [[1], [1.25]], periodSeconds: 2, stopAfterSeconds: 5.5 })],
    }),
    12,
  );
  // Cycles start at 1, 3 and 5; the cycle at 7 is after the stop.
  expect(times.map((time) => Math.round(time * 100) / 100)).toEqual(
    [1, 1.25, 3, 3.25, 5, 5.25].map((time) => Math.round(stepAt(time) * 100) / 100),
  );
});

test("a sub-phase attack restarts its marks on each sub-phase entry", () => {
  const subPhase = (id: string): SubPhaseSpec => ({
    id,
    durationSeconds: 2,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    attacks: [markedAttack(`${id}-m`, { bursts: [[0.5]] })],
    spawns: null,
  });
  const times = volleyTimes(configWith({ attacks: [], subPhases: [subPhase("a"), subPhase("b")] }), 6.5);
  expect(times.map((time) => Math.round(time * 10) / 10)).toEqual([0.5, 2.5, 4.5, 6.5]);
});

test("a mark on a sub-phase's last frame fires before the sub-phase exits (F100-1)", () => {
  const subPhase = (id: string): SubPhaseSpec => ({
    id,
    durationSeconds: 2,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    attacks: [markedAttack(`${id}-m`, { bursts: [[1], [2]] })],
    spawns: null,
  });
  // The exit rebuilds the clocks, so volleys are counted by the shards they mint.
  const state = createSimulation(configWith({ attacks: [], subPhases: [subPhase("a"), subPhase("b")] }), 1);
  const fullHealthHp = state.player.healthHp;
  const mintedAt: number[] = [];
  while (state.elapsedSeconds < 2.5) {
    const before = state.nextShardId;
    state.player.healthHp = fullHealthHp;
    advanceSimulation(state, stepSeconds, idle);
    if (state.nextShardId > before) mintedAt.push(Math.round(state.elapsedSeconds * 10) / 10);
  }
  expect(mintedAt).toEqual([1, 2]);
});

test("a phase attack keeps counting from the phase's entry across its sub-phases", () => {
  const subPhase = (id: string): SubPhaseSpec => ({
    id,
    durationSeconds: 1,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    attacks: [],
    spawns: null,
  });
  const times = volleyTimes(
    configWith({ attacks: [markedAttack("m", { bursts: [[0.5], [2.5]] })], subPhases: [subPhase("a"), subPhase("b")] }),
    4,
  );
  expect(times.map((time) => Math.round(time * 10) / 10)).toEqual([0.5, 2.5]);
});

test("a phase attack keeps its resolved period when a later sub-phase's attacks would derive a longer one", () => {
  const subPhase = (id: string, attacks: AttackSpec[]): SubPhaseSpec => ({
    id,
    durationSeconds: 2.5,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    attacks,
    spawns: null,
  });
  const config = configWith({
    attacks: [markedAttack("m", { bursts: [[0.5], [1.5]] })],
    subPhases: [subPhase("a", []), subPhase("b", [markedAttack("b-m", { bursts: [[0.5], [9.5]] })])],
  });
  // The phase attack's cycle (2.5 s) was resolved at phase entry; entering "b" must not change it.
  const times = volleyTimes(config, 6, 0).map((time) => Math.round(time * 10) / 10);
  expect(times).toEqual([0.5, 1.5, 3, 4, 5.5]);
});

test("the debug burst sliders do not move a marked volley (Q12)", () => {
  const config = configWith({ attacks: [markedAttack("m", { bursts: [[1], [2]] })] });
  const state = createSimulation(config, 1);
  advanceSimulation(state, 0.5, idle);
  const before = structuredClone(state.enemies[0].attackClocks[0]);
  setDebugSettings(state, { ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  expect(state.enemies[0].attackClocks[0]).toEqual(before);
});

// Covers: a mark due on the step a health threshold ends the phase still fires (a guard reported as a mutation survivor in the owner's diff run, F100-1).
test("a mark due on the step a health threshold ends the phase still fires (F100-1)", () => {
  const config = {
    ...ENCOUNTER_CONFIG,
    archetypes: {
      [PRIMARY.id]: {
        ...PRIMARY,
        health: { maxHealthHp: 100, progression: { kind: "none" as const } },
        phases: [
          { ...basePhase, attacks: [markedAttack("m", { bursts: [[1]] })] },
          { ...basePhase, id: "q", enterAtHpFraction: 0.5, attacks: [] },
        ],
      },
    },
  };
  validateEncounterConfig(config);
  const state = createSimulation(config, 1);
  const fullHealthHp = state.player.healthHp;
  const idBeforeAnyVolley = state.nextShardId;
  const lastStepBeforeMark = Math.round(1 / stepSeconds) - 1;
  for (let step = 0; step < lastStepBeforeMark; step++) {
    state.player.healthHp = fullHealthHp;
    advanceSimulation(state, stepSeconds, idle);
  }
  expect(state.nextShardId).toBe(idBeforeAnyVolley);
  // The next step reaches offset 1 and ends the phase on health in the same step.
  state.enemies[0].healthHp = 50;
  state.player.healthHp = fullHealthHp;
  advanceSimulation(state, stepSeconds, idle);
  expect(state.enemies[0].phaseIndex).toBe(1);
  expect(state.nextShardId).toBeGreaterThan(idBeforeAnyVolley);
});

test("a two-attack segment repeats both attacks together after the derived period, opening volleys included", () => {
  const config = configWith({
    attacks: [
      markedAttack("a", { bursts: [[0.033], [1]] }),
      markedAttack("b", { bursts: [[0.5]] }),
    ],
  });
  // Cycle of "a": 1 + (1 - 0.033) / 1 = 1.967; "b" is single-mark and follows it.
  const period = 1 + (1 - 0.033);
  const expected = (marks: number[]) =>
    [...marks, ...marks.map((mark) => mark + period)].map((time) => Math.round(stepAt(time) * 100) / 100);
  const rounded = (times: number[]) => times.map((time) => Math.round(time * 100) / 100);
  expect(rounded(volleyTimes(config, 3.5, 0))).toEqual(expected([0.033, 1]));
  expect(rounded(volleyTimes(config, 3.5, 1))).toEqual(expected([0.5]));
});

test("an attack with its own period repeats on it, outside the derived period", () => {
  const config = configWith({
    attacks: [
      markedAttack("a", { bursts: [[0.5]], periodSeconds: 1 }),
      markedAttack("b", { bursts: [[0.5], [1]] }),
    ],
  });
  expect(volleyTimes(config, 3.2, 0)).toHaveLength(3);
  // "b" cycles at 1 + 0.5 = 1.5 seconds: marks at 0.5, 1, 2, 2.5.
  expect(volleyTimes(config, 3.2, 1)).toHaveLength(4);
});

test("stopAfterSeconds still stops a derived repeat", () => {
  const config = configWith({
    attacks: [markedAttack("a", { bursts: [[0.5], [1]], stopAfterSeconds: 2.8 })],
  });
  // Cycle 0 at 0.5 and 1, cycle 1 at 2 and 2.5; cycle 2 would start at 3.5, after the stop.
  expect(volleyTimes(config, 6, 0)).toHaveLength(4);
});

test("marks in a segment with no derivable period fire exactly once", () => {
  const config = configWith({ attacks: [markedAttack("a", { bursts: [[0.5]] })] });
  expect(volleyTimes(config, 6, 0)).toHaveLength(1);
});

test("a segment that ends before its first cycle ends repeats nothing", () => {
  const subPhase = (id: string): SubPhaseSpec => ({
    id,
    durationSeconds: 2,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    // Derived cycle 1.5 + 1 = 2.5 s, longer than the 2 s segment.
    attacks: [markedAttack(`${id}-m`, { bursts: [[0.5], [1.5]] })],
    spawns: null,
  });
  const times = volleyTimes(configWith({ attacks: [], subPhases: [subPhase("a"), subPhase("b")] }), 4);
  // Each segment fires its own two marks once; the next entry restarts them, no cycle two.
  expect(times.map((time) => Math.round(time * 10) / 10)).toEqual([0.5, 1.5, 2.5, 3.5]);
});

test("the default derivation of createEnemy and enterPhase agrees with enterSubPhase's explicit one", () => {
  const attacks = [markedAttack("m", { bursts: [[0.5], [1.5]] }), markedAttack("n", { bursts: [[0.25]] })];
  const periodsOf = (config: EncounterConfig) =>
    createSimulation(config, 1).enemies[0].attackClocks.map((clock) => clock.marks?.resolved.periodSeconds);
  const subPhase: SubPhaseSpec = {
    id: "s",
    durationSeconds: 5,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    attacks: [],
    spawns: null,
  };
  // Phase attacks only (default derivation) versus the same attacks through a sub-phase (explicit one).
  expect(periodsOf(configWith({ attacks, subPhases: [subPhase] }))).toEqual(periodsOf(configWith({ attacks })));
  expect(periodsOf(configWith({ attacks }))).toEqual([2.5, 2.5]);
  // The same attacks held by the sub-phase instead of the phase.
  expect(periodsOf(configWith({ attacks: [], subPhases: [{ ...subPhase, attacks }] }))).toEqual([2.5, 2.5]);
});

test("the effective cycle is resolved once at segment entry and stored on each marked clock", () => {
  const config = configWith({
    attacks: [
      markedAttack("a", { bursts: [[0.5], [1]] }),
      markedAttack("b", { bursts: [[0.25]], periodSeconds: 7 }),
      markedAttack("c", { bursts: [[0.1]] }),
    ],
  });
  const state = createSimulation(config, 1);
  const periods = () => state.enemies[0].attackClocks.map((clock) => clock.marks?.resolved.periodSeconds);
  expect(periods()).toEqual([1.5, 7, 1.5]);
  for (let step = 0; step < 10; step++) advanceSimulation(state, stepSeconds, idle);
  expect(periods()).toEqual([1.5, 7, 1.5]);
});

// Plan V30 D-30-10: the Queen's first phase, drained for its whole length, still
// fires near the boundary (the bug was every mark firing once, then silence).
test("a marked attack on the Queen's health-gated first phase keeps firing to its 90% boundary, every cycle like the first", () => {
  const shipped = encounterConfigOf("killer-bee-queen");
  const shippedPhase = primaryArchetype(shipped).phases[0];
  const marked = markedAttack("m", { bursts: [[0.5], [1.0]] });
  const queen = {
    ...shipped,
    archetypes: {
      ...shipped.archetypes,
      [shipped.primaryArchetypeId]: {
        ...primaryArchetype(shipped),
        phases: [{ ...shippedPhase, attacks: [marked] }, ...primaryArchetype(shipped).phases.slice(1)],
      },
    },
  };
  const phase = primaryArchetype(queen).phases[0];
  const period = derivedMarkPeriod(phase.attacks);
  expect(period).toBeDefined();
  const state = createSimulation(queen, 1);
  setDebugSettings(state, { ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  const fullHealthHp = state.player.healthHp;
  const maxHp = state.enemies[0].maxHealthHp as number;
  const nearBoundaryFraction = 0.96;
  const times: number[] = [];
  let nearBoundaryFrom = Infinity;
  // Clocks are rebuilt on sub-phase entry and reset their counters, so count the shards minted.
  while (state.enemies[0].phaseIndex === 0) {
    expect(state.elapsedSeconds).toBeLessThan(120);
    const before = state.nextShardId;
    state.player.healthHp = fullHealthHp;
    // Drain through the weapon (plan V31): stand on the Queen with the zone aimed at her (god mode keeps the player alive there).
    state.player.positionTiles = { ...state.enemies[0].positionTiles };
    advanceSimulation(state, stepSeconds, { ...idle, aimRadians: 0 });
    if (state.enemies[0].phaseIndex !== 0) break;
    for (let n = before; n < state.nextShardId; n++) times.push(state.elapsedSeconds);
    if (
      nearBoundaryFrom === Infinity &&
      (state.enemies[0].healthHp as number) / maxHp <= nearBoundaryFraction
    )
      nearBoundaryFrom = state.elapsedSeconds;
  }
  const boundary = state.elapsedSeconds;
  expect(nearBoundaryFrom).toBeLessThan(boundary);
  expect(times.filter((time) => time > nearBoundaryFrom).length).toBeGreaterThan(0);
  expect(times.filter((time) => time > boundary - (period as number)).length).toBeGreaterThan(0);
  const cycles = Math.floor(boundary / (period as number));
  expect(cycles).toBeGreaterThan(1);
  const perCycle = Array.from(
    { length: cycles },
    (_, k) =>
      times.filter((time) => time > k * (period as number) && time <= (k + 1) * (period as number))
        .length,
  );
  expect(perCycle[0]).toBeGreaterThan(0);
  for (const count of perCycle) expect(count).toBe(perCycle[0]);
});

test("a sub-phase's single-mark attack repeats on the period derived from the phase and sub-phase attacks together", () => {
  const sub = (id: string, attacks: AttackSpec[]): SubPhaseSpec => ({
    id,
    durationSeconds: 1,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    attacks,
    spawns: null,
  });
  const config = configWith({
    attacks: [markedAttack("m", { bursts: [[0.5], [1.5]] })],
    subPhases: [
      sub("a", [markedAttack("n", { bursts: [[0.25]] })]),
      sub("b", [markedAttack("o", { bursts: [[0.25]] })]),
    ],
  });
  const state = createSimulation(config, 1);
  const periods = () => state.enemies[0].attackClocks.map((clock) => clock.marks?.resolved.periodSeconds);
  // Entered with the phase: phase mark pair (period 2.5) and the lone sub-phase mark share it.
  expect(state.enemies[0].subPhaseIndex).toBe(0);
  expect(periods()).toEqual([2.5, 2.5]);
  for (let step = 0; state.enemies[0].subPhaseIndex === 0 && step < 1000; step++)
    advanceSimulation(state, stepSeconds, idle);
  expect(state.enemies[0].subPhaseIndex).toBe(1);
  expect(periods()).toEqual([2.5, 2.5]);
});

// Phase 108 review fix: marks all at 0 s derive no period and must not hang the engine.
test("a segment whose marks are all at 0 s runs and fires once", () => {
  const config = configWith({ attacks: [markedAttack("a", { bursts: [[0, 0]] })] });
  const state = createSimulation(config, 1);
  expect(state.enemies[0].attackClocks[0].marks?.resolved.periodSeconds).toBeUndefined();
  for (let step = 0; step < 120; step++) advanceSimulation(state, stepSeconds, idle);
  expect(state.elapsedSeconds).toBeGreaterThan(1);
});
