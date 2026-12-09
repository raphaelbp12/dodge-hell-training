import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import type { EnemyState, ShardState } from "../models";
import { nextSeed } from "./random";
import { advanceSimulation, createSimulation } from "./simulation";

// The real shipped Miasma data through the fixed-step simulation (v1: plan V45
// phase 136, step 136.2). Expected values are written from the owned sheet
// (docs/miasma-encounter.md v2) section by section; "step n" is the n-th
// fixed update, at elapsed n/60 s. Headings: 0 east, 90 south, y points south.

const idle = { north: false, south: false, east: false, west: false };
const CONFIG = encounterConfigOf("miasma");
const STEP = CONFIG.simulation.fixedStepSeconds;
const CUBE = { x: 0, y: 0 };
const PLAYER = { x: -10.5, y: 8.5 };

type Sim = ReturnType<typeof createSimulation>;

/** A run whose player cannot be hurt, so it measures the emitters and not the death. */
function start(seed = 1, godMode = true): Sim {
  const state = createSimulation(CONFIG, seed);
  state.debugSettings = { ...state.debugSettings, godMode };
  return state;
}
const tick = (state: Sim, count = 1) => {
  for (let i = 0; i < count; i++) advanceSimulation(state, STEP, idle);
};
const of = (state: Sim, archetypeId: string) => state.enemies.filter((e) => e.archetypeId === archetypeId);
const shardsOf = (state: Sim, projectileId: string) => state.shards.filter((s) => s.projectileId === projectileId);

/** Clockwise bearing in degrees, in [0, 360). */
const bearing = (v: { x: number; y: number }) => (((Math.atan2(v.y, v.x) * 180) / Math.PI) % 360 + 360) % 360;
const velocityBearing = (s: ShardState) => bearing(s.velocityTilesPerSecond);
const mod = (degrees: number) => ((degrees % 360) + 360) % 360;
const sameBearing = (a: number, b: number, digits = 6) => {
  const delta = Math.abs(mod(a - b));
  expect(Math.min(delta, 360 - delta)).toBeCloseTo(0, digits);
};
const nearest = <T extends { positionTiles: { x: number; y: number } }>(from: { x: number; y: number }, among: readonly T[]) =>
  among.reduce((best, e) =>
    Math.hypot(e.positionTiles.x - from.x, e.positionTiles.y - from.y) <
    Math.hypot(best.positionTiles.x - from.x, best.positionTiles.y - from.y)
      ? e
      : best,
  );

/** The shards that first appear during the next `count` steps, with the step that created them. */
function newShards(state: Sim, count: number) {
  const seen = new Set(state.shards.map((s) => s.id));
  const found: { step: number; shard: ShardState }[] = [];
  for (let i = 0; i < count; i++) {
    tick(state);
    for (const shard of state.shards)
      if (!seen.has(shard.id)) {
        seen.add(shard.id);
        found.push({ step: state.ticksElapsed, shard: structuredClone(shard) });
      }
  }
  return found;
}

test("the opening is one cube, 24 green and 28 red portals: 52 minions, no health, the sheet's rules identity", () => {
  expect(CONFIG.rulesVersion).toBe("miasma-paladin-v2");
  const state = start();
  expect(state.player.positionTiles).toEqual(PLAYER);
  tick(state);
  expect(of(state, "miasma-cube")).toHaveLength(1);
  expect(of(state, "miasma-portal")).toHaveLength(24);
  expect(of(state, "miasma-red-portal")).toHaveLength(28);
  expect(state.enemies.filter((e) => e.spawnedByEnemyId !== null)).toHaveLength(52);
  expect(of(state, "miasma-cube")[0].positionTiles).toEqual(CUBE);
  for (const enemy of state.enemies) expect(enemy.healthHp).toBeNull();
});

