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
