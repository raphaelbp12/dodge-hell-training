import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import type { EnemyState, SimulationInput, Vector2 } from "../models";
import { hasCondition } from "./conditions";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// Beauty is Solitary against its source sheet (docs/exalted-sanctum/moonlight-village.md). The expected numbers are the
// source's, typed here and not read from our data. Headings: 0 east, 90 south, y points south.
const CONFIG = encounterConfigOf("dancer-miko");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261219;
const SLOW = 60_000; // one fight is 3,600 steps; a CPU-starved runner needs room
/** A shot is first seen at most two steps after its time on the sheet, and has then flown for at most as long. */
const TIME_SLACK = 2 * STEP + 1e-9;
const FLOWN_TILES = 6 * TIME_SLACK;

type State = ReturnType<typeof createSimulation>;
type Shot = { projectile: string; time: number; position: Vector2; bearing: number };
type Run = { shots: Shot[]; lantern: { time: number; position: Vector2 }[]; tracks: Map<string, { age: number; offset: Vector2 }[]>; conditions: boolean; end: string; seconds: number };

const lanternOf = (state: State): EnemyState | undefined => state.enemies.find((enemy) => enemy.archetypeId === "miko-lantern");
const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Smallest angle between two bearings, in degrees. */
const apart = (a: number, b: number) => Math.abs(wrap(a - b + 180) - 180);
const polar = (radius: number, degrees: number): Vector2 => ({
  x: radius * Math.cos((degrees * Math.PI) / 180),
  y: radius * Math.sin((degrees * Math.PI) / 180),
});

function fight(input: (state: State) => SimulationInput, start?: Vector2): Run {
  const state = createSimulation(CONFIG, SEED, { drill: { phaseIndices: [0], loop: false } });
  if (start) state.player.positionTiles = { ...start };
  const run: Run = { shots: [], lantern: [], tracks: new Map(), conditions: true, end: "", seconds: 0 };
  const seen = new Set<number>();
  const followed = new Map<number, { projectile: string; from: Vector2; bearing: number }>();
  while (state.phase === "playing" && state.elapsedSeconds < 90) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, STEP, input(state));
    const lantern = lanternOf(state);
    if (lantern) run.lantern.push({ time: state.elapsedSeconds, position: { ...lantern.positionTiles } });
    if (state.ticksElapsed > 1 && state.phase === "playing")
      run.conditions &&= hasCondition(state.player, "sick") && hasCondition(state.player, "drought");
    for (const shard of state.shards) {
      const follow = followed.get(shard.id);
      // Offsets from the launch point, turned so that the launch bearing is east.
      if (follow) {
        const dx = shard.positionTiles.x - follow.from.x;
        const dy = shard.positionTiles.y - follow.from.y;
        const cos = Math.cos(follow.bearing);
        const sin = Math.sin(follow.bearing);
        run.tracks.get(follow.projectile)!.push({ age: shard.ageSeconds, offset: { x: dx * cos + dy * sin, y: dy * cos - dx * sin } });
      }
      if (seen.has(shard.id)) continue;
      seen.add(shard.id);
      run.shots.push({
        projectile: shard.projectileId,
        time: state.elapsedSeconds,
        position: { ...shard.positionTiles },
        bearing: wrap((shard.spawnOrientationRadians * 180) / Math.PI),
      });
      if (!run.tracks.has(shard.projectileId)) {
        run.tracks.set(shard.projectileId, []);
        followed.set(shard.id, { projectile: shard.projectileId, from: { ...shard.spawnPositionTiles }, bearing: shard.spawnOrientationRadians });
      }
    }
  }
  run.end = state.phase;
  run.seconds = state.elapsedSeconds;
  return run;
}

let memo: Run | undefined;
/** Alone in a corner: the lantern's circle passes over the start point, which would speed the clock up. */
const idleRun = (): Run => (memo ??= fight(() => idle, { x: -6.5, y: 8 }));

