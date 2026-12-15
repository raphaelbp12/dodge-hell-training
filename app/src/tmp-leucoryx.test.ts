import { test } from "vitest";
import { encounterConfigOf } from "./game/config/encounter";
import { createSimulation, advanceSimulation } from "./game/simulation/simulation";
import { IDLE_INPUT } from "./game/simulation/test-support";

test("debug spawn hits", () => {
  const config = { ...encounterConfigOf("leucoryx"), surviveSeconds: undefined };
  const state = createSimulation(config, 1);
  for (let i = 1; i <= 400; i++) {
    const res = advanceSimulation(state, 1 / 60, IDLE_INPUT);
    for (const hit of res.acceptedHits) {
      const enemy = state.enemies.find((e) => -hit.shardId === e.id);
      const shard = state.shards.find((s) => s.id === hit.shardId);
      console.log(i, "shard", shard?.projectileId, "enemy", enemy?.archetypeId, "id", hit.shardId, "dmg", hit.damageHp);
    }
  }
});
