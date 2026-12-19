import { expect, test } from "vitest";
import { DEFAULT_ENCOUNTER_ID, ENCOUNTER_CONFIGS, primaryArchetype, type EncounterConfig, type PhaseSpec } from "../config/encounter";
import { validateEncounterConfig } from "../config/encounter/validate";
import { SWARM_CONFIG } from "../../test/swarm-config";
import type { SimulationInput } from "../models";
import {
  advanceSimulation,
  createSimulation,
  type SimulationState,
} from "../simulation/simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as tick } from "../simulation/test-support";
import {
  CHECKPOINT_INTERVAL_SECONDS,
  PLAYBACK_SPEEDS,
  ReplayPlayback,
  type ReplayMark,
} from "./playback";
import { ReplayPlayer, ReplayRecorder, type ReplayFile } from "./replay";

const seed = 20261026;
const config = ENCOUNTER_CONFIGS[DEFAULT_ENCOUNTER_ID];
const CHECKPOINT_STEPS = Math.round(CHECKPOINT_INTERVAL_SECONDS / tick);
const east: SimulationInput = { ...idle, east: true, aimRadians: 1 };
const west: SimulationInput = { ...idle, west: true, aimRadians: 2 };

const scripted = (step: number): SimulationInput =>
  Math.floor(step / 90) % 2 === 0 ? east : west;

/** Plays a script live (one exact step at a time) and records it as a file, like a session does. */
function record(maxSteps: number, script = scripted): ReplayFile {
  const state = createSimulation(config, seed);
  const recorder = new ReplayRecorder();
  while (state.ticksElapsed < maxSteps && state.phase === "playing") {
    const input = script(state.ticksElapsed);
    recorder.observe(state.ticksElapsed, input);
    state.accumulatorSeconds = 0;
    advanceSimulation(state, tick, input);
  }
  return {
    formatVersion: 1,
    rulesVersion: state.rulesVersion,
    encounterId: DEFAULT_ENCOUNTER_ID,
    seed,
    fixedStepSeconds: tick,
    durationSteps: state.ticksElapsed,
    hitsTaken: state.hitsTaken,
    inputs: recorder.inputs.slice(),
  };
}

function straightRun(file: ReplayFile, steps: number): SimulationState {
  const state = createSimulation(config, file.seed);
  const player = new ReplayPlayer(file);
  while (state.ticksElapsed < steps && state.phase === "playing") {
    state.accumulatorSeconds = 0;
    advanceSimulation(state, tick, player.inputAt(state.ticksElapsed));
  }
  return state;
}

function fullyScanned(file: ReplayFile): ReplayPlayback {
  const playback = new ReplayPlayback(file);
  playback.scan(() => true);
  return playback;
}

// Crosses two checkpoints while the player is still alive; IDLE_DEATH runs to the end.
const LONG = record(CHECKPOINT_STEPS * 2 + 3);
const IDLE_DEATH = record(60 * 600, () => idle);

test("the scenario crosses checkpoints and contains hits", () => {
  expect(LONG.durationSteps).toBeGreaterThan(CHECKPOINT_STEPS * 2);
  expect(IDLE_DEATH.hitsTaken).toBeGreaterThan(0);
});

test("scan slices give the same marks as one uninterrupted scan, and slices that stop at once change nothing", () => {
  const whole = fullyScanned(IDLE_DEATH).view();
  const sliced = new ReplayPlayback(IDLE_DEATH);
  sliced.scan(() => false);
  expect(sliced.view().scannedSteps).toBe(0);
  let budget = 0;
  const everySeventh = () => budget++ % 7 !== 0;
  while (sliced.view().verified === null) sliced.scan(everySeventh);
  expect(sliced.view().marks).toEqual(whole.marks);
  expect(sliced.view().scannedSteps).toBe(whole.scannedSteps);
});

test("marks match a straight run's hits and phase changes, sorted by step", () => {
  const { marks } = fullyScanned(IDLE_DEATH).view();
  const state = createSimulation(config, seed);
  const player = new ReplayPlayer(IDLE_DEATH);
  const expected: ReplayMark[] = [];
  const primary = () =>
    state.enemies.find((enemy) => enemy.archetypeId === config.primaryArchetypeId)
      ?.phaseIndex;
  let phaseIndex = primary();
  while (state.phase === "playing") {
    const step = state.ticksElapsed;
    state.accumulatorSeconds = 0;
    const result = advanceSimulation(state, tick, player.inputAt(step));
    for (const hit of result.acceptedHits)
      expected.push({ kind: "hit", step, damageHp: hit.damageHp });
    if (primary() !== phaseIndex) {
      phaseIndex = primary();
      expected.push({ kind: "phase", step, phaseIndex: phaseIndex! });
    }
  }
  expect(marks).toEqual(expected);
  expect(marks.filter((mark) => mark.kind === "hit")).toHaveLength(
    IDLE_DEATH.hitsTaken,
  );
  expect(marks.map((mark) => mark.step)).toEqual(
    [...marks.map((mark) => mark.step)].sort((a, b) => a - b),
  );
});

