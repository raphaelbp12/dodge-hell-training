import { describe, expect, test } from "vitest";
import { AUTHORED_PROJECTILES } from "../config/data";
import { encounterConfigOf, projectileOf } from "../config/encounter";
import type { ShardState } from "../models";
import { phaseViewOf } from "../phaser/view";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// Plan V59 DC-V59-26/27: Orrery's second phase, Eclipse, through the fixed-step simulation on the shipped data.
// "Step n" is the n-th fixed update, at n/60 s. Bearings: 0 east, growing clockwise on screen (y points south).

const CONFIG = encounterConfigOf("orrery");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261215;
/** DC-V59-30: Transit comes between Clockwork and Eclipse. */
const TRANSIT = 1;
const ECLIPSE = 2;
const CAGE_RING_TILES = 9.75;
const ARENA_RADIUS_TILES = 11.5;
/** Eclipse's own attacks wait this long after the phase is entered (its `telegraphSeconds`). */
const EPOCH_STEPS = 180;

type Sim = ReturnType<typeof createSimulation>;
type Vec = { x: number; y: number };
type Fresh = { step: number; shard: ShardState };

const radius = (v: Vec) => Math.hypot(v.x, v.y);
const norm = (degrees: number) => ((degrees % 360) + 360) % 360;
const bearing = (v: Vec) => norm((Math.atan2(v.y, v.x) * 180) / Math.PI);
const gap = (a: number, b: number) => Math.min(norm(a - b), 360 - norm(a - b));
/** The gap between two bearings of a ring whose arms repeat every `period` degrees. */
const armGap = (a: number, b: number, period: number) => {
  const d = (((a - b) % period) + period) % period;
  return Math.min(d, period - d);
};
const of = (state: Sim, id: string) => state.enemies.filter((enemy) => enemy.archetypeId === id);
const tick = (state: Sim) => advanceSimulation(state, STEP, idle);
const countsOf = (state: Sim) =>
  Object.fromEntries(
    [...new Set(state.enemies.map((enemy) => enemy.archetypeId))]
      // A star of the first phase's last wave fades by itself a few seconds into Eclipse.
      .filter((id) => id !== "orrery-star")
      .map((id) => [id, of(state, id).length]),
  );

/** A looped drill of Eclipse alone, entered at step 0, with a player that cannot die. Training has no goal. */
function startEclipse(): Sim {
  const training = { ...CONFIG, surviveSeconds: undefined };
  const state = createSimulation(training, SEED, { drill: { phaseIndices: [ECLIPSE], loop: true } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  return state;
}

/** Runs to step `until` and returns every new shard with the step it first appeared in. */
function record(state: Sim, until: number): Fresh[] {
  const seen = new Set(state.shards.map((shard) => shard.id));
  const found: Fresh[] = [];
  while (state.ticksElapsed < until) {
    tick(state);
    for (const shard of state.shards)
      if (!seen.has(shard.id)) {
        seen.add(shard.id);
        found.push({ step: state.ticksElapsed, shard: structuredClone(shard) });
      }
  }
  return found;
}
const stepsOf = (fresh: Fresh[], projectileId: string) => [
  ...new Set(fresh.filter((f) => f.shard.projectileId === projectileId).map((f) => f.step)),
];
const firedAt = (fresh: Fresh[], projectileId: string, step: number) =>
  fresh.filter((f) => f.shard.projectileId === projectileId && f.step === step).map((f) => f.shard);

const ECLIPSE_MINIONS = {
  "orrery-core": 1,
  "orrery-lamp": 1,
  "orrery-cage-post-inner": 6,
  "orrery-cage-post-outer": 6,
  "orrery-lane-post-near": 8,
  "orrery-lane-post-far": 8,
  "orrery-moon": 2,
};

test("the fight enters Eclipse when Transit's 60 s of the clock have run, and Transit's minions leave", () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: TRANSIT });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const core = () => of(state, "orrery-core")[0];
  // Far from the Lamp, so the clock adds one tick a step.
  const hold = () => {
    state.player.positionTiles = { x: 0, y: -9 };
    tick(state);
  };
  for (let i = 0; i < 3599; i++) hold();
  expect(core().phaseIndex).toBe(TRANSIT);
  expect(phaseViewOf(state)).toMatchObject({ phaseLabel: "Phase 2 - Transit", phaseClockSeconds: 60 });
  hold();
  expect(core().phaseIndex).toBe(ECLIPSE);
  expect(countsOf(state)).toEqual(ECLIPSE_MINIONS);
  expect(phaseViewOf(state)).toMatchObject({ phaseLabel: "Phase 3 - Eclipse", phaseClockSeconds: 60, phaseProgress: 0 });
  expect(state.phase).toBe("playing");
}, 120_000);

