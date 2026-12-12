import { expect, test } from "vitest";
import { encounterConfigOf } from "../../config/encounter";
import { advanceSimulation, createSimulation } from "../../simulation/simulation";
import { IDLE_INPUT as idle } from "../../simulation/test-support";
import { FrameEventTracker, GRAZE_RADIUS_TILES, MAX_GRAZES_PER_FRAME } from "./frame-events";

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
    grazes: [],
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

test("a shard grazes once, only in play, never after a hit, capped per frame", () => {
  const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let step = 0; step < 600 && state.shards.length < 6; step++)
    advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
  expect(state.shards.length).toBeGreaterThanOrEqual(6);
  const [a, b, ...rest] = state.shards;
  const park = (shard: typeof a, dx: number) => {
    shard!.positionTiles = { x: state.player.positionTiles.x + dx, y: state.player.positionTiles.y };
  };
  const far = GRAZE_RADIUS_TILES + 5;
  for (const shard of state.shards) park(shard, far);
  const tracker = new FrameEventTracker();
  expect(tracker.step(state, "playing", 0, null).grazes).toEqual([]);
  park(a, GRAZE_RADIUS_TILES - 0.1);
  expect(tracker.step(state, "home", 0, null).grazes).toEqual([]);
  const first = tracker.step(state, "playing", 0, null).grazes;
  expect(first).toEqual([a!.positionTiles]);
  expect(tracker.step(state, "playing", 0, null).grazes).toEqual([]);
  park(a, far);
  park(a, GRAZE_RADIUS_TILES - 0.1);
  expect(tracker.step(state, "playing", 0, null).grazes).toEqual([]); // once per shard id
  b!.hasHitPlayer = true;
  park(b, 0.1);
  expect(tracker.step(state, "playing", 0, null).grazes).toEqual([]);
  for (const shard of rest) park(shard, 0.2);
  expect(tracker.step(state, "playing", 0, null).grazes.length).toBeLessThanOrEqual(
    MAX_GRAZES_PER_FRAME,
  );
  tracker.reset();
  expect(tracker.step(state, "playing", 0, null).grazes).toEqual([]); // baseline
  expect(tracker.step(state, "playing", 0, null).grazes).toContainEqual(a!.positionTiles);
});
