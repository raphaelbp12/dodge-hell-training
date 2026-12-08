import { expect, test } from "vitest";
import { cadenced } from "./test-support";
import {
  primaryArchetype,
  type AttackPattern,
  type EncounterConfig,
} from "../config/encounter";
import { validateAttack } from "../config/data";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { nextSeed, unitFromSeed } from "./random";
import { advanceSimulation, createSimulation } from "./simulation";
import { scatterDrawCount } from "./patterns";

const idle = { north: false, south: false, east: false, west: false };
const step = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const BASE = cadenced(PRIMARY.phases[0].attacks[0]);

const fixedSpread = (bearing: number): AttackPattern => ({
  kind: "spread",
  shots: 1,
  arcDegrees: 0,
  aim: "fixed",
  fixedBearingDegrees: bearing,
  emitterRadiusTiles: 1,
});
const fixedScatter = (bearing: number): AttackPattern => ({
  kind: "scatter",
  shots: 2,
  coneDegrees: 40,
  aim: "fixed",
  fixedBearingDegrees: bearing,
  emitterRadiusTiles: 1,
});

function configWith(pattern: AttackPattern): EncounterConfig {
  const attack = {
    ...BASE,
    pattern,
    cadence: {
      shotsPerBurst: 1,
      shotIntervalSeconds: 0.1,
      cooldownAfterLastShotSeconds: step,
      initialDelaySeconds: 0,
    },
  };
  return {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, firstSpawnSeconds: 1e6, everySeconds: 1e6 },
    archetypes: {
      [PRIMARY.id]: { ...PRIMARY, phases: [{ ...PRIMARY.phases[0], attacks: [attack] }] },
    },
  };
}
const oneOf = (...patterns: AttackPattern[]) =>
  ({ kind: "one-of", patterns }) as unknown as AttackPattern;

function bearings(config: EncounterConfig, shots: number): number[] {
  const state = createSimulation(config, 77);
  state.player.positionTiles = { x: -1e3, y: -1e3 };
  const seen: number[] = [];
  const known = new Set<number>();
  for (let i = 0; i < 100000 && seen.length < shots; i++) {
    advanceSimulation(state, step, idle);
    for (const shard of state.shards)
      if (!known.has(shard.id)) {
        known.add(shard.id);
        seen.push(shard.orientationRadians);
      }
  }
  return seen;
}

test("the same seed repeats the sequence and both entries occur near half each", () => {
  const config = configWith(oneOf(fixedSpread(0), fixedSpread(90)));
  const a = bearings(config, 400);
  expect(bearings(config, 400)).toEqual(a);
  const east = a.filter((b) => Math.abs(b) < 1e-9).length;
  expect(east + a.filter((b) => Math.abs(b - Math.PI / 2) < 1e-9).length).toBe(400);
  expect(east / 400).toBeGreaterThan(0.4);
  expect(east / 400).toBeLessThan(0.6);
});

test("the selection draw comes first, then the selected scatter's own draws", () => {
  const config = configWith(oneOf(fixedScatter(0), fixedScatter(0)));
  const state = createSimulation(config, 77);
  const s0 = state.randomSeed;
  const s1 = nextSeed(s0);
  const s2 = nextSeed(s1);
  const s3 = nextSeed(s2);
  const got = bearings(config, 2);
  expect(got[0]).toBeCloseTo((unitFromSeed(s2) - 0.5) * ((40 * Math.PI) / 180), 9);
  expect(got[1]).toBeCloseTo((unitFromSeed(s3) - 0.5) * ((40 * Math.PI) / 180), 9);
});

test("a pattern that is not one-of draws no selection number", () => {
  expect(scatterDrawCount(fixedScatter(0))).toBe(2);
  expect(scatterDrawCount(fixedSpread(0))).toBe(0);
});

test("the validator rejects an empty list, one entry and a nested one-of", () => {
  const spread = { kind: "spread", shots: 1, arcDegrees: 0, aim: "player", emitterRadiusTiles: 0 };
  const attack = (pattern: object) => ({
    id: "a",
    projectile: "p",
    tuningSource: "trainer-authored",
    pattern,
    cadence: {
      shotsPerBurst: 1,
      shotIntervalSeconds: 0.1,
      cooldownAfterLastShotSeconds: 1,
      initialDelaySeconds: 0,
    },
  });
  const run = (pattern: object) =>
    validateAttack(attack(pattern), "a", new Set(["p"]), new Set());
  const atLeastTwo = /must list at least two patterns/;
  expect(() => run({ kind: "one-of", patterns: [] })).toThrow(atLeastTwo);
  expect(() => run({ kind: "one-of", patterns: [spread] })).toThrow(atLeastTwo);
  expect(() =>
    run({ kind: "one-of", patterns: [spread, { kind: "one-of", patterns: [spread, spread] }] }),
  ).toThrow(/must not be a one-of/);
  expect(() => run({ kind: "one-of" })).toThrow(atLeastTwo);
  expect(run({ kind: "one-of", patterns: [spread, spread] }).pattern).toMatchObject({
    kind: "one-of",
  });
  expect(
    run({ kind: "spread", shots: 1, arcDegrees: 0, aim: "arena-center", emitterRadiusTiles: 0 })
      .pattern,
  ).toMatchObject({ aim: "arena-center" });
});
