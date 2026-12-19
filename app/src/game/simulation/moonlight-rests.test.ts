import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// The script's EndPhase removes every helper of a phase, and the script waits: in a rest nothing fires, and the next phase
// starts with its own helpers only (no helper, helper of a helper or shot-maker of the phase before is left).
const SLOW = 180_000;
test.concurrent.each([
  ["sage-genji", "genji-sage"],
  ["drummer-kaguya", "kaguya-drummer"],
] as const)("%s: a whole fight fires nothing in any rest and leaves none of the old helpers at the next phase start", { timeout: SLOW }, (encounter, bossId) => {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219);
  const seen = new Set<string>();
  let previous = new Set<number>();
  let phaseSeen = -1;
  let restShots = 0;
  let wasResting = false;
  const leftOver: string[] = [];
  while (state.phase === "playing" && state.elapsedSeconds < 500) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 };
    advanceSimulation(state, step, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === bossId);
    if (!boss) break;
    const resting = boss.restUntilTick !== undefined;
    // A staged shot that turns into its next stage keeps its id and counts as a shot of that stage.
    const fresh = state.shards.filter((shard) => !seen.has(`${shard.id}:${shard.projectileId}`));
    fresh.forEach((shard) => seen.add(`${shard.id}:${shard.projectileId}`));
    // The volley due on the step a phase ends still leaves (the sheet's "due at 60.0 s"); after that step nothing does.
    // Harmless warnings (damage 0) may still end in a rest; a shot that can hurt may not.
    if (resting && wasResting) restShots += fresh.filter((shard) => shard.damageHp > 0).length;
    wasResting = resting;
    const helpers = state.enemies.filter((enemy) => enemy.archetypeId !== bossId);
    if (resting) previous = new Set(helpers.map((enemy) => enemy.id));
    else if (boss.phaseIndex !== phaseSeen) {
      phaseSeen = boss.phaseIndex;
      for (const enemy of helpers) if (previous.has(enemy.id)) leftOver.push(`${enemy.archetypeId} at phase ${phaseSeen + 1}`);
    }
  }
  expect(restShots, "shots fired in rests").toBe(0);
  expect(leftOver).toEqual([]);
});
