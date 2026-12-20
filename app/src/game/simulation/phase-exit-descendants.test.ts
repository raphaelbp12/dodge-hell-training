import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter/authored";
import { enterDrillPhase } from "./phases";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";

// A minion that leaves with its owner's phase takes what it spawned only when that phase had a rest (the minions rest with it and
// go on leaving together) or was the last one. At the end of any other phase the spawned enemies live their own lives: Orrery's
// stars are spawned by `orrery-sky`, which leaves at the end of Clockwork, and they live until 87.0 s.
test("Orrery's stars live on after the sky that spawned them leaves, until 87.0 s", { timeout: 120_000 }, () => {
  const config = encounterConfigOf("orrery");
  const step = config.simulation.fixedStepSeconds;
  const state = createSimulation(config, 20261219);
  let lastStar = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 120) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, step, IDLE_INPUT);
    if (state.enemies.some((enemy) => enemy.archetypeId === "orrery-star")) lastStar = state.elapsedSeconds;
  }
  expect(lastStar).toBeCloseTo(87, 0);
});

// The last phase has no rest and only a drill leaves it, so what its helpers spawned leaves with them: a bolt of Kaguya's finale went
// on into Thunder Dome and fired 176 shots of 40 damage there.
test("a looped drill of two phases that leaves Kaguya's finale leaves nothing of it behind", { timeout: 120_000 }, () => {
  const config = encounterConfigOf("drummer-kaguya");
  const kaguya = config.archetypes["kaguya-drummer"]!;
  const [dome, finale] = [1, 6];
  const state = createSimulation(config, 1, { drill: { phaseIndices: [dome, finale], loop: true } });
  const boss = state.enemies.find((enemy) => enemy.archetypeId === kaguya.id)!;
  enterDrillPhase(state, boss, kaguya, finale); // the first Thunder Dome is skipped, the loop enters it again
  let before: { id: number; archetypeId: string }[] = [];
  while (boss.phaseIndex === finale && state.elapsedSeconds < 120) {
    before = state.enemies.filter((enemy) => enemy !== boss).map(({ id, archetypeId }) => ({ id, archetypeId }));
    state.player.healthHp = 1e9;
    state.player.positionTiles = { x: -6.5, y: 8 }; // far from the lantern: a bolt is alive when the finale ends
    advanceSimulation(state, config.simulation.fixedStepSeconds, IDLE_INPUT);
  }
  expect(boss.phaseIndex).toBe(dome);
  expect(before.map((enemy) => enemy.archetypeId)).toContain("kaguya-bolt-7-plus");
  const old = new Set(before.map((enemy) => enemy.id));
  expect(state.enemies.filter((enemy) => old.has(enemy.id)).map((enemy) => enemy.archetypeId)).toEqual([]);
});
