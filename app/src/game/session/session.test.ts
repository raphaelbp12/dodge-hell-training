import { expect, test } from "vitest";
import { resolveChallengeEntry } from "../config/challenge-entry";
import { ENCOUNTER_CONFIG } from "../config/encounter";
import { createSimulation } from "../simulation/simulation";
import type { DrillSelection, SimulationInput } from "../models";
import { validateReplayFile, type ReplayFile } from "../replay/replay";
import { createBomb } from "../simulation/bombs";
import { bombOf } from "../config/encounter/lookup";
import { SessionController } from "./session";
import { DEFAULT_GAME_OPTIONS } from "../config/options";
import { DEFAULT_DEBUG_SETTINGS, DEBUG_RULES_VERSION } from "../config/debug";
import { IDLE_INPUT as idle, STEP_SECONDS as tick } from "../simulation/test-support";

const east: SimulationInput = { ...idle, east: true };
// Spawn placement draws from the injected generator, so these tests pin a seed
// and compare against a simulation built from the same seed. Without this, two
// fresh attempts legitimately differ in the opening enemy's bearing (G14).
const seed = 20261026;
const seededSession = () => new SessionController(() => seed);
const seededSimulation = () => createSimulation(ENCOUNTER_CONFIG, seed);

test("session delivers accepted hits once before lethal result, never while paused or after Retry/Home", () => {
  const session = running();
  session.simulation.player.healthHp = 1;
  session.simulation.shards.push({
    id: 1,
    projectileId: "crystal-worm-child-shard",
    damageHp: 160,
    orientationRadians: 0,
    positionTiles: { x: 0, y: 0 },
    velocityTilesPerSecond: { x: 0, y: 0 },
    ageSeconds: 0,
    reversalAgeSeconds: 1,
    lifetimeSeconds: 2,
    hasReversed: false,
    hasHitPlayer: false,
    spawnPositionTiles: { x: 0, y: 0 },
    spawnOrientationRadians: 0,
  });
  const delivered: number[] = [];
  const receive = (hit: { damageHp: number }) => {
    expect(session.result).toBeNull();
    delivered.push(hit.damageHp);
  };
  session.pause();
  session.advance(tick, idle, receive);
  expect(delivered).toEqual([]);
  session.resume();
  expect(session.advance(tick, idle, receive)?.outcome).toBe("death");
  expect(delivered).toEqual([128]);
  session.advance(tick, idle, receive);
  session.retry();
  session.advance(0, idle, receive);
  session.home();
  session.advance(10, idle, receive);
  expect(delivered).toEqual([128]);
});

function running(): SessionController {
  const session = seededSession();
  session.start();
  session.retry();
  return session;
}

function kill(session: SessionController) {
  session.simulation.player.healthHp = 1;
  session.simulation.shards.push({
    id: 100,
    projectileId: "crystal-worm-child-shard",
    damageHp: 160,
    orientationRadians: 0,
    positionTiles: { ...session.simulation.player.positionTiles },
    velocityTilesPerSecond: { x: 0, y: 0 },
    ageSeconds: 0,
    reversalAgeSeconds: 1.2,
    lifetimeSeconds: 2.4,
    hasReversed: false,
    hasHitPlayer: false,
    spawnPositionTiles: { ...session.simulation.player.positionTiles },
    spawnOrientationRadians: 0,
  });
  return session.advance(tick, idle);
}

test("a result carries surviveClockSeconds only for an encounter with a survive zone (DC-V59-16)", () => {
  const zoned = {
    ...ENCOUNTER_CONFIG,
    surviveZone: {
      archetype: ENCOUNTER_CONFIG.primaryArchetypeId,
      radiusTiles: 2.5,
      chargeSeconds: 1,
      maxChargeSeconds: 2,
      clockMultiplier: 2,
    },
  };
  const session = new SessionController(() => seed, {}, zoned);
  session.start();
  session.retry();
  expect(kill(session)).toHaveProperty("surviveClockSeconds", tick);
});