/** The shots of one projectile, grouped by the step in which they appeared. */
function volleysOf(run: Run, projectile: string): Shot[][] {
  const volleys = new Map<number, Shot[]>();
  for (const shot of run.shots)
    if (shot.projectile === projectile) volleys.set(shot.time, [...(volleys.get(shot.time) ?? []), shot]);
  return [...volleys.values()];
}

/** Every expected bearing has exactly one shot within `slack` degrees of it. */
function expectBearings(volley: Shot[], expected: number[], slack: number): void {
  expect(volley).toHaveLength(expected.length);
  for (const bearing of expected) expect(volley.filter((shot) => apart(shot.bearing, bearing) <= slack)).toHaveLength(1);
}

test("Dancer Miko stands still at the centre with one lantern, and the player starts 4 tiles south, Sick and in Drought", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED);
  expect(CONFIG.rulesVersion).toBe("dancer-miko-paladin-v2");
  expect(state.player.positionTiles).toEqual({ x: 0, y: 4 });
  for (let step = 0; step < 120; step++) advanceSimulation(state, STEP, idle);
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toEqual(["miko-dancer", "miko-lantern"]);
  expect(state.enemies[0].positionTiles).toEqual({ x: 0, y: 0 });
  expect(idleRun().conditions).toBe(true);
});

test("the fight clears after 60 s alone, and in 36 s beside the lantern (the source's 5/3 times as fast within 1.75 tiles)", { timeout: SLOW }, () => {
  expect(idleRun().end).toBe("cleared");
  expect(idleRun().seconds).toBeCloseTo(60, 1);
  const near = fight((state) => {
    const lantern = lanternOf(state)?.positionTiles ?? { x: 0, y: 0 };
    const move = { x: lantern.x - state.player.positionTiles.x, y: lantern.y - state.player.positionTiles.y };
    return Math.hypot(move.x, move.y) > 0.5 ? { ...idle, moveVector: move } : idle;
  });
  expect(near.end).toBe("cleared");
  // 60 s / (5/3) = 36 s; walking up to the lantern from 4 tiles away adds the rest.
  expect(near.seconds).toBeGreaterThanOrEqual(36);
  expect(near.seconds).toBeLessThan(37);
});

test("the lantern chases the source's circling point at 3 tiles/s and is on its circle from 1.95 s on", { timeout: SLOW }, () => {
  const rows = idleRun().lantern;
  // The source's chase: a walker from the centre that steps toward the point on the circle at -37 + 20.1 t degrees.
  let walker = { x: 0, y: 0 };
  const chase = new Map<number, Vector2>();
  for (let tick = 1; tick <= 240; tick++) {
    const target = polar(4.8, -37 + 20.1 * tick * STEP);
    const step = Math.min(3 * STEP, distance(walker, target));
    const heading = Math.atan2(target.y - walker.y, target.x - walker.x);
    walker = { x: walker.x + step * Math.cos(heading), y: walker.y + step * Math.sin(heading) };
    chase.set(tick, walker);
  }
  for (const row of rows.filter((entry) => entry.time > 0.2 && entry.time < 3.9)) {
    const tick = Math.round(row.time / STEP);
    expect(distance(row.position, chase.get(tick)!)).toBeLessThan(0.15);
  }
  const onRing = rows.filter((row) => row.time > 2);
  expect(onRing.length).toBeGreaterThan(3000);
  for (const row of onRing) expect(distance(row.position, polar(4.8, -37 + 20.1 * row.time))).toBeLessThan(0.1);
});

test("two spirals of five petals leave Miko every 0.6 s, one turning back 33 degrees and one turning on 39", { timeout: SLOW }, () => {
  for (const [projectile, start, advance] of [
    ["miko-petal-clockwise", 306, -33],
    ["miko-petal-counter-clockwise", 342, 39],
  ] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    expect(volleys.length).toBeGreaterThanOrEqual(99);
    volleys.forEach((volley, index) => {
      expect(Math.abs(volley[0].time - index * 0.6)).toBeLessThanOrEqual(TIME_SLACK);
      expectBearings(volley, [0, 72, 144, 216, 288].map((arm) => start + advance * index + arm), 0.01);
      for (const shot of volley) expect(distance(shot.position, { x: 0, y: 0 })).toBeLessThanOrEqual(FLOWN_TILES);
    });
  }
});

