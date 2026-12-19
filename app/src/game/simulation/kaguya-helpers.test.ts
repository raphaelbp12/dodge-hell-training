import { expect, test } from "vitest";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";
import { CONFIG, SEED, SLOW, STEP, distance } from "./kaguya-test-support";

// Each phase of Drummer Kaguya owns its helpers and its lantern: at the start of a phase only those exist, and they leave with the phase.
const BOSS = "kaguya-drummer";
const ids = ["phase-1-rhythm-of-an-empty-heart", "phase-2-thunder-dome", "phase-3-chorus-of-thundering-drums", "phase-4-lightning-rod", "phase-5-sonic-projection", "phase-6-unfaltering-drums", "phase-7-light-within-the-storm"];
// Typed from the sheet: the pattern helper of each phase, and the lantern in the three lantern phases.
const OWN = [
  ["kaguya-centre-1", "kaguya-lantern"],
  ["kaguya-centre-2"],
  ["kaguya-centre-3", "kaguya-lantern"],
  ["kaguya-centre-4"],
  ["kaguya-centre-5"],
  ["kaguya-centre-6"],
  ["kaguya-centre-7", "kaguya-lantern"],
];
const helpers = (state: ReturnType<typeof createSimulation>) =>
  state.enemies.filter((enemy) => enemy.archetypeId !== BOSS && /^kaguya-(centre|lantern)/.test(enemy.archetypeId)).map((enemy) => enemy.archetypeId).sort();

test("a drill that starts at any phase begins with that phase's helpers and lantern only", { timeout: SLOW }, () => {
  const bossPhases = CONFIG.archetypes[BOSS]!.phases;
  ids.forEach((id, index) => {
    expect(bossPhases[index]!.id).toBe(id);
    const state = createSimulation(CONFIG, SEED, { drill: { phaseIndices: [index], loop: false } });
    state.player.healthHp = 1e9;
    advanceSimulation(state, STEP, IDLE_INPUT);
    expect(helpers(state), id).toEqual([...OWN[index]!].sort());
  });
});

test("a whole fight: at the start of each phase only its helpers and lantern exist, and the lantern stands idle through the rest", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED);
  let phaseSeen = -1;
  let restStart: { x: number; y: number } | undefined;
  while (state.phase === "playing" && state.elapsedSeconds < 500) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 };
    advanceSimulation(state, STEP, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === BOSS);
    if (!boss) break;
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === "kaguya-lantern");
    if (boss.restUntilTick !== undefined && lantern) {
      restStart ??= { ...lantern.positionTiles };
      expect(distance(lantern.positionTiles, restStart), `the lantern stands still in the rest after phase ${boss.phaseIndex + 1}`).toBeLessThan(1e-6);
    } else restStart = undefined;
    if (boss.phaseIndex !== phaseSeen && boss.restUntilTick === undefined) {
      phaseSeen = boss.phaseIndex;
      expect(helpers(state), ids[phaseSeen]).toEqual([...OWN[phaseSeen]!].sort());
    }
  }
  expect([phaseSeen, state.phase]).toEqual([6, "cleared"]);
  expect(state.elapsedSeconds).toBeCloseTo(365.6 + 2 * 5.4 + 3 * 5.2 + 7.3, 0);
});
