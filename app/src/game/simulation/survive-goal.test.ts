import { expect, test } from "vitest";
import { encounterConfigOf, validateEncounterConfig, type EncounterConfig } from "../config/encounter";
import { SessionController } from "../session/session";
import { advanceSimulation } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP, startGodMode } from "./test-support";

// Plan V54 step 156.1: `surviveSeconds` on a shipped survive encounter (Loom) clears the attempt.
const GOAL_STEPS = 120;
const GOAL_SECONDS = GOAL_STEPS * STEP;
const WITH_GOAL: EncounterConfig = { ...encounterConfigOf("loom"), surviveSeconds: GOAL_SECONDS };
const WITHOUT_GOAL: EncounterConfig = encounterConfigOf("loom");
const SEED = 20261212;

const step = (state: ReturnType<typeof startGodMode>) => advanceSimulation(state, STEP, idle);

test("clears on the step that reaches the goal and not before", () => {
  const state = startGodMode(WITH_GOAL, SEED);
  for (let i = 0; i < GOAL_STEPS - 1; i++) step(state);
  expect(state.phase).toBe("playing");
  step(state);
  expect(state.phase).toBe("cleared");
  expect(state.elapsedSeconds).toBe(GOAL_SECONDS);
});

test("the session reports a cleared result with the elapsed time at the goal", () => {
  const session = new SessionController(() => SEED, {}, WITH_GOAL);
  session.start();
  session.retry();
  session.simulation.debugSettings = { ...session.simulation.debugSettings, godMode: true };
  let result = null;
  for (let i = 0; i < GOAL_STEPS + 10 && result === null; i++) result = session.advance(STEP, idle);
  expect(result?.outcome).toBe("cleared");
  expect(result?.elapsedSeconds).toBe(GOAL_SECONDS);
});

test("a player who dies before the goal gets a death result", () => {
  const session = new SessionController(() => SEED, {}, WITH_GOAL);
  session.start();
  session.retry();
  session.simulation.player.healthHp = 1;
  const shardId = Object.keys(WITH_GOAL.projectiles)[0];
  session.simulation.shards.push({
    id: 100,
    projectileId: shardId,
    damageHp: 10_000,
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
  const dead = session.advance(STEP, idle);
  expect(dead?.outcome).toBe("death");
  expect(dead?.elapsedSeconds).toBeLessThan(GOAL_SECONDS);
});

test("a death on the step that reaches the goal is a death", () => {
  const state = startGodMode(WITH_GOAL, SEED, false);
  for (let i = 0; i < GOAL_STEPS - 1; i++) step(state);
  state.player.healthHp = 1;
  state.shards.push({
    id: 100,
    projectileId: Object.keys(WITH_GOAL.projectiles)[0],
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
  state.player.healthHp = 1;
  step(state);
  expect(state.player.healthHp).toBe(0);
  expect(state.phase).toBe("ended");
});

test("the same configuration without the field never clears", () => {
  const state = startGodMode(WITHOUT_GOAL, SEED);
  for (let i = 0; i < GOAL_STEPS * 3; i++) step(state);
  expect(state.phase).toBe("playing");
});

test("same seed and inputs reproduce the run", () => {
  const run = () => {
    const state = startGodMode(WITH_GOAL, SEED);
    for (let i = 0; i < GOAL_STEPS + 5; i++) step(state);
    return { phase: state.phase, ticks: state.ticksElapsed, shards: state.shards.length };
  };
  expect(run()).toEqual(run());
  expect(run().phase).toBe("cleared");
});

// Only the Crystal Worm's configuration passes `validateEncounterConfig` unchanged (see the report).
test("validation accepts an absent goal and a positive one, and rejects zero, negative and non-finite", () => {
  const worm = encounterConfigOf("crystal-worm");
  expect(() => validateEncounterConfig(worm)).not.toThrow();
  expect(() => validateEncounterConfig({ ...worm, surviveSeconds: 45 })).not.toThrow();
  for (const bad of [Number.NaN, Number.POSITIVE_INFINITY])
    expect(() => validateEncounterConfig({ ...worm, surviveSeconds: bad })).toThrow("surviveSeconds must be finite and nonnegative");
  for (const bad of [0, -1])
    expect(() => validateEncounterConfig({ ...worm, surviveSeconds: bad })).toThrow(/surviveSeconds/);
});
