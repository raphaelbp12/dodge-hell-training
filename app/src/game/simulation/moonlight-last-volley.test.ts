import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// The script ticks a phase before it ends it (`RunPhase`, then `EndPhase`): the volley due on the step a phase ends still leaves,
// from the helpers too. The shots that first appear on the step each phase's rest begins, by phase, for an idle player in a corner.
const SLOW = 180_000;
function lastVolleys(encounter: string, bossId: string): number[] {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219);
  const seen = new Set<number>();
  const counts: number[] = [];
  let wasResting = false;
  while (state.phase === "playing" && state.elapsedSeconds < 520) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 };
    advanceSimulation(state, step, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === bossId);
    if (!boss) break;
    const resting = boss.restUntilTick !== undefined;
    const fresh = state.shards.filter((shard) => !seen.has(shard.id));
    fresh.forEach((shard) => seen.add(shard.id));
    if (resting && !wasResting) counts.push(fresh.length);
    wasResting = resting;
  }
  return counts;
}
test.concurrent("Sage Genji: the volleys due on the step a phase ends still leave", { timeout: SLOW }, () => {
  // Phase 1 is the boss's own wave; phases 5, 6 and 7 are volleys of the rig (32, 4 and 9 shots) that a rest used to cancel.
  expect(lastVolleys("sage-genji", "genji-sage")).toEqual([20, 0, 0, 0, 32, 4, 9]);
});
test.concurrent("Drummer Kaguya: the volleys due on the step a phase ends still leave", { timeout: SLOW }, () => {
  // Phase 1: seven shots of the last volley that the rest does not clear (the strike markers fired on that step are cleared with their hits); phase 5: a volley of 4 shots of the helpers that a rest used to cancel.
  expect(lastVolleys("drummer-kaguya", "kaguya-drummer")).toEqual([7, 0, 0, 0, 4, 0]);
});
