import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// The script's EndPhase clears every pending action, so a strike or a drum already marked when the phase ends (the lantern
// shortens it) never hits. The player follows the lantern, the normal way to play. Nothing that hurts appears, or changes into a
// hit, while the boss rests.
const SLOW = 300_000;
test.concurrent.each([20261219, 1, 777])("Drummer Kaguya, seed %i: no damaging shot appears or changes into a hit in a rest", { timeout: SLOW }, (seed) => {
  const config = encounterConfigOf("drummer-kaguya");
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, seed);
  const seen = new Set<string>();
  let wasResting = false;
  const bad: string[] = [];
  while (state.phase === "playing" && state.elapsedSeconds < 520) {
    state.player.healthHp = 1e9;
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === "kaguya-lantern");
    if (lantern) state.player.positionTiles = { ...lantern.positionTiles };
    advanceSimulation(state, step, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === "kaguya-drummer");
    if (!boss) break;
    const resting = boss.restUntilTick !== undefined;
    for (const shard of state.shards) {
      const key = `${shard.id}:${shard.projectileId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // The first step of a rest still fires the volley due on the step the phase ends.
      if (resting && wasResting && shard.damageHp > 0) bad.push(`${state.elapsedSeconds.toFixed(2)} ${shard.projectileId}`);
    }
    wasResting = resting;
  }
  expect(bad).toEqual([]);
});
