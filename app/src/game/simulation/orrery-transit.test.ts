import { describe, expect, test } from "vitest";
import { AUTHORED_PROJECTILES } from "../config/data";
import { encounterConfigOf, projectileOf } from "../config/encounter";
import type { ShardState } from "../models";
import { phaseViewOf } from "../phaser/view";
import { convexBodyFitsCircle } from "./geometry";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// Plan V59 DC-V59-30 to DC-V59-32: Orrery's middle phase, Transit, through the fixed-step simulation on the shipped data.
// "Step n" is the n-th fixed update, at n/60 s. Bearings: 0 east, growing clockwise on screen (y points south).

const CONFIG = encounterConfigOf("orrery");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261215;
const TRANSIT = 1;
const ECLIPSE = 2;
const ARENA_RADIUS_TILES = 11.5;
/** Transit's own attacks wait this long after the phase is entered (its `telegraphSeconds`). */
const EPOCH_STEPS = 180;
/** A curtain every second, at 3 tiles a second: it moves 0.05 tiles a step. */
const ROW_STEPS = 60;
const CURTAIN_SPEED = 3;
const LINE_TILES = 11.1;
/** The eight cells of the central band, west to east, 0.75 tiles apart, paired into four slots A to D. */
const CELLS = [-2.625, -1.875, -1.125, -0.375, 0.375, 1.125, 1.875, 2.625];
const SLOT = { A: [0, 1], B: [2, 3], C: [4, 5], D: [6, 7] } as const;
type Slot = keyof typeof SLOT;
const DOWN_GAPS: Slot[] = ["A", "C", "D", "B"];
const UP_GAPS: Slot[] = ["D", "B", "A", "C"];
const SIDE_LANES = 11;

type Sim = ReturnType<typeof createSimulation>;
type Vec = { x: number; y: number };
type Fresh = { step: number; shard: ShardState };

const radius = (v: Vec) => Math.hypot(v.x, v.y);
const norm = (degrees: number) => ((degrees % 360) + 360) % 360;
const bearing = (v: Vec) => norm((Math.atan2(v.y, v.x) * 180) / Math.PI);
const armGap = (a: number, b: number, period: number) => {
  const d = (((a - b) % period) + period) % period;
  return Math.min(d, period - d);
};
const of = (state: Sim, id: string) => state.enemies.filter((enemy) => enemy.archetypeId === id);
const tick = (state: Sim) => advanceSimulation(state, STEP, idle);
const countsOf = (state: Sim) =>
  Object.fromEntries(
    [...new Set(state.enemies.map((enemy) => enemy.archetypeId))]
      // A star of the first phase's last wave fades by itself a few seconds into the next phase.
      .filter((id) => id !== "orrery-star")
      .map((id) => [id, of(state, id).length]),
  );

const TRANSIT_MINIONS = { "orrery-core": 1, "orrery-lamp": 1, "orrery-traveller": 1 };

