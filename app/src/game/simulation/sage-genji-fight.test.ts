import { expect, test } from "vitest";
import { CONFIG } from "./sage-genji-test-support";

// The whole fight in one row each, from sheets/genji.md: ids in the plan's order, the clock of each phase and the rest after it.
// A lantern phase lasts 60 s and rests 5.4 s; a damage phase lasts 46.4 s and rests 5.2 s, but the one before the finale rests 7.3 s (the script's WaitMs = 7300); the finale has no rest.
const ROWS: [id: string, clock: number, rest: number | undefined][] = [
  ["phase-1-unyielding-water-on-stone", 60, 5.4],
  ["phase-2-bursting-fountain", 46.4, 5.2],
  ["phase-3-torrent-of-memories", 60, 5.4],
  ["phase-4-crashing-waves", 46.4, 5.2],
  ["phase-5-downpour-on-the-barren-fields", 60, 5.4],
  ["phase-6-converging-tides", 46.4, 5.2],
  ["phase-7-surging-rapids", 46.4, 7.3],
  ["phase-8-tears-in-the-rain", 60, undefined],
];

test("the boss has the eight phases in the plan's order, each with its clock and rest", () => {
  const phases = CONFIG.archetypes["genji-sage"].phases;
  expect(phases.map((p) => [p.id, p.exitAfterClockSeconds, p.restSeconds])).toEqual(ROWS);
});

test.each(ROWS.map((row, i) => [i + 1, ...row] as const))("rig %i: one work phase with the same clock and rest", (n, _id, clock, rest) => {
  const work = CONFIG.archetypes[`genji-rig-${n}`].phases[0];
  expect([work.id, work.exitAfterClockSeconds, work.restSeconds]).toEqual(["work", clock, rest]);
});

test("the survive clock is the sum of the clocks, without the rests", () => {
  expect(ROWS.reduce((sum, row) => sum + row[1], 0)).toBeCloseTo(425.6, 9);
  expect(CONFIG.surviveSeconds).toBeCloseTo(425.6, 9);
});

test("the lantern of the finale is the last entry of the lantern's phase list, and the finale's rig starts it there", () => {
  const lantern = CONFIG.archetypes["genji-lantern"].phases;
  expect(lantern.map((p) => p.id)).toEqual(["lantern-1", "lantern-2", "lantern-3", "lantern-8"]);
  const spawn = CONFIG.archetypes["genji-rig-8"].phases[0].spawns?.find((s) => s.archetypeId === "genji-lantern");
  expect(spawn?.startPhaseIndex).toBe(3);
});
