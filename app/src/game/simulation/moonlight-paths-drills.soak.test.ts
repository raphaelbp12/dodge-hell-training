import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import type { Vector2 } from "../models";
import { GENJI, KAGUYA, SLOW, type Path } from "./moonlight-paths-test-support";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// The drills of the paths: each phase on its own from seven corners, (the looped drills are in `moonlight-paths-loops.soak.test.ts`; the script's formulas are in
// `moonlight-paths-test-support.ts`; the whole fights are in `moonlight-*-idle` and `-follow`).
/** Each phase on its own (a drill), the dancer put at a corner of the arena first: the worst distance from the path from 2.1 s on. */
function worstFrom(encounter: string, bossId: string, paths: Path[], start: Vector2): number[] {
  const config = encounterConfigOf(encounter);
  const step = config.simulation.fixedStepSeconds;
  return paths.map((path, index) => {
    if (!path || index === 0) return 0; // the first phase starts at the fight's start, not from anywhere
    const state = createSimulation(config, 20261219, { drill: { phaseIndices: [index], loop: false } });
    state.player.positionTiles = { x: -6.5, y: 8 };
    state.enemies.find((enemy) => enemy.archetypeId === bossId)!.positionTiles = { ...start };
    let result = 0;
    while (state.phase === "playing" && state.elapsedSeconds < 14) {
      state.player.healthHp = 1e9;
      advanceSimulation(state, step, IDLE_INPUT);
      const boss = state.enemies.find((enemy) => enemy.archetypeId === bossId)!;
      const s = state.elapsedSeconds - boss.phaseEnteredAtSeconds;
      if (s < 2.1) continue;
      const at = path(s);
      result = Math.max(result, Math.hypot(boss.positionTiles.x - at.x, boss.positionTiles.y - at.y));
    }
    return result;
  });
}
const CORNERS: Vector2[] = [{ x: -7, y: 0 }, { x: 7, y: 0 }, { x: 0, y: 7 }, { x: 0, y: -7 }, { x: 0, y: 0 }, { x: 9, y: 0 }, { x: -6, y: -6 }];
test.concurrent.each(["drummer-kaguya", "sage-genji"])("%s: from any start she stands on the path from 2.1 s of a phase", { timeout: SLOW }, (encounter) => {
  const boss = encounter === "sage-genji" ? "genji-sage" : "kaguya-drummer";
  const paths = encounter === "sage-genji" ? GENJI : KAGUYA;
  CORNERS.forEach((start) => {
    worstFrom(encounter, boss, paths, start).forEach((distance, index) => expect(distance, `phase ${index + 1} from (${start.x}, ${start.y})`).toBeLessThanOrEqual(0.2));
  });
});