/** A drill of Transit alone, entered at step 0, with a player that cannot die. Training has no goal. */
function startTransit(loop = true): Sim {
  const training = { ...CONFIG, surviveSeconds: undefined };
  const state = createSimulation(training, SEED, { drill: { phaseIndices: [TRANSIT], loop } });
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
const xsOf = (shards: ShardState[]) => shards.map((shard) => shard.positionTiles.x).sort((a, b) => a - b);
const cellsWithout = (gap: Slot) => CELLS.filter((_, index) => !(SLOT[gap] as readonly number[]).includes(index));
const linearRangeOf = (projectileId: string) => {
  const projectile = projectileOf(CONFIG, projectileId);
  if (projectile.type === "bomb" || projectile.motion.kind !== "linear") throw new Error("linear bullet expected");
  return projectile.motion.rangeTiles;
};
const sideId = (lane: number) => `orrery-curtain-${lane}`;
const sideX = (lane: number) => 3.375 + 0.75 * (lane - 1);

test("the fight enters Transit on the step the clock reaches 90 s, and Clockwork's minions leave", () => {
  const state = createSimulation(CONFIG, SEED);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  // Far from the Lamp, so the clock adds one tick a step.
  const hold = () => {
    state.player.positionTiles = { x: 0, y: -8 };
    tick(state);
  };
  for (let i = 0; i < 5399; i++) hold();
  expect(of(state, "orrery-core")[0].phaseIndex).toBe(0);
  hold();
  expect(of(state, "orrery-core")[0].phaseIndex).toBe(TRANSIT);
  expect(countsOf(state)).toEqual(TRANSIT_MINIONS);
  expect(phaseViewOf(state)).toMatchObject({
    phaseLabel: "Phase 2 - Transit",
    phaseCount: 3,
    phaseClockSeconds: 60,
    phaseProgress: 0,
  });
  expect(state.phase).toBe("playing");
}, 120_000);

test("Transit gives way to Eclipse after 60 s more of the clock, and its minions leave", () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: TRANSIT });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const hold = () => {
    state.player.positionTiles = { x: 0, y: -9 };
    tick(state);
  };
  for (let i = 0; i < 3599; i++) hold();
  expect(of(state, "orrery-core")[0].phaseIndex).toBe(TRANSIT);
  hold();
  expect(of(state, "orrery-core")[0].phaseIndex).toBe(ECLIPSE);
  expect(of(state, "orrery-traveller")).toHaveLength(0);
  expect(of(state, "orrery-moon")).toHaveLength(2);
  expect(phaseViewOf(state)).toMatchObject({ phaseLabel: "Phase 3 - Eclipse", phaseCount: 3 });
});

test("in Training a lit zone does not speed the clock: Transit still lasts 60 s and then Eclipse begins", () => {
  const training = { ...CONFIG, surviveSeconds: undefined };
  const state = createSimulation(training, SEED, { startPhaseIndex: TRANSIT });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  // Stand on the Lamp the whole time, so the zone charges and lights.
  const onLamp = () => {
    state.player.positionTiles = { ...of(state, "orrery-lamp")[0].positionTiles };
    tick(state);
  };
  for (let i = 0; i < 1800; i++) onLamp();
  expect(of(state, "orrery-core")[0].phaseIndex).toBe(TRANSIT);
  expect(phaseViewOf(state)).toMatchObject({ phaseClockSeconds: 60, surviveClockMultiplier: 1 });
  expect(phaseViewOf(state).phaseProgress).toBeCloseTo(0.5, 9);
  for (let i = 0; i < 1799; i++) onLamp();
  expect(of(state, "orrery-core")[0].phaseIndex).toBe(TRANSIT);
  onLamp();
  expect(of(state, "orrery-core")[0].phaseIndex).toBe(ECLIPSE);
});

test("a drill that starts in Transit has the same minions, the Lamp among them", () => {
  const state = startTransit();
  tick(state);
  expect(countsOf(state)).toEqual(TRANSIT_MINIONS);
  expect(radius(of(state, "orrery-lamp")[0].positionTiles)).toBeCloseTo(4, 6);
  const charge = state.surviveZoneChargeSteps;
  for (let i = 0; i < 10; i++) {
    state.player.positionTiles = { ...of(state, "orrery-lamp")[0].positionTiles };
    tick(state);
  }
  expect(state.surviveZoneChargeSteps - charge).toBe(10);
});

test("a looped Transit drill starts again after 60 s of the clock, with the same minions", () => {
  const state = startTransit();
  for (let i = 0; i < 3599; i++) tick(state);
  expect(of(state, "orrery-core")[0].phaseEnteredAtSeconds).toBe(0);
  tick(state);
  expect(of(state, "orrery-core")[0].phaseEnteredAtSeconds).toBe(60);
  expect(countsOf(state)).toEqual(TRANSIT_MINIONS);
  expect(state.phase).toBe("playing");
});