test("portals sit at the sheet's offsets, derive speed from the initial distance and face bearing - 90", () => {
  const state = start();
  tick(state);
  const portals = of(state, "miasma-portal");
  const arm = [0, 1, 2, 3, 4, 5];
  const offsets = [
    ...arm.map((i) => ({ x: 0, y: 3.5 + 2 * i })),
    ...arm.map((i) => ({ x: 4 + 2 * i, y: 0.5 })),
    ...arm.map((i) => ({ x: 0, y: -3.5 - 2 * i })),
    ...arm.map((i) => ({ x: -4 - 2 * i, y: 0.5 })),
  ];
  portals.forEach((portal, index) => {
    const offset = offsets[index];
    expect(portal.positionTiles.x).toBeCloseTo(CUBE.x + offset.x, 9);
    expect(portal.positionTiles.y).toBeCloseTo(CUBE.y + offset.y, 9);
    const distance = Math.hypot(offset.x, offset.y);
    expect(portal.squareLoopSpeedTilesPerSecond).toBeCloseTo(distance * 0.6, 12);
    const towardCube = bearing({ x: -offset.x, y: -offset.y });
    sameBearing((portal.headingRadians * 180) / Math.PI, towardCube - 90);
  });
  // The sheet's table: bottom/top 2.1 ... 8.1, right/left 2.418677 ... 8.405355 tiles per second.
  expect(portals.slice(0, 6).map((p) => p.squareLoopSpeedTilesPerSecond)).toEqual(
    [2.1, 3.3, 4.5, 5.7, 6.9, 8.1].map((v) => expect.closeTo(v, 9)),
  );
  expect(portals.slice(6, 12).map((p) => p.squareLoopSpeedTilesPerSecond)).toEqual(
    [2.418677, 3.612478, 4.809366, 6.007495, 7.206247, 8.405355].map((v) => expect.closeTo(v, 6)),
  );
});

test("a portal is still through step 100, runs a half leg to step 200, turns +90 and repeats every 800 steps", () => {
  const state = start();
  const first = () => of(state, "miasma-portal")[0];
  tick(state, 99);
  const home = { ...first().positionTiles };
  expect(home).toEqual({ x: 0, y: 3.5 });
  tick(state, 1);
  expect(first().positionTiles).toEqual(home);
  tick(state, 1);
  expect(first().positionTiles.x).toBeCloseTo(home.x - 0.6 * 3.5 * STEP, 9);
  const heading = () => mod((first().headingRadians * 180) / Math.PI);
  sameBearing(heading(), 180);
  tick(state, 98);
  sameBearing(heading(), 180);
  tick(state, 1);
  // The first leg is half a side: the initial owner distance, 3.5 tiles.
  expect(first().positionTiles.x).toBeCloseTo(home.x - 3.5, 9);
  expect(first().positionTiles.y).toBeCloseTo(home.y, 9);
  sameBearing(heading(), 270);
  tick(state, 200);
  // A full leg is twice the initial distance: 7 tiles north.
  expect(first().positionTiles.x).toBeCloseTo(home.x - 3.5, 9);
  expect(first().positionTiles.y).toBeCloseTo(home.y - 7, 9);
  sameBearing(heading(), 0);
  // Step 100 + 800 is back at the start of the movement.
  tick(state, 500);
  expect(state.ticksElapsed).toBe(900);
  expect(first().positionTiles.x).toBeCloseTo(home.x, 9);
  expect(first().positionTiles.y).toBeCloseTo(home.y, 9);
  sameBearing(heading(), 180);
});

test("a right-arm portal's first leg is its own non-integer initial distance, not an axis-aligned square", () => {
  const state = start();
  tick(state);
  const far = of(state, "miasma-portal")[11];
  const start0 = { ...far.positionTiles };
  tick(state, 199);
  const travelled = Math.hypot(far.positionTiles.x - start0.x, far.positionTiles.y - start0.y);
  expect(travelled).toBeCloseTo(Math.hypot(14, 0.5), 9);
});

