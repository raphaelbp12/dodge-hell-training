import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// The script runs the pending actions before it runs and ends a phase, so a strike due on the very step the phase ends lands, and
// one due a step later never does. Both sides of that border, in the phases whose strikes are lists (1 and 5).
const SLOW = 300_000;
function atEnd(phaseIndex: number, hit: string, waiting: string) {
  const config = encounterConfigOf("drummer-kaguya");
  const state = createSimulation(config, 20261219);
  const seen = new Set<number>();
  let landed = -1;
  let waitingLeft = -1;
  let later = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 400) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 };
    advanceSimulation(state, config.simulation.fixedStepSeconds, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === "kaguya-drummer")!;
    const hits = state.shards.filter((shard) => shard.projectileId === hit);
    if (landed < 0 && boss.phaseIndex === phaseIndex && boss.restUntilTick !== undefined) {
      landed = hits.length;
      waitingLeft = state.shards.filter((shard) => shard.projectileId === waiting).length;
      hits.forEach((shard) => seen.add(shard.id));
    } else if (landed >= 0 && boss.phaseIndex === phaseIndex) later += hits.filter((shard) => !seen.has(shard.id)).length;
    else if (landed >= 0) break;
  }
  return { landed, waitingLeft, later };
}
test.concurrent.each([
  ["phase 1", 0, "kaguya-strike-r-hit", "kaguya-strike-r", 7],
  ["phase 5", 4, "kaguya-strike-s-hit", "kaguya-strike-s", 4],
] as const)("%s: the strikes due on the step the phase ends land, the later ones are cleared", { timeout: SLOW }, (_name, phaseIndex, hit, waiting, due) => {
  const result = atEnd(phaseIndex, hit, waiting);
  expect(result.landed).toBe(due);
  expect(result.waitingLeft).toBe(0);
  expect(result.later).toBe(0);
});
