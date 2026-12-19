import { expect, test } from "vitest";
import { primaryArchetype } from "../config/encounter/lookup";
import { hasCondition } from "./conditions";
import { MIKO } from "./miko-test-support";
import { isResting } from "./phase-queries";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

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

test("5.4 s of rest after a lantern phase, 5.2 s after a damage phase, 7.3 s before the finale (MoonlightVillage.cs.txt: WaitMs 7300 when the last dancer's last phase comes next), none after it; the clock adds up to 425.6 s", () => {
  const phases = primaryArchetype(MIKO).phases;
  phases.forEach((phase, index) => {
    const last = index === phases.length - 1;
    expect(phase.restSeconds, phase.id).toBe(last ? undefined : index === phases.length - 2 ? 7.3 : TABLE[index]!.lantern ? 5.4 : 5.2);
  });
  const clock = phases.reduce((sum, phase) => sum + (phase.exitAfterClockSeconds ?? 0), 0);
  expect(clock).toBeCloseTo(425.6, 9);
  expect(MIKO.surviveSeconds).toBe(425.6);
  expect(MIKO.maxConcurrentMinions).toBe(4);
});

test("in the rest after a lantern phase the lantern and the helpers stay, idle, and nothing new is fired; the next phase removes them", { timeout: 60_000 }, () => {
  const state = createSimulation(MIKO, 20261219, { drill: { phaseIndices: [2, 3], loop: false } });
  state.player.healthHp = 1e9;
  const boss = state.enemies.find((enemy) => enemy.archetypeId === "miko-dancer")!;
  const step = () => advanceSimulation(state, MIKO.simulation.fixedStepSeconds, IDLE_INPUT);
  while (!isResting(boss)) step();
  step(); // marks due at the phase's end are fired as it ends
  const minions = state.enemies.filter((enemy) => enemy !== boss).map((enemy) => enemy.archetypeId);
  expect(minions).toContain("miko-lantern");
  const known = new Set(state.shards.map((shard) => shard.id));
  let resting = 0;
  while (isResting(boss)) {
    step();
    if (!isResting(boss)) break; // the step that ends the rest enters the next phase
    resting++;
    for (const shard of state.shards) if (!known.has(shard.id)) throw new Error(`a shot was fired in the rest (${shard.projectileId})`);
    const live = state.enemies.filter((enemy) => enemy !== boss).map((enemy) => enemy.archetypeId);
    expect(live).toContain("miko-lantern");
    for (const id of live) expect(minions, "nothing is born in the rest").toContain(id); // the walkers' 61 s of life may run out in it
  }
  expect(resting).toBe(Math.round(5.4 / MIKO.simulation.fixedStepSeconds) - 2); // the step before and the one that ends it are not counted
  expect(state.enemies.map((enemy) => enemy.archetypeId)).not.toContain("miko-lantern");
});

// She gives Sick only in her lantern phases (her Auras run only there), so only there the lantern's Healing is blocked.
test("in each of the four lantern phases the player is Sick and the lantern's 20 HP a second heals nobody", { timeout: 120_000 }, () => {
  expect(MIKO.surviveZone?.healHpPerSecond).toBe(20);
  const lanternPhases = TABLE.flatMap((row, index) => (row.lantern ? [index] : []));
  expect(lanternPhases).toEqual([0, 2, 4, 7]);
  for (const phaseIndex of lanternPhases) {
    const state = createSimulation(MIKO, 20261219, { drill: { phaseIndices: [phaseIndex], loop: false } });
    state.debugSettings = { ...state.debugSettings, godMode: true };
    state.player.healthHp = 300;
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === "miko-lantern")!;
    for (let tick = 0; tick < 300; tick++) {
      state.player.positionTiles = { ...lantern.positionTiles };
      advanceSimulation(state, MIKO.simulation.fixedStepSeconds, IDLE_INPUT);
    }
    expect(hasCondition(state.player, "sick"), TABLE[phaseIndex]!.id).toBe(true);
    expect(state.player.healthHp, TABLE[phaseIndex]!.id).toBe(300);
  }
});

test("in a damage phase the player is not Sick and regenerates", { timeout: 60_000 }, () => {
  const state = createSimulation(MIKO, 20261219, { drill: { phaseIndices: [1], loop: false } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.healthHp = 300;
  for (let tick = 0; tick < 300; tick++) advanceSimulation(state, MIKO.simulation.fixedStepSeconds, IDLE_INPUT);
  expect(hasCondition(state.player, "sick")).toBe(false);
  expect(state.player.healthHp).toBeGreaterThan(300);
});
