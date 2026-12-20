import { expect, test } from "vitest";
import { encounterConfigOf, projectileOf } from "../config/encounter";
import type { EnemyState, SimulationInput, Vector2 } from "../models";
import { applyConditions, hasCondition } from "./conditions";
import { advanceSimulation, createSimulation } from "./simulation";
import { isSurviveZoneLit } from "./survive-zone";
import { IDLE_INPUT as idle } from "./test-support";
import { volleyWarningsOf } from "./volley-warnings";

// Plan V61 Value Sheet (DC-V61-1 to DC-V61-18). Headings: 0 east, 90 south, y points south. The player moves and aims
// through `advanceSimulation`, as the game does; no test edits `state.enemies`. A test that needs a quiet corner or a
// lamp to stand on places the player, which is not an enemy.
const CONFIG = encounterConfigOf("switchyard");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261219;
const REACH_TILES = 2.5; // inside the 3.778-tile sword, so a body 0.8 to 1.8 tiles wide is overlapped
const SLOW = 120_000; // a 240 s fight is 14,400 steps; a CPU-starved runner needs room
const PARK: Vector2 = { x: 7, y: 7 }; // 7.07 tiles from every stop of the lamp, 2.5 tiles wide
const PLATFORMS: readonly Vector2[] = [
  { x: -4.7631, y: -2.75 },
  { x: 4.7631, y: -2.75 },
  { x: 0, y: 5.5 },
];
const LAMP_CIRCUIT: readonly Vector2[] = [
  { x: 0, y: 6 },
  { x: -6, y: 0 },
  { x: 0, y: -6 },
  { x: 6, y: 0 },
];

type State = ReturnType<typeof createSimulation>;
type Result = ReturnType<typeof advanceSimulation>;
const shunter = (state: State) => state.enemies.find((enemy) => enemy.archetypeId === "switchyard-shunter")!;
const lampOf = (state: State): EnemyState | undefined => state.enemies.find((enemy) => enemy.archetypeId === "switchyard-signal");
const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);
const lit = (state: State) => isSurviveZoneLit(CONFIG.surviveZone!, state.surviveZoneChargeSteps, STEP);

/** One tick; the player's health is topped up unless a test asks to measure it. */
function tick(state: State, input: SimulationInput = idle, topUp = true): Result {
  if (topUp) state.player.healthHp = 1e9;
  return advanceSimulation(state, STEP, input);
}

/** Walk until `target` is within `reach`, aiming at it throughout. */
function toward(state: State, target: Vector2, reach = REACH_TILES): SimulationInput {
  const dx = target.x - state.player.positionTiles.x;
  const dy = target.y - state.player.positionTiles.y;
  return { ...idle, aimRadians: Math.atan2(dy, dx), ...(Math.hypot(dx, dy) > reach ? { moveVector: { x: dx, y: dy } } : {}) };
}
const strike = (state: State) => toward(state, shunter(state).positionTiles);
/** Stays on the lamp, aiming away so the sword touches nothing. */
const onLamp = (state: State): SimulationInput => ({ ...toward(state, lampOf(state)?.positionTiles ?? { x: 0, y: 0 }, 0.5), aimRadians: null });

const parked = (options?: Parameters<typeof createSimulation>[2]): State => {
  const state = createSimulation(CONFIG, SEED, options);
  state.player.positionTiles = { ...PARK };
  return state;
};

test("Switchyard has the sheet's rules, player position, zone and one Shunter", () => {
  expect(CONFIG.rulesVersion).toBe("switchyard-paladin-v2");
  expect(CONFIG.maxConcurrentMinions).toBe(3);
  expect(CONFIG.surviveSeconds).toBe(240);
  expect(CONFIG.permanentConditions ?? []).toEqual([]);
  expect(CONFIG.surviveZone).toEqual({
    archetype: "switchyard-signal",
    radiusTiles: 2.5,
    chargeSeconds: 2,
    maxChargeSeconds: 3,
    clockMultiplier: 2,
    healHpPerSecond: 24,
    curesBleeding: true,
  });
  const state = createSimulation(CONFIG, SEED);
  expect(state.player.positionTiles).toEqual({ x: 0, y: 8 });
  tick(state);
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toEqual(["switchyard-shunter"]);
  expect(shunter(state).healthHp).toBeNull();
  // It has taken its first step towards the first platform.
  expect(distance(shunter(state).positionTiles, { x: 0, y: 0 })).toBeLessThanOrEqual(4 * STEP + 1e-9);
});

