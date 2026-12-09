import { expect, test } from "vitest";
import {
  ENCOUNTER_CONFIG,
  primaryArchetype,
  type AttackSpec,
  type EncounterConfig,
  type PhaseSpec,
} from "../config/encounter";
import { fireDueMarkedVolleys, updateAttacks } from "./attacks";
import { nextSeed, unitFromSeed } from "./random";
import { createSimulation } from "./simulation";
import { cadenced } from "./test-support";

/**
 * Plan V43 phase 132 (DC-V43-1, DC-V43-2): the attack clock's arithmetic is
 * pinned by calling `updateAttacks` at chosen times on a clock whose fields
 * are set by hand, so each `+`, `-` and comparison changes a fired time, a
 * shot index or a bearing. Every time below is a power-of-two fraction or an
 * explicit epsilon offset, so the expected values are exact.
 */
const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);
const BASE = cadenced(PRIMARY.phases[0].attacks[0]);
const BASE_PHASE: PhaseSpec = {
  ...PRIMARY.phases[0],
  id: "p",
  enterAtHpFraction: 1,
  exitAfterSeconds: null,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  movement: { kind: "stationary" },
  progression: null,
  subPhases: null,
  spawns: null,
};
const SPREAD = {
  kind: "spread",
  shots: 1,
  arcDegrees: 0,
  aim: "fixed",
  fixedBearingDegrees: 0,
  emitterRadiusTiles: 0,
} as const;
/** One arm that advances 10 degrees per burst, so a shot's bearing names its burst. */
const RING = {
  kind: "ring",
  arms: 1,
  emitterRadiusTiles: 0,
  initialPhaseRadians: 0,
  clockwiseDegreesPerSecond: 0,
  perBurstAdvanceDegrees: 10,
} as const;
const SCATTER = {
  kind: "scatter",
  shots: 3,
  coneDegrees: 60,
  aim: "fixed",
  fixedBearingDegrees: 0,
  emitterRadiusTiles: 0,
} as const;

function attackWith(cadence: object, pattern: AttackSpec["pattern"] = SPREAD): AttackSpec {
  return {
    ...BASE,
    pattern,
    cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, initialDelaySeconds: 0, ...cadence },
  } as unknown as AttackSpec;
}

function setup(attacks: AttackSpec[]) {
  const config: EncounterConfig = {
    ...ENCOUNTER_CONFIG,
    archetypes: {
      [PRIMARY.id]: { ...PRIMARY, health: undefined, phases: [{ ...BASE_PHASE, attacks }] },
    },
  };
  const state = createSimulation(config, 5);
  state.player.positionTiles = { x: -1e3, y: -1e3 };
  const enemy = state.enemies[0];
  return { state, enemy, clock: enemy.attackClocks[0] };
}

type Setup = ReturnType<typeof setup>;

