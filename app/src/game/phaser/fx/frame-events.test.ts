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
  const first = tracker.step(state, "countdown", 3, null);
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
  expect(tracker.step(state, "countdown", 2.5, null).countdownTick).toBeNull();
  expect(tracker.step(state, "countdown", 2, null).countdownTick).toBe(2);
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
  expect(tracker.step(state, "countdown", 3, null)).toMatchObject({
    countdownTick: 3,
    enemiesSpawned: [],
    shotsFired: 0,
    ended: null,
  });
});

test("a shard grazes once, when it leaves the radius or expires there, only in play, never when it hits, capped per frame", () => {
  const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const needed = 3 + MAX_GRAZES_PER_FRAME + 1;
  for (let step = 0; step < 1200 && state.shards.length < needed; step++)
    advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
  expect(state.shards.length).toBeGreaterThanOrEqual(needed);
  const [a, b, c, ...rest] = state.shards;
  const park = (shard: typeof a, dx: number) => {
    shard!.positionTiles = { x: state.player.positionTiles.x + dx, y: state.player.positionTiles.y };
    return shard!.positionTiles;
  };
  const near = GRAZE_RADIUS_TILES - 0.1;
  const far = GRAZE_RADIUS_TILES + 5;
  const grazes = (phase: "countdown" | "playing" = "playing") =>
    tracker.step(state, phase, 0, null).grazes;
  for (const shard of state.shards) park(shard, far);
  const tracker = new FrameEventTracker();
  expect(grazes()).toEqual([]); // baseline

  park(a, near);
  expect(grazes("countdown")).toEqual([]);
  park(a, far);
  expect(grazes("countdown")).toEqual([]); // a pass outside play is never a graze
  park(a, near);
  expect(grazes()).toEqual([]); // inside: it may still hit
  const passed = park(a, near - 0.05);
  expect(grazes()).toEqual([]);
  park(a, far);
  expect(grazes()).toEqual([passed]); // left the radius: the last position inside
  park(a, near);
  expect(grazes()).toEqual([]);
  expect(grazes()).toEqual([]);
  park(a, far);
  expect(grazes()).toEqual([]); // once per shard id, however long it lingers inside

  park(b, near);
  expect(grazes()).toEqual([]);
  b!.hasHitPlayer = true;
  park(b, 0.1);
  expect(grazes()).toEqual([]);
  park(b, far);
  expect(grazes()).toEqual([]); // a hit is never a graze

  const expiredAt = park(c, near);
  expect(grazes()).toEqual([]);
  const cIndex = state.shards.indexOf(c!);
  state.shards.splice(cIndex, 1);
  expect(grazes("countdown")).toEqual([]); // expired outside play
  state.shards.splice(cIndex, 0, c!);
  expect(grazes()).toEqual([]);
  state.shards.splice(cIndex, 1);
  expect(grazes()).toEqual([expiredAt]); // expired inside without hitting

  for (const shard of rest) park(shard, near);
  expect(grazes()).toEqual([]);
  for (const shard of rest) park(shard, far);
  expect(grazes()).toHaveLength(MAX_GRAZES_PER_FRAME);

  tracker.reset();
  park(a, near);
  expect(grazes()).toEqual([]); // baseline
  expect(grazes()).toEqual([]);
  park(a, far);
  expect(grazes()).toHaveLength(1); // a reset forgets which shards grazed
});

function baselineTracker() {
  const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
  const tracker = new FrameEventTracker();
  tracker.step(state, "playing", 0, null);
  return { state, tracker };
}

test("an unchanged frame reports no removal, no shots and no phase change", () => {
  const { state, tracker } = baselineTracker();
  expect(tracker.step(state, "playing", 0, null)).toMatchObject({
    enemiesRemoved: [],
    enemiesSpawned: [],
    shotsFired: 0,
    phaseChange: null,
  });
});

test("shots fired is the number of new shard ids since the previous frame", () => {
  const { state, tracker } = baselineTracker();
  state.nextShardId += 3;
  expect(tracker.step(state, "playing", 0, null).shotsFired).toBe(3);
  expect(tracker.step(state, "playing", 0, null).shotsFired).toBe(0);
});

test("only the primary enemy's phase drives a phase change", () => {
  const { state, tracker } = baselineTracker();
  const primary = state.enemies.find((e) => e.archetypeId === state.config.primaryArchetypeId)!;
  state.enemies.unshift({ ...primary, id: 9999, archetypeId: "decoy", phaseIndex: primary.phaseIndex + 1 });
  expect(tracker.step(state, "playing", 0, null).phaseChange).toBeNull();
});

test("the countdown ticks only in the countdown, never for zero, and not again for the same second", () => {
  const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
  const zero = new FrameEventTracker();
  expect(zero.step(state, "countdown", 0, null).countdownTick).toBeNull();
  const tracker = new FrameEventTracker();
  expect(tracker.step(state, "playing", 2, null).countdownTick).toBeNull();
  expect(tracker.step(state, "countdown", 2, null).countdownTick).toBe(2);
  expect(tracker.step(state, "countdown", 1.5, null).countdownTick).toBeNull();
});

test("started fires once, on the countdown to playing change only", () => {
  const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
  const tracker = new FrameEventTracker();
  const started = (phase: "countdown" | "playing") => tracker.step(state, phase, 1, null).started;
  expect([started("playing"), started("playing")]).toEqual([false, false]);
  tracker.reset();
  expect([started("countdown"), started("countdown"), started("playing"), started("playing")]).toEqual([
    false,
    false,
    true,
    false,
  ]);
});

test("the end of an attempt is reported again after a reset", () => {
  const { state, tracker } = baselineTracker();
  expect(tracker.step(state, "ended", 0, result).ended).toBe(result);
  tracker.reset();
  tracker.step(state, "playing", 0, null);
  expect(tracker.step(state, "ended", 0, result).ended).toBe(result);
});

test("a shard exactly at the graze radius grazes", () => {
  const { state, tracker } = baselineTracker();
  for (let step = 0; step < 600 && state.shards.length < 1; step++)
    advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
  tracker.reset();
  state.player.positionTiles = { x: 0, y: 0 };
  const [shard] = state.shards;
  state.shards.length = 0;
  state.shards.push(shard!);
  shard!.hasHitPlayer = false;
  shard!.positionTiles = { x: GRAZE_RADIUS_TILES, y: 0 };
  tracker.step(state, "playing", 0, null);
  tracker.step(state, "playing", 0, null);
  shard!.positionTiles = { x: GRAZE_RADIUS_TILES + 1, y: 0 };
  expect(tracker.step(state, "playing", 0, null).grazes).toHaveLength(1);
});