/** One idle 240 s fight, recorded step by step; every test of the whole fight reads it. */
type Row = {
  tick: number;
  clock: number;
  phase: number;
  sub: number;
  shunter: Vector2;
  sick: boolean;
  minions: number;
  lamp: { position: Vector2; sub: number; phase: number } | undefined;
};
type Run = {
  rows: Row[];
  entries: { phase: number; tick: number; clock: number; position: Vector2 }[];
  finalPhase: string;
  turntables: { tick: number; position: Vector2; shunter: Vector2; circle: number | undefined }[][];
};
let memo: Run | undefined;
function idleRun(): Run {
  if (memo) return memo;
  const state = parked();
  const rows: Row[] = [];
  const entries: Run["entries"] = [];
  const turntables: Run["turntables"] = [];
  const volleyOf = new Map<number, { index: number; slot: number }>();
  let seen = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 300) {
    tick(state);
    const boss = shunter(state);
    const lamp = lampOf(state);
    rows.push({
      tick: state.ticksElapsed,
      clock: state.surviveClockTicks,
      phase: boss.phaseIndex,
      sub: boss.subPhaseIndex,
      shunter: { ...boss.positionTiles },
      sick: hasCondition(state.player, "sick"),
      minions: state.enemies.length - 1,
      lamp: lamp && { position: { ...lamp.positionTiles }, sub: lamp.subPhaseIndex, phase: lamp.phaseIndex },
    });
    if (boss.phaseIndex !== seen) {
      entries.push({ phase: boss.phaseIndex, tick: state.ticksElapsed, clock: state.surviveClockTicks, position: { ...boss.positionTiles } });
      seen = boss.phaseIndex;
    }
    const fresh = state.shards.filter((shard) => shard.projectileId === "switchyard-turntable");
    for (const shard of fresh) {
      if (!volleyOf.has(shard.id)) {
        const last = turntables[turntables.length - 1];
        const newVolley = last === undefined || last[0].tick !== state.ticksElapsed;
        if (newVolley) turntables.push([]);
        const volley = turntables[turntables.length - 1];
        volley.push({ tick: state.ticksElapsed, position: { ...shard.positionTiles }, shunter: { ...boss.positionTiles }, circle: undefined });
        volleyOf.set(shard.id, { index: turntables.length - 1, slot: volley.length - 1 });
      }
      const where = volleyOf.get(shard.id)!;
      const record = turntables[where.index][where.slot];
      // One second after it flew: half a second into the circle, so the shot lies on it.
      if (record.circle === undefined && shard.ageSeconds >= 1) record.circle = distance(shard.positionTiles, record.shunter);
    }
  }
  memo = { rows, entries, finalPhase: state.phase, turntables };
  return memo;
}

test("a player who only lives passes the phases at 60, 120 and 180 s and clears at 240 s", { timeout: SLOW }, () => {
  const run = idleRun();
  expect(run.entries.map((entry) => entry.phase)).toEqual([1, 2, 3]);
  expect(run.entries.map((entry) => entry.tick)).toEqual([3600, 7200, 10800]);
  expect(run.entries.map((entry) => entry.clock)).toEqual([3600, 7200, 10800]);
  expect(run.finalPhase).toBe("cleared");
  expect(run.rows.at(-1)!.tick).toBe(14400);
  expect(run.rows.at(-1)!.clock).toBe(14400);
});

test("phase changes cause no jump in the Shunter's position", { timeout: SLOW }, () => {
  const { rows, entries } = idleRun();
  const fastest = Math.max(...rows.slice(1).map((row, index) => distance(row.shunter, rows[index].shunter)));
  expect(fastest).toBeLessThanOrEqual(4 * STEP + 1e-9);
  for (const entry of entries) {
    const before = rows[entry.tick - 2];
    expect(distance(before.shunter, entry.position)).toBeLessThanOrEqual(4 * STEP + 1e-9);
  }
});

test("the player is Sick in phases 2 and 4 only", { timeout: SLOW }, () => {
  const { rows } = idleRun();
  for (const row of rows) expect(row.sick).toBe(row.phase === 1 || row.phase === 3);
  expect(rows.some((row) => row.sick)).toBe(true);
});

