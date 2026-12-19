import { expect, test } from "vitest";
import { primaryArchetype, type AttackCadence, type CadencedAttackSpec, type EncounterConfig, type RingPattern } from "../config/encounter";
import { validateEncounterConfig } from "../config/encounter/validate";
import { SWARM_CONFIG } from "../../test/swarm-config";
import type { Vector2 } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP } from "./test-support";

// Gap E2 of docs/exalted-sanctum/engine-gaps.md: a shot fired only with the player in front of it.

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const CENTRE = SWARM_CONFIG.arena.shape.centerTiles;
const BURSTS: AttackCadence = { shotsPerBurst: 3, shotIntervalSeconds: 0.4, cooldownAfterLastShotSeconds: 1.6, initialDelaySeconds: 0.5 };
/** One shot from 10 tiles east of the centre, flying west through it. */
const INWARD: RingPattern = { kind: "ring", arms: 1, emitterRadiusTiles: 10, initialPhaseRadians: 0, clockwiseDegreesPerSecond: 0, shotHeadingOffsetDegrees: 180 };

function configWith(playerWithinDegrees?: number, cadence = BURSTS, pattern = INWARD): EncounterConfig {
  const attack: CadencedAttackSpec = {
    id: "gated",
    projectileId: PRIMARY.phases[0].attacks[0].projectileId,
    tuningSource: "trainer-authored",
    pattern,
    cadence,
    ...(playerWithinDegrees === undefined ? {} : { playerWithinDegrees }),
  };
  const phase = { ...PRIMARY.phases[0], movement: { kind: "stationary" as const }, attacks: [attack], spawns: null };
  const config: EncounterConfig = {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, everySeconds: null, placement: { rule: "arena-center" } },
    archetypes: { [PRIMARY.id]: { ...PRIMARY, phases: [phase] } },
  };
  validateEncounterConfig(config);
  return config;
}

/** The times of every shot while the player stands at `place(seconds)`, measured from the centre. */
function shotTimes(config: EncounterConfig, seconds: number, place: (seconds: number) => Vector2) {
  const state = createSimulation(config, 3);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const times: number[] = [];
  let nextId = state.nextShardId;
  while (state.elapsedSeconds < seconds - STEP / 2) {
    const { x, y } = place(state.elapsedSeconds + STEP);
    state.player.positionTiles = { x: CENTRE.x + x, y: CENTRE.y + y };
    advanceSimulation(state, STEP, idle);
    for (; nextId < state.nextShardId; nextId++) times.push(Math.round(state.elapsedSeconds * 10) / 10);
  }
  return { times, state };
}

const inFront = { x: 0, y: 0 };
const aside = { x: 0, y: 8 };

test("a burst fires every shot while the player stays in front", () => {
  const { times } = shotTimes(configWith(25), 5, () => inFront);
  expect(times).toEqual([0.5, 0.9, 1.3, 2.9, 3.3, 3.7]);
});

test("the angle is measured from the place the shot leaves, against its heading, to either side", () => {
  // From (10, 0) the centre line runs west: 25 degrees to its side is 4.663 tiles at the centre.
  for (const [y, shots] of [[4.6, 3], [-4.6, 3], [4.7, 0], [-4.7, 0]] as const)
    expect(shotTimes(configWith(25), 2, () => ({ x: 0, y })).times).toHaveLength(shots);
  // Behind the shooter, on the same line.
  expect(shotTimes(configWith(25), 2, () => ({ x: 14, y: 0 })).times).toHaveLength(0);
});

test("a player at exactly the authored angle is still in front", () => {
  const east: RingPattern = { ...INWARD, emitterRadiusTiles: 0, shotHeadingOffsetDegrees: 0 };
  expect(shotTimes(configWith(90, BURSTS, east), 2, () => ({ x: 0, y: 5 })).times).toHaveLength(3);
  expect(shotTimes(configWith(89.9, BURSTS, east), 2, () => ({ x: 0, y: 5 })).times).toHaveLength(0);
});

test("a shot without the player in front ends its burst, and the next burst starts when it would have", () => {
  // Aside for the second shot of the first burst only, so the third would have had the player in front.
  const { times } = shotTimes(configWith(25), 5, (seconds) => (seconds > 0.7 && seconds < 1.1 ? aside : inFront));
  expect(times).toEqual([0.5, 2.9, 3.3, 3.7]);
  // Aside for the first shot: the whole burst is given up.
  expect(shotTimes(configWith(25), 5, (seconds) => (seconds < 0.7 ? aside : inFront)).times).toEqual([2.9, 3.3, 3.7]);
});

test("the gate changes neither the random numbers nor the times of a cadence with random waits", () => {
  const cadence: AttackCadence = { shotsPerBurst: 3, shotIntervalSeconds: 0.4, cooldownChoicesSeconds: [1.6, 1.8, 2], initialDelaySeconds: 0.5 };
  const free = shotTimes(configWith(undefined, cadence), 20, () => inFront);
  const gated = shotTimes(configWith(25, cadence), 20, (seconds) => (seconds < 10 ? aside : inFront));
  expect(gated.state.randomSeed).toBe(free.state.randomSeed);
  expect(gated.times.length).toBeGreaterThan(8);
  const starts = free.times.filter((_, index) => index % 3 === 0);
  const firstStart = starts.find((time) => time >= 10)!;
  expect(gated.times).toEqual(free.times.slice(free.times.indexOf(firstStart)));
});

test("a shooter away from the centre on both axes, with a heading that is not 0, judges the player from where it stands", () => {
  // The ring's first arm is 30 degrees round, at (8.66, 5), aimed back at the centre (heading 210 degrees).
  const slanted: RingPattern = { ...INWARD, initialPhaseRadians: Math.PI / 6 };
  expect(shotTimes(configWith(3, BURSTS, slanted), 2, () => inFront).times).toHaveLength(3);
  for (const place of [{ x: 0, y: 2 }, { x: 0, y: -2 }, { x: 2, y: 0 }, { x: -2, y: 0 }])
    expect(shotTimes(configWith(3, BURSTS, slanted), 2, () => place).times, JSON.stringify(place)).toHaveLength(0);
});
