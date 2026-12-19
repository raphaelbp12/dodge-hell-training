import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// The script ticks a phase before it ends it (`RunPhase`, then `EndPhase`): the volley due on the step a phase ends still leaves,
// from the helpers too. The damaging shots that first appear (or change into a hit) on the step each phase's rest begins, by phase, for an idle player in a corner.
const SLOW = 180_000;
function lastVolleys(encounter: string, bossId: string): number[] {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219);
  const seen = new Set<string>();
  const counts: number[] = [];
  let wasResting = false;
  while (state.phase === "playing" && state.elapsedSeconds < 520) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 };
    advanceSimulation(state, step, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === bossId);
    if (!boss) break;
    const resting = boss.restUntilTick !== undefined;
    // A staged shot that turns into its next stage keeps its id and counts as a shot of that stage.
    const fresh = state.shards.filter((shard) => !seen.has(`${shard.id}:${shard.projectileId}`));
    fresh.forEach((shard) => seen.add(`${shard.id}:${shard.projectileId}`));
    if (resting && !wasResting) counts.push(fresh.filter((shard) => shard.damageHp > 0).length);
    wasResting = resting;
  }
  return counts;
}
test.concurrent("Sage Genji: the volleys due on the step a phase ends still leave", { timeout: SLOW }, () => {
  // Typed from the script (the volleys it still fires on the step a phase ends: RunLater, RunPhase, then EndPhase), damaging shots only: phase 1 his own wave of 20 `genji-g-6` shots, due at 60.0 s; phases 5, 6 and 7 rigs of 32, 4 and 9.
  expect(lastVolleys("sage-genji", "genji-sage")).toEqual([20, 0, 0, 0, 32, 4, 9]);
});
test.concurrent("Drummer Kaguya: the volleys due on the step a phase ends still leave", { timeout: SLOW }, () => {
  // Typed from the script, damaging shots only: phase 1 the pinwheels due at 60.0 s (4 + 4) and the 7 strikes whose hit is due that step; phase 2 the bolts due at 46.4 s (3); phase 5 the 8 balls due at 46.4 s and the 4 strikes due then.
  expect(lastVolleys("drummer-kaguya", "kaguya-drummer")).toEqual([15, 3, 0, 0, 12, 0]);
});
