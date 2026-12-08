import { expect, test } from "vitest";
import { cadenced } from "./test-support";
import { primaryArchetype, type EncounterConfig } from "../config/encounter";
import { validateAttack } from "../config/data";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { nextSeed, unitFromSeed } from "./random";
import { advanceSimulation, createSimulation } from "./simulation";

const idle = { north: false, south: false, east: false, west: false };
const step = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const BASE = cadenced(PRIMARY.phases[0].attacks[0]);
const SPREAD = {
  kind: "spread",
  shots: 1,
  arcDegrees: 0,
  aim: "fixed",
  fixedBearingDegrees: 0,
  emitterRadiusTiles: 1,
} as const;

type Cadence = Record<string, unknown>;
function configWith(cadence: Cadence): EncounterConfig {
  const attack = {
    ...BASE,
    pattern: SPREAD,
    cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, initialDelaySeconds: 0, ...cadence },
  } as unknown as typeof BASE;
  return {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, firstSpawnSeconds: 1e6, everySeconds: 1e6 },
    archetypes: {
      [PRIMARY.id]: { ...PRIMARY, phases: [{ ...PRIMARY.phases[0], attacks: [attack] }] },
    },
  };
}

function fireTimes(config: EncounterConfig, count: number) {
  const state = createSimulation(config, 5);
  const startSeed = state.randomSeed;
  state.player.positionTiles = { x: -1e3, y: -1e3 };
  const times: number[] = [];
  const known = new Set<number>();
  for (let i = 0; i < 100000 && times.length < count; i++) {
    advanceSimulation(state, step, idle);
    for (const shard of state.shards)
      if (!known.has(shard.id)) {
        known.add(shard.id);
        times.push(state.elapsedSeconds);
      }
  }
  return { times, startSeed };
}

test("three choices give the seeded wait sequence, and the same seed repeats it", () => {
  const choices = [0.2, 0.4, 0.6];
  const config = configWith({ cooldownChoicesSeconds: choices });
  const { times, startSeed } = fireTimes(config, 12);
  let seed = startSeed;
  let scheduled = 0;
  for (let k = 1; k < 12; k++) {
    seed = nextSeed(seed);
    scheduled += choices[Math.floor(unitFromSeed(seed) * 3)];
    expect(times[k]).toBeGreaterThanOrEqual(scheduled - 1e-6);
    expect(times[k]).toBeLessThan(scheduled + step + 1e-6);
  }
  expect(fireTimes(config, 12).times).toEqual(times);
  expect(new Set(times.slice(1).map((t, i) => Math.round((t - times[i]) * 5))).size).toBeGreaterThan(1);
});

test("a ramp shortens a fixed cooldown by rate x (time - start), capped", () => {
  const config = configWith({
    cooldownAfterLastShotSeconds: 1,
    cooldownRamp: { startSeconds: 2, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 0.3 },
  });
  const { times } = fireTimes(config, 14);
  let scheduled = 0;
  for (let k = 1; k < 14; k++) {
    const shorten = Math.min(0.3, 0.1 * Math.max(0, scheduled - 2));
    scheduled += 1 - shorten;
    expect(times[k]).toBeGreaterThanOrEqual(scheduled - 1e-6);
    expect(times[k]).toBeLessThan(scheduled + step + 1e-6);
  }
  expect(times[13] - times[12]).toBeLessThan(0.75);
  expect(times[13] - times[12]).toBeGreaterThan(0.65);
});

test("a cadence without the list draws nothing new", () => {
  const state = createSimulation(configWith({ cooldownAfterLastShotSeconds: 0.2 }), 5);
  const before = state.randomSeed;
  state.player.positionTiles = { x: -1e3, y: -1e3 };
  for (let i = 0; i < 60; i++) advanceSimulation(state, step, idle);
  expect(state.shards.length).toBeGreaterThan(2);
  expect(state.randomSeed).toBe(before);
});

const attackWith = (cadence: object) => ({
  id: "a",
  projectile: "p",
  tuningSource: "trainer-authored",
  pattern: SPREAD,
  cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, initialDelaySeconds: 0, ...cadence },
});
const validate = (cadence: object) =>
  validateAttack(attackWith(cadence), "a", new Set(["p"]), new Set());
const ramp = { startSeconds: 0, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 0.5 };

test("the validator enforces exactly one cooldown form and a safe ramp", () => {
  const exactlyOne = /exactly one of cooldownAfterLastShotSeconds/;
  const belowShortest = /must stay below the shortest cooldown/;
  expect(() => validate({})).toThrow(exactlyOne);
  expect(() =>
    validate({ cooldownAfterLastShotSeconds: 1, cooldownChoicesSeconds: [1, 2] }),
  ).toThrow(exactlyOne);
  expect(() => validate({ cooldownChoicesSeconds: [1] })).toThrow(/must list at least two cooldowns/);
  expect(() => validate({ cooldownChoicesSeconds: [1, 0] })).toThrow(/cooldownChoicesSeconds\[1\] must be positive/);
  expect(() => validate({ cooldownAfterLastShotSeconds: 1, cooldownRamp: { ...ramp, maxShortenSeconds: 1 } })).toThrow(belowShortest);
  expect(() => validate({ cooldownChoicesSeconds: [1, 0.6], cooldownRamp: { ...ramp, maxShortenSeconds: 0.6 } })).toThrow(belowShortest);
  expect(() => validate({ cooldownAfterLastShotSeconds: 1, cooldownRamp: { ...ramp, startSeconds: -1 } })).toThrow(/startSeconds must be nonnegative/);
  expect(() => validate({ cooldownAfterLastShotSeconds: 1, cooldownRamp: { ...ramp, shortenSecondsPerSecond: Infinity } })).toThrow(/shortenSecondsPerSecond must be/);
  expect(validate({ cooldownChoicesSeconds: [1, 2], cooldownRamp: ramp }).cadence).toMatchObject({
    cooldownChoicesSeconds: [1, 2],
  });
  expect(validate({ cooldownAfterLastShotSeconds: 1 }).cadence).not.toHaveProperty("cooldownRamp");
});
