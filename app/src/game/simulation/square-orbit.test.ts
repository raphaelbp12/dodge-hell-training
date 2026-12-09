import fc from "fast-check";
import { expect, test } from "vitest";
import {
  movementSpeedTilesPerSecond,
  primaryArchetype,
  type EncounterConfig,
  type MovementSpec,
} from "../config/encounter";
import { validateMovement } from "../config/data";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";

const idle = { north: false, south: false, east: false, west: false };
const step = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const centre = SWARM_CONFIG.arena.shape.centerTiles;

function start(speed: number, dx: number, dy: number, headingRadians: number) {
  const movement: MovementSpec = { kind: "square-orbit", speedTilesPerSecond: speed };
  const config: EncounterConfig = {
    ...SWARM_CONFIG,
    archetypes: {
      [PRIMARY.id]: {
        ...PRIMARY,
        phases: [{ ...PRIMARY.phases[0], movement }],
      },
    },
  };
  const state = createSimulation(config, 1);
  state.enemies[0].positionTiles = { x: centre.x + dx, y: centre.y + dy };
  state.enemies[0].headingRadians = headingRadians;
  state.player.positionTiles = { x: centre.x - 13, y: centre.y - 13 };
  return state;
}
const offset = (s: ReturnType<typeof start>) => ({
  x: s.enemies[0].positionTiles.x - centre.x,
  y: s.enemies[0].positionTiles.y - centre.y,
});
const run = (s: ReturnType<typeof start>, ticks: number) => {
  for (let i = 0; i < ticks; i++) advanceSimulation(s, step, idle);
};
const ticksFor = (tiles: number, speed: number) => Math.round(tiles / (speed * step));

test("facing south from (5,0) it reaches (5,5) after 5 tiles, then goes west", () => {
  const s = start(5, 5, 0, Math.PI / 2);
  run(s, ticksFor(5, 5));
  expect(offset(s).x).toBeCloseTo(5, 6);
  expect(offset(s).y).toBeCloseTo(5, 6);
  run(s, ticksFor(2, 5));
  expect(offset(s).x).toBeCloseTo(3, 6);
  expect(offset(s).y).toBeCloseTo(5, 6);
});

test("facing north from (5,0) it goes the other way round", () => {
  const s = start(5, 5, 0, -Math.PI / 2);
  run(s, ticksFor(5, 5));
  expect(offset(s).x).toBeCloseTo(5, 6);
  expect(offset(s).y).toBeCloseTo(-5, 6);
});

test("a full lap stays on the square, covers speed x time and returns", () => {
  const s = start(5, 5, 0, Math.PI / 2);
  for (let i = 0; i < ticksFor(40, 5); i++) {
    advanceSimulation(s, step, idle);
    const o = offset(s);
    expect(Math.max(Math.abs(o.x), Math.abs(o.y))).toBeCloseTo(5, 6);
  }
  expect(offset(s).x).toBeCloseTo(5, 5);
  expect(offset(s).y).toBeCloseTo(0, 5);
});

test("a step across a corner spends the rest on the next side", () => {
  const s = start(60, 5, 4.9, Math.PI / 2);
  advanceSimulation(s, step, idle); // 1 tile: 0.1 to the corner, 0.9 along
  expect(offset(s).x).toBeCloseTo(4.1, 6);
  expect(offset(s).y).toBeCloseTo(5, 6);
});

test("an enemy on a corner travels the side its heading points along", () => {
  const west = start(5, 5, 5, Math.PI);
  run(west, ticksFor(2, 5));
  expect(offset(west).x).toBeCloseTo(3, 6);
  const north = start(5, 5, 5, -Math.PI / 2);
  run(north, ticksFor(2, 5));
  expect(offset(north).x).toBeCloseTo(5, 6);
  expect(offset(north).y).toBeCloseTo(3, 6);
});

test("an enemy at the centre does not move; the speed is the authored one", () => {
  const s = start(5, 0, 0, 0);
  run(s, 10);
  expect(offset(s)).toEqual({ x: 0, y: 0 });
  expect(movementSpeedTilesPerSecond({ kind: "square-orbit", speedTilesPerSecond: 2.5 })).toBe(2.5);
});

test("the validator rejects a zero, negative or non-finite speed", () => {
  for (const bad of [0, -1, Infinity, NaN, "1"])
    expect(() => validateMovement({ kind: "square-orbit", speedTilesPerSecond: bad }, "m")).toThrow(/m\.speedTilesPerSecond must be/);
  expect(validateMovement({ kind: "square-orbit", speedTilesPerSecond: 2 }, "m")).toEqual({
    kind: "square-orbit",
    speedTilesPerSecond: 2,
  });
});

test("the Chebyshev distance stays constant", () => {
  fc.assert(
    fc.property(
      fc.double({ min: 1, max: 5, noNaN: true }),
      fc.double({ min: -8, max: 5, noNaN: true }),
      fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
      (x, y, heading) => {
        const d0 = Math.max(Math.abs(x), Math.abs(y));
        const s = start(3, x, y, heading);
        run(s, 200);
        const o = offset(s);
        return Math.abs(Math.max(Math.abs(o.x), Math.abs(o.y)) - d0) < 1e-6;
      },
    ),
    { numRuns: 25 },
  );
});

// Plan V43 step 132.4 (movement.ts:109, :110, :127): an arena centre that is
// not the origin, and a heading exactly across the side.
function startAround(centreTiles: { x: number; y: number }, dx: number, dy: number, heading: number) {
  const movement: MovementSpec = { kind: "square-orbit", speedTilesPerSecond: 5 };
  const config: EncounterConfig = {
    ...SWARM_CONFIG,
    arena: {
      ...SWARM_CONFIG.arena,
      shape: { ...SWARM_CONFIG.arena.shape, centerTiles: centreTiles },
    },
    archetypes: {
      [PRIMARY.id]: { ...PRIMARY, phases: [{ ...PRIMARY.phases[0], movement }] },
    },
  };
  const state = createSimulation(config, 1);
  state.enemies[0].positionTiles = { x: centreTiles.x + dx, y: centreTiles.y + dy };
  state.enemies[0].headingRadians = heading;
  state.player.positionTiles = { x: centreTiles.x - 13, y: centreTiles.y - 13 };
  return state;
}

test("an orbit around an off-origin centre measures the square from that centre", () => {
  const around = { x: 3, y: -2 };
  const travel = 5 * step;
  const north = startAround(around, 1, -5, 0);
  advanceSimulation(north, step, idle);
  expect(north.enemies[0].positionTiles.x).toBeCloseTo(around.x + 1 + travel, 9);
  expect(north.enemies[0].positionTiles.y).toBeCloseTo(around.y - 5, 9);
  const east = startAround(around, 5, 1, Math.PI / 2);
  advanceSimulation(east, step, idle);
  expect(east.enemies[0].positionTiles.x).toBeCloseTo(around.x + 5, 9);
  expect(east.enemies[0].positionTiles.y).toBeCloseTo(around.y + 1 + travel, 9);
});

test("a heading across the side, equally forward and backward, goes clockwise", () => {
  const s = startAround(centre, 5, 1, 0);
  advanceSimulation(s, step, idle);
  expect(offset(s).x).toBeCloseTo(5, 9);
  expect(offset(s).y).toBeCloseTo(1 + 5 * step, 9);
});
