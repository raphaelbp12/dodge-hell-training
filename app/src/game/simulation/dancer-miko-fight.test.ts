import { expect, test } from "vitest";
import { primaryArchetype } from "../config/encounter/lookup";
import { MIKO } from "./miko-test-support";

// The whole fight against the plan's table (docs/exalted-sanctum/moonlight-village-plan.md, Miko's column). Numbers typed from it.
const TABLE = [
  { id: "phase-1-beauty-is-solitary", lantern: true },
  { id: "phase-2-natures-cycle", lantern: false },
  { id: "phase-3-vestiges-of-bygone-seasons", lantern: true },
  { id: "phase-4-falling-petals", lantern: false },
  { id: "phase-5-lifes-everlasting-bloom", lantern: true },
  { id: "phase-6-floral-burst", lantern: false },
  { id: "phase-7-youthful-spring", lantern: false },
  { id: "phase-8-finale", lantern: true },
];

test("eight phases in the plan's order; a lantern phase lasts 60 s of the clock, a damage phase 46.4 s at twice the speed", () => {
  const phases = primaryArchetype(MIKO).phases;
  expect(phases.map((phase) => phase.id)).toEqual(TABLE.map((row) => row.id));
  phases.forEach((phase, index) => {
    const { lantern } = TABLE[index]!;
    expect(phase.exitAfterClockSeconds, phase.id).toBe(lantern ? 60 : 46.4);
    expect(phase.strikeClockMultiplier, phase.id).toBe(lantern ? undefined : 2);
    expect(phase.playerConditions?.includes("sick") ?? false, phase.id).toBe(lantern);
  });
});

test("5.4 s of rest after a lantern phase, 5.2 s after a damage phase, none after the finale; the clock adds up to 425.6 s", () => {
  const phases = primaryArchetype(MIKO).phases;
  phases.forEach((phase, index) => {
    const last = index === phases.length - 1;
    expect(phase.restSeconds, phase.id).toBe(last ? undefined : TABLE[index]!.lantern ? 5.4 : 5.2);
  });
  const clock = phases.reduce((sum, phase) => sum + (phase.exitAfterClockSeconds ?? 0), 0);
  expect(clock).toBeCloseTo(425.6, 9);
  expect(MIKO.surviveSeconds).toBe(425.6);
  expect(MIKO.maxConcurrentMinions).toBe(4);
});