test("debug eligibility stays tainted until retry and result-screen settings apply to the next attempt", () => {
  const session = running();
  session.setDebugSettings({
    ...DEFAULT_DEBUG_SETTINGS,
    chaseArenaCenter: true,
  });
  session.setDebugSettings(DEFAULT_DEBUG_SETTINGS);
  expect(session.simulation.rulesVersion).toBe(DEBUG_RULES_VERSION);
  const result = kill(session);
  expect(result?.rulesVersion).toBe(DEBUG_RULES_VERSION);
  session.setDebugSettings({ ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  expect(session.result).toBe(result);
  expect(session.simulation.debugSettings.godMode).toBe(false);
  session.retry();
  expect(session.simulation.debugSettings.godMode).toBe(true);
  session.setDebugSettings(DEFAULT_DEBUG_SETTINGS);
  session.retry();
  expect(session.simulation.rulesVersion).toBe(ENCOUNTER_CONFIG.rulesVersion);
});

test("home ignores retry, pause and elapsed time until Start", () => {
  const session = seededSession();
  expect(session.phase).toBe("home");
  expect(session.retry()).toBe(false);
  session.pause();
  session.resume();
  expect(session.advance(100, east)).toBeNull();
  expect(session.attemptId).toBe(0);
  expect(session.phase).toBe("home");
  expect(session.simulation).toEqual(seededSimulation());
});

test("Start counts down for three active seconds without advancing gameplay", () => {
  const session = seededSession();
  expect(session.start()).toBe(true);
  expect(session.start()).toBe(false);
  expect(session.phase).toBe("countdown");
  expect(session.countdownRemainingSeconds).toBe(3);
  const initial = structuredClone(session.simulation);
  session.advance(2.5, east);
  expect(session.countdownRemainingSeconds).toBe(0.5);
  expect(session.simulation).toEqual(initial);
  session.advance(0.5, east);
  expect(session.phase).toBe("playing");
  expect(session.simulation).toEqual(initial);
  session.advance(tick, east);
  expect(session.simulation.elapsedSeconds).toBe(tick);
  expect(session.simulation.player.positionTiles.x).toBeGreaterThan(0);
});

test("only time beyond a countdown boundary can advance gameplay", () => {
  const session = seededSession();
  session.start();
  session.advance(3 + tick, east);
  expect(session.phase).toBe("playing");
  expect(session.simulation.ticksElapsed).toBe(1);
});

test("normal frame-sized countdown updates finish without a floating-point extra frame", () => {
  const session = seededSession();
  session.start();
  for (let frame = 0; frame < 180; frame++) session.advance(tick, idle);
  expect(session.phase).toBe("playing");
  expect(session.countdownRemainingSeconds).toBe(0);
  expect(session.simulation.elapsedSeconds).toBe(0);
});

test.each(["countdown", "playing", "paused", "ended"] as const)(
  "retry from %s immediately uses the shared fresh initialization",
  (phase) => {
    const session = seededSession();
    session.start();
    if (phase !== "countdown") session.advance(3, idle);
    if (phase === "paused") session.pause();
    if (phase === "ended") kill(session);
    expect(session.phase).toBe(phase);
    const old = session.simulation;
    old.player.healthHp = 10;
    old.player.combatRemainingSeconds = 5;
    old.enemies[0].attackClocks[0].ringPhaseRadians = 1;
    old.enemies[0].attackClocks[0].volleysFired = 20;
    old.hitsTaken = 4;
    old.accumulatorSeconds = tick / 2;
    expect(session.retry()).toBe(true);
    expect(session.attemptId).toBe(2);
    expect(session.phase).toBe("playing");
    expect(session.countdownRemainingSeconds).toBe(0);
    expect(session.result).toBeNull();
    expect(session.simulation).not.toBe(old);
    expect(session.simulation).toEqual(seededSimulation());
  },
);

test.each(["countdown", "playing"] as const)(
  "focus pause preserves %s until explicit resume without crediting paused time",
  (phase) => {
    const session = seededSession();
    session.start();
    session.advance(phase === "playing" ? 3 : 1, idle);
    const remaining = session.countdownRemainingSeconds;
    const initial = structuredClone(session.simulation);
    session.pause();
    session.pause();
    expect(session.phase).toBe("paused");
    session.advance(100, east);
    expect(session.simulation).toEqual(initial);
    expect(session.countdownRemainingSeconds).toBe(remaining);
    session.resume();
    expect(session.phase).toBe(phase);
    session.resume();
    expect(session.phase).toBe(phase);
  },
);

test("death returns one immutable result and retry cannot emit it again", () => {
  const session = running();
  const attemptId = session.attemptId;
  const result = kill(session);
  expect(session.phase).toBe("ended");
  expect(result).toEqual({
    attemptId,
    rulesVersion: ENCOUNTER_CONFIG.rulesVersion,
    elapsedSeconds: tick,
    hitsTaken: 1,
    outcome: "death",
  });
  expect(result).not.toHaveProperty("surviveClockSeconds");
  expect(Object.isFrozen(result)).toBe(true);
  expect(session.result).toBe(result);
  expect(session.advance(100, east)).toBeNull();
  session.pause();
  session.resume();
  expect(session.phase).toBe("ended");
  const oldSimulation = session.simulation;
  session.retry();
  oldSimulation.player.healthHp = 0;
  expect(session.advance(tick, idle)).toBeNull();
  expect(session.result).toBeNull();
  expect(session.simulation.player.healthHp).toBe(775);
  expect(session.attemptId).toBe(attemptId + 1);
});

test("Home discards unfinished attempts and a later Start uses countdown again", () => {
  const session = running();
  session.advance(tick, east);
  session.home();
  expect(session.phase).toBe("home");
  expect(session.result).toBeNull();
  expect(session.advance(10, east)).toBeNull();
  expect(session.retry()).toBe(false);
  session.start();
  expect(session.phase).toBe("countdown");
  expect(session.simulation).toEqual(seededSimulation());
});

// Snapshot the observable state explicitly: the controller holds an injected
// seed supplier, which structuredClone cannot copy.
const snapshot = (session: SessionController) => ({
  simulation: structuredClone(session.simulation),
  phase: session.phase,
  attemptId: session.attemptId,
  countdownRemainingSeconds: session.countdownRemainingSeconds,
  result: session.result,
});

test.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
  "rejects invalid active elapsed time %s without changing state",
  (elapsedSeconds) => {
    const session = running();
    const before = snapshot(session);
    expect(() => session.advance(elapsedSeconds, idle)).toThrow(RangeError);
    expect(snapshot(session)).toEqual(before);
  },
);

test("a cleared simulation phase ends the session as a win, distinguishable from a death", () => {
  const session = running();
  session.simulation.phase = "cleared";
  const result = session.advance(tick, idle);
  expect(result?.outcome).toBe("cleared");
  expect(session.phase).toBe("ended");
  expect(session.result?.outcome).toBe("cleared");
  // Retry works identically from a cleared outcome, same as from a death.
  expect(session.retry()).toBe(true);
  expect(session.phase).toBe("playing");
});

test("the controller imports and runs without browser globals", () => {
  expect(typeof document).toBe("undefined");
  expect(typeof window).toBe("undefined");
  expect(typeof localStorage).toBe("undefined");
});

/** A live attempt paused by the open phase panel, with two attempts behind it. */
function pausedLive(): SessionController {
  const session = running();
  session.pause();
  return session;
}

test("applyDrill starts a new attempt at the first selected phase, uses its identity, and pauses", () => {
  const session = pausedLive();
  const drill: DrillSelection = { phaseIndices: [0], loop: true };

  expect(session.applyDrill(drill)).toBe(true);

  expect(session.phase).toBe("paused");
  expect(session.attemptId).toBe(3);
  expect(session.simulation.drill).toEqual(drill);
  expect(session.simulation.rulesVersion).toContain("-drill-p0");

  const primaryEnemy = session.simulation.enemies.find(
    (enemy) => enemy.archetypeId === ENCOUNTER_CONFIG.primaryArchetypeId,
  );
  expect(primaryEnemy?.phaseIndex).toBe(0);
});

test("applyDrill(null) restarts a full fight paused", () => {
  const session = pausedLive();

  expect(session.applyDrill(null)).toBe(true);

  expect(session.phase).toBe("paused");
  expect(session.simulation.drill).toBe(null);
  expect(session.simulation.rulesVersion).toBe(ENCOUNTER_CONFIG.rulesVersion);
});

test("applyDrill abandons the previous attempt without a result entry", () => {
  const session = pausedLive();
  const abandonedAttemptId = session.attemptId;

  session.applyDrill({ phaseIndices: [0], loop: false });

  expect(session.result).toBe(null);
  expect(session.attemptId).toBe(abandonedAttemptId + 1);
});

test("applyDrill draws a fresh seed for the new attempt", () => {
  // Construction, Start and Apply each consume one seed. Returning distinct
  // values proves the new attempt is not reusing the abandoned attempt's seed.
  const seeds = [101, 202, 303];
  let supplied = 0;
  const session = new SessionController(() => seeds[supplied++]);
  session.start();
  session.pause();

  session.applyDrill({ phaseIndices: [0], loop: true });

  expect(supplied).toBe(3);
  expect(session.simulation).toEqual(
    createSimulation(ENCOUNTER_CONFIG, 303, {
      drill: { phaseIndices: [0], loop: true },
    }),
  );
});

test("applyDrill is rejected at Home and after an ended attempt", () => {
  const home = seededSession();
  expect(home.applyDrill(null)).toBe(false);
  expect(home.phase).toBe("home");
  expect(home.attemptId).toBe(0);

  const ended = running();
  const result = kill(ended);
  expect(ended.phase).toBe("ended");
  expect(ended.applyDrill({ phaseIndices: [0], loop: true })).toBe(false);
  expect(ended.phase).toBe("ended");
  expect(ended.result).toBe(result);
});

test("an ended attempt keeps a recording of its input changes under the pinned seed", () => {
  const session = running();
  expect(session.recording).toBeNull();
  const script = [idle, idle, east, east, east, idle];
  script.forEach((input) => session.advance(tick, input));
  kill(session);
  expect(session.phase).toBe("ended");
  const recording = session.recording!;
  expect(recording.seed).toBe(seed);
  expect(recording.encounterId).toBe("crystal-worm");
  expect(recording.rulesVersion).toBe(ENCOUNTER_CONFIG.rulesVersion);
  expect(recording.fixedStepSeconds).toBe(tick);
  expect(recording.inputs).toEqual([
    { step: 0, input: idle },
    { step: 2, input: east },
    { step: 5, input: idle },
  ]);
  expect(recording.durationSteps).toBe(session.simulation.ticksElapsed);
  expect(recording.hitsTaken).toBe(session.result!.hitsTaken);
});

test("a debug attempt records nothing", () => {
  const session = running();
  session.setDebugSettings({ ...DEFAULT_DEBUG_SETTINGS, chaseArenaCenter: true });
  kill(session);
  expect(session.result?.rulesVersion).toBe(DEBUG_RULES_VERSION);
  expect(session.recording).toBeNull();
});

test("starting a new attempt replaces the recording", () => {
  const session = running();
  session.advance(tick, east);
  kill(session);
  const first = session.recording;
  expect(first).not.toBeNull();
  expect(first!.inputs[0]).toEqual({ step: 0, input: east });
  session.retry();
  expect(session.recording).toBeNull();
  session.advance(tick, idle);
  session.advance(tick, idle);
  kill(session);
  expect(session.phase).toBe("ended");
  const second = session.recording;
  expect(second).not.toBeNull();
  expect(second).not.toBe(first);
  expect(second!.inputs).toEqual([{ step: 0, input: idle }]);
  expect(second!.inputs).not.toEqual(first!.inputs);
});

test("an attempt that is not a plain shipped-encounter run records nothing", () => {
  const drilled = running();
  drilled.applyDrill({ phaseIndices: [0], loop: false });
  drilled.resume();
  drilled.advance(tick, idle);
  kill(drilled);
  expect(drilled.phase).toBe("ended");
  expect(drilled.recording).toBeNull();

  const phased = new SessionController(() => seed, { startPhaseIndex: 0 });
  phased.start();
  phased.retry();
  phased.advance(tick, idle);
  kill(phased);
  expect(phased.phase).toBe("ended");
  expect(phased.recording).toBeNull();

  const custom = new SessionController(
    () => seed,
    {},
    {
      ...ENCOUNTER_CONFIG,
    },
  );
  custom.start();
  custom.retry();
  custom.advance(tick, idle);
  kill(custom);
  expect(custom.phase).toBe("ended");
  expect(custom.recording).toBeNull();
});

const replayOf = (file: ReplayFile) =>
  new SessionController(() => 0, {}, undefined, file);

test("playing a recording back reproduces the live run and writes no recording", () => {
  const live = running();
  const script = [idle, east, east, idle, east, east, east, idle];
  script.forEach((input) => live.advance(tick, input));
  kill(live);
  const recording = live.recording!;
  expect(recording).not.toBeNull();

  const playback = replayOf(recording);
  expect(playback.isReplay).toBe(true);
  playback.start();
  playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
  // The live input is ignored: the file's input drives every step.
  for (let step = 0; step < script.length; step++) playback.advance(tick, idle);
  kill(playback);

  expect(playback.simulation).toEqual(live.simulation);
  expect({ ...playback.result, attemptId: 0 }).toEqual({
    ...live.result,
    attemptId: 0,
  });
  expect(playback.simulation.hitsTaken).toBe(live.simulation.hitsTaken);
  expect(playback.recording).toBeNull();
});

const challengeSession = (entry: Parameters<typeof resolveChallengeEntry>[0]) => {
  const { config, drill } = resolveChallengeEntry(entry);
  const session = new SessionController(() => seed, { drill }, config, undefined, entry);
  session.start();
  session.retry();
  return { session, config };
};

test("a Challenge fight records its entry's encounter, difficulty and drill, and plays back alike", () => {
  const entry = { encounterId: "killer-bee-queen", difficulty: "normal", drillPhaseIndices: [2] } as const;
  const { session: live, config } = challengeSession(entry);
  const script = [idle, east, east, idle, east, east, east, idle];
  script.forEach((input) => live.advance(tick, input));
  kill(live);
  const recording = live.recording!;
  expect(recording).toMatchObject({
    encounterId: "killer-bee-queen",
    rulesVersion: live.simulation.rulesVersion,
    seed,
    challenge: { difficulty: "normal", drillPhaseIndices: [2] },
  });
  expect(recording.rulesVersion).toContain("-challenge-normal-");
  expect(recording.rulesVersion).toContain("-drill-p2-once");
  expect(validateReplayFile(recording)).toBe(recording);

  // The supplied encounter is ignored: the file's entry is resolved again.
  const playback = replayOf(recording);
  playback.start();
  playback.advance(config.session.startCountdownSeconds, idle);
  for (let step = 0; step < script.length; step++) playback.advance(tick, idle);
  kill(playback);
  expect(playback.simulation).toEqual(live.simulation);
  expect(playback.simulation.config.rulesVersion).toBe(config.rulesVersion);
});

test("a Challenge fight without a drill records only its difficulty", () => {
  const { session } = challengeSession({ encounterId: "loom", difficulty: "hard" });
  session.advance(tick, east);
  kill(session);
  expect(session.recording).toMatchObject({ encounterId: "loom" });
  expect(session.recording!.challenge).toStrictEqual({ difficulty: "hard" });
});

test("a replay takes its encounter and seed from the file, not the supplier", () => {
  const live = running();
  live.advance(tick, east);
  kill(live);
  const playback = replayOf({ ...live.recording!, seed: 777 });
  playback.start();
  expect(playback.simulation).toEqual(createSimulation(ENCOUNTER_CONFIG, 777));
});

/** A replay of `steps` idle steps plus the step that `kill` ends; the replay itself has no deadly shard. */
function replayOfSteps(steps: number, skipCountdown = true): SessionController {
  const live = running();
  for (let step = 0; step < steps; step++) live.advance(tick, idle);
  kill(live);
  const playback = replayOf(live.recording!);
  playback.start();
  if (skipCountdown)
    playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
  return playback;
}

test("debug settings change nothing in a replay but apply to a live attempt", () => {
  const replay = replayOfSteps(10);
  const before = structuredClone(replay.simulation);
  replay.setDebugSettings({ ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  expect(replay.simulation).toEqual(before);
  expect(replay.simulation.rulesVersion).toBe(ENCOUNTER_CONFIG.rulesVersion);
  const live = running();
  live.setDebugSettings({ ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  expect(live.simulation.debugSettings.godMode).toBe(true);
});

test("a live attempt has no playback and ignores replay-only controls", () => {
  const session = running();
  expect(session.playback).toBeNull();
  session.seek(5);
  session.setPlaybackSpeed(2);
  session.advance(3 * tick, idle);
  expect(session.simulation.ticksElapsed).toBe(3);
  expect(session.phase).toBe("playing");
});

test("a replay can be paused and resumed, in the countdown and while playing", () => {
  const playback = replayOfSteps(20, false);
  playback.pause();
  expect(playback.phase).toBe("paused");
  playback.advance(10, idle);
  expect(playback.phase).toBe("paused");
  playback.resume();
  expect(playback.phase).toBe("countdown");
  playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
  expect(playback.phase).toBe("playing");
  playback.pause();
  playback.advance(10 * tick, idle);
  expect(playback.simulation.ticksElapsed).toBe(0);
  playback.resume();
  playback.advance(10 * tick, idle);
  expect(playback.simulation.ticksElapsed).toBe(10);
});

test("the replay simulation is always the playback's current state, also after a seek", () => {
  const playback = replayOfSteps(20);
  playback.advance(10 * tick, idle);
  const before = playback.simulation;
  expect(before).toBe(playback.playback!.state);
  playback.playback!.scan(() => true);
  playback.seek(4);
  expect(playback.simulation).not.toBe(before);
  expect(playback.simulation).toBe(playback.playback!.state);
  expect(playback.simulation.ticksElapsed).toBe(4);
});

test("seek ends a running countdown and starts playing", () => {
  const playback = replayOfSteps(20, false);
  playback.advance(tick, idle);
  expect(playback.phase).toBe("countdown");
  playback.seek(0);
  expect(playback.phase).toBe("playing");
  expect(playback.countdownRemainingSeconds).toBe(0);
});

test("seek from a paused countdown resumes into playing, not the countdown", () => {
  const playback = replayOfSteps(20, false);
  playback.pause();
  playback.seek(0);
  expect(playback.phase).toBe("paused");
  playback.resume();
  expect(playback.phase).toBe("playing");
});

test("seek keeps a playing replay playing and a paused one paused", () => {
  const playback = replayOfSteps(40);
  playback.playback!.scan(() => true);
  playback.advance(10 * tick, idle);
  playback.seek(3);
  expect(playback.phase).toBe("playing");
  expect(playback.simulation.ticksElapsed).toBe(3);
  playback.pause();
  playback.seek(8);
  expect(playback.phase).toBe("paused");
  expect(playback.simulation.ticksElapsed).toBe(8);
});

test("seek from ended returns to paused with no result", () => {
  const playback = replayOfSteps(10);
  playback.playback!.scan(() => true);
  expect(playback.advance(1000, idle)).toBeNull();
  expect(playback.phase).toBe("ended");
  playback.seek(2);
  expect(playback.phase).toBe("paused");
  expect(playback.result).toBeNull();
  playback.resume();
  expect(playback.phase).toBe("playing");
  playback.advance(tick, idle);
  expect(playback.simulation.ticksElapsed).toBe(3);
});

test("a replay ends at durationSteps with no result while the simulation is still playing", () => {
  const playback = replayOfSteps(10);
  const result = playback.advance(1000, idle);
  expect(result).toBeNull();
  expect(playback.phase).toBe("ended");
  expect(playback.result).toBeNull();
  expect(playback.recording).toBeNull();
  expect(playback.simulation.phase).toBe("playing");
});

test("a replay whose simulation finishes sets the result as before", () => {
  const playback = replayOfSteps(10);
  playback.advance(9 * tick, idle);
  expect(kill(playback)?.outcome).toBe("death");
  expect(playback.result?.outcome).toBe("death");
  expect(playback.recording).toBeNull();
});

test("replay speed scales how many steps one frame runs and rejects an unlisted speed", () => {
  const playback = replayOfSteps(40);
  playback.setPlaybackSpeed(4);
  playback.advance(5 * tick, idle);
  expect(playback.simulation.ticksElapsed).toBe(20);
  playback.setPlaybackSpeed(0.5);
  playback.advance(4 * tick, idle);
  expect(playback.simulation.ticksElapsed).toBe(22);
  expect(() => playback.setPlaybackSpeed(3)).toThrow(RangeError);
});

test("retry in a replay restarts at step 0 and plays at once", () => {
  const playback = replayOfSteps(10);
  playback.advance(1000, idle);
  expect(playback.phase).toBe("ended");
  const attempt = playback.attemptId;
  expect(playback.retry()).toBe(true);
  expect(playback.phase).toBe("playing");
  expect(playback.attemptId).toBe(attempt + 1);
  expect(playback.simulation.ticksElapsed).toBe(0);
  expect(playback.result).toBeNull();
  playback.advance(3 * tick, idle);
  expect(playback.simulation.ticksElapsed).toBe(3);
  playback.pause();
  expect(playback.retry()).toBe(true);
  expect(playback.phase).toBe("playing");
  expect(playback.simulation.ticksElapsed).toBe(0);
});

test("a replay cannot retry from home", () => {
  const live = running();
  live.advance(tick, idle);
  kill(live);
  expect(replayOf(live.recording!).retry()).toBe(false);
});

test("a finished live attempt records how it ended", () => {
  const dead = running();
  dead.advance(tick, idle);
  kill(dead);
  expect(dead.recording!.outcome).toBe("death");
  const cleared = running();
  cleared.advance(tick, idle);
  cleared.simulation.phase = "cleared";
  cleared.advance(tick, idle);
  expect(cleared.recording!.outcome).toBe("cleared");
});

test("playback applies each recorded input at its exact fixed step whatever the chunking", () => {
  const live = running();
  const script = [idle, east, east, idle, east, east, east, idle, idle, east];
  script.forEach((input) => live.advance(tick, input));
  kill(live);
  const recording = live.recording!;

  const play = (stepsPerChunk: number) => {
    const playback = replayOf(recording);
    playback.start();
    playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
    for (let done = 0; done < script.length; done += stepsPerChunk)
      playback.advance(
        Math.min(stepsPerChunk, script.length - done) * tick,
        idle,
      );
    return playback.simulation;
  };

  const single = play(1);
  expect(single.ticksElapsed).toBe(script.length);
  expect(play(3)).toEqual(single);
  expect(play(5)).toEqual(single);
});

test("sub-step input changes record strictly increasing steps that validate", () => {
  const live = running();
  live.advance(10 * tick, idle);
  live.advance(tick / 4, idle);
  live.advance(tick / 4, east);
  kill(live);
  const parsed = JSON.parse(JSON.stringify(live.recording));
  expect(() => validateReplayFile(parsed)).not.toThrow();
});

test("a replay matches the live run when live frame times vary", () => {
  const frames = [0.02, 0.031, 0.007, 0.05];
  const live = running();
  const moves = [idle, east, { ...idle, north: true }, { ...idle, west: true }];
  for (let frame = 0; frame < 600; frame++)
    live.advance(frames[frame % 4]!, moves[Math.floor(frame / 50) % 4]!);
  const liveTicks = live.simulation.ticksElapsed;
  const liveHits = live.simulation.hitsTaken;
  const livePosition = { ...live.simulation.player.positionTiles };
  kill(live);
  const recording = live.recording!;

  const playback = replayOf(recording);
  playback.start();
  playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
  // The replay is fed the very same irregular frames the live run saw.
  for (let frame = 0; frame < 600; frame++)
    playback.advance(frames[frame % 4]!, idle);
  expect(playback.simulation.ticksElapsed).toBe(liveTicks);
  expect(playback.simulation.hitsTaken).toBe(liveHits);
  expect(playback.simulation.player.positionTiles).toEqual(livePosition);
  expect(playback.simulation.elapsedSeconds).toBe(liveTicks * tick);
});

test("a replay's countdown rounding tolerance comes from the replay's own config", () => {
  const live = running();
  live.advance(tick, idle);
  kill(live);
  const other = {
    ...ENCOUNTER_CONFIG,
    session: { ...ENCOUNTER_CONFIG.session, startCountdownSeconds: 0 },
  };
  const playback = new SessionController(() => 0, {}, other, live.recording!);
  playback.start();
  playback.advance(
    ENCOUNTER_CONFIG.session.startCountdownSeconds - 1e-15,
    idle,
  );
  expect(playback.phase).toBe("playing");
});

const LOB_ID = "test-lob-bomb";

/** Arms a bomb that detonates on the next fixed step, far from the player. */
function armBomb(session: SessionController): void {
  const state = session.simulation;
  state.config = {
    ...state.config,
    projectiles: {
      ...state.config.projectiles,
      [LOB_ID]: {
        type: "bomb",
        id: LOB_ID,
        damageHp: 1,
        armorPiercing: false,
        conditions: [],
        verticesTiles: [
          { x: -0.1, y: -0.1 },
          { x: 0.1, y: -0.1 },
          { x: 0, y: 0.1 },
        ],
        appearance: null,
        expiration: "lifetime-only",
        hitPolicy: "once-per-shard",
        rangeTiles: 10,
        travelSeconds: 2,
        detonationRadiusTiles: 0.1,
      },
    },
  };
  state.enemies = [];
  state.shards = [];
  const bomb = createBomb(
    bombOf(state.config, LOB_ID),
    state.nextShardId++,
    { x: 0, y: 0 },
    0,
  );
  bomb.ageSeconds = bomb.lifetimeSeconds - tick / 2;
  state.bombs = [bomb];
  state.player.positionTiles = { x: -20, y: 0 };
}

function replayPlayback(): SessionController {
  const live = running();
  live.advance(tick, idle);
  kill(live);
  const playback = replayOf(live.recording!);
  playback.start();
  playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
  return playback;
}

test("a live run reports a detonation to its callback and tolerates none", () => {
  const withCallback = running();
  armBomb(withCallback);
  const seen: unknown[] = [];
  withCallback.advance(tick, idle, undefined, (event) => seen.push(event));
  expect(seen).toHaveLength(1);

  const without = running();
  armBomb(without);
  expect(() => without.advance(tick, idle)).not.toThrow();
  expect(without.simulation.bombs).toHaveLength(0);
});

test("a replay reports a detonation to its callback and tolerates none", () => {
  const withCallback = replayPlayback();
  armBomb(withCallback);
  const seen: unknown[] = [];
  withCallback.advance(tick, idle, undefined, (event) => seen.push(event));
  expect(seen).toHaveLength(1);

  const without = replayPlayback();
  armBomb(without);
  expect(() => without.advance(tick, idle)).not.toThrow();
  expect(without.simulation.bombs).toHaveLength(0);
});

test.each(["ended", "cleared"] as const)(
  "a replay stops advancing once the simulation is %s",
  (phase) => {
    const playback = replayPlayback();
    const before = playback.simulation.ticksElapsed;
    playback.simulation.phase = phase;
    playback.advance(5 * tick, idle);
    expect(playback.simulation.ticksElapsed).toBe(before);
    expect(playback.phase).toBe("ended");
  },
);

test("a replay runs one step per fixed step of elapsed time, including a hair short of it", () => {
  const live = running();
  for (let step = 0; step < 6; step++) live.advance(tick, idle);
  kill(live);
  const start = () => {
    const playback = replayOf(live.recording!);
    playback.start();
    playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
    return playback;
  };
  const exact = start();
  exact.advance(tick, idle);
  expect(exact.simulation.ticksElapsed).toBe(1);
  const nearlyFull = start();
  nearlyFull.advance(tick - 1e-9, idle);
  expect(nearlyFull.simulation.ticksElapsed).toBe(1);
  const clearlyShort = start();
  clearlyShort.advance(tick - 1e-6, idle);
  expect(clearlyShort.simulation.ticksElapsed).toBe(0);
});

test("a recording's inputs are a snapshot, not the recorder's live list", () => {
  const live = running();
  live.advance(tick, east);
  kill(live);
  const recorder = (live as unknown as { recorder: { inputs: unknown } })
    .recorder;
  expect(live.recording!.inputs).toEqual(recorder.inputs);
  expect(live.recording!.inputs).not.toBe(recorder.inputs);
});

test.each(["ended", "cleared"] as const)(
  "a replay chunk stops stepping the moment the simulation becomes %s",
  (phase) => {
    const playback = replayPlayback();
    let calls = 0;
    const result = playback.advance(
      10 * tick,
      idle,
      undefined,
      undefined,
      () => {
        calls++;
        playback.simulation.phase = phase;
      },
    );
    expect(calls).toBe(1);
    expect(result).not.toBeNull();
  },
);

test("with the start countdown off a start is playing at once, with no simulated time passed", () => {
  const session = seededSession();
  session.setOptions({ ...DEFAULT_GAME_OPTIONS, startCountdown: false });
  session.start();
  expect(session.phase).toBe("playing");
  expect(session.countdownRemainingSeconds).toBe(0);
  expect(session.simulation.ticksElapsed).toBe(0);
});

test("a replay started with the countdown off plays to the same result", () => {
  const live = running();
  live.advance(tick, idle);
  const recorded = kill(live)!;
  const playback = replayOf(live.recording!);
  playback.setOptions({ ...DEFAULT_GAME_OPTIONS, startCountdown: false });
  playback.start();
  expect(playback.phase).toBe("playing");
  playback.advance(tick, idle);
  expect(kill(playback)).toMatchObject({ elapsedSeconds: recorded.elapsedSeconds, outcome: recorded.outcome });
});

const speedOptions = (playerSpeedStat: number) => ({ ...DEFAULT_GAME_OPTIONS, playerSpeedStat });

test("a speed change during a fight waits for the next attempt", () => {
  const session = running();
  session.setOptions(speedOptions(60));
  session.advance(tick, idle);
  expect(session.playerSpeedStat).toBe(41);
  expect(session.simulation.rulesVersion).toBe(ENCOUNTER_CONFIG.rulesVersion);
  session.retry();
  expect(session.playerSpeedStat).toBe(60);
  expect(session.simulation.rulesVersion).toBe(`${ENCOUNTER_CONFIG.rulesVersion}-spd60`);
  session.setOptions(speedOptions(20));
  session.applyDrill(null);
  expect(session.playerSpeedStat).toBe(20);
});

test("a Challenge entry ignores the speed option", () => {
  const entry = { encounterId: "killer-bee-queen", difficulty: "normal" } as const;
  const { config, drill } = resolveChallengeEntry(entry);
  const session = new SessionController(() => seed, { drill }, config, undefined, entry);
  session.setOptions(speedOptions(60));
  session.start();
  expect(session.playerSpeedStat).toBe(41);
  expect(session.simulation.rulesVersion).toBe(config.rulesVersion);
});

test("a fight recorded at 60 SPD replays step for step while the option says 20", () => {
  const live = seededSession();
  live.setOptions(speedOptions(60));
  live.start();
  live.retry();
  for (let step = 0; step < 30; step++) live.advance(tick, east);
  kill(live);
  expect(live.recording!.playerSpeedStat).toBe(60);
  expect(validateReplayFile(live.recording)).toBe(live.recording);
  const playback = replayOf(live.recording!);
  playback.setOptions(speedOptions(20));
  playback.start();
  playback.advance(ENCOUNTER_CONFIG.session.startCountdownSeconds, idle);
  for (let step = 0; step < 30; step++) playback.advance(tick, idle);
  expect(playback.playerSpeedStat).toBe(60);
  kill(playback);
  expect(playback.simulation).toEqual(live.simulation);
});

test("a fight at the Paladin's own speed writes no speed field", () => {
  const live = running();
  kill(live);
  expect(live.recording).not.toHaveProperty("playerSpeedStat");
});
