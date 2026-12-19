import { expect, test } from "vitest";
import { primaryArchetype } from "../config/encounter/lookup";
import { CONFIG } from "./kaguya-test-support";

// The whole fight against the plan's table (docs/exalted-sanctum/moonlight-village-plan.md, Kaguya's column). Numbers typed from it.
const TABLE = [
  { id: "phase-1-rhythm-of-an-empty-heart", lantern: true },
  { id: "phase-2-thunder-dome", lantern: false },
  { id: "phase-3-chorus-of-thundering-drums", lantern: true },
  { id: "phase-4-lightning-rod", lantern: false },
  { id: "phase-5-sonic-projection", lantern: false },
  { id: "phase-6-unfaltering-drums", lantern: false },
  { id: "phase-7-light-within-the-storm", lantern: true },
];
const phases = primaryArchetype(CONFIG).phases;

test("seven phases in the plan's order; a lantern phase lasts 60 s of the clock, a damage phase 46.4 s at twice the speed", () => {
  expect(phases.map((phase) => phase.id)).toEqual(TABLE.map((row) => row.id));
  phases.forEach((phase, index) => {
    const { lantern } = TABLE[index]!;
    expect(phase.exitAfterClockSeconds, phase.id).toBe(lantern ? 60 : 46.4);
    expect(phase.strikeClockMultiplier, phase.id).toBe(lantern ? undefined : 2);
  });
});

test("5.4 s of rest after a lantern phase, 5.2 s after a damage phase, 7.3 s before the finale, none after it; the clock adds up to 365.6 s", () => {
  phases.forEach((phase, index) => {
    const last = index === phases.length - 1;
    expect(phase.restSeconds, phase.id).toBe(last ? undefined : index === phases.length - 2 ? 7.3 : TABLE[index]!.lantern ? 5.4 : 5.2);
  });
  expect(phases.reduce((sum, phase) => sum + (phase.exitAfterClockSeconds ?? 0), 0)).toBeCloseTo(365.6, 9);
  expect(CONFIG.surviveSeconds).toBe(365.6);
  expect(CONFIG.maxConcurrentMinions).toBeGreaterThanOrEqual(4);
});

test("conditions: Pet Stasis in the lantern phases, Sick, Drought, Pet Stasis and Silenced only in the finale, never a permanent Sick", () => {
  const finale = TABLE.length - 1;
  phases.forEach((phase, index) => {
    const conditions = [...(phase.playerConditions ?? [])].sort();
    expect(conditions, phase.id).toEqual(index === finale ? ["drought", "petStasis", "sick", "silenced"] : TABLE[index]!.lantern ? ["petStasis"] : []);
  });
  expect(CONFIG.permanentConditions ?? []).toEqual([]);
});

test("her lantern heals 20 HP a second within 3.5 tiles unless the player is Sick; she is 2.0 x 2.0 and ignores walls", () => {
  expect([CONFIG.surviveZone?.healHpPerSecond, CONFIG.surviveZone?.sickBlocksHealing, CONFIG.surviveZone?.outer?.radiusTiles]).toEqual([20, true, 3.5]);
  const { verticesTiles, bodyOffsetYTiles, ignoresWalls } = CONFIG.archetypes["kaguya-drummer"]!;
  const xs = verticesTiles.map((vertex) => vertex.x);
  const ys = verticesTiles.map((vertex) => vertex.y);
  expect([Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), bodyOffsetYTiles ?? 0, ignoresWalls]).toEqual([2, 2, 0, true]);
});
