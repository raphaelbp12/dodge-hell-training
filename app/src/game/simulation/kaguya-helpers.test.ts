import { expect, test } from "vitest";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";
import { CONFIG, SEED, SLOW, STEP, fight } from "./kaguya-test-support";

// Each phase of Drummer Kaguya owns its helpers and its lantern: at the start of a phase only those exist, and they leave with the phase.
const BOSS = "kaguya-drummer";
const ids = ["phase-1-rhythm-of-an-empty-heart", "phase-2-thunder-dome", "phase-3-chorus-of-thundering-drums", "phase-4-lightning-rod", "phase-5-sonic-projection", "phase-6-unfaltering-drums", "phase-7-light-within-the-storm"];
// The whole fight is in `moonlight-kaguya-idle.soak.test.ts`, which simulates it once for all its checks.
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
  state.enemies.filter((enemy) => enemy.archetypeId !== BOSS && /^kaguya-/.test(enemy.archetypeId)).map((enemy) => enemy.archetypeId).sort();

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

test("a strike's flash that ends on the player is not a hit: no hit of 0 damage at the centre in phase 1", { timeout: SLOW }, () => {
  const { hits } = fight({ phase: 0, seconds: 4, player: { x: 0, y: 0 }, seed: 1 });
  expect(hits.length).toBeGreaterThan(0);
  expect(hits.filter((hit) => hit.damage === 0)).toEqual([]);
});
