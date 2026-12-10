import { expect, test } from "vitest";
import { ENCOUNTER_CONFIG, type EncounterConfig } from "../config/encounter";
import { validateEncounterConfig } from "../config/encounter/validate";
import { PALADIN_DERIVED_STATS } from "../config/stats";
import {
  ACTIVE_CONDITIONS,
  applyConditions,
  CONDITION_DESCRIPTIONS,
  conditionChipLabel,
  CONDITION_LABELS,
  hasCondition,
  INERT_CONDITIONS,
  tickConditions,
  visibleConditions,
} from "./conditions";
import { advanceSimulation, createSimulation } from "./simulation";
import { regeneratePlayer } from "./health";
import { SLOWED_SPEED_TILES_PER_SECOND } from "./conditions";

const idle = { north: false, south: false, east: false, west: false } as const;
const stepSeconds = ENCOUNTER_CONFIG.simulation.fixedStepSeconds;

// Every enemy is suppressed so only the condition rules are observed.
const QUIET: EncounterConfig = {
  ...ENCOUNTER_CONFIG,
  spawns: { ...ENCOUNTER_CONFIG.spawns, maxConcurrent: 0 },
};
const PERMANENT: EncounterConfig = {
  ...QUIET,
  permanentConditions: ["sick", "silenced", "drought"],
};

test("Drought is a tracked inert condition with the owned label and description", () => {
  expect(INERT_CONDITIONS).toContain("drought");
  expect(ACTIVE_CONDITIONS).not.toContain("drought");
  expect(CONDITION_LABELS.drought).toBe("Drought");
  expect(CONDITION_DESCRIPTIONS.drought).toBe(
    "Prevents potion use; potions are not present in this trainer.",
  );
  expect(createSimulation(QUIET, 1).player.conditionSeconds.drought).toBe(0);
});

test("a simulation built from an encounter with permanent conditions has exactly those conditions", () => {
  const { player } = createSimulation(PERMANENT, 1);
  expect(hasCondition(player, "sick")).toBe(true);
  expect(hasCondition(player, "silenced")).toBe(true);
  expect(hasCondition(player, "drought")).toBe(true);
  expect(hasCondition(player, "slowed")).toBe(false);
  expect(hasCondition(player, "dazed")).toBe(false);
  // Explicit state, not a timed duration: the decrementing field stays zero.
  expect(player.conditionSeconds.sick).toBe(0);
  expect(player.permanentConditions).toEqual(["sick", "silenced", "drought"]);
});

test("an encounter without permanentConditions starts with none", () => {
  const { player } = createSimulation(QUIET, 1);
  expect(player.permanentConditions).toEqual([]);
  expect(visibleConditions(player)).toEqual([]);
});

test("permanent conditions never expire over a long run of fixed steps", () => {
  const state = createSimulation(PERMANENT, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let step = 0; step < 60 * 120; step++) advanceSimulation(state, stepSeconds, idle);
  expect(hasCondition(state.player, "sick")).toBe(true);
  expect(hasCondition(state.player, "silenced")).toBe(true);
  expect(hasCondition(state.player, "drought")).toBe(true);
  tickConditions(state.player, 1e9);
  expect(hasCondition(state.player, "drought")).toBe(true);
});

test("a permanent condition is listed as Until death in declaration order, beside timed ones", () => {
  const { player } = createSimulation(PERMANENT, 1);
  applyConditions(player, [{ key: "slowed", seconds: 2 }]);
  expect(visibleConditions(player)).toEqual([
    { key: "slowed", remainingSeconds: 2, inert: false },
    { key: "sick", remainingSeconds: 0, inert: false, permanent: true },
    { key: "silenced", remainingSeconds: 0, inert: true, permanent: true },
    { key: "drought", remainingSeconds: 0, inert: true, permanent: true },
  ]);
});

