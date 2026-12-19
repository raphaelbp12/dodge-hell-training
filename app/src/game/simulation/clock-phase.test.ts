import { expect, test } from "vitest";
import { AUTHORED_MONSTER_FILES, AUTHORED_PROJECTILES } from "../config/data";
import { ENCOUNTER_CONFIG, encounterConfigOf, validateEncounterConfig, type EncounterConfig, type PhaseSpec } from "../config/encounter";
import { archetypeFromAuthored } from "../config/encounter/authored";
import { validateArchetypes } from "../config/validate/monster";
import { phaseViewOf } from "../phaser/view";
import type { SimulationInput } from "../models";
import { weaponTouchesEnemy } from "./combat";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP, startGodMode } from "./test-support";

// Plan V59 DC-V59-26: a phase may end when the survive clock, counted from the phase's own entry, reaches
// `exitAfterClockSeconds`. The clock, not elapsed time, is what a lit zone speeds up.
const ORRERY = encounterConfigOf("orrery");
const CORE = ORRERY.archetypes[ORRERY.primaryArchetypeId];
const ZONE = ORRERY.surviveZone!;
const SEED = 20261215;

/** A silent copy of the core's opening phase. Only the first keeps its spawns, so the Lamp exists once. */
function phase(index: number, clockSeconds?: number): PhaseSpec {
  return {
    ...CORE.phases[0],
    id: `phase-${index + 1}`,
    attacks: [],
    exitAfterSeconds: null,
    spawns: index === 0 ? CORE.phases[0].spawns : null,
    exitAfterClockSeconds: clockSeconds,
  };
}

function configWith(clocks: readonly (number | undefined)[], extra: Partial<EncounterConfig> = {}): EncounterConfig {
  const { surviveSeconds: _goal, ...training } = ORRERY;
  return {
    ...training,
    ...extra,
    archetypes: { ...ORRERY.archetypes, [CORE.id]: { ...CORE, phases: clocks.map((clock, index) => phase(index, clock)) } },
  };
}

type State = ReturnType<typeof startGodMode>;
const core = (state: State) => state.enemies.find((enemy) => enemy.archetypeId === CORE.id)!;
const farFromLamp = (state: State) => {
  state.player.positionTiles = { x: 0, y: -8 };
};
const onLamp = (state: State) => {
  state.player.positionTiles = { ...state.enemies.find((enemy) => enemy.archetypeId === ZONE.archetype)!.positionTiles };
};

function run(state: State, steps: number, place: (state: State) => void = farFromLamp): State {
  for (let i = 0; i < steps; i++) {
    place(state);
    advanceSimulation(state, STEP, idle);
  }
  return state;
}

test("a phase with a clock exit ends on the step its clock reaches the authored seconds", () => {
  const state = run(startGodMode(configWith([0.5, undefined]), SEED), 29);
  expect(core(state).phaseIndex).toBe(0);
  run(state, 1);
  expect(core(state).phaseIndex).toBe(1);
  expect(core(state).phaseEnteredAtClockTicks).toBe(30);
});

test("an unkillable enemy stays in a clock-timed phase although the next phase's health threshold is already met", () => {
  const state = run(startGodMode(configWith([10, undefined]), SEED), 1);
  expect(core(state).healthHp).toBeNull();
  expect(core(state).phaseIndex).toBe(0);
});

test("each phase counts the clock from its own entry", () => {
  const state = run(startGodMode(configWith([1, 1, undefined]), SEED), 119);
  expect(core(state).phaseIndex).toBe(1);
  run(state, 1);
  expect(core(state).phaseIndex).toBe(2);
});

test("a lit zone shortens a clock-timed phase, because the clock runs at the zone's multiplier", () => {
  // Ticks after n steps on the Lamp: n until the zone lights at step `lit`, then two per step.
  const lit = Math.round(ZONE.chargeSeconds / STEP);
  const goalTicks = 4 / STEP;
  const exitStep = Math.ceil((goalTicks + lit - 1) / ZONE.clockMultiplier);
  const config = configWith([4, undefined], { surviveSeconds: 1000 });
  const state = run(startGodMode(config, SEED), exitStep - 1, onLamp);
  expect(core(state).phaseIndex).toBe(0);
  run(state, 1, onLamp);
  expect(core(state).phaseIndex).toBe(1);
  expect(exitStep).toBeLessThan(goalTicks);
});

