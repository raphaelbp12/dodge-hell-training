import { expect } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import type { SimulationInput, Vector2 } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

/** Support for the Drummer Kaguya tests: one phase is run on its own, as a drill of that phase. Headings: 0 east, 90 south. */
export const CONFIG = encounterConfigOf("drummer-kaguya");
export const STEP = CONFIG.simulation.fixedStepSeconds;
export const SEED = 20261219;
export const SLOW = 120_000; // a CPU-starved runner needs room for thousands of steps
/** A shot is first seen at most three steps after its time on the sheet. */
export const SLACK = 3 * STEP + 1e-9;

export type State = ReturnType<typeof createSimulation>;
export type Shot = { projectile: string; time: number; position: Vector2; bearing: number };
export type Run = {
  shots: Shot[];
  boss: Vector2[]; // one entry per step, from step 1
  lantern: (Vector2 | null)[];
  end: string;
  seconds: number;
  hits: { time: number; damage: number }[];
};

export const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Smallest angle between two bearings, in degrees. */
export const apart = (a: number, b: number) => Math.abs(wrap(a - b + 180) - 180);
export const polar = (radius: number, degrees: number): Vector2 => ({
  x: radius * Math.cos((degrees * Math.PI) / 180),
  y: radius * Math.sin((degrees * Math.PI) / 180),
});
export const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);

type FightOptions = { phase: number; seconds: number; player?: Vector2; input?: (state: State) => SimulationInput; seed?: number };

/** Runs one phase (index from 0) for `seconds`, the player immortal in a far corner unless `input` moves it. */
export function fight({ phase, seconds, player = { x: -6.5, y: 8 }, input, seed = SEED }: FightOptions): Run {
  const state = createSimulation(CONFIG, seed, { drill: { phaseIndices: [phase], loop: false } });
  state.player.positionTiles = { ...player };
  const run: Run = { shots: [], boss: [], lantern: [], end: "", seconds: 0, hits: [] };
  const seen = new Set<number>();
  while (state.phase === "playing" && state.elapsedSeconds < seconds) {
    state.player.healthHp = 1e9;
    const result = advanceSimulation(state, STEP, input ? input(state) : IDLE_INPUT);
    for (const hit of result.acceptedHits) run.hits.push({ time: state.elapsedSeconds, damage: hit.damageHp });
    run.boss.push({ ...state.enemies.find((enemy) => enemy.archetypeId === "kaguya-drummer")!.positionTiles });
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === "kaguya-lantern");
    run.lantern.push(lantern ? { ...lantern.positionTiles } : null);
    for (const shard of state.shards) {
      if (seen.has(shard.id)) continue;
      seen.add(shard.id);
      run.shots.push({
        projectile: shard.projectileId,
        time: state.elapsedSeconds,
        position: { ...shard.spawnPositionTiles },
        bearing: wrap((shard.spawnOrientationRadians * 180) / Math.PI),
      });
    }
  }
  run.end = state.phase;
  run.seconds = state.elapsedSeconds;
  return run;
}

/** Where the boss stands at `time`. */
export const bossAt = (run: Run, time: number): Vector2 => run.boss[Math.min(run.boss.length - 1, Math.round(time / STEP) - 1)]!;

/** The shots of `projectile` that appeared within SLACK of `time`. */
export const volleyAt = (run: Run, projectile: string, time: number): Shot[] =>
  run.shots.filter((shot) => shot.projectile === projectile && shot.time >= time - 1e-9 && shot.time <= time + SLACK);

export type Expected = { x?: number; y?: number; bearing?: number };

/**
 * The volley has exactly the expected shots: each one is matched by exactly one shot at its place (within `tiles`) and,
 * when given, its heading (within `degrees`). An origin given as `from` replaces the places of all of them.
 */
export function expectVolley(
  run: Run,
  projectile: string,
  time: number,
  expected: Expected[],
  { tiles = 0.05, degrees = 0.6, from }: { tiles?: number; degrees?: number; from?: Vector2 } = {},
): void {
  const volley = volleyAt(run, projectile, time);
  expect(volley, `${projectile} at ${time}`).toHaveLength(expected.length);
  for (const want of expected) {
    const place = from ?? (want.x === undefined ? undefined : { x: want.x, y: want.y! });
    const matches = volley.filter(
      (shot) =>
        (place === undefined || distance(shot.position, place) <= tiles) &&
        (want.bearing === undefined || apart(shot.bearing, want.bearing) <= degrees),
    );
    expect(matches, `${projectile} at ${time}: ${JSON.stringify(want)}`).toHaveLength(1);
  }
}

/** Expected shots with one place and several headings, or several places with one heading. */
export const headings = (bearings: number[]): Expected[] => bearings.map((bearing) => ({ bearing }));