test("a drill that starts in Eclipse has the same minions, the Lamp among them", () => {
  const state = startEclipse();
  tick(state);
  expect(countsOf(state)).toEqual(ECLIPSE_MINIONS);
  expect(radius(of(state, "orrery-lamp")[0].positionTiles)).toBeCloseTo(4, 6);
  // The zone still charges on the Eclipse's Lamp.
  const charge = state.surviveZoneChargeSteps;
  for (let i = 0; i < 10; i++) {
    state.player.positionTiles = { ...of(state, "orrery-lamp")[0].positionTiles };
    tick(state);
  }
  expect(state.surviveZoneChargeSteps - charge).toBe(10);
});

describe("the diamond", () => {
  const state = startEclipse();
  const fresh = record(state, 105);
  const lane = [...firedAt(fresh, "orrery-lane-near", 90), ...firedAt(fresh, "orrery-lane-far", 90)];
  /** Signed distance of a shot's line from the centre: positive when it runs clockwise. */
  const signedDistance = (shard: ShardState) =>
    (shard.positionTiles.x * shard.velocityTilesPerSecond.y - shard.positionTiles.y * shard.velocityTilesPerSecond.x) /
    radius(shard.velocityTilesPerSecond);
  const laneIndex = (shard: ShardState) => Math.round(Math.abs(signedDistance(shard)) * Math.SQRT2 - CAGE_RING_TILES);

  test("sixteen posts fire their first shot at step 90 and one every 15 steps", () => {
    expect(lane).toHaveLength(16);
    expect(stepsOf(fresh, "orrery-lane-near")).toEqual([90, 105]);
    expect(stepsOf(fresh, "orrery-lane-far")).toEqual([90, 105]);
    for (const shard of lane) expect(radius(shard.velocityTilesPerSecond)).toBeCloseTo(4, 9);
  });

  test("four lanes a side at (9.75 + n) / sqrt(2) tiles from the centre, alternating direction", () => {
    const perLane = [0, 0, 0, 0];
    for (const shard of lane) {
      const n = laneIndex(shard);
      perLane[n]++;
      expect(Math.abs(signedDistance(shard))).toBeCloseTo((CAGE_RING_TILES + n) / Math.SQRT2, 3);
      expect(signedDistance(shard) > 0).toBe(n % 2 === 0);
      expect(shard.projectileId).toBe(n < 2 ? "orrery-lane-near" : "orrery-lane-far");
      // Each side of the diamond runs along a diagonal.
      expect(armGap(bearing(shard.velocityTilesPerSecond), 45, 90)).toBeCloseTo(0, 6);
    }
    expect(perLane).toEqual([4, 4, 4, 4]);
  });

  test("a shot starts on the cage ring, crosses its whole lane and expires between the ring and the wall", () => {
    for (const shard of lane) {
      const projectile = projectileOf(CONFIG, shard.projectileId);
      if (projectile.type === "bomb" || projectile.motion.kind !== "linear") throw new Error("linear bullet expected");
      const speed = radius(shard.velocityTilesPerSecond);
      const end = {
        x: shard.positionTiles.x + (shard.velocityTilesPerSecond.x / speed) * projectile.motion.rangeTiles,
        y: shard.positionTiles.y + (shard.velocityTilesPerSecond.y / speed) * projectile.motion.rangeTiles,
      };
      expect(radius(shard.positionTiles)).toBeCloseTo(CAGE_RING_TILES, 3);
      expect(radius(end)).toBeGreaterThan(CAGE_RING_TILES - 0.001);
      expect(radius(end)).toBeLessThan(ARENA_RADIUS_TILES);
    }
  });

  test("the player's body does not fit between two lanes", () => {
    const body = AUTHORED_PROJECTILES["orrery-lane-near"].body as { heightTiles: number };
    const playerWidthTiles = Math.max(...CONFIG.player.verticesTiles.map((v) => v.x)) * 2;
    expect(body.heightTiles).toBe(0.3);
    expect(1 / Math.SQRT2 - body.heightTiles).toBeLessThan(playerWidthTiles);
  });
});