function fireAt(context: Setup, seconds: number): number {
  context.state.elapsedSeconds = seconds;
  updateAttacks(context.state);
  return context.state.shards.length;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const lastBearing = ({ state }: Setup) =>
  state.shards[state.shards.length - 1].orientationRadians;

// Step 132.2 (attacks.ts:115, :116).
test("a variable cadence shoots its burst at the shot interval and draws a cooldown only after the last shot", () => {
  const context = setup([
    attackWith({
      shotsPerBurst: 3,
      shotIntervalSeconds: 0.25,
      initialDelaySeconds: 0.5,
      cooldownChoicesSeconds: [2, 3],
    }),
  ]);
  const { state, clock } = context;
  const startSeed = state.randomSeed;

  expect(fireAt(context, 0.25)).toBe(0);
  expect(fireAt(context, 0.5)).toBe(1);
  expect(clock.nextShotSeconds).toBe(0.75);
  expect(state.randomSeed).toBe(startSeed);

  expect(fireAt(context, 0.5 + 0.25 - 0.01)).toBe(1);
  expect(fireAt(context, 0.75)).toBe(2);
  expect(clock.nextShotSeconds).toBe(1);
  expect(state.randomSeed).toBe(startSeed);

  expect(fireAt(context, 1)).toBe(3);
  const drawn = nextSeed(startSeed);
  expect(state.randomSeed).toBe(drawn);
  expect(clock.nextShotSeconds).toBe(1 + [2, 3][Math.floor(unitFromSeed(drawn) * 2)]);
});

test("a ramped fixed cooldown applies only after the last shot of the burst", () => {
  const context = setup([
    attackWith({
      shotsPerBurst: 2,
      shotIntervalSeconds: 0.25,
      initialDelaySeconds: 0.5,
      cooldownAfterLastShotSeconds: 1,
      cooldownRamp: { startSeconds: 0, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 0.3 },
    }),
  ]);
  expect(fireAt(context, 0.5)).toBe(1);
  expect(context.clock.nextShotSeconds).toBe(0.75);
  expect(fireAt(context, 0.75)).toBe(2);
  expect(context.clock.nextShotSeconds).toBeCloseTo(0.75 + 1 - 0.075, 12);
});

// Step 132.3: attacks.ts:71.
test("a fixed cadence never keeps a next shot time on its clock", () => {
  const context = setup([
    attackWith({ shotsPerBurst: 2, shotIntervalSeconds: 0.25, cooldownAfterLastShotSeconds: 1 }),
  ]);
  expect(fireAt(context, 0)).toBe(1);
  expect(context.clock.nextShotSeconds).toBeUndefined();
  expect(fireAt(context, 0.25)).toBe(2);
  expect(context.clock.nextShotSeconds).toBeUndefined();
  expect(fireAt(context, 1.24)).toBe(2);
  expect(fireAt(context, 1.25)).toBe(3);
});

// Step 132.3: attacks.ts:88, :89 (fixed cadence tolerance).
test("a fixed cadence fires a shot due exactly now or an epsilon ahead, and not one clearly ahead", () => {
  const due = 1.5;
  const make = () =>
    setup([attackWith({ shotsPerBurst: 1, shotIntervalSeconds: 0.25, initialDelaySeconds: 1.5 })]);
  expect(fireAt(make(), due)).toBe(1);
  expect(fireAt(make(), due - due * Number.EPSILON * 8)).toBe(1);
  expect(fireAt(make(), due - due * Number.EPSILON * 64)).toBe(0);
  expect(fireAt(make(), due - 0.01)).toBe(0);
});

// Step 132.3: attacks.ts:107 to :114, :129 (variable cadence arithmetic).
function variableContext() {
  const context = setup([
    attackWith(
      {
        shotsPerBurst: 3,
        shotIntervalSeconds: 0.25,
        initialDelaySeconds: 0.5,
        cooldownAfterLastShotSeconds: 1,
        cooldownRamp: { startSeconds: 0.25, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 0.3 },
      },
      RING,
    ),
  ]);
  // Epoch 1 s, delay 0.5 s, two volleys already before the epoch: the clock is
  // at its fourth volley since the epoch, so shot index 1 of burst 1.
  Object.assign(context.clock, {
    epochSeconds: 1,
    initialDelaySeconds: 0.5,
    volleysAtEpoch: 2,
    volleysFired: 6,
  });
  return context;
}

test("a variable cadence counts shots and bursts from the clock's epoch and delay", () => {
  const context = variableContext();
  expect(fireAt(context, 1.49)).toBe(0);
  expect(fireAt(context, 1.5)).toBe(1);
  expect(lastBearing(context)).toBeCloseTo(radians(10), 12);
  expect(context.clock.volleysFired).toBe(7);
  expect(context.clock.nextShotSeconds).toBe(1.75);

  expect(fireAt(context, 1.75)).toBe(2);
  expect(lastBearing(context)).toBeCloseTo(radians(10), 12);
  // Last shot of its burst: cooldown 1 s, shortened by 0.1 x (1.75 - 1 - 0.25).
  expect(context.clock.nextShotSeconds).toBeCloseTo(1.75 + 1 - 0.05, 12);
});

test("a variable cadence fires a shot due within the rounding tolerance and not one clearly ahead", () => {
  const due = 1.5;
  expect(fireAt(variableContext(), due - due * Number.EPSILON * 8)).toBe(1);
  expect(fireAt(variableContext(), due - due * Number.EPSILON * 64)).toBe(0);
});

// Step 132.3: attacks.ts:112, elapsed plus tolerance equal to the due time fires (kills `<` to `<=`).
test("a variable cadence fires a shot whose due time equals elapsed plus its tolerance exactly", () => {
  const due = 1.5;
  const elapsed = due - due * Number.EPSILON * 16;
  expect(elapsed + Math.max(elapsed, due) * Number.EPSILON * 16).toBe(due);
  expect(fireAt(variableContext(), elapsed)).toBe(1);
});

// Step 132.3: attacks.ts:43 (fireDueMarkedVolleys).
test("only a marked attack whose clock entered earlier fires when its segment exits", () => {
  const unmarked = attackWith({ shotsPerBurst: 1, shotIntervalSeconds: 0.25 });
  const marked = { ...unmarked, marks: { bursts: [[0]] } } as unknown as AttackSpec;
  const context = setup([unmarked, marked]);
  const { state, enemy } = context;
  const [unmarkedClock, markedClock] = enemy.attackClocks;
  expect(unmarkedClock.marks).toBeUndefined();
  expect(markedClock.marks).toBeDefined();

  // A clock entered at this very time has nothing due and is left alone.
  state.elapsedSeconds = markedClock.marks!.entrySeconds;
  fireDueMarkedVolleys(state, enemy);
  expect(state.shards).toHaveLength(0);

  // A clock with marks whose attack has none, a marked attack whose clock has
  // none, and a clock whose index has no attack (a third clock with marks, but
  // only two attacks) are all skipped, without throwing.
  unmarkedClock.marks = { ...markedClock.marks! };
  const markless = { ...markedClock, marks: undefined };
  enemy.attackClocks = [unmarkedClock, markless, { ...markedClock }];
  state.elapsedSeconds = markedClock.marks!.entrySeconds + 0.1;
  fireDueMarkedVolleys(state, enemy);
  expect(state.shards).toHaveLength(0);

  enemy.attackClocks = [unmarkedClock, markedClock];
  fireDueMarkedVolleys(state, enemy);
  expect(state.shards).toHaveLength(1);
  expect(markedClock.volleysFired).toBe(1);
  expect(unmarkedClock.volleysFired).toBe(0);
});

// Step 132.3: attacks.ts:187.
test("a volley draws one random number per scatter shot and none for a spread", () => {
  const scattering = setup([attackWith({ shotsPerBurst: 1 }, SCATTER)]);
  const startSeed = scattering.state.randomSeed;
  expect(fireAt(scattering, 0)).toBe(3);
  expect(scattering.state.randomSeed).toBe(nextSeed(nextSeed(nextSeed(startSeed))));
  expect(new Set(scattering.state.shards.map((shard) => shard.orientationRadians)).size).toBe(3);

  const single = setup([attackWith({ shotsPerBurst: 1 }, { ...SCATTER, shots: 1 })]);
  const singleSeed = single.state.randomSeed;
  expect(fireAt(single, 0)).toBe(1);
  expect(single.state.randomSeed).toBe(nextSeed(singleSeed));

  const spreading = setup([attackWith({ shotsPerBurst: 1 })]);
  const spreadSeed = spreading.state.randomSeed;
  expect(fireAt(spreading, 0)).toBe(1);
  expect(spreading.state.randomSeed).toBe(spreadSeed);
});

// Step 132.3: attacks.ts:189, the zero-draw guard is not equivalent for a scatter.
test("a scatter with zero shots draws nothing and its bearing reader still throws on missing draws", () => {
  const zero = setup([attackWith({ shotsPerBurst: 1 }, { ...SCATTER, shots: 0 })]);
  const seed = zero.state.randomSeed;
  expect(() => fireAt(zero, 0)).toThrow(RangeError);
  expect(zero.state.randomSeed).toBe(seed);
});
