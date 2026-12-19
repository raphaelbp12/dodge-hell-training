import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf, type BulletSpec } from "../config/encounter";
import { advanceShard, createShard, shardOverlapsPlayer } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";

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
