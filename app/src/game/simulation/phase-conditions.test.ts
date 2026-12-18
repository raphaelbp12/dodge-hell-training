import { expect, test } from "vitest";
import {
  ENCOUNTER_CONFIG,
  primaryArchetype,
  type EncounterConfig,
  type EnemyArchetype,
  type PhaseSpec,
} from "../config/encounter";
import { PALADIN_STATS } from "../config/stats";
import { conditionChipLabel, hasCondition, THIS_PHASE_LABEL, UNTIL_DEATH_LABEL, visibleConditions, type ConditionKey } from "./conditions";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as stepSeconds } from "./test-support";

// Plan V61 step 176.1 (DC-V61-11): conditions that belong to one phase of the primary enemy.
const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);
const SEED = 20261219;
const EXIT_TICKS = Math.round(0.5 / stepSeconds);

const phase = (id: string, enterAtHpFraction: number, exitAfterSeconds: number | null, playerConditions?: readonly ConditionKey[]): PhaseSpec => ({
  id,
  enterAtHpFraction,
  exitAfterSeconds,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  telegraphColor: "amber",
  movement: { kind: "stationary" },
  progression: null,
  subPhases: null,
  spawns: null,
  attacks: [],
  ...(playerConditions === undefined ? {} : { playerConditions }),
});

function configOf(phases: PhaseSpec[], extra: Readonly<Record<string, EnemyArchetype>> = {}): EncounterConfig {
  const archetype: EnemyArchetype = { ...PRIMARY, health: { maxHealthHp: 100, progression: { kind: "none" } }, phases };
  return { ...ENCOUNTER_CONFIG, archetypes: { [PRIMARY.id]: archetype, ...extra } };
}

/** First phase sick for half a second, then a phase without conditions. */
const sickThenNone = () => configOf([phase("a", 1, 0.5, ["sick"]), phase("b", 0.99, null)]);

function started(config: EncounterConfig, options?: Parameters<typeof createSimulation>[2]) {
  const state = createSimulation(config, SEED, options);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  return state;
}

function run(state: ReturnType<typeof createSimulation>, ticks: number): void {
  for (let i = 0; i < ticks; i++) advanceSimulation(state, stepSeconds, idle);
}

test("a player starts with no phase conditions", () => {
  expect(createSimulation(sickThenNone(), SEED).player.phaseConditions).toEqual([]);
});

test("the player has a phase condition during the phase and loses it on the step the next phase begins", () => {
  const state = started(sickThenNone());
  run(state, 1);
  expect(state.player.phaseConditions).toEqual(["sick"]);
  expect(hasCondition(state.player, "sick")).toBe(true);
  // Explicit state, apart from both the timed seconds and the permanent list.
  expect(state.player.conditionSeconds.sick).toBe(0);
  expect(state.player.permanentConditions).toEqual([]);
  run(state, EXIT_TICKS - 2);
  expect(state.enemies[0].phaseIndex).toBe(0);
  expect(hasCondition(state.player, "sick")).toBe(true);
  run(state, 1);
  expect(state.enemies[0].phaseIndex).toBe(1);
  expect(hasCondition(state.player, "sick")).toBe(false);
  expect(state.player.phaseConditions).toEqual([]);
});

test("Sick from a phase stops natural healing, and healing starts again afterwards", () => {
  const state = started(sickThenNone());
  state.player.healthHp = PALADIN_STATS.healthHp - 50;
  run(state, 1);
  const during = state.player.healthHp;
  run(state, EXIT_TICKS - 2);
  expect(state.player.healthHp).toBe(during);
  run(state, 5);
  expect(state.enemies[0].phaseIndex).toBe(1);
  expect(state.player.healthHp).toBeGreaterThan(during);
});

test("a timed condition of the same kind keeps counting underneath and outlasts the phase when it is longer", () => {
  const state = started(sickThenNone());
  state.player.conditionSeconds.sick = 1;
  run(state, 1);
  expect(visibleConditions(state.player)).toEqual([
    { key: "sick", remainingSeconds: state.player.conditionSeconds.sick, inert: false, phase: true },
  ]);
  run(state, EXIT_TICKS);
  expect(state.enemies[0].phaseIndex).toBe(1);
  expect(state.player.conditionSeconds.sick).toBeCloseTo(1 - (EXIT_TICKS + 1) * stepSeconds, 6);
  expect(hasCondition(state.player, "sick")).toBe(true);
  expect(visibleConditions(state.player)).toEqual([
    { key: "sick", remainingSeconds: state.player.conditionSeconds.sick, inert: false },
  ]);
  run(state, 2 * EXIT_TICKS);
  expect(hasCondition(state.player, "sick")).toBe(false);
});

test("a phase condition shows This phase, and one that is also permanent keeps Until death", () => {
  const state = started(sickThenNone());
  run(state, 1);
  const [phaseOnly] = visibleConditions(state.player);
  expect(phaseOnly).toEqual({ key: "sick", remainingSeconds: 0, inert: false, phase: true });
  expect(conditionChipLabel(phaseOnly)).toBe(`Sick ${THIS_PHASE_LABEL}`);
  expect(THIS_PHASE_LABEL).toBe("This phase");
  state.player.permanentConditions = ["sick"];
  const [both] = visibleConditions(state.player);
  expect(both).toEqual({ key: "sick", remainingSeconds: 0, inert: false, permanent: true });
  expect(conditionChipLabel(both)).toBe(`Sick ${UNTIL_DEATH_LABEL}`);
});

test("a drill that starts in the phase has the condition, and one that starts elsewhere does not", () => {
  const config = configOf([phase("a", 1, null), phase("b", 0.99, null, ["sick"])]);
  const drilled = started(config, { drill: { phaseIndices: [1], loop: true } });
  run(drilled, 1);
  expect(drilled.enemies[0].phaseIndex).toBe(1);
  expect(drilled.player.phaseConditions).toEqual(["sick"]);
  const plain = started(config);
  run(plain, 1);
  expect(plain.player.phaseConditions).toEqual([]);
});

test("a minion's phase never gives a condition, and no primary enemy gives none", () => {
  const minion: EnemyArchetype = { ...PRIMARY, id: "phase-minion", health: undefined, phases: [phase("m", 1, null, ["sick"])] };
  const state = started(configOf([phase("a", 1, null)], { [minion.id]: minion }));
  state.enemies.unshift({ ...state.enemies[0], id: 900, archetypeId: minion.id, phaseIndex: 0 });
  run(state, 1);
  expect(state.player.phaseConditions).toEqual([]);
  state.enemies = [];
  state.player.phaseConditions = ["sick"];
  run(state, 1);
  expect(state.player.phaseConditions).toEqual([]);
});
