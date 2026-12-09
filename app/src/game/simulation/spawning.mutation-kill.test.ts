import { expect, test } from "vitest";
import { SWARM_CONFIG, SWARM_SPAWN_RING_TILES } from "../../test/swarm-config";
import { repositionPrimaryEnemy, resolveSpawnPosition, updateSpawns } from "./spawning";
import { createSimulation } from "./simulation";

/** Plan V43 step 132.5 (DC-V43-2): survivors of spawning.ts lines 28, 61, 63, 81 and 84. */
const { spawns, arena } = SWARM_CONFIG;
const centre = arena.shape.centerTiles;

test.each([
  [3, 4],
  [-3, 4],
  [-3, -4],
  [3, -4],
])("a spawn lands on the ring on the far side from a player at (%d, %d)", (x, y) => {
  const state = createSimulation(SWARM_CONFIG, 1);
  state.enemies = [];
  state.player.positionTiles = { x: centre.x + x, y: centre.y + y };
  const at = resolveSpawnPosition(state, spawns, arena);
  expect(at.x).toBeCloseTo(centre.x - (x / 5) * SWARM_SPAWN_RING_TILES, 9);
  expect(at.y).toBeCloseTo(centre.y - (y / 5) * SWARM_SPAWN_RING_TILES, 9);
});

test("repositioning moves the primary enemy and leaves a minion where it stood", () => {
  const state = createSimulation(SWARM_CONFIG, 1);
  const primary = state.enemies[0];
  const minion = { ...primary, id: 99, archetypeId: "minion", positionTiles: { x: 1, y: 2 } };
  state.enemies = [minion, primary];
  primary.positionTiles = { x: centre.x, y: centre.y };
  state.player.positionTiles = { x: centre.x + 3, y: centre.y + 4 };
  repositionPrimaryEnemy(state);
  expect(minion.positionTiles).toEqual({ x: 1, y: 2 });
  // Two enemies stand, so the away bearing turns by two golden angles.
  const bearing = Math.atan2(4, 3) + Math.PI + 2 * spawns.goldenAngleRadians;
  expect(primary.positionTiles.x).toBeCloseTo(centre.x + Math.cos(bearing) * SWARM_SPAWN_RING_TILES, 9);
  expect(primary.positionTiles.y).toBeCloseTo(centre.y + Math.sin(bearing) * SWARM_SPAWN_RING_TILES, 9);
});

test("repositioning with no primary enemy does nothing and does not throw", () => {
  const state = createSimulation(SWARM_CONFIG, 1);
  state.enemies = [];
  expect(() => repositionPrimaryEnemy(state)).not.toThrow();
  expect(state.enemies).toHaveLength(0);
});

function spawnsAt(elapsedSeconds: number, nextSpawnSeconds: number): number {
  const state = createSimulation(SWARM_CONFIG, 1);
  state.enemies = [];
  state.elapsedSeconds = elapsedSeconds;
  state.nextSpawnSeconds = nextSpawnSeconds;
  updateSpawns(state);
  return state.enemies.length;
}

test("a spawn due exactly now or an epsilon ahead happens, and one clearly ahead does not", () => {
  expect(spawnsAt(0, 0)).toBe(1);
  expect(spawnsAt(10, 10)).toBe(1);
  expect(spawnsAt(10, 10 + 10 * Number.EPSILON * 8)).toBe(1);
  expect(spawnsAt(10, 10 + 10 * Number.EPSILON * 64)).toBe(0);
  expect(spawnsAt(10, 10.01)).toBe(0);
});
