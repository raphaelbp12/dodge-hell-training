import { expect, test } from "vitest";
import { cadenced } from "./test-support";
import { primaryArchetype, validateEncounterConfig, type EncounterConfig } from "../config/encounter";
import { validateAttack, type AuthoredAttackCadence } from "../config/data";
import { CATALOG_IDS, VALID_ATTACK } from "../config/validate/test-support";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { nextSeed, unitFromSeed } from "./random";
import { advanceSimulation, createSimulation } from "./simulation";
import { steppedShortenSeconds } from "./step-ramp";

// Plan V45 phase 135, step 135.3: the stepped cooldown ramp. Values are the
// owned sheet's cadence: 90/60 s start, every 60/60 s, 1/60 s quantum, cap 100/60 s.

const idle = { north: false, south: false, east: false, west: false };
const step = SWARM_CONFIG.simulation.fixedStepSeconds;
const PRIMARY = primaryArchetype(SWARM_CONFIG);
const BASE = cadenced(PRIMARY.phases[0].attacks[0]);
const RAMP = { startSeconds: 90 / 60, everySeconds: 1, shortenSeconds: 1 / 60, maxShortenSeconds: 100 / 60 };
const FIXED_SPREAD = { kind: "spread", shots: 1, arcDegrees: 0, aim: "fixed", fixedBearingDegrees: 0, emitterRadiusTiles: 1 } as const;

test("the shortening is zero before the first step and grows one quantum per step event", () => {
  expect(steppedShortenSeconds(RAMP, 0)).toBe(0);
  expect(steppedShortenSeconds(RAMP, 89 / 60)).toBe(0);
  expect(steppedShortenSeconds(RAMP, 90 / 60)).toBeCloseTo(1 / 60, 12);
  expect(steppedShortenSeconds(RAMP, 149 / 60)).toBeCloseTo(1 / 60, 12);
  expect(steppedShortenSeconds(RAMP, 150 / 60)).toBeCloseTo(2 / 60, 12);
  expect(steppedShortenSeconds(RAMP, 210 / 60)).toBeCloseTo(3 / 60, 12);
});

test("the shortening is capped at step 6030 and never passes the maximum", () => {
  expect(steppedShortenSeconds(RAMP, 6029 / 60)).toBeCloseTo(99 / 60, 9);
  expect(steppedShortenSeconds(RAMP, 6030 / 60)).toBeCloseTo(100 / 60, 9);
  expect(steppedShortenSeconds(RAMP, 1e6)).toBe(100 / 60);
});

test("the sheet's cooldown choices become [20, 60, 100]/60 once capped", () => {
  const capped = steppedShortenSeconds(RAMP, 1e6);
  expect([120, 160, 200].map((ticks) => ticks / 60 - capped)).toEqual(
    [20, 60, 100].map((ticks) => expect.closeTo(ticks / 60, 12)),
  );
});

type Cadence = Record<string, unknown>;
function configWith(cadence: Cadence, pattern: object = FIXED_SPREAD): EncounterConfig {
  const attack = {
    ...BASE,
    pattern,
    cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, initialDelaySeconds: 0, ...cadence },
  } as unknown as typeof BASE;
  return {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, firstSpawnSeconds: 1e6, everySeconds: 1e6 },
    archetypes: { [PRIMARY.id]: { ...PRIMARY, phases: [{ ...PRIMARY.phases[0], attacks: [attack] }] } },
  };
}

function shots(config: EncounterConfig, count: number) {
  const state = createSimulation(config, 5);
  const startSeed = state.randomSeed;
  state.player.positionTiles = { x: -1e3, y: -1e3 };
  const fired: { time: number; bearing: number }[] = [];
  const known = new Set<number>();
  for (let i = 0; i < 100000 && fired.length < count; i++) {
    advanceSimulation(state, step, idle);
    for (const shard of state.shards)
      if (!known.has(shard.id)) {
        known.add(shard.id);
        fired.push({
          time: state.elapsedSeconds,
          bearing: Math.atan2(shard.velocityTilesPerSecond.y, shard.velocityTilesPerSecond.x),
        });
      }
  }
  return { fired, startSeed };
}

test("a fixed cooldown is shortened by the step reached when each rearm is scheduled", () => {
  const ramp = { startSeconds: 2, everySeconds: 1, shortenSeconds: 0.25, maxShortenSeconds: 0.5 };
  const { fired } = shots(configWith({ cooldownAfterLastShotSeconds: 1, cooldownStepRamp: ramp }), 10);
  let due = 0;
  for (let k = 1; k < 10; k++) {
    const events = due < 2 ? 0 : Math.floor(due - 2 + 1e-9) + 1;
    due += 1 - Math.min(0.5, 0.25 * events);
    expect(fired[k].time).toBeGreaterThanOrEqual(due - 1e-6);
    expect(fired[k].time).toBeLessThan(due + step + 1e-6);
  }
});

test("a step event never moves a shot that is already pending", () => {
  // Fires at 0, then waits 3 s. The step event at 2 s falls inside the wait
  // and must not pull the pending shot forward: it is scheduled at 3 exactly.
  const ramp = { startSeconds: 2, everySeconds: 1, shortenSeconds: 0.5, maxShortenSeconds: 1 };
  const { fired } = shots(configWith({ cooldownAfterLastShotSeconds: 3, cooldownStepRamp: ramp }), 2);
  expect(fired[1].time).toBeGreaterThanOrEqual(3 - 1e-6);
  expect(fired[1].time).toBeLessThan(3 + step + 1e-6);
});