describe("the stages", () => {
  const state = startEclipse();
  const fresh = record(state, 2460);
  const cadence = (first: number, every: number, until = 2460) => {
    const steps: number[] = [];
    for (let step = first; step <= until; step += every) steps.push(step);
    return steps;
  };
  const sorted = (steps: number[]) => [...steps].sort((a, b) => a - b);

  test("from 3 s: a five-arm ember spiral every 30 steps, each volley turned 10 degrees clockwise", () => {
    const late = cadence(EPOCH_STEPS + 2175, 30);
    expect(sorted(stepsOf(fresh, "orrery-ember"))).toEqual(sorted([...cadence(EPOCH_STEPS, 30), ...late]));
    for (const [volley, step] of cadence(EPOCH_STEPS, 30, 2340).entries()) {
      const shots = firedAt(fresh, "orrery-ember", step);
      expect(shots).toHaveLength(5);
      for (const shot of shots) expect(armGap(bearing(shot.velocityTilesPerSecond), volley * 10, 72)).toBeLessThan(1e-6);
    }
  });

  test("from 39.25 s: a second ember spiral, half an arm off and turning the other way", () => {
    for (const [volley, step] of cadence(EPOCH_STEPS + 2175, 30).entries()) {
      const shots = firedAt(fresh, "orrery-ember", step);
      expect(shots).toHaveLength(5);
      for (const shot of shots) expect(armGap(bearing(shot.velocityTilesPerSecond), 36 - volley * 10, 72)).toBeLessThan(1e-6);
    }
  });

  test("from 15 s: flares every 180 steps, east and west of the Sun, then south and north", () => {
    const steps = cadence(EPOCH_STEPS + 720, 180);
    expect(stepsOf(fresh, "orrery-flare-slow")).toEqual(steps);
    expect(stepsOf(fresh, "orrery-flare-fast")).toEqual(steps);
    for (const [volley, step] of steps.entries()) {
      const shots = [...firedAt(fresh, "orrery-flare-slow", step), ...firedAt(fresh, "orrery-flare-fast", step)];
      expect(shots).toHaveLength(32);
      for (const shot of shots) {
        const along = volley % 2 === 0 ? shot.positionTiles.x : shot.positionTiles.y;
        const across = volley % 2 === 0 ? shot.positionTiles.y : shot.positionTiles.x;
        expect(Math.hypot(Math.abs(along) - 5, across)).toBeLessThan(0.45);
        // A flare blooms before it bursts: every shot starts slow.
        expect(radius(shot.velocityTilesPerSecond)).toBeCloseTo(0.3, 9);
      }
      expect(shots.filter((shot) => (volley % 2 === 0 ? shot.positionTiles.x : shot.positionTiles.y) > 0)).toHaveLength(16);
    }
  });

  test("from 27 s: a ring of eight comets joins each flare", () => {
    const steps = cadence(EPOCH_STEPS + 1440, 180);
    expect(stepsOf(fresh, "orrery-comet")).toEqual(steps);
    for (const step of steps) expect(firedAt(fresh, "orrery-comet", step)).toHaveLength(16);
  });

  test("each Moon decides every 24 steps whether to throw a star at the centre, and twice as often from 39.2 s", () => {
    // A decision at the epoch and every 0.4 s; a success fires 6 steps (0.1 s) later.
    const first = EPOCH_STEPS + 6;
    const lateFirst = EPOCH_STEPS + 2172 + 6;
    const stars = fresh.filter((f) => f.shard.projectileId === "orrery-moonstar");
    for (const { step } of stars)
      expect((step - first) % 24 === 0 || (step >= lateFirst && (step - lateFirst) % 24 === 0), `step ${step}`).toBe(true);
    // Two Moons, a chance of one half: about one star per decision step. 91 decision steps before the late attack.
    const early = stars.filter((f) => f.step < lateFirst);
    expect(early.length).toBeGreaterThan(60);
    expect(early.length).toBeLessThan(122);
    const speeds = new Set<number>();
    for (const { shard } of stars) {
      // The 60 degree cone, plus the small offset of the emitter from the Moon's centre.
      const inward = { x: -shard.positionTiles.x, y: -shard.positionTiles.y };
      expect(gap(bearing(shard.velocityTilesPerSecond), bearing(inward))).toBeLessThan(32);
      expect(radius(shard.positionTiles)).toBeGreaterThan(CAGE_RING_TILES);
      speeds.add(Number(radius(shard.velocityTilesPerSecond).toFixed(6)));
    }
    expect([...speeds].sort()).toEqual([2, 2.6, 3.2]);
  });
});