test("at no time are more than 3 minions alive, and 3 are alive in phases 2 and 4", { timeout: SLOW }, () => {
  const { rows } = idleRun();
  expect(Math.max(...rows.map((row) => row.minions))).toBe(3);
  for (const phase of [0, 2]) expect(Math.max(...rows.filter((row) => row.phase === phase).map((row) => row.minions))).toBe(0);
  for (const phase of [1, 3]) expect(Math.max(...rows.filter((row) => row.phase === phase).map((row) => row.minions))).toBe(3);
});

/** The Shunter's position at the last step of each stop, in order, for the rows of one phase. */
function stopsOf(rows: Row[], phase: number): Vector2[] {
  const own = rows.filter((row) => row.phase === phase);
  return own.filter((row, index) => index + 1 === own.length || own[index + 1].sub !== row.sub).map((row) => row.shunter);
}

test("the Shunter stands on each platform in order, in phases 1 and 3", { timeout: SLOW }, () => {
  const { rows } = idleRun();
  for (const phase of [0, 2]) {
    const stops = stopsOf(rows, phase);
    // 60 s of clock is ten stops of 6 s, the last of them cut off by the phase's end.
    expect(stops).toHaveLength(10);
    stops.slice(0, 9).forEach((position, index) => {
      expect(distance(position, PLATFORMS[index % 3])).toBeLessThan(1e-6);
    });
  }
});

test("a turntable ring starts at each stop, around that platform, and circles it at radius 3", { timeout: SLOW }, () => {
  const { turntables, rows } = idleRun();
  const phase = (volley: (typeof turntables)[number]) => rows[volley[0].tick - 1].phase;
  // The turntable is phase 1's alone: one volley per stop, ten stops in the phase.
  expect(turntables.every((volley) => phase(volley) === 0)).toBe(true);
  expect(turntables.length).toBeGreaterThanOrEqual(9);
  turntables.forEach((volley, index) => {
    const platform = PLATFORMS[index % 3];
    expect(volley).toHaveLength(20);
    for (const shot of volley) {
      expect(distance(shot.shunter, platform)).toBeLessThan(1e-6);
      expect(distance(shot.position, platform)).toBeLessThan(0.2);
      expect(shot.circle).toBeDefined();
      expect(Math.abs(shot.circle! - 3)).toBeLessThan(0.05);
    }
    if (index > 0) expect(volley[0].tick - turntables[index - 1][0].tick).toBe(360);
  });
});

test("the edge bursts of phase 1 take the four corners in order across the stops, each warned where it fires", { timeout: SLOW }, () => {
  const state = parked();
  const corners: readonly Vector2[] = [
    { x: 7, y: 7 },
    { x: -7, y: 7 },
    { x: -7, y: -7 },
    { x: 7, y: -7 },
    { x: 7, y: 7 },
  ];
  const centre = CONFIG.arena.shape.centerTiles;
  const seen = new Set<number>();
  const bursts: { seconds: number; origin: Vector2; warned: Vector2 | undefined }[] = [];
  while (state.elapsedSeconds < 33) {
    // The warning shown on the step before the burst, which is the last one the player sees.
    const warnings = volleyWarningsOf(state);
    tick(state);
    const fresh = state.shards.filter((shard) => shard.projectileId === "switchyard-peg" && !seen.has(shard.id));
    for (const shard of fresh) seen.add(shard.id);
    if (fresh.length === 0) continue;
    expect(fresh).toHaveLength(8);
    // An eight-arm ring is symmetric about its origin, so the mean of its first positions is the origin.
    const origin = {
      x: fresh.reduce((sum, shard) => sum + shard.positionTiles.x, 0) / fresh.length - centre.x,
      y: fresh.reduce((sum, shard) => sum + shard.positionTiles.y, 0) / fresh.length - centre.y,
    };
    const warned = warnings[0] && { x: warnings[0].positionTiles.x - centre.x, y: warnings[0].positionTiles.y - centre.y };
    bursts.push({ seconds: state.elapsedSeconds, origin, warned });
  }
  expect(shunter(state).phaseIndex).toBe(0);
  expect(bursts.map((burst) => Math.round(burst.seconds))).toEqual([4, 10, 16, 22, 28]);
  bursts.forEach((burst, index) => {
    expect(distance(burst.origin, corners[index])).toBeLessThan(0.05);
    expect(burst.warned).toBeDefined();
    expect(distance(burst.warned!, corners[index])).toBeLessThan(1e-9);
  });
});

