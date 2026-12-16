import fc from "fast-check";
import { expect, test } from "vitest";
import {
  primaryArchetype,
  type AttackPattern,
  type CadencedAttackSpec,
  type EncounterConfig,
} from "../config/encounter";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";
import { nextSeed, unitFromSeed } from "./random";
import { cadenced } from "./test-support";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP } from "./test-support";

// Plan V51 phase 148, step 148.4: volley origin sequences (DC-V51-3).

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const BASE = cadenced(PRIMARY.phases[0].attacks[0]);
const CENTRE = SWARM_CONFIG.arena.shape.centerTiles;
const POSITIONS = [
  { x: -3, y: -2 },
  { x: 4, y: 1 },
  { x: 0, y: 5 },
];
const RING: AttackPattern = {
  kind: "ring",
  arms: 3,
  emitterRadiusTiles: 0,
  initialPhaseRadians: 0,
  clockwiseDegreesPerSecond: 0,
};

type Origins = NonNullable<CadencedAttackSpec["volleyOrigins"]>;

function configWith(volleyOrigins?: Origins): EncounterConfig {
  const attack: CadencedAttackSpec = {
    ...BASE,
    pattern: RING,
    cadence: { ...BASE.cadence, initialDelaySeconds: STEP, shotsPerBurst: 1, shotIntervalSeconds: STEP, cooldownAfterLastShotSeconds: 4 * STEP },
    ...(volleyOrigins === undefined ? {} : { volleyOrigins }),
  };
  const owner = {
    ...PRIMARY,
    phases: [{ ...PRIMARY.phases[0], movement: { kind: "stationary" as const }, attacks: [attack], spawns: null }],
  };
  return { ...SWARM_CONFIG, archetypes: { [PRIMARY.id]: owner } };
}

function volleys(config: EncounterConfig, count: number, seed = 7) {
  const state = createSimulation(config, seed);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: -12, y: -12 };
  const result: { x: number; y: number }[][] = [];
  const seen = new Set<number>();
  for (let tick = 0; tick < 400 && result.length < count; tick++) {
    advanceSimulation(state, STEP, idle);
    const fresh = state.shards.filter((shard) => !seen.has(shard.id));
    fresh.forEach((shard) => seen.add(shard.id));
    if (fresh.length > 0) result.push(fresh.map((shard) => shard.spawnPositionTiles));
  }
  return { state, result };
}

test("volleys cycle through the origin list and wrap after the last entry", () => {
  const { result } = volleys(configWith({ positionsTiles: POSITIONS, jitterTiles: 0, jitterSteps: 1 }), 5);
  expect(result).toHaveLength(5);
  [0, 1, 2, 0, 1].forEach((index, volley) =>
    result[volley].forEach((spawn) =>
      expect(spawn).toEqual({ x: CENTRE.x + POSITIONS[index].x, y: CENTRE.y + POSITIONS[index].y }),
    ),
  );
});

test("random sets fire from every position of one set, drawn in proportion to its weight", () => {
  const config = configWith({
    positionsTiles: POSITIONS,
    jitterTiles: 0,
    jitterSteps: 1,
    randomSets: [{ weight: 2, indices: [0] }, { weight: 1, indices: [1, 2] }, { weight: 1, indices: [2] }],
  });
  const counts = { "0": 0, "1,2": 0, "2": 0 };
  for (const seed of [1, 2, 3, 4, 5])
    for (const spawns of volleys(config, 80, seed).result) {
      const fired = POSITIONS.flatMap((position, index) =>
        spawns.filter((spawn) => spawn.x === CENTRE.x + position.x && spawn.y === CENTRE.y + position.y).length === RING.arms ? [index] : [],
      );
      expect(spawns).toHaveLength(fired.length * RING.arms);
      counts[fired.join() as keyof typeof counts]++;
    }
  expect(counts["0"] + counts["1,2"] + counts["2"]).toBe(400);
  expect(Math.abs(counts["0"] - 200)).toBeLessThan(30);
  expect(Math.abs(counts["1,2"] - 100)).toBeLessThan(30);
  expect(Math.abs(counts["2"] - 100)).toBeLessThan(30);
});

test("every shot of one volley shares one origin", () => {
  const { result } = volleys(configWith({ positionsTiles: POSITIONS, jitterTiles: 1, jitterSteps: 4 }), 3);
  for (const volley of result) {
    expect(volley).toHaveLength(3);
    volley.forEach((spawn) => expect(spawn).toEqual(volley[0]));
  }
});

test("jitter draws x then y per volley as integers in [-steps, steps] scaled by tiles / steps", () => {
  const steps = 4;
  const tiles = 1;
  const state0 = createSimulation(configWith(), 7);
  let seed = state0.randomSeed;
  const draw = () => {
    seed = nextSeed(seed);
    return Math.floor(unitFromSeed(seed) * (2 * steps + 1)) - steps;
  };
  const { result } = volleys(configWith({ positionsTiles: POSITIONS, jitterTiles: tiles, jitterSteps: steps }), 4);
  result.forEach((volley, index) => {
    const jitterX = draw();
    const jitterY = draw();
    const base = POSITIONS[index % POSITIONS.length];
    expect(volley[0].x).toBeCloseTo(CENTRE.x + base.x + (jitterX * tiles) / steps, 12);
    expect(volley[0].y).toBeCloseTo(CENTRE.y + base.y + (jitterY * tiles) / steps, 12);
  });
});

test("an attack without volleyOrigins fires from the enemy position and draws nothing extra", () => {
  const config = configWith();
  const { state, result } = volleys(config, 2);
  const enemy = state.enemies[0];
  result.forEach((volley) => volley.forEach((spawn) => expect(spawn).toEqual(enemy.positionTiles)));
  // A ring has no scatter, so a volley without origins draws nothing at all.
  expect(state.randomSeed).toBe(createSimulation(config, 7).randomSeed);
});

test("the origin never leaves its authored position by more than jitterTiles", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 2 ** 31 }),
      fc.integer({ min: 1, max: 6 }),
      fc.double({ min: 0, max: 3, noNaN: true }),
      (seed, steps, tiles) => {
        const { result } = volleys(configWith({ positionsTiles: POSITIONS, jitterTiles: tiles, jitterSteps: steps }), 4, seed);
        result.forEach((volley, index) => {
          const base = POSITIONS[index % POSITIONS.length];
          expect(Math.abs(volley[0].x - (CENTRE.x + base.x))).toBeLessThanOrEqual(tiles + 1e-9);
          expect(Math.abs(volley[0].y - (CENTRE.y + base.y))).toBeLessThanOrEqual(tiles + 1e-9);
        });
      },
    ),
    { numRuns: 25 },
  );
});