test("the last phase's clock exit restarts a looped drill of that phase", () => {
  const state = startGodMode(configWith([1, 1]), SEED);
  const drilled = createSimulation(configWith([1, 1]), SEED, { drill: { phaseIndices: [1], loop: true } });
  drilled.debugSettings = { ...drilled.debugSettings, godMode: true };
  run(drilled, 59);
  expect(core(drilled).phaseEnteredAtClockTicks).toBe(0);
  run(drilled, 1);
  expect(core(drilled).phaseIndex).toBe(1);
  expect(core(drilled).phaseEnteredAtClockTicks).toBe(60);
  expect(drilled.phase).toBe("playing");
  // Without a drill the last phase simply continues.
  run(state, 200);
  expect(core(state).phaseIndex).toBe(1);
  expect(state.phase).toBe("playing");
});

test("the live view reports clock progress through the phase and the phase's clock seconds", () => {
  const state = run(startGodMode(configWith([1, undefined]), SEED), 30);
  expect(phaseViewOf(state).phaseProgress).toBeCloseTo(0.5, 10);
  expect(phaseViewOf(state).phaseClockSeconds).toBe(1);
  run(state, 30);
  expect(phaseViewOf(state).phaseIndex).toBe(1);
  expect(phaseViewOf(state).phaseClockSeconds).toBeNull();
});

test("the live view has no countdown for a last clock phase that ends nothing: no drill and no survive goal", () => {
  const view = (config: EncounterConfig, drill?: { phaseIndices: number[]; loop: boolean }) => {
    const state = createSimulation(config, SEED, drill && { drill });
    core(state).phaseIndex = 1;
    return phaseViewOf(state).phaseClockSeconds;
  };
  expect(view(configWith([1, 1]))).toBeNull();
  expect(view(configWith([1, 1]), { phaseIndices: [1], loop: true })).toBe(1);
  expect(view(configWith([1, 1], { surviveSeconds: 1000 }))).toBe(1);
});

test("the live view's clock multiplier follows the clock, which a lit zone speeds only under a survive goal", () => {
  const lit = Math.round(ZONE.chargeSeconds / STEP);
  const training = run(startGodMode(configWith([100, undefined]), SEED), lit, onLamp);
  expect(phaseViewOf(training).surviveClockMultiplier).toBe(1);
  const challenge = run(startGodMode(configWith([100, undefined], { surviveSeconds: 1000 }), SEED), lit, onLamp);
  expect(phaseViewOf(challenge).surviveClockMultiplier).toBe(ZONE.clockMultiplier);
  run(challenge, lit + 1);
  expect(phaseViewOf(challenge).surviveClockMultiplier).toBe(1);
});

test("the live view's clock multiplier shows the outer ring's speed-up while the player stands only in it", () => {
  const outer = { radiusTiles: ZONE.radiusTiles + 2, clockMultiplier: 1.25 };
  const state = startGodMode(configWith([100, undefined], { surviveSeconds: 1000, surviveZone: { ...ZONE, outer } }), SEED);
  expect(phaseViewOf(state).surviveClockMultiplier).toBe(1);
  state.surviveZoneInOuter = true;
  expect(phaseViewOf(state).surviveClockMultiplier).toBe(1.25);
});

test("the runtime validator rejects a clock exit that is not positive or that joins a timed exit", () => {
  // The debug-tunable config validates as a whole; a shipped one shares every archetype and stops earlier.
  const primary = ENCOUNTER_CONFIG.archetypes[ENCOUNTER_CONFIG.primaryArchetypeId];
  const withPhases = (phases: readonly PhaseSpec[]): EncounterConfig => ({
    ...ENCOUNTER_CONFIG,
    archetypes: { ...ENCOUNTER_CONFIG.archetypes, [primary.id]: { ...primary, phases } },
  });
  const first = primary.phases[0];
  expect(() => validateEncounterConfig(withPhases([{ ...first, exitAfterClockSeconds: 5 }]))).not.toThrow();
  expect(() => validateEncounterConfig(withPhases([{ ...first, exitAfterClockSeconds: 0 }]))).toThrow(/exitAfterClockSeconds/);
  expect(() => validateEncounterConfig(withPhases([{ ...first, exitAfterClockSeconds: 5, exitAfterSeconds: 5 }]))).toThrow(
    /exitAfterClockSeconds must be absent/,
  );
  // Only a scripted exit lets the next phase repeat the entry fraction.
  const second = { ...first, id: "second" };
  expect(() => validateEncounterConfig(withPhases([first, second]))).toThrow(/enterAtHpFraction/);
  expect(() => validateEncounterConfig(withPhases([{ ...first, exitAfterClockSeconds: 5 }, second]))).not.toThrow();
});