describe("the falling curtains", () => {
  const state = startTransit();
  const fresh = record(state, EPOCH_STEPS + 4 * ROW_STEPS + 160);
  const rows = [0, 1, 2, 3].map((row) => EPOCH_STEPS + row * ROW_STEPS);

  test("from 3 s a row every 60 steps on the line 11.1 tiles north, with a gap of two cells that moves A, C, D, B", () => {
    expect(stepsOf(fresh, "orrery-curtain").slice(0, 4)).toEqual(rows);
    for (const [row, step] of rows.entries()) {
      const shots = firedAt(fresh, "orrery-curtain", step);
      expect(xsOf(shots)).toEqual(cellsWithout(DOWN_GAPS[row]));
      for (const shot of shots) {
        expect(shot.positionTiles.y).toBeCloseTo(-LINE_TILES, 9);
        expect(shot.velocityTilesPerSecond.x).toBeCloseTo(0, 9);
        expect(shot.velocityTilesPerSecond.y).toBeCloseTo(CURTAIN_SPEED, 9);
      }
    }
    // The cycle repeats after four rows.
    expect(xsOf(firedAt(fresh, "orrery-curtain", EPOCH_STEPS + 4 * ROW_STEPS))).toEqual(cellsWithout("A"));
    expect(linearRangeOf("orrery-curtain")).toBeCloseTo(2 * LINE_TILES, 9);
  });

  test("each side lane fires as the row's line reaches the rim, on that line, and ends on the rim opposite", () => {
    for (let lane = 1; lane <= SIDE_LANES; lane++) {
      const steps = stepsOf(fresh, sideId(lane));
      expect(steps.length).toBeGreaterThanOrEqual(4);
      for (const [row, step] of steps.slice(0, 4).entries()) {
        const shots = firedAt(fresh, sideId(lane), step);
        expect(xsOf(shots)).toEqual([-sideX(lane), sideX(lane)]);
        for (const shot of shots) {
          // On the line of the row fired `step - rows[row]` steps earlier.
          expect(shot.positionTiles.y).toBeCloseTo(-LINE_TILES + 0.05 * (step - rows[row]), 9);
          expect(radius(shot.positionTiles)).toBeGreaterThan(11.35);
          expect(radius(shot.positionTiles)).toBeLessThan(ARENA_RADIUS_TILES - 0.03);
          expect(shot.velocityTilesPerSecond.y).toBeCloseTo(CURTAIN_SPEED, 9);
          expect(linearRangeOf(sideId(lane))).toBeCloseTo(-2 * shot.positionTiles.y, 9);
        }
      }
    }
  });

  test("outside the band every place the player fits is on a lane; inside, a gap is wider than the player", () => {
    const body = AUTHORED_PROJECTILES["orrery-curtain"].body as { widthTiles: number; heightTiles: number };
    const halfWidth = Math.max(...CONFIG.player.verticesTiles.map((v) => v.x));
    const halfHeight = Math.max(...CONFIG.player.verticesTiles.map((v) => v.y));
    // Across its path a bullet is `heightTiles` wide; a player within this distance of a lane's line is hit.
    const reach = body.heightTiles / 2 + halfWidth;
    expect(0.75 - body.heightTiles).toBeLessThan(2 * halfWidth);
    const lanes = Array.from({ length: SIDE_LANES }, (_, i) => ({ x: sideX(i + 1), half: linearRangeOf(sideId(i + 1)) / 2 }));
    let checked = 0;
    for (let x = 3; x <= ARENA_RADIUS_TILES; x += 0.05)
      for (let y = -ARENA_RADIUS_TILES; y <= ARENA_RADIUS_TILES; y += 0.05) {
        const vertices = CONFIG.player.verticesTiles.map((v) => ({ x: v.x + x, y: v.y + y }));
        if (!convexBodyFitsCircle(vertices, CONFIG.arena.shape as never)) continue;
        checked++;
        const covered = lanes.some(
          (lane) => Math.abs(lane.x - x) < reach && Math.abs(y) <= lane.half + body.widthTiles / 2 + halfHeight,
        );
        expect(covered, `(${x.toFixed(2)}, ${y.toFixed(2)})`).toBe(true);
      }
    expect(checked).toBeGreaterThan(10_000);
    // A gap of two cells leaves room between its neighbours' bullets.
    expect(2 * 0.75 + 0.75 - body.heightTiles - 2 * halfWidth).toBeGreaterThan(1);
  });

  test("a player who stays outside the band is struck by every curtain", () => {
    const exposed = startTransit();
    exposed.debugSettings = { ...exposed.debugSettings, godMode: false };
    const before = exposed.player.healthHp;
    // The line reaches y = 0 222 steps after its row; four rows pass by step 180 + 222 + 180 + 5.
    // A fixed number of updates: a dead player stops the step count.
    for (let i = 0; i < EPOCH_STEPS + 222 + 3 * ROW_STEPS + 5; i++) {
      exposed.player.positionTiles = { x: 6, y: 0 };
      tick(exposed);
    }
    expect(exposed.player.conditionSeconds.cursed > 0 || exposed.phase !== "playing").toBe(true);
    expect(before - Math.max(0, exposed.player.healthHp)).toBeGreaterThanOrEqual(Math.min(before, 4 * 60));
  });
});

