import { expect, test } from "vitest";
import { phaseIndexOf } from "./sage-genji-b-test-support";
import { CONFIG, STEP } from "./sage-genji-test-support";
import { IDLE_INPUT } from "./test-support";
import { advanceSimulation, createSimulation } from "./simulation";

// The player also regenerates by VITALITY, so each test compares with a player 10 tiles away.
// The script heals 20 HP a second within 3.5 tiles of the lantern, and only Sick stops it; Genji gives Sick only in the finale.
const HP_AFTER_ONE_SECOND = (phase: string, distance: number): number => {
  const state = createSimulation(CONFIG, 20261219, { drill: { phaseIndices: [phaseIndexOf(phase)], loop: false } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const lantern = () => state.enemies.find((enemy) => enemy.archetypeId === "genji-lantern")!.positionTiles;
  for (let i = 0; i < 60; i++) advanceSimulation(state, STEP, IDLE_INPUT); // the sick condition and the lantern are in place
  state.player.healthHp = 100;
  for (let i = 0; i < 60; i++) {
    state.player.positionTiles = { x: lantern().x + distance, y: lantern().y };
    advanceSimulation(state, STEP, IDLE_INPUT);
  }
  return state.player.healthHp - 100;
};

const REGEN = (phase: string): number => HP_AFTER_ONE_SECOND(phase, 10);

test("the zone heals 20 HP a second at 3 tiles from the lantern in a lantern phase", () => {
  expect(HP_AFTER_ONE_SECOND("phase-1-unyielding-water-on-stone", 3)).toBeCloseTo(20 + REGEN("phase-1-unyielding-water-on-stone"), 0);
});

test("it does not heal at 4 tiles", () => {
  expect(HP_AFTER_ONE_SECOND("phase-1-unyielding-water-on-stone", 4)).toBeCloseTo(REGEN("phase-1-unyielding-water-on-stone"), 5);
});

test("it does not heal in the finale, where the player is Sick", () => {
  expect(HP_AFTER_ONE_SECOND("phase-8-tears-in-the-rain", 3)).toBeCloseTo(REGEN("phase-8-tears-in-the-rain"), 5);
});