test("the arena wall is exactly where the arms end: the far portals reach 14.5 tiles and are never pushed back", () => {
  const state = start();
  tick(state, 100);
  const half = CONFIG.arena.shape.kind === "square" ? CONFIG.arena.shape.halfWidthTiles : Number.NaN;
  // The far right-arm portal, still at its spawn offset (14, 0.5) at step 100.
  const far = of(state, "miasma-portal")[11];
  const home = { ...far.positionTiles };
  expect(home).toEqual({ x: 14, y: 0.5 });
  let reach = 0;
  // One full 800-step loop.
  for (let i = 0; i < 800; i++) {
    tick(state);
    for (const p of of(state, "miasma-portal")) reach = Math.max(reach, Math.abs(p.positionTiles.x), Math.abs(p.positionTiles.y));
  }
  // Its tilted square has corners such as (13.5, 14.5): the arms reach 14.5 tiles on each axis.
  expect(reach).toBeCloseTo(14.5, 9);
  // The wall is that reach plus the portal's 0.4-tile half-body: touching, never clamping.
  expect(half).toBeCloseTo(14.5 + 0.4, 9);
  // A clamped portal would end its loop short of home; this one returns exactly.
  expect(far.positionTiles.x).toBeCloseTo(home.x, 9);
  expect(far.positionTiles.y).toBeCloseTo(home.y, 9);
});

test("the cube's grey volleys are six arms at steps 1, 25, 131, 155 with -30 offset and -10 per cycle", () => {
  const state = start();
  const grey = newShards(state, 300).filter((e) => e.shard.projectileId === "miasma-grey");
  const steps = [...new Set(grey.map((e) => e.step))];
  expect(steps).toEqual([1, 25, 131, 155, 261, 285]);
  const armsAt = (step: number) => grey.filter((e) => e.step === step).map((e) => velocityBearing(e.shard)).sort((a, b) => a - b);
  const expectedArms = (base: number) => [0, 1, 2, 3, 4, 5].map((k) => mod(base + 60 * k)).sort((a, b) => a - b);
  for (const [step, base] of [[1, 0], [25, -30], [131, -10], [155, -40], [261, -20], [285, -50]] as const) {
    expect(grey.filter((e) => e.step === step)).toHaveLength(6);
    armsAt(step).forEach((value, index) => expect(value).toBeCloseTo(expectedArms(base)[index], 6));
  }
});

test("the green shot has a player-aimed and a discretely jittered owner-aimed alternative, 24 shots at step 60", () => {
  const state = start();
  tick(state, 59);
  expect(shardsOf(state, "miasma-green")).toHaveLength(0);
  const portals = of(state, "miasma-portal").map((p) => ({ ...p, positionTiles: { ...p.positionTiles } }));
  const green = newShards(state, 1);
  expect(green.filter((e) => e.shard.projectileId === "miasma-green").map((e) => e.step)).toEqual(Array(24).fill(60));
  let owner = 0;
  const offsets = new Set<number>();
  for (const { shard } of green.filter((e) => e.shard.projectileId === "miasma-green")) {
    const portal = nearest(shard.positionTiles, portals);
    const toPlayer = bearing({ x: PLAYER.x - portal.positionTiles.x, y: PLAYER.y - portal.positionTiles.y });
    const toCube = bearing({ x: CUBE.x - portal.positionTiles.x, y: CUBE.y - portal.positionTiles.y });
    const actual = velocityBearing(shard);
    const delta = (a: number, b: number) => Math.min(mod(a - b), mod(b - a));
    if (delta(actual, toPlayer) < 1e-6) continue;
    const offset = [0, -1, -2, -3].find((value) => delta(actual, toCube + value) < 1e-6);
    expect(offset, `portal at ${portal.positionTiles.x},${portal.positionTiles.y}`).toBeDefined();
    offsets.add(offset as number);
    owner++;
  }
  expect(owner).toBeGreaterThan(0);
  expect(owner).toBeLessThan(24);
  // Across seeds every discrete offset is eventually chosen.
  for (let seed = 2; seed < 40 && offsets.size < 4; seed++) {
    const other = start(seed);
    tick(other, 59);
    const stationary = of(other, "miasma-portal");
    for (const { shard } of newShards(other, 1).filter((e) => e.shard.projectileId === "miasma-green")) {
      const portal = nearest(shard.positionTiles, stationary);
      const toCube = bearing({ x: CUBE.x - portal.positionTiles.x, y: CUBE.y - portal.positionTiles.y });
      for (const value of [0, -1, -2, -3])
        if (Math.min(mod(velocityBearing(shard) - toCube - value), mod(toCube + value - velocityBearing(shard))) < 1e-6) offsets.add(value);
    }
  }
  expect([...offsets].sort((a, b) => a - b)).toEqual([-3, -2, -1, 0]);
});