// DC-V59-33: Transit has no cage, so a player can be outside the inner ring when Eclipse begins.
describe("the strip outside the inner cage ring", () => {
  test("the outer cage ring starts 3 s after entry, so a player at the rim has time to run in", () => {
    const fresh = record(startEclipse(), EPOCH_STEPS + 30);
    const first = stepsOf(fresh, "orrery-cage-outer")[0];
    expect(Math.abs(first - EPOCH_STEPS)).toBeLessThanOrEqual(1);
    expect(firedAt(fresh, "orrery-cage-outer", first)).toHaveLength(6);
  });

  // The spot of the review of PR #173, two that took no damage before the outer ring, and the one it hits least.
  test.each([
    { x: -4.7, y: -9.75 },
    { x: 7.6, y: 7.6 },
    { x: 7.78, y: 7.78 },
    { x: 9.9, y: -2.65 },
  ])("a player who stands still at ($x, $y) does not live through the phase", (spot) => {
    const state = startEclipse();
    state.debugSettings = { ...state.debugSettings, godMode: false };
    state.player.positionTiles = { ...spot };
    for (let i = 0; i < 3599 && state.phase === "playing"; i++) tick(state);
    expect(state.phase).not.toBe("playing");
    expect(state.player.healthHp).toBeLessThanOrEqual(0);
  });
});

test("the Moons stay outside the cage ring, opposite each other, and turn clockwise at 18 degrees a second", () => {
  const state = startEclipse();
  tick(state);
  const before = of(state, "orrery-moon").map((moon) => bearing(moon.positionTiles));
  for (let i = 0; i < 600; i++) tick(state);
  const moons = of(state, "orrery-moon");
  for (const [index, moon] of moons.entries()) {
    expect(radius(moon.positionTiles)).toBeCloseTo(10.5, 6);
    expect(norm(bearing(moon.positionTiles) - before[index])).toBeCloseTo(180, 4);
  }
  expect(gap(bearing(moons[0].positionTiles), bearing(moons[1].positionTiles))).toBeCloseTo(180, 4);
});

test("a looped Eclipse drill starts again after 60 s of the clock, with the same minions", () => {
  const state = startEclipse();
  for (let i = 0; i < 3599; i++) tick(state);
  expect(of(state, "orrery-core")[0].phaseEnteredAtSeconds).toBe(0);
  tick(state);
  expect(of(state, "orrery-core")[0].phaseEnteredAtSeconds).toBe(60);
  expect(countsOf(state)).toEqual(ECLIPSE_MINIONS);
  expect(state.phase).toBe("playing");
});