// Authored data.
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
function authoredCore(edit: (phases: Json[]) => void) {
  const files = structuredClone(AUTHORED_MONSTER_FILES) as Json;
  const phases = files["orrery-core"].phases as Json[];
  // Two plain phases at the same health fraction: only a scripted exit on the first makes that legal.
  phases.splice(0, phases.length, { ...phases[0], id: "a" }, { ...phases[0], id: "b", spawns: null });
  delete phases[0].exitAfterClockSeconds;
  delete phases[1].exitAfterClockSeconds;
  edit(phases);
  return () => validateArchetypes({ archetypes: files }, new Set(Object.keys(AUTHORED_PROJECTILES)), 9999);
}

test("authored data reads a clock exit, and it lets the next phase repeat the entry fraction", () => {
  expect(authoredCore(() => {})).toThrow(/enterAtHpFraction/);
  const read = authoredCore((phases) => {
    phases[0].exitAfterClockSeconds = 90;
  })();
  expect(read["orrery-core"].phases[0].exitAfterClockSeconds).toBe(90);
  expect("exitAfterClockSeconds" in read["orrery-core"].phases[1]).toBe(false);
});

test.each([0, -1, "90", null])("authored data rejects the clock exit %j", (value) => {
  expect(
    authoredCore((phases) => {
      phases[0].exitAfterClockSeconds = value;
    }),
  ).toThrow(/exitAfterClockSeconds/);
});

test("authored data rejects a phase with both a timed and a clock exit", () => {
  expect(
    authoredCore((phases) => {
      phases[0].exitAfterClockSeconds = 90;
      phases[0].exitAfterSeconds = 90;
    }),
  ).toThrow(/exitAfterClockSeconds/);
});

// Plan V61 step 174.1 (DC-V61-6 to DC-V61-8): striking the primary enemy speeds the survive clock.
const aimed = { ...idle, aimRadians: 0 };

/** The core's phases with `strike` on each, no zone unless given, and a survive goal unless `goal` is false. */
function strikeConfig(
  strike: number | undefined,
  clock: number | undefined,
  extra: { zone?: EncounterConfig["surviveZone"]; goal?: boolean } = {},
): EncounterConfig {
  const { surviveZone: _zone, ...rest } = configWith(clock === undefined ? [clock] : [clock, undefined], extra.goal === false ? {} : { surviveSeconds: 1000 });
  const phases = rest.archetypes[CORE.id].phases.map((spec) => ({ ...spec, strikeClockMultiplier: strike }));
  return {
    ...rest,
    ...(extra.zone === undefined ? {} : { surviveZone: extra.zone }),
    archetypes: { ...rest.archetypes, [CORE.id]: { ...CORE, phases } },
  };
}

const onCore = (state: State) => {
  state.player.positionTiles = { ...core(state).positionTiles };
};

/** Runs `steps` steps with the player on the core, aiming at it, and returns the clock ticks they added. */
function strikeTicks(state: State, steps: number, input: SimulationInput = aimed, place = onCore): number {
  const before = state.surviveClockTicks;
  for (let i = 0; i < steps; i++) {
    place(state);
    advanceSimulation(state, STEP, input);
  }
  return state.surviveClockTicks - before;
}

test("a strike on a boss without health adds two clock seconds a second, and a second without contact adds one", () => {
  const state = startGodMode(strikeConfig(2, undefined), SEED);
  expect(core(state).healthHp).toBeNull();
  expect(strikeTicks(state, 60)).toBe(120);
  expect(strikeTicks(state, 60, idle)).toBe(60);
  expect(state.strikeClockMultiplier).toBe(1);
});

test("a clock-timed phase ends in half the time under constant contact", () => {
  const state = startGodMode(strikeConfig(2, 4), SEED);
  strikeTicks(state, 119);
  expect(core(state).phaseIndex).toBe(0);
  strikeTicks(state, 1);
  expect(core(state).phaseIndex).toBe(1);
  const slow = startGodMode(strikeConfig(2, 4), SEED);
  strikeTicks(slow, 239, idle);
  expect(core(slow).phaseIndex).toBe(0);
});

test("a strike has no effect without the field, without an aim, out of reach, while invulnerable, or without a survive goal", () => {
  expect(strikeTicks(startGodMode(strikeConfig(undefined, undefined), SEED), 30)).toBe(30);
  expect(strikeTicks(startGodMode(strikeConfig(2, undefined), SEED), 30, idle)).toBe(30);
  const far = (state: State) => {
    state.player.positionTiles = { x: core(state).positionTiles.x, y: core(state).positionTiles.y - 8 };
  };
  expect(strikeTicks(startGodMode(strikeConfig(2, undefined), SEED), 30, aimed, far)).toBe(30);
  const guarded = startGodMode(strikeConfig(2, undefined), SEED);
  core(guarded).invulnerableUntilSeconds = 1000;
  expect(strikeTicks(guarded, 30)).toBe(30);
  const training = startGodMode(strikeConfig(2, undefined, { goal: false }), SEED);
  expect(strikeTicks(training, 30)).toBe(30);
  expect(phaseViewOf(training).surviveClockMultiplier).toBe(1);
});