test("the lamp visits its four stops in turn in phase 2 and shuttles between two in phase 4", { timeout: SLOW }, () => {
  const { rows } = idleRun();
  const endsOf = (phase: number) => {
    const own = rows.filter((row) => row.phase === phase && row.lamp !== undefined);
    return own.filter((row, index) => index + 1 === own.length || own[index + 1].lamp!.sub !== row.lamp!.sub).map((row) => row.lamp!);
  };
  const circuit = endsOf(1);
  expect(circuit).toHaveLength(10);
  circuit.slice(0, 9).forEach((lamp, index) => {
    expect(lamp.sub).toBe(index % 4);
    expect(distance(lamp.position, LAMP_CIRCUIT[index % 4])).toBeLessThan(1e-6);
  });
  const shuttle = endsOf(3);
  expect(shuttle.length).toBeGreaterThanOrEqual(8);
  shuttle.slice(0, -1).forEach((lamp, index) => {
    expect(lamp.phase).toBe(1);
    expect(distance(lamp.position, { x: index % 2 === 0 ? 6 : -6, y: 0 })).toBeLessThan(1e-6);
  });
  // It is on the line y 0 for the whole of phase 4, once it has walked there.
  const shuttling = rows.filter((row) => row.phase === 3 && row.lamp !== undefined && row.tick > 10800 + 7.5 * 60);
  for (const row of shuttling) expect(row.lamp!.position.y).toBeCloseTo(0, 6);
});

/** Constant striking: the sword on the Shunter all the time. */
function untilPhaseChanges(state: State, from: number, input: (state: State) => SimulationInput) {
  while (state.phase === "playing" && shunter(state).phaseIndex === from && state.elapsedSeconds < 100) tick(state, input(state));
  return state.elapsedSeconds;
}

test("constant striking in phase 1 ends the phase in close to half its time", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED);
  const seconds = untilPhaseChanges(state, 0, strike);
  expect(shunter(state).phaseIndex).toBe(1);
  expect(state.surviveClockTicks).toBe(3600);
  expect(seconds).toBeGreaterThanOrEqual(30);
  expect(seconds).toBeLessThan(32);
});

test("constant striking in phase 3 ends the phase in close to half its time", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 2 });
  const seconds = untilPhaseChanges(state, 2, strike);
  expect(shunter(state).phaseIndex).toBe(3);
  expect(seconds).toBeGreaterThanOrEqual(30);
  expect(seconds).toBeLessThan(32);
});

test("constant striking in phase 2 does nothing to the clock, the Shunter is not struck for its sake", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 1 });
  const seconds = untilPhaseChanges(state, 1, strike);
  expect(shunter(state).phaseIndex).toBe(2);
  expect(seconds).toBeCloseTo(60, 6);
});

test("constant lamp time in phase 2 ends the phase in close to half its time", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 1 });
  const seconds = untilPhaseChanges(state, 1, onLamp);
  expect(shunter(state).phaseIndex).toBe(2);
  // The first 2 s charge the lamp at the normal rate, the rest of the 60 s of clock runs twice as fast.
  expect(seconds).toBeGreaterThanOrEqual(30);
  expect(seconds).toBeLessThan(33);
});

test("the lit lamp still heals a Sick player, and only a lit one", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 3 });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.healthHp = 400;
  let litSteps = 0;
  for (let step = 0; step < 6 * 60; step++) {
    const before = state.player.healthHp;
    advanceSimulation(state, STEP, onLamp(state));
    expect(hasCondition(state.player, "sick")).toBe(true);
    if (lampOf(state) !== undefined && distance(state.player.positionTiles, lampOf(state)!.positionTiles) > 2.5) continue;
    if (lit(state)) {
      litSteps++;
      expect(state.player.healthHp - before).toBeCloseTo(24 * STEP, 9);
    } else {
      // Sick stops natural healing, so before the lamp is lit nothing heals.
      expect(state.player.healthHp).toBe(before);
    }
  }
  expect(litSteps).toBeGreaterThan(120);
  expect(state.player.healthHp).toBeGreaterThan(400);
});