test("marks keep their array identity until one is added", () => {
  const playback = new ReplayPlayback(IDLE_DEATH);
  const first = playback.view().marks;
  expect(playback.view().marks).toBe(first);
  playback.scan(() => false);
  expect(playback.view().marks).toBe(first);
  playback.scan(() => true);
  expect(playback.view().marks).not.toBe(first);
  const done = playback.view().marks;
  playback.scan(() => true);
  expect(playback.view().marks).toBe(done);
});

test("seek gives the state of a straight run, forwards and backwards, across checkpoints and at step 0", () => {
  const playback = fullyScanned(LONG);
  const targets = [
    CHECKPOINT_STEPS * 2 + 1,
    CHECKPOINT_STEPS,
    CHECKPOINT_STEPS - 1,
    CHECKPOINT_STEPS + 1,
    CHECKPOINT_STEPS * 2,
    7,
    0,
    LONG.durationSteps,
  ];
  for (const target of targets) {
    playback.seek(target);
    expect(playback.view().step).toBe(target);
    expect(playback.state).toEqual(straightRun(LONG, target));
  }
});

test("seek never hands out a stored checkpoint, so playing on cannot corrupt a later seek", () => {
  const playback = fullyScanned(LONG);
  playback.seek(CHECKPOINT_STEPS);
  playback.advance(10 * tick);
  playback.seek(CHECKPOINT_STEPS);
  expect(playback.state).toEqual(straightRun(LONG, CHECKPOINT_STEPS));
});

test("playing on after a seek equals a straight run", () => {
  const playback = fullyScanned(LONG);
  playback.seek(CHECKPOINT_STEPS + 3);
  for (let count = 0; count < 20; count++) playback.advance(tick);
  expect(playback.state).toEqual(straightRun(LONG, CHECKPOINT_STEPS + 23));
});

test("seek is clamped to what the scan has covered and to the end", () => {
  const playback = new ReplayPlayback(LONG);
  playback.seek(100);
  expect(playback.view().step).toBe(0);
  let steps = 0;
  playback.scan(() => steps++ < 50);
  expect(playback.view().scannedSteps).toBe(50);
  playback.seek(100);
  expect(playback.view().step).toBe(50);
  playback.seek(-5);
  expect(playback.view().step).toBe(0);
  playback.scan(() => true);
  playback.seek(LONG.durationSteps + 1000);
  expect(playback.view().step).toBe(LONG.durationSteps);
  expect(playback.atEnd).toBe(true);
});

test("one advance of one fixed step runs exactly one tick whatever the accumulator held", () => {
  const playback = new ReplayPlayback(LONG);
  playback.state.accumulatorSeconds = tick * 0.9;
  playback.advance(tick);
  expect(playback.view().step).toBe(1);
  playback.advance(tick);
  expect(playback.view().step).toBe(2);
});

test("speed scales steps per second and results do not depend on frame chunking", () => {
  const stepsAfterOneSecond = (speed: number, frames: number) => {
    const playback = new ReplayPlayback(LONG);
    playback.setSpeed(speed);
    for (let frame = 0; frame < frames; frame++) playback.advance(1 / frames);
    return playback.view().step;
  };
  expect(stepsAfterOneSecond(1, 1)).toBe(60);
  expect(stepsAfterOneSecond(0.25, 1)).toBe(15);
  expect(stepsAfterOneSecond(4, 1)).toBe(240);
  expect(stepsAfterOneSecond(4, 60)).toBe(240);
  expect(stepsAfterOneSecond(0.5, 20)).toBe(30);
  const playback = new ReplayPlayback(LONG);
  expect(playback.speed).toBe(1);
  playback.setSpeed(2);
  expect(playback.speed).toBe(2);
  expect(playback.view().speed).toBe(2);
});

test("every listed speed is accepted and any other is a RangeError", () => {
  const playback = new ReplayPlayback(LONG);
  for (const speed of PLAYBACK_SPEEDS) playback.setSpeed(speed);
  expect(() => playback.setSpeed(3)).toThrow(RangeError);
  expect(() => playback.setSpeed(0)).toThrow(RangeError);
  expect(playback.speed).toBe(PLAYBACK_SPEEDS[PLAYBACK_SPEEDS.length - 1]);
});

