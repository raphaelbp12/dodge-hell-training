import { describe, expect, test } from "vitest";
import { primaryArchetype, type EncounterConfig } from "../config/encounter";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { unsafeFixture } from "../../test/fixture";
import { nextSeed, unitFromSeed } from "./random";
import { advanceSimulation, createSimulation } from "./simulation";
import type { SimulationState } from "./state";
import { cadenced } from "./test-support";

const idle = { north: false, south: false, east: false, west: false };
const step = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const BASE = cadenced(PRIMARY.phases[0].attacks[0]);
const SHARD = SWARM_CONFIG.projectiles[BASE.projectileId];
const RANGE_TILES = 40;
const CATALOG_SPEED = 8;
const SPEEDS = [2, 3, 5];
const COLOURS = ["p-red", "p-blue"];
const PROBABILISTIC = {
  kind: "probabilistic",
  initialDelaySeconds: 26 / 60,
  attemptEverySeconds: 26 / 60,
  successChance: 1 / 12,
  shotDelaySeconds: 12 / 60,
} as const;

function configWith(override: Record<string, unknown>, cadence: Record<string, unknown> = {}): EncounterConfig {
  const bullet = (id: string) => ({
    ...SHARD,
    id,
    speedTilesPerSecond: CATALOG_SPEED,
    motion: { kind: "linear", rangeTiles: RANGE_TILES },
  });
  const attack = unsafeFixture<typeof BASE>({
    id: "turret",
    projectileId: COLOURS[0],
    tuningSource: "encounter-sheet",
    pattern: { kind: "spread", shots: 1, arcDegrees: 0, aim: "fixed", fixedBearingDegrees: 0, emitterRadiusTiles: 1 },
    cadence: { ...PROBABILISTIC, ...cadence },
    ...override,
  });
  return {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, firstSpawnSeconds: 1e6, everySeconds: 1e6 },
    projectiles: unsafeFixture<EncounterConfig["projectiles"]>({
      ...SWARM_CONFIG.projectiles,
      "p-red": bullet("p-red"),
      "p-blue": bullet("p-blue"),
    }),
    archetypes: {
      [PRIMARY.id]: { ...PRIMARY, phases: [{ ...PRIMARY.phases[0], telegraphSeconds: 0, attacks: [attack] }] },
    },
  };
}

const choices = { projectileChoiceIds: COLOURS, speedChoicesTilesPerSecond: SPEEDS };
const ALWAYS = { successChance: 1 - 1e-12 };
const NEVER = { successChance: 1e-12 };

function start(config: EncounterConfig) {
  const state = createSimulation(config, 5);
  state.player.positionTiles = { x: -1e3, y: -1e3 };
  return state;
}
const tick = (state: SimulationState) => advanceSimulation(state, step, idle);
const clockOf = (state: SimulationState) => state.enemies[0].attackClocks[0];
const seedAfter = (seed: number, draws: number) => {
  let value = seed;
  for (let index = 0; index < draws; index++) value = nextSeed(value);
  return value;
};
const pick = (seed: number, count: number) => Math.floor(unitFromSeed(seed) * count);

/** Ticks at which a shard first appears, with its id, for `count` ticks. */
function emissions(state: SimulationState, ticks: number) {
  const known = new Set<number>();
  const found: { tick: number; projectileId: string; speed: number; lifetime: number }[] = [];
  for (let index = 0; index < ticks; index++) {
    tick(state);
    for (const shard of state.shards)
      if (!known.has(shard.id)) {
        known.add(shard.id);
        found.push({
          tick: state.ticksElapsed,
          projectileId: shard.projectileId,
          speed: Math.hypot(shard.velocityTilesPerSecond.x, shard.velocityTilesPerSecond.y),
          lifetime: shard.lifetimeSeconds,
        });
      }
  }
  return found;
}

