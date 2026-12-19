import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { archetypeOf } from "../config/encounter/lookup";
import { currentPhaseOf } from "../simulation/phases";
import { createSimulation } from "../simulation/simulation";
import { telegraphColourOf } from "./telegraph";

test("an enemy has its phase's warning colour until the telegraph ends, and none after", () => {
  const state = createSimulation(encounterConfigOf("foundry"), 1);
  const crucible = state.enemies.find((enemy) => enemy.archetypeId === "foundry-crucible")!;
  const phase = currentPhaseOf(archetypeOf(state.config, crucible.archetypeId), crucible);
  expect(phase.telegraphSeconds).toBeGreaterThan(0);
  const end = crucible.phaseEnteredAtSeconds + phase.telegraphSeconds;
  state.elapsedSeconds = end - 0.01;
  expect(telegraphColourOf(state, crucible)).toBe(phase.telegraphColor);
  state.elapsedSeconds = end;
  expect(telegraphColourOf(state, crucible)).toBeNull();
});