test("a timed application of a permanent key neither shortens nor ends the permanence", () => {
  const { player } = createSimulation(PERMANENT, 1);
  applyConditions(player, [{ key: "sick", seconds: 1 }]);
  tickConditions(player, 5);
  expect(player.conditionSeconds.sick).toBe(0);
  expect(hasCondition(player, "sick")).toBe(true);
  expect(visibleConditions(player).filter((c) => c.key === "sick")).toEqual([
    { key: "sick", remainingSeconds: 0, inert: false, permanent: true },
  ]);
});

test("permanent Sick suppresses regeneration without any timed Sick", () => {
  const { player } = createSimulation(PERMANENT, 1);
  player.healthHp = 500;
  regeneratePlayer(player, 10);
  expect(player.healthHp).toBe(500);
  const healthy = createSimulation(QUIET, 1).player;
  healthy.healthHp = 500;
  regeneratePlayer(healthy, 10);
  expect(healthy.healthHp).toBeGreaterThan(500);
});

test("permanent Silenced and Drought change no trainer rule", () => {
  const inertOnly: EncounterConfig = { ...QUIET, permanentConditions: ["silenced", "drought"] };
  const withInert = createSimulation(inertOnly, 1);
  const plain = createSimulation(QUIET, 1);
  withInert.player.healthHp = plain.player.healthHp = 500;
  for (let step = 0; step < 120; step++) {
    advanceSimulation(withInert, stepSeconds, { ...idle, east: true });
    advanceSimulation(plain, stepSeconds, { ...idle, east: true });
  }
  expect(withInert.player.positionTiles).toEqual(plain.player.positionTiles);
  expect(withInert.player.healthHp).toBe(plain.player.healthHp);
  expect(withInert.player.healthHp).toBeGreaterThan(500);
  expect(PALADIN_DERIVED_STATS.speedTilesPerSecond).toBeGreaterThan(SLOWED_SPEED_TILES_PER_SECOND);
});

test("permanent state does not leak into a retry or another encounter", () => {
  const first = createSimulation(PERMANENT, 1);
  first.player.permanentConditions = [];
  expect(createSimulation(PERMANENT, 1).player.permanentConditions).toEqual([
    "sick",
    "silenced",
    "drought",
  ]);
  const other = createSimulation(QUIET, 1);
  expect(hasCondition(other.player, "sick")).toBe(false);
  // Each simulation owns its list: mutating one never reaches the config or a sibling.
  const a = createSimulation(PERMANENT, 1);
  const b = createSimulation(PERMANENT, 1);
  expect(a.player.permanentConditions).not.toBe(b.player.permanentConditions);
  expect(PERMANENT.permanentConditions).toEqual(["sick", "silenced", "drought"]);
});

test.each([
  ["an unknown key", ["stunned"]],
  ["a duplicate key", ["sick", "sick"]],
  ["bleeding, which needs authored tick damage", ["bleeding"]],
] as const)("validateEncounterConfig rejects %s in permanentConditions", (_name, keys) => {
  expect(() =>
    validateEncounterConfig({
      ...ENCOUNTER_CONFIG,
      permanentConditions: keys as unknown as EncounterConfig["permanentConditions"],
    }),
  ).toThrow(RangeError);
  expect(() =>
    validateEncounterConfig({ ...ENCOUNTER_CONFIG, permanentConditions: ["sick", "drought"] }),
  ).not.toThrow();
});

test("the HUD chip label shows Until death for a permanent condition and seconds for a timed one", () => {
  expect(conditionChipLabel({ key: "sick", remainingSeconds: 0, inert: false, permanent: true })).toBe(
    "Sick Until death",
  );
  expect(conditionChipLabel({ key: "drought", remainingSeconds: 0, inert: true, permanent: true })).toBe(
    "Drought Until death (inert)",
  );
  expect(conditionChipLabel({ key: "slowed", remainingSeconds: 1.26, inert: false })).toBe(
    "Slowed 1.3",
  );
  expect(conditionChipLabel({ key: "dazed", remainingSeconds: 0.5, inert: true })).toBe(
    "Dazed 0.5 (inert)",
  );
});
