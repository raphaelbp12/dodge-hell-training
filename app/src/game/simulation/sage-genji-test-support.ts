// Shared by the Sage Genji simulation tests (docs/exalted-sanctum/sheets/genji.md): runs one phase of the fight with an
// idle player and records every shot at the step it first appears. Headings: 0 east, 90 south, y points south.
import { expect } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import type { SimulationInput, Vector2 } from "../models";
import { hasCondition } from "./conditions";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

export const CONFIG = encounterConfigOf("sage-genji");
export const STEP = CONFIG.simulation.fixedStepSeconds;
export const SLOW = 120_000; // a CPU-starved runner needs room
/** A shot is first seen at most two steps after its time on the sheet, and has then flown for at most as long. */
export const TIME_SLACK = 2 * STEP + 1e-9;

export type Shot = { projectile: string; time: number; position: Vector2; bearing: number };
export type Tracked = { time: number; position: Vector2 };
export type Run = {
  shots: Shot[];
  boss: Tracked[];
  lantern: Tracked[];
  silenced: boolean;
  seconds: number;
  end: string;
};

export const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);
export const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Smallest angle between two bearings, in degrees. */
export const apart = (a: number, b: number) => Math.abs(wrap(a - b + 180) - 180);
export const polar = (radius: number, degrees: number): Vector2 => ({
  x: radius * Math.cos((degrees * Math.PI) / 180),
  y: radius * Math.sin((degrees * Math.PI) / 180),
});

/** Runs phase `phase` (0-based; later phases through a drill) for `seconds` of the fight, the player parked at `start`. */
export function watch(phase: number, seconds: number, start: Vector2 = { x: -6.5, y: 8 }, input: (state: ReturnType<typeof createSimulation>) => SimulationInput = () => idle): Run {
  const state = createSimulation(CONFIG, 20261219, phase < 0 ? undefined : { drill: { phaseIndices: [phase], loop: false } });
  state.player.positionTiles = { ...start };
  const run: Run = { shots: [], boss: [], lantern: [], silenced: true, seconds: 0, end: "" };
  const seen = new Set<number>();
  while (state.phase === "playing" && state.elapsedSeconds < seconds) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, STEP, input(state));
    const time = state.elapsedSeconds;
    for (const enemy of state.enemies) {
      if (enemy.archetypeId === "genji-sage") run.boss.push({ time, position: { ...enemy.positionTiles } });
      if (enemy.archetypeId === "genji-lantern") run.lantern.push({ time, position: { ...enemy.positionTiles } });
    }
    run.silenced &&= state.ticksElapsed < 2 || hasCondition(state.player, "silenced");
    for (const shard of state.shards) {
      if (seen.has(shard.id)) continue;
      seen.add(shard.id);
      run.shots.push({ projectile: shard.projectileId, time, position: { ...shard.positionTiles }, bearing: wrap((shard.spawnOrientationRadians * 180) / Math.PI) });
    }
  }
  run.seconds = state.elapsedSeconds;
  run.end = state.phase;
  return run;
}

/** The shots of one projectile, grouped by the step in which they appeared, in time order. */
export function volleysOf(run: Run, projectile: string, keep: (shot: Shot) => boolean = () => true): Shot[][] {
  const volleys = new Map<number, Shot[]>();
  for (const shot of run.shots)
    if (shot.projectile === projectile && keep(shot)) volleys.set(shot.time, [...(volleys.get(shot.time) ?? []), shot]);
  return [...volleys.values()];
}

/** The shots of one projectile that left within `radius` tiles of `place`. */
export const from = (run: Run, projectile: string, place: Vector2, radius = 0.15): Shot[] =>
  run.shots.filter((shot) => shot.projectile === projectile && distance(shot.position, place) <= radius);

/** The shots match the expected bearings one for one, each within `slack` degrees. */
export function expectBearings(volley: Shot[], expected: number[], slack: number): void {
  expect(volley).toHaveLength(expected.length);
  const left = [...volley];
  for (const bearing of expected) {
    const index = left.findIndex((shot) => apart(shot.bearing, bearing) <= slack);
    expect(index, `a shot near ${bearing} of ${left.map((shot) => shot.bearing.toFixed(2)).join(" ")}`).toBeGreaterThanOrEqual(0);
    left.splice(index, 1);
  }
}

/** The times on `times` are each matched by one volley within the slack, in order. */
export function expectTimes(volleys: Shot[][], times: number[]): void {
  expect(volleys).toHaveLength(times.length);
  volleys.forEach((volley, index) => expect(Math.abs(volley[0]!.time - times[index]!)).toBeLessThanOrEqual(TIME_SLACK));
}

export const atTime = (rows: Tracked[], time: number): Vector2 => rows.reduce((best, row) => (Math.abs(row.time - time) < Math.abs(best.time - time) ? row : best)).position;

/** A full circle of `n` shots whose start angle is one of `k` evenly spaced values from `lo` (the sheet's random circle). */
export function expectRandomCircle(volley: Shot[], n: number, lo: number, span: number, k: number): number {
  expect(volley).toHaveLength(n);
  const rest = volley.map((shot) => wrap(shot.bearing - lo)).sort((a, b) => a - b);
  // The start is the one shot within `span` of `lo`; the others are 360 / n further round each.
  const start = rest.find((angle) => angle < span - 1e-6 || angle > 360 - 1e-6) ?? Number.NaN;
  expect(start, "a start angle inside the range").not.toBeNaN();
  const onGrid = (start * k) / span;
  expect(Math.abs(onGrid - Math.round(onGrid)), "a start angle on the grid").toBeLessThan(0.01);
  const heads = volley.map((shot) => wrap(shot.bearing - lo - start)).sort((a, b) => a - b);
  heads.forEach((angle, index) => expect(Math.min(Math.abs(angle - (360 * index) / n), 360 - Math.abs(angle - (360 * index) / n))).toBeLessThan(0.01));
  return start;
}
