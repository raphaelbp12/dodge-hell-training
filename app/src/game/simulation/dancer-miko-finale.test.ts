import { expect, test } from "vitest";
import { primaryArchetype } from "../config/encounter/lookup";
import type { ConditionKey } from "./conditions";
import { hasCondition } from "./conditions";
import { phaseIndexOf, recordPhase } from "./miko-b-test-support";
import { MIKO, SLOW, STEP } from "./miko-test-support";
import { IDLE_INPUT } from "./test-support";
import { advanceSimulation, createSimulation } from "./simulation";

// The finale: the script repeats Beauty is Solitary for 60 s, with the conditions of all three dancers
// (docs/exalted-sanctum/moonlight-village.md, "Phases And What They Need"). Numbers typed from that table.
const PHASES = primaryArchetype(MIKO).phases;
const phase = (id: string) => PHASES[phaseIndexOf(id)]!;
const ALL: ConditionKey[] = ["sick", "drought", "petStasis", "silenced"];

test("its attacks are those of Beauty is Solitary, written by copy; it lasts 60 s on the clock and is the last phase", () => {
  expect(phase("phase-8-finale").attacks).toEqual(phase("phase-1-beauty-is-solitary").attacks);
  expect(phase("phase-8-finale").attacks).toHaveLength(15);
  expect(phase("phase-8-finale").exitAfterClockSeconds).toBe(60);
  expect(PHASES.at(-1)!.id).toBe("phase-8-finale");
});

test("it fires the same shots as Beauty is Solitary, step for step, in the same fight", { timeout: SLOW }, () => {
  const first = recordPhase("phase-1-beauty-is-solitary", 20);
  const finale = recordPhase("phase-8-finale", 20);
  expect(finale.shots.length).toBeGreaterThan(400);
  expect(finale.shots).toEqual(first.shots);
});

test("the player has Sick, Drought, Pet Stasis and Silenced in the finale and none of them in the phase before", { timeout: SLOW }, () => {
  const before = phaseIndexOf("phase-7-youthful-spring");
  const after = phaseIndexOf("phase-8-finale");
  const state = createSimulation(MIKO, 20261219, { drill: { phaseIndices: [before, after], loop: false } });
  state.player.positionTiles = { x: -6.5, y: 8 };
  state.debugSettings = { ...state.debugSettings, godMode: true }; // the phase's own shots give Sick; only the phase's conditions are under test
  let beforeSteps = 0;
  let afterSteps = 0;
  while (state.phase === "playing" && afterSteps < 120) {
    advanceSimulation(state, STEP, IDLE_INPUT);
    const index = state.enemies[0]!.phaseIndex;
    if (index === before && state.ticksElapsed > 1) {
      beforeSteps++;
      for (const key of ALL) expect(hasCondition(state.player, key), `${key} before`).toBe(false);
    }
    if (index === after && state.enemies[0]!.restUntilTick === undefined) {
      afterSteps++;
      if (afterSteps > 2) for (const key of ALL) expect(hasCondition(state.player, key), `${key} in the finale`).toBe(true);
    }
  }
  expect(beforeSteps).toBeGreaterThan(2000);
  expect(afterSteps).toBe(120);
});
