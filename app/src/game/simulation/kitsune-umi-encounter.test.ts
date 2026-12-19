import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf, type BulletSpec } from "../config/encounter";
import { enterPhase } from "./phases";
import { advanceShard, createShard, shardOverlapsPlayer } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
import { volleyWarningsOf } from "./volley-warnings";

// Every expected value is typed from a source named in docs/exalted-sanctum/umi-review.md.
const config = encounterConfigOf("kitsune-umi");
const step = config.simulation.fixedStepSeconds;
const idle = { north: false, south: false, east: false, west: false } as const;
type State = ReturnType<typeof createSimulation>;

/** A looped drill of one phase with a player that cannot be hurt, `seconds` in. */
const drilled = (phaseIndex: number, seed: number, seconds = 0): State => {
  const state = createSimulation(config, seed, { drill: { phaseIndices: [phaseIndex], loop: true } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  run(state, seconds);
  return state;
};
const run = (state: State, seconds: number) => {
  for (let index = 0; index < Math.round(seconds / step); index++) advanceSimulation(state, step, idle);
};
const enemy = (state: State, id: string) => state.enemies.find((candidate) => candidate.archetypeId === id)!;

test("the fight stands in the centre of the real floor, 15 x 19 tiles, with the real conditions", () => {
  expect(config.arena.shape).toEqual({ kind: "rectangle", centerTiles: { x: 0, y: 0 }, halfWidthTiles: 7.5, halfHeightTiles: 9.5 });
  expect(config.player.spawnTiles).toEqual({ x: 0, y: 3 });
  expect(config.permanentConditions).toEqual(["sick", "silenced", "drought", "petStasis"]);
  expect(enemy(createSimulation(config, 1), "umi-controller").positionTiles).toEqual({ x: 0, y: 0 });
});

test.each([0, 1, 2, 3])("a drill of phase %i spawns the boss and the lantern once, and draws neither helper", (phaseIndex) => {
  expect(drilled(phaseIndex, 1).enemies.map((candidate) => candidate.archetypeId)).toEqual(["umi-controller", "umi-boss", "umi-lantern"]);
  for (const id of ["umi-controller", "umi-lantern"]) expect(archetypeOf(config, id).drawAs).toBe("hidden");
});

test("Rage comes next to last, each phase lasts 72 s of the survive clock, and 4.5 s of rest lies between two phases", () => {
  const state = createSimulation(config, 19);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const rests: number[] = [];
  const entered: string[] = [];
  let restSteps = 0;
  // The player stays on the lantern: the clock runs twice as fast after 3 s, so a phase lasts (72 + 3) / 2 = 37.5 s.
  for (let index = 0; index < 400 * 60 && state.phase === "playing"; index++) {
    const lantern = enemy(state, "umi-lantern") as ReturnType<typeof enemy> | undefined;
    if (lantern) state.player.positionTiles = { ...lantern.positionTiles };
    advanceSimulation(state, step, idle);
    const controller = enemy(state, "umi-controller");
    // A rest is the controller's, while the boss and lantern stand idle where they were.
    const resting = controller.restUntilTick !== undefined;
    const { id } = archetypeOf(config, "umi-controller").phases[controller.phaseIndex]!;
    if (!resting) {
      if (entered.at(-1) !== id) entered.push(id);
      if (restSteps > 0) rests.push(restSteps);
      restSteps = 0;
    } else restSteps++;
  }
  expect(entered).toEqual(["phase-1-procession", "phase-2-remembrance", "phase-3-rage", "phase-4-finale"]);
  for (const rest of rests) expect(Math.abs(rest * step - 4.5)).toBeLessThanOrEqual(2 * step);
  expect(rests).toHaveLength(3);
  expect(state.phase).toBe("cleared");
  expect(config.surviveSeconds).toBe(4 * 72);
  expect(Math.abs(state.elapsedSeconds - (4 * 37.5 + 3 * 4.5))).toBeLessThan(0.5);
});

test("every Umi shot that hurts hits within 0.5 tiles of the player on both axes, whatever its drawing", () => {
  const ids = Object.keys(config.projectiles).filter((id) => id.startsWith("umi-") && !id.startsWith("umi-marker"));
  expect(ids).toHaveLength(30);
  const context = { config, collisionBoundingRadiusTiles: 2 };
  const player = { x: 1, y: 2 };
  for (const id of ids)
    for (const [dx, dy, hits] of [
      [0.49, 0, true], [-0.49, 0, true], [0, 0.49, true], [0, -0.49, true], [0.49, 0.49, true],
      [0.51, 0, false], [-0.51, 0, false], [0, 0.51, false], [0, -0.51, false],
    ] as const) {
      const at = { x: player.x + dx, y: player.y + dy };
      const shard = createShard(config.projectiles[id] as BulletSpec, 1, at, 0.7);
      expect(shardOverlapsPlayer(context, at, at, player, player, shard), `${id} at ${dx}, ${dy}`).toBe(hits);
    }
});

// The extract's shots sweep 45 and 65 degrees seen from where they started, at the launch speed times their life.
test.each([
  ["umi-cage-9", -45, 12.56],
  ["umi-cage-10", 45, 14.14],
  ["umi-cage-11", -45, 15.71],
  ["umi-spiral-five", 65, 13],
  ["umi-spiral-six", -65, 15],
] as const)("%s swings %i degrees and ends %f tiles from its start", (id, sweep, distance) => {
  const shard = createShard(config.projectiles[id] as BulletSpec, 1, { x: 0, y: 0 }, 0);
  const far = { x: 99, y: 99 };
  const context = { config, collisionBoundingRadiusTiles: 2 };
  const steps = Math.round(shard.lifetimeSeconds / step);
  for (let index = 0; index < steps; index++) advanceShard(context, shard, step, far, far);
  expect(Math.abs(Math.hypot(shard.positionTiles.x, shard.positionTiles.y) - distance)).toBeLessThan(0.1);
  expect(Math.abs((Math.atan2(shard.positionTiles.y, shard.positionTiles.x) * 180) / Math.PI - sweep)).toBeLessThan(0.5);
});

type Point = { x: number; y: number };
/** Runs a drilled phase from its start; returns, per projectile id, every volley with its time and shots. */
const volleysOf = (phaseIndex: number, seed: number, seconds: number, player: Point = { x: 0, y: 3 }) => {
  const state = drilled(phaseIndex, seed);
  const volleys: { at: number; shots: State["shards"] }[] = [];
  // Shots fired as the phase starts are already in the air. Copies, because a marker turns into a mine later.
  if (state.shards.length > 0) volleys.push({ at: 0, shots: state.shards.map((shard) => ({ ...shard })) });
  let nextId = state.nextShardId;
  for (let index = 0; index < Math.round(seconds / step); index++) {
    state.player.positionTiles = { ...player };
    advanceSimulation(state, step, idle);
    const shots = state.shards.filter((shard) => shard.id >= nextId).map((shard) => ({ ...shard }));
    nextId = state.nextShardId;
    if (shots.length > 0) volleys.push({ at: state.elapsedSeconds, shots });
  }
  return (id: string) =>
    volleys.flatMap(({ at, shots }) => {
      const own = shots.filter((shard) => shard.projectileId === id);
      return own.length > 0 ? [{ at, shots: own }] : [];
    });
};
type Volleys = ReturnType<ReturnType<typeof volleysOf>>;
/** Every volley leaves on its beat, to within two steps. */
const expectBeat = (volleys: Volleys, first: number, period: number, fewest: number) => {
  expect(volleys.length).toBeGreaterThanOrEqual(fewest);
  volleys.forEach(({ at }, index) => expect(Math.abs(at - first - period * index), `volley ${index}`).toBeLessThanOrEqual(2 * step + 1e-9));
};
const bearingOf = (shard: State["shards"][number]) => ((((shard.spawnOrientationRadians * 180) / Math.PI) % 360) + 360) % 360;

test("the Procession boss goes left first, bounces at 7.5 tiles/s and fires 12 fast and 4 slow shots at every bounce", () => {
  const state = drilled(0, 23);
  const boss = enemy(state, "umi-boss");
  const points = [[0, -10], [-4, -6], [4, 2], [-4, 10], [4, 10], [-4, 2], [4, -6]] as const;
  const times = [0, 0.754, 2.263, 3.771, 4.838, 6.346, 7.855];
  const seen = times.map(() => Infinity);
  for (let index = 0; index < Math.floor(6 * 8.609 * 60) - 2; index++) {
    advanceSimulation(state, step, idle);
    const late = state.elapsedSeconds - 5 * 8.609139;
    times.forEach((time, point) => {
      if (Math.abs(late - time) <= step)
        seen[point] = Math.min(seen[point]!, Math.hypot(boss.positionTiles.x - points[point]![0], boss.positionTiles.y - points[point]![1]));
    });
  }
  // The wall of our room stops her 0.6 tiles before the ends of the path, which lie on the real room's border.
  seen.forEach((distance, point) => expect(distance, `point ${point}`).toBeLessThan(Math.abs(points[point]![1]) === 10 ? 0.75 : 0.15));
  const of = volleysOf(0, 23, 17);
  for (const [id, count] of [["umi-foxfire-fast", 12], ["umi-foxfire-slow", 4]] as const) {
    const rings = of(id);
    expect(rings).toHaveLength(14);
    rings.forEach(({ at, shots }, index) => {
      expect(shots).toHaveLength(count);
      expect(Math.abs(at - times[index % 7]! - Math.floor(index / 7) * 8.609)).toBeLessThanOrEqual(2 * step);
    });
  }
});

test("the Procession walls rise in ten lanes, every 0.613 s, the second set 0.4 s after the first, at 4 tiles/s", () => {
  const walls = volleysOf(0, 29, 12)("umi-wall");
  const first = walls.filter((_, index) => index % 2 === 0);
  const second = walls.filter((_, index) => index % 2 === 1);
  expectBeat(first, 0, 0.613, 19);
  expectBeat(second, 0.4, 0.613, 19);
  for (const [set, lanes] of [[first, [-8.5, -6.5, -4.5, 4.5, 6.5, 8.5]], [second, [-7.5, -5.5, 5.5, 7.5]]] as const)
    for (const { shots } of set) {
      expect(shots.map((shard) => shard.spawnPositionTiles.x).sort((a, b) => a - b)).toEqual(lanes);
      for (const shard of shots) {
        expect(shard.spawnPositionTiles.y).toBe(10);
        expect(bearingOf(shard)).toBeCloseTo(270, 6);
        expect(shard.lifetimeSeconds).toBeCloseTo(5, 6);
      }
    }
});

test("the Procession opens with fast rain alone, a row every 0.614 s, then drops both rains every 0.86 s", () => {
  const of = volleysOf(0, 31, 30);
  const fast = of("umi-rain-fast");
  const slow = of("umi-rain-slow");
  expectBeat(fast.slice(0, 13), 0, 0.614, 13);
  expectBeat(fast.slice(13), 7.98, 0.86, 25);
  expectBeat(slow, 7.5, 0.86, 26);
  for (const { shots } of [...fast, ...slow]) {
    expect(shots.length).toBeGreaterThanOrEqual(2);
    expect(shots.length).toBeLessThanOrEqual(3);
    for (const shard of shots) {
      expect([-4, -3, -2, -1, 0, 1, 2, 3, 4]).toContain(shard.spawnPositionTiles.x);
      expect(shard.spawnPositionTiles.y).toBe(-9.5);
      expect(bearingOf(shard)).toBeCloseTo(90, 6);
    }
  }
});

test("the Procession lantern goes up and down the middle, 8 tiles each way, at 2.48 tiles/s", () => {
  const state = drilled(0, 31);
  const lantern = enemy(state, "umi-lantern");
  run(state, 1);
  expect(lantern.positionTiles.y).toBeCloseTo(-0.8 - 2.48, 6);
  const ys: number[] = [];
  for (let index = 0; index < 13 * 60; index++) {
    advanceSimulation(state, step, idle);
    expect(lantern.positionTiles.x).toBe(0);
    ys.push(lantern.positionTiles.y);
  }
  expect(Math.min(...ys)).toBeCloseTo(-8, 1);
  expect(Math.max(...ys)).toBeCloseTo(8, 1);
});

const degreesOf = (at: Point) => ((Math.atan2(at.y, at.x) * 180) / Math.PI + 360) % 360;
/** The turn from one bearing to another, -180 to 180 degrees, clockwise positive. */
const turnBetween = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/** The three rings of the cage: four shots each every 0.408 s from 9, 10 and 11 tiles, the middle ring the other way and half a beat later. */
const expectCage = (phaseIndex: number) => {
  const of = volleysOf(phaseIndex, 3, 8);
  for (const [id, radius, first, side] of [["umi-cage-9", 9, 0, -90], ["umi-cage-10", 10, 0.204, 90], ["umi-cage-11", 11, 0, -90]] as const) {
    const ring = of(id);
    expectBeat(ring, first, 0.408, 19);
    for (const { shots } of ring) {
      expect(shots).toHaveLength(4);
      for (const shard of shots) {
        expect(Math.hypot(shard.spawnPositionTiles.x, shard.spawnPositionTiles.y)).toBeCloseTo(radius, 6);
        expect(turnBetween(degreesOf(shard.spawnPositionTiles), bearingOf(shard))).toBeCloseTo(side, 6);
      }
    }
  }
  const cages = archetypeOf(config, "umi-controller").phases[phaseIndex]!.attacks.filter(({ id }) => id.startsWith("cage-"));
  expect(cages.map(({ id }) => id)).toEqual(["cage-9", "cage-10", "cage-11"]);
};

test("Remembrance builds up: the cage at once, waves at 1.3 s, stars and scythes at 8.1 s, spirits at 11 s", () => {
  expectCage(1);
  const of = volleysOf(1, 37, 25);
  expectBeat(of("umi-wave"), 1.3, 0.408, 50);
  expectBeat(of("umi-wave-long-wait"), 1.3, 0.408, 50);
  expectBeat(of("umi-wave-short-wait"), 1.504, 0.408, 50);
  expectBeat(of("umi-star-spiral"), 8.1, 0.408, 40);
  expectBeat(of("umi-scythe"), 8.1, 0.6, 28);
  for (const id of ["umi-spirit-13", "umi-spirit-12", "umi-spirit-11"]) expectBeat(of(id), 11, 0.8, 17);
});

test("in Remembrance the lantern and the orange flame circle clockwise at 20 deg/s, 5 tiles out, on opposite sides", () => {
  const state = drilled(1, 31);
  const lantern = enemy(state, "umi-lantern");
  const rings: { spawn: Point; bearings: number[]; lantern: number }[] = [];
  let nextId = state.nextShardId;
  let before = degreesOf(lantern.positionTiles);
  for (let index = 0; index < 40 * 60; index++) {
    advanceSimulation(state, step, idle);
    expect(Math.abs(Math.hypot(lantern.positionTiles.x, lantern.positionTiles.y) - 5)).toBeLessThan(0.03);
    const shots = state.shards.filter((shard) => shard.id >= nextId && shard.projectileId === "umi-scythe");
    nextId = state.nextShardId;
    if (shots.length > 0) rings.push({ spawn: shots[0]!.spawnPositionTiles, bearings: shots.map(bearingOf), lantern: degreesOf(lantern.positionTiles) });
    if (index % 60 === 59) {
      const now = degreesOf(lantern.positionTiles);
      expect(Math.abs(turnBetween(before, now) - 20)).toBeLessThan(0.1);
      before = now;
    }
  }
  expect(rings.length).toBeGreaterThanOrEqual(50);
  for (const ring of rings) {
    expect(Math.hypot(ring.spawn.x, ring.spawn.y)).toBeCloseTo(5, 3);
    expect(ring.bearings).toHaveLength(10);
    expect(Math.abs(Math.abs(turnBetween(ring.lantern, degreesOf(ring.spawn))) - 177.1)).toBeLessThan(1);
    expect(Math.abs(turnBetween(ring.lantern, ring.bearings[0]!) + 10.3)).toBeLessThan(1);
  }
});

test("the Remembrance stars turn 18 degrees a volley and the waves leave 2 tiles from her, 28.95 degrees a beat", () => {
  const of = volleysOf(1, 37, 14);
  const stars = of("umi-star-spiral");
  expect(stars.every(({ shots }) => shots.length === 3)).toBe(true);
  stars.slice(1).forEach(({ shots }, index) => expect(turnBetween(bearingOf(stars[index]!.shots[0]!), bearingOf(shots[0]!))).toBeCloseTo(-18, 6));
  for (const id of ["umi-wave", "umi-wave-long-wait", "umi-wave-short-wait"]) {
    const waves = of(id);
    waves.forEach(({ shots }, index) => {
      expect(shots).toHaveLength(1);
      const { spawnPositionTiles } = shots[0]!;
      expect(Math.hypot(spawnPositionTiles.x, spawnPositionTiles.y)).toBeCloseTo(2, 6);
      expect(turnBetween(degreesOf(spawnPositionTiles), bearingOf(shots[0]!))).toBeCloseTo(0, 6);
      if (index > 0) expect(turnBetween(degreesOf(waves[index - 1]!.shots[0]!.spawnPositionTiles), degreesOf(spawnPositionTiles))).toBeCloseTo(28.95, 6);
    });
  }
});

test("Remembrance rows of three spirits enter from outside and cross the centre, a thirteenth of a turn apart", () => {
  const of = volleysOf(1, 41, 35);
  const [outer, middle, inner] = (["umi-spirit-13", "umi-spirit-12", "umi-spirit-11"] as const).map(of) as [Volleys, Volleys, Volleys];
  expect(middle.length).toBeGreaterThan(26);
  middle.forEach(({ shots }, index) => {
    const shot = shots[0]!;
    expect(Math.hypot(shot.spawnPositionTiles.x, shot.spawnPositionTiles.y)).toBeCloseTo(12, 3);
    expect(Math.abs(Math.abs(turnBetween(degreesOf(shot.spawnPositionTiles), bearingOf(shot))) - 180)).toBeLessThan(0.1);
    if (index > 0) expect(turnBetween(bearingOf(middle[index - 1]!.shots[0]!), bearingOf(shot))).toBeCloseTo(-360 / 13, 6);
    for (const lane of [outer, inner]) {
      const from = lane[index]!.shots[0]!.spawnPositionTiles;
      expect(Math.hypot(from.x - shot.spawnPositionTiles.x, from.y - shot.spawnPositionTiles.y)).toBeCloseTo(Math.hypot(1.2, 1.5), 3);
    }
  });
});

test("Rage has the three cage rings and the lantern in the middle", () => {
  expectCage(2);
  expect(enemy(drilled(2, 5, 10), "umi-lantern").positionTiles).toEqual({ x: 0, y: 0 });
});

test("the Rage boss waits 1.1 s, goes 5 tiles out at 3.2 tiles/s, rests 2.1 s, then circles at 28.3 deg/s counter-clockwise", () => {
  const state = drilled(2, 7);
  const at = () => enemy(state, "umi-boss").positionTiles;
  run(state, 1.1);
  expect(Math.hypot(at().x, at().y)).toBeLessThan(0.01);
  run(state, 1);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(3.2, 1);
  run(state, 0.6);
  const rest = { ...at() };
  expect(Math.hypot(rest.x, rest.y)).toBeCloseTo(5, 6);
  run(state, 2);
  expect(at()).toEqual(rest);
  // The rest ends at 1.1 + 1.5625 + 2.1 = 4.7625 s; 4.7 s have passed.
  run(state, 1.0625);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(5, 6);
  expect(Math.abs(turnBetween(degreesOf(rest), degreesOf(at())) + 28.3)).toBeLessThan(0.5);
});

test("Rage's foxfire ring has 15 shots, the first at the player, every 2.02 s from the start", () => {
  const player = { x: 3, y: 6 };
  const rings = volleysOf(2, 5, 20, player)("umi-foxfire");
  expectBeat(rings, 0, 2.02, 10);
  for (const { shots } of rings.slice(1)) {
    expect(shots).toHaveLength(15);
    const from = shots[0]!.spawnPositionTiles;
    const toPlayer = degreesOf({ x: player.x - from.x, y: player.y - from.y });
    expect(Math.abs(turnBetween(toPlayer, bearingOf(shots[0]!)))).toBeLessThan(0.01);
    expect(turnBetween(bearingOf(shots[0]!), bearingOf(shots[1]!))).toBeCloseTo(24, 6);
  }
});

test("Rage's four-way pairs are 15 degrees apart and turn 15 degrees counter-clockwise every 0.61 s from 2.3 s", () => {
  const volleys = volleysOf(2, 13, 10)("umi-fourway");
  expectBeat(volleys, 2.3, 0.61, 12);
  const bearings = volleys.map(({ shots }) => shots.map((shard) => Math.round(bearingOf(shard) * 10) / 10).sort((a, b) => a - b));
  expect(bearings[0]).toEqual([57.5, 72.5, 147.5, 162.5, 237.5, 252.5, 327.5, 342.5]);
  expect(bearings[1]).toEqual([42.5, 57.5, 132.5, 147.5, 222.5, 237.5, 312.5, 327.5]);
});

test("Rage's nova releases 122 harmless markers at 2.4 s and every 6.07 s, which become mines 2 s later, 2.25 tiles a ring", () => {
  const of = volleysOf(2, 11, 16);
  for (const count of [6, 8, 12, 16, 32, 48]) {
    const ring = of(`umi-marker-${count}`);
    expectBeat(ring, 2.4, 6.07, 3);
    for (const { shots } of ring) expect(shots).toHaveLength(count);
  }
  const state = drilled(2, 11, 2.4);
  run(state, 2 * step);
  const release = state.shards.find((shard) => shard.projectileId === "umi-marker-6")!.spawnPositionTiles;
  expect(state.shards.some((shard) => shard.projectileId === "umi-mine")).toBe(false);
  run(state, 2);
  const radii = state.shards
    .filter((shard) => shard.projectileId === "umi-mine")
    .map((mine) => Math.round(Math.hypot(mine.positionTiles.x - release.x, mine.positionTiles.y - release.y) / 2.25));
  expect([0, 1, 2, 3, 4, 5].map((ring) => radii.filter((radius) => radius === ring).length)).toEqual([6, 8, 12, 16, 32, 48]);
});

test("Rage's curse rings have 15 shots and leave from random points 9.6 tiles out every 3.45 s, the second ring 0.78 s later and half a gap on", () => {
  const places = new Set<string>();
  for (const seed of [17, 18, 19, 20]) {
    const rings = volleysOf(2, seed, 25)("umi-curse");
    expectBeat(rings.filter((_, index) => index % 2 === 0), 7.7, 3.45, 5);
    expectBeat(rings.filter((_, index) => index % 2 === 1), 8.48, 3.45, 5);
    rings.forEach(({ shots }, index) => {
      const from = new Set(shots.map(({ spawnPositionTiles: { x, y } }) => `${x},${y}`));
      expect(shots).toHaveLength(15 * from.size);
      expect(from.size).toBeLessThanOrEqual(2);
      for (const { spawnPositionTiles } of shots) expect(Math.hypot(spawnPositionTiles.x, spawnPositionTiles.y)).toBeCloseTo(9.6, 3);
      for (const place of from) places.add(place);
      if (index % 2 === 1) {
        expect(from).toEqual(new Set(rings[index - 1]!.shots.map(({ spawnPositionTiles: { x, y } }) => `${x},${y}`)));
        const offset = (((bearingOf(shots[0]!) - bearingOf(rings[index - 1]!.shots[0]!)) % 24) + 24) % 24;
        expect(offset).toBeCloseTo(12, 6);
      }
    });
  }
  expect(places.size).toBeGreaterThan(15);
});

test("re-entering Rage does not make the boss jump to another path", () => {
  const state = drilled(2, 7, 6.7);
  const boss = enemy(state, "umi-boss");
  const before = { ...boss.positionTiles };
  enterPhase(state, boss, archetypeOf(config, "umi-boss"), 2);
  run(state, step);
  expect(Math.hypot(boss.positionTiles.x - before.x, boss.positionTiles.y - before.y)).toBeLessThan(0.06);
});

const places = (shots: State["shards"]) => shots.map(({ spawnPositionTiles: { x, y } }) => `${x},${y}`).sort();

test("eight rows of wall flames cross the Finale at 7 to 10 tiles north and south, neighbours in opposite directions, all phase long", () => {
  const rows = volleysOf(3, 5, 30)("umi-row");
  expectBeat(rows, 0, 0.408, 73);
  for (const { shots } of rows) {
    expect(shots.filter((shard) => Math.abs(turnBetween(0, bearingOf(shard))) < 1e-6).map((shard) => shard.spawnPositionTiles.y).sort((a, b) => a - b)).toEqual([-10, -8, 7, 9]);
    expect(shots.filter((shard) => Math.abs(turnBetween(180, bearingOf(shard))) < 1e-6).map((shard) => shard.spawnPositionTiles.y).sort((a, b) => a - b)).toEqual([-9, -7, 8, 10]);
  }
  const row = config.projectiles["umi-row"] as BulletSpec;
  expect([row.speedTilesPerSecond, row.damageHp]).toEqual([3.5, 80]);
});

test("the Finale's fence crosses at 38 degrees: six lanes a side, each 0.6 s, neighbours half a beat apart, from 2 s", () => {
  const fence = volleysOf(3, 5, 8)("umi-fence");
  expectBeat(fence, 2, 0.3, 20);
  const crossings = (volley: number) =>
    fence[volley]!.shots
      .filter((shard) => Math.abs(turnBetween(-38, bearingOf(shard))) < 1e-6)
      .map(({ spawnPositionTiles: { x, y } }) => Math.round((y + x * Math.tan((38 * Math.PI) / 180)) * 10) / 10)
      .sort((a, b) => a - b);
  // Where the lanes cross the middle line, as measured in two recordings: 6.9, 8.0, 9.2, 10.4, 11.5 and 12.7.
  expect(crossings(0)).toEqual([6.8, 9.2, 11.5]);
  expect(crossings(1)).toEqual([8, 10.3, 12.7]);
  for (const { shots } of fence) {
    expect(shots).toHaveLength(12);
    // Mirrored left to right and top to bottom.
    for (const mirror of [(p: Point) => ({ x: -p.x, y: p.y }), (p: Point) => ({ x: p.x, y: -p.y })])
      expect(shots.map(({ spawnPositionTiles }) => mirror(spawnPositionTiles)).map(({ x, y }) => `${x + 0},${y + 0}`).sort()).toEqual(
        shots.map(({ spawnPositionTiles: { x, y } }) => `${x + 0},${y + 0}`).sort(),
      );
  }
});

test("the Finale boss turns a five-armed ring one way for 12 s, then a six-armed ring the other way", () => {
  const of = volleysOf(3, 37, 22);
  const five = of("umi-spiral-five");
  const six = of("umi-spiral-six");
  expect(five).toHaveLength(20);
  expectBeat(five, 0.1, 0.605, 20);
  expectBeat(six, 12.6, 0.605, 15);
  expect(five.every(({ shots }) => shots.length === 5)).toBe(true);
  expect(six.every(({ shots }) => shots.length === 6)).toBe(true);
  expect(turnBetween(bearingOf(five[0]!.shots[0]!), bearingOf(five[1]!.shots[0]!))).toBeCloseTo(-18.15, 6);
  expect(turnBetween(bearingOf(six[0]!.shots[0]!), bearingOf(six[1]!.shots[0]!))).toBeCloseTo(18.23, 6);
});

test("the Finale's stars come one every 1.16 s from random points 12 tiles out, straight at the centre, at three speeds in turn", () => {
  const of = volleysOf(3, 41, 35);
  (["umi-star-fast", "umi-star-middle", "umi-star-slow"] as const).forEach((id, index) => {
    const stars = of(id);
    expectBeat(stars, 1.16 * index, 3.48, 9);
    for (const { shots } of stars) {
      expect(shots).toHaveLength(1);
      expect(Math.hypot(shots[0]!.spawnPositionTiles.x, shots[0]!.spawnPositionTiles.y)).toBeCloseTo(12, 3);
      expect(Math.abs(Math.abs(turnBetween(degreesOf(shots[0]!.spawnPositionTiles), bearingOf(shots[0]!))) - 180)).toBeLessThan(0.01);
    }
    expect(new Set(stars.map(({ shots }) => places(shots)[0])).size).toBeGreaterThan(4);
  });
});

test("Finale explosions alternate sides 7 tiles out every 3.6 s from 11.9 s, warned 1.2 s before, with coloured shots from the seventh", () => {
  const warningsAt = (seconds: number) => volleyWarningsOf(drilled(3, 43, seconds)).map(({ positionTiles }) => `${positionTiles.x},${positionTiles.y}`).sort();
  expect(warningsAt(10.6)).toEqual([]);
  expect(warningsAt(10.8)).toEqual(["-7,0", "7,0"]);
  expect(warningsAt(14.4)).toEqual(["0,-7", "0,7"]);
  const of = volleysOf(3, 43, 40);
  for (const [id, first, count] of [["umi-explosion-slow", 11.9, 8], ["umi-explosion-fast", 11.9, 8], ["umi-explosion-rainbow", 33.5, 2]] as const) {
    const volleys = of(id);
    expect(volleys).toHaveLength(count);
    expectBeat(volleys, first, 3.6, count);
    volleys.forEach(({ shots }, index) => {
      expect(shots).toHaveLength(16);
      expect([...new Set(places(shots))]).toEqual(index % 2 === 0 ? ["-7,0", "7,0"] : ["0,-7", "0,7"]);
    });
  }
});

test("a player who stays on the lantern still sees the last stage of the Finale", () => {
  // Lit after 3 s, the phase lasts (72 + 3) / 2 = 37.5 s; the coloured shots start at 33.5 s.
  expect((archetypeOf(config, "umi-controller").phases[3]!.exitAfterClockSeconds! + 3) / 2).toBeGreaterThan(33.5);
});

test("the Finale lantern leaves after 0.5 s and circles at 5 tiles, 17.2 deg/s counter-clockwise", () => {
  const state = drilled(3, 31, 0.5);
  const at = () => enemy(state, "umi-lantern").positionTiles;
  expect(Math.hypot(at().x, at().y)).toBeLessThan(0.05);
  run(state, 2.1);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(5, 6);
  const start = degreesOf(at());
  run(state, 2);
  expect(Math.hypot(at().x, at().y)).toBeCloseTo(5, 6);
  expect(turnBetween(start, degreesOf(at()))).toBeCloseTo(-34.4, 1);
});

// A corner or an edge of the room must not be safe for long in any phase.
test.each([0, 1, 2, 3])("phase %i hits a player who stands still at any of the eight wall points at least every 12 s", (phaseIndex) => {
  for (const x of [-7.2, 0, 7.2])
    for (const y of [-9.2, 0, 9.2]) {
      if (x === 0 && y === 0) continue;
      const state = drilled(phaseIndex, 5, 12);
      state.debugSettings = { ...state.debugSettings, godMode: false };
      const hitTimes = [state.elapsedSeconds];
      const hits = new Set(state.shards.filter((shard) => shard.hasHitPlayer).map((shard) => shard.id));
      for (let index = 0; index < 40 * 60; index++) {
        state.player.healthHp = 700;
        state.player.positionTiles = { x, y };
        advanceSimulation(state, step, idle);
        for (const shard of state.shards)
          if (shard.hasHitPlayer && !hits.has(shard.id)) {
            hits.add(shard.id);
            hitTimes.push(state.elapsedSeconds);
          }
      }
      hitTimes.push(state.elapsedSeconds);
      expect(Math.max(...hitTimes.slice(1).map((time, index) => time - hitTimes[index]!)), `at ${x}, ${y}`).toBeLessThan(12);
    }
});