test("random draws happen only for green shots (one-of, one offset draw if owner-aimed, then the cooldown) and red-portal cooldowns", () => {
  const state = start();
  tick(state, 59);
  expect(state.randomSeed).toBe(1);
  const green = newShards(state, 1).filter((e) => e.shard.projectileId === "miasma-green");
  expect(green).toHaveLength(24);
  const portals = of(state, "miasma-portal");
  const ownerAimed = green.filter(({ shard }) => {
    const portal = nearest(shard.positionTiles, portals);
    const toPlayer = bearing({ x: PLAYER.x - portal.positionTiles.x, y: PLAYER.y - portal.positionTiles.y });
    return Math.abs(mod(velocityBearing(shard) - toPlayer + 180) - 180) > 1e-6;
  }).length;
  // Each of the 28 red portals also draws one cooldown for its spear and one for its blast at step 60.
  let seed = 1;
  for (let i = 0; i < 24 * 2 + ownerAimed + 28 * 2; i++) seed = nextSeed(seed);
  expect(state.randomSeed).toBe(seed);
  // Cube rings draw nothing: the next green is 120 steps away and the next red blast 45 steps (0.75 s).
  tick(state, 44);
  expect(state.randomSeed).toBe(seed);
});

test("exactly the 12 portals beyond 8.75 tiles fire the blue ring: three arms at heading + 90 at step 150", () => {
  const state = start();
  tick(state, 1);
  const portals = of(state, "miasma-portal");
  const initial = portals.map((p) => ({ x: p.positionTiles.x, y: p.positionTiles.y }));
  tick(state, 148);
  expect(shardsOf(state, "miasma-blue")).toHaveLength(0);
  const blue = newShards(state, 1).filter((e) => e.shard.projectileId === "miasma-blue");
  expect(blue).toHaveLength(36);
  expect(new Set(blue.map((e) => e.step))).toEqual(new Set([150]));
  const owners = new Set<EnemyState>();
  for (const { shard } of blue) owners.add(nearest(shard.positionTiles, portals));
  expect(owners.size).toBe(12);
  const perArm = [0, 0, 0, 0];
  [...owners].forEach((portal) => {
    const index = portals.indexOf(portal);
    expect(index % 6).toBeGreaterThanOrEqual(3);
    perArm[Math.floor(index / 6)]++;
    const heading = (portal.headingRadians * 180) / Math.PI;
    const arms = blue.filter((e) => nearest(e.shard.positionTiles, portals) === portal).map((e) => velocityBearing(e.shard));
    expect(arms).toHaveLength(3);
    [0, 120, 240].forEach((extra) => expect(arms.some((a) => Math.abs(mod(a - heading - 90 - extra + 180) - 180) < 1e-6)).toBe(true));
    // The first volley's lead arm points along the cube's original radial direction.
    const toCube = bearing({ x: CUBE.x - initial[index].x, y: CUBE.y - initial[index].y });
    expect(arms.some((a) => Math.abs(mod(a - toCube + 180) - 180) < 1e-6)).toBe(true);
  });
  expect(perArm).toEqual([3, 3, 3, 3]);
});

