import { expect, test } from "vitest";
import { encounterConfigOf } from "../../config/encounter";
import { advanceSimulation, createSimulation } from "../../simulation/simulation";
import { IDLE_INPUT as idle } from "../../simulation/test-support";
import { FrameEventTracker } from "./frame-events";

const result = {
  attemptId: 1,
  rulesVersion: "test",
  elapsedSeconds: 1,
  hitsTaken: 0,
  outcome: "death",
} as const;

test("the first frame is a baseline and later frames report only what changed", () => {
  const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const tracker = new FrameEventTracker();
  const first = tracker.step(state, "home", 3, null);
  expect(first).toEqual({
    countdownTick: 3,
    started: false,
    phaseChange: null,
    enemiesSpawned: [],
    enemiesRemoved: [],
    shotsFired: 0,
    ended: null,
  });
  expect(tracker.step(state, "home", 2.5, null).countdownTick).toBeNull();
  expect(tracker.step(state, "home", 2, null).countdownTick).toBe(2);
  expect(tracker.step(state, "playing", 0, null)).toMatchObject({
    countdownTick: null,
    started: true,
  });

  let shots = 0;
  for (let step = 0; step < 600 && shots === 0; step++) {
    advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
    shots = tracker.step(state, "playing", 0, null).shotsFired;
  }
  expect(shots).toBeGreaterThan(0);

  const primary = state.enemies.find(
    (enemy) => enemy.archetypeId === state.config.primaryArchetypeId,
  )!;
  primary.phaseIndex += 1;
  expect(tracker.step(state, "playing", 0, null).phaseChange).toMatchObject({
    phaseIndex: primary.phaseIndex,
  });
  expect(tracker.step(state, "playing", 0, null).phaseChange).toBeNull();

  const removed = state.enemies.pop()!;
  expect(tracker.step(state, "playing", 0, null).enemiesRemoved).toEqual([
    { id: removed.id, archetypeId: removed.archetypeId, positionTiles: removed.positionTiles },
  ]);
  state.enemies.push(removed);
  expect(tracker.step(state, "playing", 0, null).enemiesSpawned).toEqual([removed]);

  expect(tracker.step(state, "ended", 0, result).ended).toBe(result);
  expect(tracker.step(state, "ended", 0, result).ended).toBeNull();

  tracker.reset();
  expect(tracker.step(state, "home", 3, null)).toMatchObject({
    countdownTick: 3,
    enemiesSpawned: [],
    shotsFired: 0,
    ended: null,
  });
});
