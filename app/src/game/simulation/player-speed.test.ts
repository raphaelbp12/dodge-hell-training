import { expect, test } from "vitest";
import { ENCOUNTER_CONFIG } from "../config/encounter";
import { playerTravelTiles } from "./conditions";
import { createSimulation } from "./simulation";

const at = (playerSpeedStat?: number, drill?: { phaseIndices: number[]; loop: boolean }) =>
  createSimulation(ENCOUNTER_CONFIG, 1, { playerSpeedStat, ...(drill && { drill }) });

test.each([
  [0, 4],
  [41, 4 + (5.6 * 41) / 75],
  [75, 9.6],
])("at %i SPD the player covers %f tiles in one second", (speed, tiles) => {
  expect(playerTravelTiles(at(speed).player, 1)).toBeCloseTo(tiles, 10);
});

test("no speed is the Paladin's own, with the same state", () => {
  expect(at()).toEqual(at(41));
});

test("the rules version carries the speed only when it is not the Paladin's", () => {
  const base = ENCOUNTER_CONFIG.rulesVersion;
  expect(at(60).rulesVersion).toBe(`${base}-spd60`);
  expect(at(41).rulesVersion).toBe(base);
  const drill = { phaseIndices: [0], loop: true };
  expect(at(60, drill).rulesVersion).toBe(`${base}-drill-p0-spd60`);
  expect(at(41, drill).rulesVersion).toBe(`${base}-drill-p0`);
});

test.each([-1, 76, 1.5, Number.NaN])("refuses a speed stat of %s", (speed) => {
  expect(() => at(speed)).toThrow("playerSpeedStat must be a whole number from 0 to 75");
});