test("every later blue volley uses the current heading + 90, including the post-turn step 200 and step 400", () => {
  const state = start();
  tick(state, 1);
  const portals = of(state, "miasma-portal");
  const spawnHeading = new Map(portals.map((p) => [p, (p.headingRadians * 180) / Math.PI]));
  const volleys = new Map<number, { step: number; shard: ShardState }[]>();
  for (let i = 1; i < 400; i++) {
    const created = newShards(state, 1).filter((e) => e.shard.projectileId === "miasma-blue");
    if (created.length === 0) continue;
    const step = created[0].step;
    volleys.set(step, created);
    // Heading and position are those after this step's movement, which is what the volley must use.
    const owners = new Set(created.map((e) => nearest(e.shard.positionTiles, portals)));
    expect(owners.size).toBe(12);
    for (const portal of owners) {
      const heading = (portal.headingRadians * 180) / Math.PI;
      const arms = created.filter((e) => nearest(e.shard.positionTiles, portals) === portal).map((e) => velocityBearing(e.shard));
      expect(arms).toHaveLength(3);
      [0, 120, 240].forEach((extra) => expect(arms.some((a) => Math.abs(mod(a - heading - 90 - extra + 180) - 180) < 1e-6)).toBe(true));
      const turns = Math.floor(step / 200);
      sameBearing(heading, (spawnHeading.get(portal) as number) + 90 * turns);
    }
  }
  expect([...volleys.keys()]).toEqual([150, 200, 250, 300, 350, 400]);
});

test("a blue shot reverses once at 0.75 s and expires at 1.5 s", () => {
  const state = start();
  tick(state, 150);
  const id = shardsOf(state, "miasma-blue")[0].id;
  const velocity = { ...shardsOf(state, "miasma-blue")[0].velocityTilesPerSecond };
  expect(Math.hypot(velocity.x, velocity.y)).toBeCloseTo(2, 9);
  const find = () => state.shards.find((s) => s.id === id);
  tick(state, 44);
  expect(find()?.hasReversed).toBe(false);
  expect(find()?.velocityTilesPerSecond.x).toBeCloseTo(velocity.x, 9);
  tick(state, 2);
  expect(find()?.hasReversed).toBe(true);
  expect(find()?.velocityTilesPerSecond.x).toBeCloseTo(-velocity.x, 9);
  expect(find()?.velocityTilesPerSecond.y).toBeCloseTo(-velocity.y, 9);
  tick(state, 43);
  expect(find()).toBeDefined();
  tick(state, 2);
  expect(find()).toBeUndefined();
});

test("at step 60 every red portal on the edge spears inward at the cube and starts a blast on itself", () => {
  const state = start();
  tick(state);
  const reds = of(state, "miasma-red-portal").map((r) => ({ ...r, positionTiles: { ...r.positionTiles } }));
  for (const red of reds) expect(Math.max(Math.abs(red.positionTiles.x), Math.abs(red.positionTiles.y))).toBeCloseTo(14.5, 9);
  const spears = newShards(state, 59).filter((e) => e.shard.projectileId === "miasma-orange");
  expect(spears).toHaveLength(28);
  expect(new Set(spears.map((e) => e.step))).toEqual(new Set([60]));
  for (const { shard } of spears) {
    const red = nearest(shard.positionTiles, reds);
    sameBearing(velocityBearing(shard), bearing({ x: CUBE.x - red.positionTiles.x, y: CUBE.y - red.positionTiles.y }));
  }
  const blasts = state.bombs.filter((b) => b.projectileId === "miasma-yellow-aoe");
  expect(blasts).toHaveLength(28);
  for (const blast of blasts) {
    const red = nearest(blast.detonationTargetTiles, reds);
    expect(blast.detonationTargetTiles.x).toBeCloseTo(red.positionTiles.x, 9);
    expect(blast.detonationTargetTiles.y).toBeCloseTo(red.positionTiles.y, 9);
  }
});

