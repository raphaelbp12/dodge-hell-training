import { expect } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import type { SimulationInput, Vector2 } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// Shared by the Dancer Miko phase tests: record a few simulated seconds of one phase, then compare with the sheet's numbers.
// Headings: 0 east, 90 south, y points south. Every expected number in a test is typed from the sheet, never read from our data.
export const MIKO = encounterConfigOf("dancer-miko");
export const STEP = MIKO.simulation.fixedStepSeconds;
export const SLOW = 60_000;
/** A shot is first seen at most two steps after its time on the sheet, and has then flown for at most as long. */
export const TIME_SLACK = 2 * STEP + 1e-9;

export type Shot = { projectile: string; time: number; position: Vector2; bearing: number };
export type Sample = { time: number; position: Vector2 };
export type Recording = {
  shots: Shot[];
  /** Shots that changed into another projectile (a staged shot), as they are after the change. */
  changes: Shot[];
  tracks: Map<string, Sample[]>;
  end: string;
  seconds: number;
};
type State = ReturnType<typeof createSimulation>;

export const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);
export const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Smallest angle between two bearings, in degrees. */
export const apart = (a: number, b: number) => Math.abs(wrap(a - b + 180) - 180);
export const polar = (radius: number, degrees: number): Vector2 => ({
  x: radius * Math.cos((degrees * Math.PI) / 180),
  y: radius * Math.sin((degrees * Math.PI) / 180),
});

/** Records `seconds` of one phase (by id) with an unhittable player standing at `player`. Tracks hold each archetype's positions by step. */
export function record(options: { phase: string; seconds: number; player?: Vector2; input?: (state: State) => SimulationInput; seed?: number }): Recording {
  const { phase, seconds, player = { x: -6.5, y: 8 }, input, seed = 20261219 } = options;
  const index = MIKO.archetypes["miko-dancer"]!.phases.findIndex((entry) => entry.id === phase);
  expect(index, `phase ${phase} exists`).toBeGreaterThanOrEqual(0);
  const state = createSimulation(MIKO, seed, { drill: { phaseIndices: [index], loop: false } });
  state.player.positionTiles = { ...player };
  const rec: Recording = { shots: [], changes: [], tracks: new Map(), end: "", seconds: 0 };
  const seen = new Set<number>();
  const kind = new Map<number, string>();
  while (state.phase === "playing" && state.elapsedSeconds < seconds) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, STEP, input ? input(state) : IDLE_INPUT);
    for (const enemy of state.enemies) {
      const list = rec.tracks.get(enemy.archetypeId) ?? [];
      list.push({ time: state.elapsedSeconds, position: { ...enemy.positionTiles } });
      rec.tracks.set(enemy.archetypeId, list);
    }
    for (const shard of state.shards) {
      if (kind.has(shard.id) && kind.get(shard.id) !== shard.projectileId)
        rec.changes.push({ projectile: shard.projectileId, time: state.elapsedSeconds, position: { ...shard.positionTiles }, bearing: wrap((shard.spawnOrientationRadians * 180) / Math.PI) });
      kind.set(shard.id, shard.projectileId);
      if (seen.has(shard.id)) continue;
      seen.add(shard.id);
      rec.shots.push({
        projectile: shard.projectileId,
        time: state.elapsedSeconds,
        position: { ...shard.positionTiles },
        bearing: wrap((shard.spawnOrientationRadians * 180) / Math.PI),
      });
    }
  }
  rec.end = state.phase;
  rec.seconds = state.elapsedSeconds;
  return rec;
}

/** The shots of one projectile, grouped by the step in which they appeared. */
export function volleysOf(rec: Recording, projectile: string, where: (shot: Shot) => boolean = () => true): Shot[][] {
  const volleys = new Map<number, Shot[]>();
  for (const shot of rec.shots)
    if (shot.projectile === projectile && where(shot)) volleys.set(shot.time, [...(volleys.get(shot.time) ?? []), shot]);
  return [...volleys.values()];
}

/** Where an archetype stood at `time`, to the nearest step. */
export function placeAt(rec: Recording, archetype: string, time: number): Vector2 {
  const list = rec.tracks.get(archetype)!;
  expect(list.at(-1)!.time, `${archetype} is still there at ${time}`).toBeGreaterThanOrEqual(time - 2 * STEP);
  return list.reduce((best, sample) => (Math.abs(sample.time - time) < Math.abs(best.time - time) ? sample : best)).position;
}

/** Every expected bearing has exactly one shot within `slack` degrees of it, and no other shot is in the volley. */
export function expectBearings(volley: Shot[], expected: number[], slack = 0.05): void {
  expect(volley).toHaveLength(expected.length);
  for (const bearing of expected) expect(volley.filter((shot) => apart(shot.bearing, bearing) <= slack)).toHaveLength(1);
}

/** The volley appeared within the slack of `time` and at most `flown` tiles from `origin`. */
export function expectVolleyAt(volley: Shot[], time: number, origin: Vector2, tolerance = 0.05): void {
  expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
  for (const shot of volley) expect(distance(shot.position, origin)).toBeLessThanOrEqual(tolerance + 12 * TIME_SLACK);
}

/** The shots of one projectile that appeared within `slack` of `time`. */
export function shotsAt(rec: Recording, projectile: string, time: number, slack = TIME_SLACK): Shot[] {
  return rec.shots.filter((shot) => shot.projectile === projectile && Math.abs(shot.time - time) <= slack);
}

/** Every expected bearing has a shot within `slack` degrees in this list (other shots may be there too). */
export function expectHasBearings(shots: Shot[], expected: readonly number[], slack = 0.05): void {
  for (const bearing of expected) expect(shots.filter((shot) => apart(shot.bearing, bearing) <= slack).length, `bearing ${bearing}`).toBeGreaterThanOrEqual(1);
}

/** The phase of the boss with this id. */
export const phaseOf = (id: string) => MIKO.archetypes["miko-dancer"]!.phases.find((entry) => entry.id === id)!;