test("a spur makes the player bleed, and the lit lamp ends it", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 1 });
  state.player.positionTiles = { x: 3, y: 0 };
  // Spurs are the only shots of the fight with Bleeding, so a first bleed after a hit is a spur.
  let hit = false;
  for (let step = 0; step < 30 * 60 && !hit; step++) {
    const result = tick(state);
    hit = result.acceptedHits.length > 0 && state.player.conditionSeconds.bleeding > 0;
  }
  expect(hit).toBe(true);
  const spur = projectileOf(CONFIG, "switchyard-spur");
  expect(spur.conditions).toEqual([{ key: "bleeding", seconds: 3, tickDamageHp: 20 }]);

  // On the lamp: Bleeding from a spur lasts while the lamp charges, and ends on the step it is lit.
  state.player.conditionSeconds.bleeding = 0;
  while (!lit(state)) {
    tick(state, onLamp(state));
    if (state.surviveZoneChargeSteps === 60) {
      applyConditions(state.player, spur.conditions);
      expect(state.player.conditionSeconds.bleeding).toBeGreaterThan(0);
    }
    if (!lit(state) && state.surviveZoneChargeSteps > 60) expect(state.player.conditionSeconds.bleeding).toBeGreaterThan(0);
  }
  expect(state.player.conditionSeconds.bleeding).toBe(0);
  expect(hasCondition(state.player, "bleeding")).toBe(false);
});

/** A run into phase 4 from phase 3, ending where `input` leaves the Shunter, then 6 s of phase 4. */
function intoNightFreight(input: (state: State) => SimulationInput) {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 2 });
  untilPhaseChanges(state, 2, input);
  expect(shunter(state).phaseIndex).toBe(3);
  const entered = state.elapsedSeconds;
  const endedAt = { ...shunter(state).positionTiles };
  const firstRails: Vector2[] = [];
  const seen = new Set<number>();
  let firstRailTick: number | undefined;
  const enteredTick = state.ticksElapsed;
  while (state.elapsedSeconds < entered + 5) {
    tick(state);
    for (const shard of state.shards.filter((candidate) => candidate.projectileId === "switchyard-rail" && !seen.has(candidate.id))) {
      seen.add(shard.id);
      firstRails.push({ ...shard.positionTiles });
      firstRailTick ??= state.ticksElapsed;
    }
  }
  return { endedAt, firstRailTick, enteredTick, rails: firstRails };
}

test("both rails start 3 s into phase 4 wherever phase 3 ended", { timeout: SLOW }, () => {
  // Left alone phase 3 ends on one platform; with the sword on the Shunter it ends on another.
  const idleEnd = intoNightFreight(() => idle);
  const strikeEnd = intoNightFreight((state) => strike(state));
  expect(distance(idleEnd.endedAt, strikeEnd.endedAt)).toBeGreaterThan(1);
  for (const run of [idleEnd, strikeEnd]) {
    expect(run.firstRailTick! - run.enteredTick).toBe(180);
    // The two posts fire in the same step: one on the upper line (y -5), one on the lower (y 1).
    const first = run.rails.filter((rail) => Math.abs(rail.y - -5) < 0.3 || Math.abs(rail.y - 1) < 0.3);
    expect(first.some((rail) => Math.abs(rail.y - -5) < 0.3)).toBe(true);
    expect(first.some((rail) => Math.abs(rail.y - 1) < 0.3)).toBe(true);
  }
});

test("every blast in phase 4 lands on the step its four shots appear", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 3 });
  const seenShards = new Set<number>();
  let landings = 0;
  let volleys = 0;
  while (state.elapsedSeconds < 40) {
    const result = tick(state);
    const fresh = state.shards.filter((shard) => shard.projectileId === "switchyard-bolt" && !seenShards.has(shard.id));
    for (const shard of fresh) seenShards.add(shard.id);
    const landed = result.detonations.filter((blast) => blast.projectileId === "switchyard-crate");
    if (landed.length > 0) {
      landings++;
      expect(landed).toHaveLength(1);
      expect(fresh).toHaveLength(4);
      for (const shard of fresh) expect(distance(shard.positionTiles, landed[0].positionTiles)).toBeLessThan(0.2);
    }
    if (fresh.length > 0) {
      volleys++;
      expect(landed).toHaveLength(1);
    }
  }
  // From the 3 s telegraph, one blast every 1.5 s: the first lands 1.2 s after it begins.
  expect(landings).toBeGreaterThanOrEqual(20);
  expect(volleys).toBe(landings);
});