test("grey, green and orange shots expire by their configured range", () => {
  const state = start();
  tick(state, 1);
  const grey = shardsOf(state, "miasma-grey")[0];
  tick(state, 59);
  const green = shardsOf(state, "miasma-green")[0];
  const orange = shardsOf(state, "miasma-orange")[0];
  const alive = (id: number) => state.shards.some((s) => s.id === id);
  const aliveAt = (step: number) => {
    tick(state, step - state.ticksElapsed);
    return [grey, green, orange].map((s) => alive(s.id));
  };
  // A shot made at step n with a lifetime of L steps is alive at step n + L - 1 and gone at n + L.
  // Orange: 7 tiles at 2 tiles/s = 210 steps from 60. Grey: 21 at 3 = 420 from 1. Green: 45 at 3 = 900 from 60.
  expect(aliveAt(269)).toEqual([true, true, true]);
  expect(aliveAt(270)).toEqual([true, true, false]);
  expect(aliveAt(420)).toEqual([true, true, false]);
  expect(aliveAt(421)).toEqual([false, true, false]);
  expect(aliveAt(959)).toEqual([false, true, false]);
  expect(aliveAt(960)).toEqual([false, false, false]);
});

test.each(["miasma-grey", "miasma-green", "miasma-blue", "miasma-orange"])(
  "a %s shot hurts the player once, then persists without hurting again",
  (projectileId) => {
    const state = start(5, false);
    const reds = () => of(state, "miasma-red-portal");
    // Find a moment where one shot of this type is alone, aged 30 steps, out of every red blast's reach, and put the player on it.
    let target: ShardState | undefined;
    for (let i = 0; i < 400 && !target; i++) {
      tick(state);
      state.player.positionTiles = { ...PLAYER };
      target = state.shards.find(
        (s) =>
          s.projectileId === projectileId &&
          s.ageSeconds > 30 * STEP &&
          reds().every((r) => Math.hypot(r.positionTiles.x - s.positionTiles.x, r.positionTiles.y - s.positionTiles.y) > 2.6) &&
          state.shards.every((o) => o === s || Math.hypot(o.positionTiles.x - s.positionTiles.x, o.positionTiles.y - s.positionTiles.y) > 1.2),
      );
    }
    expect(target, `an isolated ${projectileId}`).toBeDefined();
    const id = (target as ShardState).id;
    const find = () => state.shards.find((s) => s.id === id);
    const before = state.player.healthHp;
    const hitsBefore = state.hitsTaken;
    state.player.positionTiles = { ...(find() as ShardState).positionTiles };
    tick(state);
    expect(find()?.hasHitPlayer).toBe(true);
    expect(state.hitsTaken).toBe(hitsBefore + 1);
    const wounded = state.player.healthHp;
    expect(wounded).toBeLessThan(before);
    for (let i = 0; i < 3; i++) {
      state.player.positionTiles = { ...(find() as ShardState).positionTiles };
      tick(state);
      expect(find()).toBeDefined();
    }
    expect(state.hitsTaken).toBe(hitsBefore + 1);
    expect(state.player.healthHp).toBeGreaterThanOrEqual(wounded);
  },
);