describe("the second stage and the Traveller", () => {
  const state = startTransit();
  const until = EPOCH_STEPS + 40 * 60 + 130;
  const traveller: Vec[] = [];
  const seen = new Set<number>();
  const fresh: Fresh[] = [];
  while (state.ticksElapsed < until) {
    tick(state);
    traveller[state.ticksElapsed] = { ...of(state, "orrery-traveller")[0].positionTiles };
    for (const shard of state.shards)
      if (!seen.has(shard.id)) {
        seen.add(shard.id);
        fresh.push({ step: state.ticksElapsed, shard: structuredClone(shard) });
      }
  }

  test("from 23.5 s rows rise from the south half a row later, with their gap mirrored: D, B, A, C", () => {
    const first = EPOCH_STEPS + 20.5 * 60;
    const up = fresh.filter((f) => f.shard.projectileId === "orrery-curtain" && f.shard.velocityTilesPerSecond.y < 0);
    expect([...new Set(up.map((f) => f.step))].slice(0, 5)).toEqual([0, 1, 2, 3, 4].map((row) => first + row * ROW_STEPS));
    for (const row of [0, 1, 2, 3]) {
      const shots = up.filter((f) => f.step === first + row * ROW_STEPS).map((f) => f.shard);
      expect(xsOf(shots)).toEqual(cellsWithout(UP_GAPS[row]));
      for (const shot of shots) {
        expect(shot.positionTiles.y).toBeCloseTo(LINE_TILES, 9);
        expect(shot.velocityTilesPerSecond.y).toBeCloseTo(-CURTAIN_SPEED, 9);
      }
    }
    // The side lanes never rise.
    expect(fresh.some((f) => f.shard.projectileId.startsWith("orrery-curtain-") && f.shard.velocityTilesPerSecond.y < 0)).toBe(false);
  });

  test("the Traveller waits at the north of its circle, then turns clockwise at 45 degrees a second on radius 3", () => {
    expect(traveller[1]).toMatchObject({ x: expect.closeTo(0, 6), y: expect.closeTo(-3, 6) });
    expect(traveller[EPOCH_STEPS]).toMatchObject({ x: expect.closeTo(0, 6), y: expect.closeTo(-3, 6) });
    for (let step = EPOCH_STEPS; step < until; step += 37) {
      expect(radius(traveller[step])).toBeCloseTo(3, 6);
      expect(armGap(bearing(traveller[step]), 270 + 0.75 * (step - EPOCH_STEPS), 360)).toBeLessThan(1e-4);
    }
  });

  test("a ring of twelve comets every 120 steps, each fired at the north, east, south or west of its circle", () => {
    const steps = stepsOf(fresh, "orrery-comet");
    const expected: number[] = [];
    for (let step = EPOCH_STEPS; step < until; step += 120) expected.push(step);
    expect(steps).toEqual(expected);
    for (const step of steps) {
      const shots = firedAt(fresh, "orrery-comet", step);
      expect(shots).toHaveLength(12);
      const at = traveller[step - 1];
      expect(armGap(bearing(at), 0, 90)).toBeLessThan(1);
      for (const shot of shots) expect(armGap(bearing(shot.velocityTilesPerSecond), 0, 30)).toBeLessThan(1e-6);
    }
  });

  test("from 43 s a ring of twelve sparks joins each comet ring, half an arm off", () => {
    const first = EPOCH_STEPS + 40 * 60;
    expect(stepsOf(fresh, "orrery-spark")).toEqual([first, first + 120]);
    for (const shot of firedAt(fresh, "orrery-spark", first))
      expect(armGap(bearing(shot.velocityTilesPerSecond), 15, 30)).toBeLessThan(1e-6);
    expect(firedAt(fresh, "orrery-spark", first)).toHaveLength(12);
  });
});