test("advance reports hits, detonations and events like the live dispatch", () => {
  const playback = new ReplayPlayback(IDLE_DEATH);
  const hits: number[] = [];
  let eventCalls = 0;
  playback.advance(IDLE_DEATH.durationSteps * tick, {
    onHit: (hit) => hits.push(hit.damageHp),
    onDetonation: () => undefined,
    onEvents: () => eventCalls++,
  });
  expect(hits).toHaveLength(IDLE_DEATH.hitsTaken);
  expect(eventCalls).toBe(IDLE_DEATH.durationSteps);
  expect(() => playback.advance(tick)).not.toThrow();
});

test("seek reports nothing to callbacks and leaves no pending time", () => {
  const playback = fullyScanned(LONG);
  playback.advance(tick * 0.9);
  playback.seek(10);
  playback.advance(tick * 0.2);
  expect(playback.view().step).toBe(10);
});

test("the end is durationSteps when the simulation is still playing there", () => {
  const file = { ...LONG, durationSteps: 100, hitsTaken: straightRun(LONG, 100).hitsTaken };
  const playback = new ReplayPlayback(file);
  expect(playback.view().totalSteps).toBe(100);
  playback.scan(() => true);
  const view = playback.view();
  expect(view.totalSteps).toBe(100);
  expect(view.scannedSteps).toBe(100);
  expect(view.verified).toBe(true);
  playback.advance(1000);
  expect(playback.view().step).toBe(100);
  expect(playback.view().atEnd).toBe(true);
  expect(playback.state.phase).toBe("playing");
});

test("the end is earlier when the simulation finishes before durationSteps, and the file then fails verification", () => {
  const file = { ...IDLE_DEATH, durationSteps: IDLE_DEATH.durationSteps + 500 };
  const playback = new ReplayPlayback(file);
  expect(playback.view().totalSteps).toBe(file.durationSteps);
  playback.scan(() => true);
  expect(playback.view().totalSteps).toBe(IDLE_DEATH.durationSteps);
  expect(playback.view().verified).toBe(false);
  playback.advance(1000);
  expect(playback.atEnd).toBe(true);
  expect(playback.state.phase).not.toBe("playing");
});

test("verified is null during the scan, true for a faithful file and false for a wrong hitsTaken", () => {
  const playback = new ReplayPlayback(IDLE_DEATH);
  expect(playback.view().verified).toBeNull();
  playback.scan(() => false);
  expect(playback.view().verified).toBeNull();
  playback.scan(() => true);
  expect(playback.view().verified).toBe(true);
  const wrong = fullyScanned({ ...IDLE_DEATH, hitsTaken: IDLE_DEATH.hitsTaken + 1 });
  expect(wrong.view().verified).toBe(false);
});

test("inputNow holds the last recorded input and reads the step about to run", () => {
  const file = {
    ...LONG,
    inputs: [
      { step: 0, input: east },
      { step: 3, input: west },
    ],
  };
  const playback = new ReplayPlayback(file);
  expect(playback.inputNow()).toEqual(east);
  playback.advance(3 * tick);
  expect(playback.inputNow()).toEqual(west);
  playback.advance(50 * tick);
  expect(playback.inputNow()).toEqual(west);
  playback.seek(0);
  expect(playback.inputNow()).toEqual(east);
});

test("an empty-duration file is complete at once", () => {
  const playback = new ReplayPlayback({ ...LONG, durationSteps: 0, hitsTaken: 0, inputs: [] });
  expect(playback.view()).toMatchObject({ totalSteps: 0, atEnd: true, verified: true });
});

test("a rest leaves no mark: the next phase is marked at its real start", () => {
  const primary = primaryArchetype(SWARM_CONFIG);
  const phase = (id: string, extra: Partial<PhaseSpec>): PhaseSpec => ({
    ...primary.phases[0],
    id,
    attacks: [],
    spawns: null,
    movement: { kind: "stationary" },
    exitAfterClockSeconds: 2,
    ...extra,
  });
  const restConfig: EncounterConfig = {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, everySeconds: null, placement: { rule: "arena-center" } },
    archetypes: {
      [primary.id]: {
        ...primary,
        contactDamageHp: 0,
        contactConditions: [],
        phases: [phase("a", { restSeconds: 1 }), phase("b", {})],
      },
    },
  };
  validateEncounterConfig(restConfig);
  const recorder = new ReplayRecorder();
  recorder.observe(0, idle);
  const file: ReplayFile = { ...IDLE_DEATH, durationSteps: 240, hitsTaken: 0, inputs: recorder.inputs.slice() };
  const playback = new ReplayPlayback(file, { config: restConfig, drill: null });
  playback.scan(() => true);
  expect(playback.view().marks).toEqual([{ kind: "phase", step: 179, phaseIndex: 1 }]);
});