// Sheet schedule (docs/miasma-encounter.md, green section): the choices start at [120, 160, 200] steps;
// ramp events at steps 90, 150, 210, ... each take 1 step off all three while the first choice is above 20;
// the final choices [20, 60, 100] are reached at step 6030 (90 + 99 * 60).
const SHEET_BASE_CHOICES = [120, 160, 200];
const SHEET_FIRST_RAMP_STEP = 90;
const SHEET_RAMP_EVERY_STEPS = 60;
const SHEET_FINAL_STEP = 6030;
const SHEET_FINAL_CHOICES = [20, 60, 100];
/** The sheet's choices in force at `step`, from the literals above and no production code. */
const sheetChoicesAt = (step: number) => {
  const events = step < SHEET_FIRST_RAMP_STEP ? 0 : Math.min(100, Math.floor((step - SHEET_FIRST_RAMP_STEP) / SHEET_RAMP_EVERY_STEPS) + 1);
  return SHEET_BASE_CHOICES.map((choice) => choice - events);
};

test("the sheet schedule itself: literal choices before the ramp, mid-ramp and at the cap", () => {
  expect(sheetChoicesAt(60)).toEqual([120, 160, 200]);
  expect(sheetChoicesAt(89)).toEqual([120, 160, 200]);
  expect(sheetChoicesAt(90)).toEqual([119, 159, 199]);
  expect(sheetChoicesAt(149)).toEqual([119, 159, 199]);
  expect(sheetChoicesAt(150)).toEqual([118, 158, 198]);
  expect(sheetChoicesAt(6029)).toEqual([21, 61, 101]);
  expect(sheetChoicesAt(SHEET_FINAL_STEP)).toEqual(SHEET_FINAL_CHOICES);
  expect(sheetChoicesAt(100000)).toEqual(SHEET_FINAL_CHOICES);
});

test("the green cooldown choices shorten one step per 60-step event from step 90 and rearm uses the choices at fire time", () => {
  const state = start(11);
  const fires: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < 6700; i++) {
    tick(state);
    const portal = state.enemies.find((e) => e.archetypeId === "miasma-portal") as EnemyState;
    for (const shard of state.shards)
      if (shard.projectileId === "miasma-green" && !seen.has(shard.id)) {
        seen.add(shard.id);
        if (Math.hypot(shard.positionTiles.x - portal.positionTiles.x, shard.positionTiles.y - portal.positionTiles.y) < 1e-9)
          fires.push(state.ticksElapsed);
      }
  }
  expect(fires[0]).toBe(60);
  let capped = 0;
  let laterChoicesWouldDiffer = 0;
  for (let i = 1; i < fires.length; i++) {
    const gap = fires[i] - fires[i - 1];
    // The rearm drew from the choices in force when the previous shot fired ...
    expect(sheetChoicesAt(fires[i - 1])).toContain(gap);
    // ... not the ones in force when the next shot arrived.
    if (!sheetChoicesAt(fires[i]).includes(gap)) laterChoicesWouldDiffer++;
    if (fires[i - 1] >= SHEET_FINAL_STEP) {
      expect(SHEET_FINAL_CHOICES).toContain(gap);
      capped++;
    }
  }
  expect(fires.length).toBeGreaterThan(50);
  expect(capped).toBeGreaterThan(5);
  expect(laterChoicesWouldDiffer).toBeGreaterThan(5);
});

test("a ramp event never moves a pending shot: pending times recorded before each step are unchanged after it", () => {
  const state = start(11);
  const pendingOf = () =>
    of(state, "miasma-portal").map((portal) => ({ fired: portal.attackClocks[0].volleysFired, pending: portal.attackClocks[0].nextShotSeconds }));
  let before = pendingOf();
  let rampStepsChecked = 0;
  let pendingChecked = 0;
  for (let i = 0; i < 1500; i++) {
    tick(state);
    const after = pendingOf();
    const onRampStep = state.ticksElapsed >= SHEET_FIRST_RAMP_STEP && (state.ticksElapsed - SHEET_FIRST_RAMP_STEP) % SHEET_RAMP_EVERY_STEPS === 0;
    after.forEach((entry, index) => {
      if (entry.fired !== before[index].fired || before[index].pending === undefined) return;
      expect(entry.pending).toBe(before[index].pending);
      pendingChecked++;
      if (onRampStep) rampStepsChecked++;
    });
    before = after;
  }
  expect(rampStepsChecked).toBeGreaterThan(40);
  expect(pendingChecked).toBeGreaterThan(1000);
});