test.each([
  [2, 3],
  [3, 2],
])("a lit zone of %i and a strike of %i on the same step apply the larger multiplier, never both", (zoneMultiplier, strike) => {
  const zone = { archetype: CORE.id, radiusTiles: 2.5, chargeSeconds: 5 * STEP, maxChargeSeconds: 10 * STEP, clockMultiplier: zoneMultiplier };
  const state = startGodMode(strikeConfig(strike, undefined, { zone }), SEED);
  // The zone charges one step per step inside it and is lit from the fifth, so steps 1 to 4 are strike only.
  expect(strikeTicks(state, 4)).toBe(4 * strike);
  expect(strikeTicks(state, 1)).toBe(Math.max(zoneMultiplier, strike));
  expect(strikeTicks(state, 1)).toBe(Math.max(zoneMultiplier, strike));
  // Out of reach but still inside the zone, only the zone applies.
  const aside = (s: State) => {
    s.player.positionTiles = { x: core(s).positionTiles.x, y: core(s).positionTiles.y + 2 };
  };
  expect(strikeTicks(state, 1, idle, aside)).toBe(zoneMultiplier);
});

test("touching a minion does not count as a strike", () => {
  const state = startGodMode(strikeConfig(2, undefined), SEED);
  const minion = state.enemies.find((enemy) => enemy.archetypeId !== CORE.id)!;
  minion.invulnerableUntilSeconds = 0;
  const onMinion = (s: State) => {
    s.player.positionTiles = { ...minion.positionTiles };
  };
  onMinion(state);
  expect(weaponTouchesEnemy(state, minion, 0)).toBe(true);
  expect(weaponTouchesEnemy(state, core(state), 0)).toBe(false);
  expect(strikeTicks(state, 30, aimed, onMinion)).toBe(30);
});

test("the live view reports the strike multiplier", () => {
  const state = startGodMode(strikeConfig(3, undefined), SEED);
  strikeTicks(state, 1);
  expect(phaseViewOf(state).surviveClockMultiplier).toBe(3);
  strikeTicks(state, 1, idle);
  expect(phaseViewOf(state).surviveClockMultiplier).toBe(1);
});

test.each([1, 1.5, 0, "2", null])("authored data rejects the strike multiplier %j", (value) => {
  expect(
    authoredCore((phases) => {
      phases[0].exitAfterClockSeconds = 90;
      phases[0].strikeClockMultiplier = value;
    }),
  ).toThrow(/strikeClockMultiplier/);
});

test.each([2, 3])("authored data reads the strike multiplier %i, even without a zone, and the runtime keeps it only where authored", (value) => {
  const read = authoredCore((phases) => {
    phases[0].exitAfterClockSeconds = 90;
    phases[0].strikeClockMultiplier = value;
  })();
  expect(read["orrery-core"].phases[0].strikeClockMultiplier).toBe(value);
  expect("strikeClockMultiplier" in read["orrery-core"].phases[1]).toBe(false);
  const runtime = archetypeFromAuthored(read["orrery-core"]);
  expect(runtime.phases[0].strikeClockMultiplier).toBe(value);
  expect("strikeClockMultiplier" in runtime.phases[1]).toBe(false);
});

test("the runtime validator accepts a strike multiplier of 2 or 3 and rejects 1, 1.5 and text, with or without a zone", () => {
  const primary = ENCOUNTER_CONFIG.archetypes[ENCOUNTER_CONFIG.primaryArchetypeId];
  expect(ENCOUNTER_CONFIG.surviveZone).toBeUndefined();
  const withStrike = (value: unknown): EncounterConfig => ({
    ...ENCOUNTER_CONFIG,
    archetypes: {
      ...ENCOUNTER_CONFIG.archetypes,
      [primary.id]: { ...primary, phases: [{ ...primary.phases[0], strikeClockMultiplier: value as number }, ...primary.phases.slice(1)] },
    },
  });
  for (const ok of [2, 3]) expect(() => validateEncounterConfig(withStrike(ok))).not.toThrow();
  for (const bad of [1, 1.5, 0, "2", Number.NaN]) expect(() => validateEncounterConfig(withStrike(bad))).toThrow(/strikeClockMultiplier/);
});