test("a petal's bearing from Miko swings by 70 degrees over its life while it slows down", { timeout: SLOW }, () => {
  for (const [projectile, speed, acceleration, slowest, life, swing] of [
    ["miko-petal-clockwise", 4, -0.8, 0.7, 5, 70],
    ["miko-petal-counter-clockwise", 3.3, -0.6, 0.6, 7, -70],
  ] as const) {
    const track = idleRun().tracks.get(projectile)!;
    expect(track.at(-1)!.age).toBeGreaterThan(life - 0.1);
    const slowingSeconds = (slowest - speed) / acceleration;
    for (const { age, offset } of track) {
      const slowing = Math.min(age, slowingSeconds);
      const flown = speed * slowing + (acceleration * slowing ** 2) / 2 + slowest * (age - slowing);
      expect(distance(offset, polar(flown, (swing * age) / life))).toBeLessThan(0.1);
    }
  }
});

test("four bolts of each speed fly in from 12 tiles out, on one wheel that turns from the start of the phase", { timeout: SLOW }, () => {
  for (const [projectile, from, every] of [
    ["miko-bolt-4-5", 8, 2.8],
    ["miko-bolt-5", 8, 2.8],
    ["miko-bolt-3", 9.5, 2.8],
    ["miko-bolt-6", 9.5, 4.2],
    ["miko-bolt-3-5", 10.9, 2.8],
  ] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    expect(volleys).toHaveLength(Math.floor((60 - 2 * STEP - from) / every) + 1);
    volleys.forEach((volley, index) => {
      const time = from + index * every;
      expect(Math.abs(volley[0].time - time)).toBeLessThanOrEqual(TIME_SLACK);
      const arms = [0, 90, 180, 270].map((arm) => arm - 20.3 * time);
      expectBearings(volley, arms.map((arm) => arm + 180), 1);
      for (const arm of arms) expect(Math.min(...volley.map((shot) => distance(shot.position, polar(12, arm))))).toBeLessThan(FLOWN_TILES + 0.2);
    });
  }
});

test("eight emitters outside the walls seal the corners with fans of three leaves 15 degrees apart", { timeout: SLOW }, () => {
  const leaves = idleRun().shots.filter((shot) => shot.projectile === "miko-leaf");
  let counted = 0;
  for (const [x, y, centre, from, every] of [
    [4.8, -10, 45, 0, 0.8],
    [-4.8, -10, 135, 0, 0.8],
    [-4.8, 10, 225, 0, 0.8],
    [4.8, 10, 315, 0, 0.8],
    [8, -6.8, 225, 1, 1],
    [-8, -6.8, 315, 1, 1],
    [-8, 6.8, 45, 1, 1],
    [8, 6.8, 135, 1, 1],
  ] as const) {
    const own = leaves.filter((shot) => distance(shot.position, { x, y }) < 1);
    counted += own.length;
    const middles = new Set<number>();
    for (let index = 0; index * 3 < own.length; index++) {
      const fan = own.slice(index * 3, index * 3 + 3);
      expect(Math.abs(fan[0].time - (from + index * every))).toBeLessThanOrEqual(TIME_SLACK);
      const turns = fan.map((shot) => wrap(shot.bearing - centre + 180) - 180).sort((a, b) => a - b);
      expect(turns[1] - turns[0]).toBeCloseTo(15, 5);
      expect(turns[2] - turns[1]).toBeCloseTo(15, 5);
      expect(Math.abs(turns[1])).toBeLessThanOrEqual(17.5 + 1e-9);
      middles.add(Math.round(turns[1] * 100));
    }
    expect(own.length / 3).toBeGreaterThanOrEqual(Math.floor((60 - 2 * STEP - from) / every));
    // The bearing swings by any multiple of 2.5 degrees within 17.5: nearly all 15 steps are drawn in a minute.
    expect(middles.size).toBeGreaterThanOrEqual(13);
    for (const middle of middles) expect(Math.abs(middle % 250)).toBe(0);
  }
  expect(counted).toBe(leaves.length);
});