test("the same seed and inputs reproduce the same run; a new seed changes only green-shot choices and red-portal timing", () => {
  const a = start(3);
  const b = start(3);
  const c = start(4);
  tick(a, 700);
  tick(b, 700);
  tick(c, 700);
  expect(JSON.stringify(a.enemies)).toBe(JSON.stringify(b.enemies));
  expect(JSON.stringify(a.shards)).toBe(JSON.stringify(b.shards));
  expect(a.randomSeed).toBe(b.randomSeed);
  expect(a.randomSeed).not.toBe(c.randomSeed);
  const seeded = new Set(["miasma-green", "miasma-orange"]);
  const shape = (state: Sim) =>
    JSON.stringify(state.shards.filter((s) => !seeded.has(s.projectileId)).map((s) => ({ ...s, id: 0 })));
  const withoutGreen = (state: Sim) => state.shards.filter((s) => !seeded.has(s.projectileId)).length;
  expect(withoutGreen(c)).toBe(withoutGreen(a));
  expect(JSON.stringify(c.enemies.map((e) => [e.archetypeId, e.positionTiles, e.headingRadians]))).toBe(
    JSON.stringify(a.enemies.map((e) => [e.archetypeId, e.positionTiles, e.headingRadians])),
  );
  expect(JSON.stringify(shardsOf(c, "miasma-green"))).not.toBe(JSON.stringify(shardsOf(a, "miasma-green")));
  expect(shape(c)).toBe(shape(a));
  expect(shape(a).length).toBeGreaterThan(100);
});

// Characterization: these generator cursors were recorded by running the same 600-step, seed-9
// god-mode scenario on an unchanged checkout of origin/main (a temporary git worktree, since removed),
// before any Miasma change existed, so a new draw in an existing encounter changes them.
test.each([
  ["loom", 3746424103],
  ["killer-bee-queen", 9],
  ["crystal-worm", 2654435770],
])("%s draws the same random numbers as before Miasma existed", (id, seed) => {
  const state = createSimulation(encounterConfigOf(id), 9);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  tick(state, 600);
  expect(state.randomSeed).toBe(seed);
});

test("the attempt is endless until the player dies, then reports elapsed seconds only", () => {
  const state = start(1);
  tick(state, 3000);
  expect(state.phase).toBe("playing");
  expect(of(state, "miasma-cube")).toHaveLength(1);

  const mortal = start(1, false);
  // Beside the bottom-left red portal at (-87/7, 14.5): inside its 2-tile blast, which ignores defence.
  mortal.player.positionTiles = { x: -12.4, y: 14 };
  let steps = 0;
  while (mortal.phase === "playing" && steps < 1200) {
    tick(mortal);
    mortal.player.positionTiles = { x: -12.4, y: 14 };
    steps++;
  }
  expect(mortal.phase).toBe("ended");
  expect(mortal.elapsedSeconds).toBeCloseTo(mortal.ticksElapsed * STEP, 9);
  expect(mortal.player.healthHp).toBeLessThanOrEqual(0);
  expect(Object.keys(mortal).filter((key) => /score|milestone|goal|exit/i.test(key))).toEqual([]);
});

test("no simulation or Phaser source branches on the Miasma encounter", () => {
  const sources = import.meta.glob(["./*.ts", "../phaser/*.ts", "../../ui/**/*.tsx"], {
    eager: true,
    query: "?raw",
    import: "default",
  }) as Record<string, string>;
  const offenders = Object.entries(sources)
    .filter(([path]) => !/\.test\.tsx?$/.test(path))
    .filter(([, text]) => /miasma/i.test(text))
    .map(([path]) => path);
  expect(offenders).toEqual([]);
});