test("a cooldown list draws each wait from the seed, shortened by the current step", () => {
  const choices = [0.4, 0.6, 0.8];
  const ramp = { startSeconds: 1, everySeconds: 1, shortenSeconds: 0.1, maxShortenSeconds: 0.3 };
  const config = configWith({ cooldownChoicesSeconds: choices, cooldownStepRamp: ramp });
  const { fired, startSeed } = shots(config, 10);
  let seed = startSeed;
  let due = 0;
  for (let k = 1; k < 10; k++) {
    seed = nextSeed(seed);
    const events = due < 1 ? 0 : Math.floor(due - 1 + 1e-9) + 1;
    due += choices[Math.floor(unitFromSeed(seed) * 3)] - Math.min(0.3, 0.1 * events);
    expect(fired[k].time).toBeGreaterThanOrEqual(due - 1e-6);
    expect(fired[k].time).toBeLessThan(due + step + 1e-6);
  }
});

test("the draw order is one-of target, then the discrete offset, then the cooldown choice", () => {
  const discrete = (offsets: number[]) => ({
    kind: "scatter",
    shots: 1,
    offsetChoicesDegrees: offsets,
    aim: "fixed",
    fixedBearingDegrees: 0,
    emitterRadiusTiles: 1,
  });
  const entries = [discrete([10, 20]), discrete([30, 40])];
  const choices = [0.5, 0.7];
  const config = configWith(
    { cooldownChoicesSeconds: choices, cooldownStepRamp: { ...RAMP, startSeconds: 1e5 } },
    { kind: "one-of", patterns: entries },
  );
  const { fired, startSeed } = shots(config, 3);
  let seed = startSeed;
  const draw = () => unitFromSeed((seed = nextSeed(seed)));
  let due = 0;
  for (let k = 0; k < 3; k++) {
    const entry = entries[Math.floor(draw() * 2)];
    const offset = entry.offsetChoicesDegrees[Math.floor(draw() * 2)];
    expect(fired[k].bearing).toBeCloseTo((offset * Math.PI) / 180, 9);
    due += choices[Math.floor(draw() * 2)];
    if (k < 2) expect(fired[k + 1].time).toBeGreaterThanOrEqual(due - 1e-6);
  }
});

const authored = (cadence: object) =>
  validateAttack({ ...VALID_ATTACK, cadence }, "attacks[0]", CATALOG_IDS, new Set());
const fixedCadence = (attack: ReturnType<typeof authored>) => attack.cadence as AuthoredAttackCadence;
const cadence = { shotsPerBurst: 1, shotIntervalSeconds: 0.1, initialDelaySeconds: 0 };
const stepRamp = { startSeconds: 1.5, everySeconds: 1, shortenSeconds: 1 / 60, maxShortenSeconds: 1 };

test("authored data accepts a stepped ramp on a fixed cooldown or a list", () => {
  expect(
    fixedCadence(authored({ ...cadence, cooldownAfterLastShotSeconds: 2, cooldownStepRamp: stepRamp })).cooldownStepRamp,
  ).toEqual(stepRamp);
  expect(
    fixedCadence(authored({ ...cadence, cooldownChoicesSeconds: [2, 3], cooldownStepRamp: stepRamp })).cooldownStepRamp,
  ).toEqual(stepRamp);
});

test("authored data rejects a stepped ramp beside a linear ramp or with invalid fields", () => {
  const base = { ...cadence, cooldownAfterLastShotSeconds: 2 };
  const linear = { startSeconds: 0, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 0.5 };
  expect(() => authored({ ...base, cooldownRamp: linear, cooldownStepRamp: stepRamp })).toThrow(/cooldownStepRamp/);
  for (const field of ["everySeconds", "shortenSeconds", "maxShortenSeconds"])
    expect(() => authored({ ...base, cooldownStepRamp: { ...stepRamp, [field]: 0 } })).toThrow(field);
  expect(() => authored({ ...base, cooldownStepRamp: { ...stepRamp, startSeconds: -1 } })).toThrow(/startSeconds/);
  expect(() => authored({ ...base, cooldownStepRamp: { ...stepRamp, maxShortenSeconds: 2 } })).toThrow(/maxShortenSeconds/);
});

test("runtime validation rejects a stepped ramp beside a linear ramp or one that reaches zero", () => {
  const linear = { startSeconds: 0, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 0.5 };
  expect(() => validateEncounterConfig(configWith({ cooldownAfterLastShotSeconds: 2, cooldownStepRamp: stepRamp }))).not.toThrow();
  expect(() =>
    validateEncounterConfig(configWith({ cooldownAfterLastShotSeconds: 2, cooldownRamp: linear, cooldownStepRamp: stepRamp })),
  ).toThrow(/mutually exclusive/);
  expect(() =>
    validateEncounterConfig(configWith({ cooldownAfterLastShotSeconds: 1, cooldownStepRamp: stepRamp })),
  ).toThrow(/zero or below/);
});