describe("probabilistic decision and delayed emission", () => {
  test("the first decision is step 26: exactly one draw, no pending state before", () => {
    const state = start(configWith(choices, ALWAYS));
    const seed = state.randomSeed;
    for (let index = 0; index < 25; index++) tick(state);
    expect(state.randomSeed).toBe(seed);
    expect(clockOf(state).pendingEmissionSeconds).toBeUndefined();
    tick(state);
    expect(state.ticksElapsed).toBe(26);
    expect(state.randomSeed).toBe(seedAfter(seed, 1));
    expect(clockOf(state).pendingEmissionSeconds).toBeCloseTo(38 / 60, 12);
  });

  test("a success emits no earlier than step 38 and draws colour then speed only then", () => {
    const state = start(configWith(choices, ALWAYS));
    const seed = state.randomSeed;
    for (let index = 0; index < 37; index++) tick(state);
    expect(state.shards).toHaveLength(0);
    expect(state.randomSeed).toBe(seedAfter(seed, 1));
    tick(state);
    expect(state.shards).toHaveLength(1);
    expect(state.randomSeed).toBe(seedAfter(seed, 3));
    expect(clockOf(state).pendingEmissionSeconds).toBeUndefined();
    const [shard] = state.shards;
    expect(shard.projectileId).toBe(COLOURS[pick(seedAfter(seed, 2), COLOURS.length)]);
    const speed = SPEEDS[pick(seedAfter(seed, 3), SPEEDS.length)];
    expect(Math.hypot(shard.velocityTilesPerSecond.x, shard.velocityTilesPerSecond.y)).toBeCloseTo(speed, 9);
  });

  test("the selected speed sets the range-derived lifetime, not the catalog speed", () => {
    const found = emissions(start(configWith(choices, ALWAYS)), 26 * 8);
    expect(found.length).toBeGreaterThan(3);
    for (const emission of found) {
      expect(SPEEDS).toContain(Math.round(emission.speed * 1e6) / 1e6);
      expect(emission.lifetime).toBeCloseTo(RANGE_TILES / emission.speed, 9);
    }
    expect(new Set(found.map((emission) => Math.round(emission.speed))).size).toBeGreaterThan(1);
  });

  test("without speed choices the catalog speed applies and only the colour is drawn", () => {
    const state = start(configWith({ projectileChoiceIds: COLOURS }, ALWAYS));
    const seed = state.randomSeed;
    const [first] = emissions(state, 38);
    expect(first.tick).toBe(38);
    expect(first.speed).toBeCloseTo(CATALOG_SPEED, 9);
    expect(first.lifetime).toBeCloseTo(RANGE_TILES / CATALOG_SPEED, 9);
    expect(state.randomSeed).toBe(seedAfter(seed, 2));
  });

  test("a singular projectile with no speed choices draws nothing at emission", () => {
    const state = start(configWith({}, ALWAYS));
    const seed = state.randomSeed;
    const [first] = emissions(state, 38);
    expect(first.projectileId).toBe(COLOURS[0]);
    expect(state.randomSeed).toBe(seedAfter(seed, 1));
  });

  test("decisions never drift: emissions land on 38, 64, 90, ... when every attempt succeeds", () => {
    const found = emissions(start(configWith(choices, ALWAYS)), 38 + 26 * 40);
    expect(found.map((emission) => emission.tick)).toEqual(Array.from({ length: 41 }, (_, index) => 38 + 26 * index));
  });

  test("a failed decision leaves no pending state and draws exactly once per decision", () => {
    const state = start(configWith(choices, NEVER));
    const seed = state.randomSeed;
    for (let index = 0; index < 26; index++) tick(state);
    expect(state.randomSeed).toBe(seedAfter(seed, 1));
    expect(clockOf(state).pendingEmissionSeconds).toBeUndefined();
    for (let index = 0; index < 26 * 3 - 1; index++) tick(state);
    expect(state.randomSeed).toBe(seedAfter(seed, 3));
    tick(state);
    expect(state.randomSeed).toBe(seedAfter(seed, 4));
    expect(state.shards).toHaveLength(0);
  });

  test("at most one emission is ever pending and every success emits once", () => {
    const state = start(configWith(choices, ALWAYS));
    const firstId = state.nextShardId;
    let pendingTicks = 0;
    for (let index = 0; index < 26 * 6; index++) {
      tick(state);
      const pending = clockOf(state).pendingEmissionSeconds;
      expect(pending === undefined || typeof pending === "number").toBe(true);
      if (pending !== undefined) pendingTicks++;
    }
    // Pending from each decision (26k) up to, not including, its emission (26k + 12);
    // the sixth decision, at the last tick, is still pending.
    expect(pendingTicks).toBe(5 * 12 + 1);
    expect(state.nextShardId).toBe(firstId + 5);
  });

  test("the exact seeded sequence of decisions, colours and speeds at 1/12", () => {
    const config = configWith(choices);
    const state = start(config);
    let seed = state.randomSeed;
    const expected: { tick: number; projectileId: string; speed: number }[] = [];
    const decisions = 120;
    for (let index = 1; index <= decisions; index++) {
      seed = nextSeed(seed);
      if (!(unitFromSeed(seed) < 1 / 12)) continue;
      const colour = pick((seed = nextSeed(seed)), COLOURS.length);
      const speed = pick((seed = nextSeed(seed)), SPEEDS.length);
      expected.push({ tick: 26 * index + 12, projectileId: COLOURS[colour], speed: SPEEDS[speed] });
    }
    expect(expected.length).toBeGreaterThan(3);
    const found = emissions(state, 26 * decisions + 12).map(({ tick: at, projectileId, speed }) => ({
      tick: at,
      projectileId,
      speed: Math.round(speed * 1e6) / 1e6,
    }));
    expect(found).toEqual(expected);
    expect(state.randomSeed).toBe(seed);
  });
});
