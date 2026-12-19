import { expect, test } from "vitest";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT } from "./test-support";
import { CONFIG, SLOW, STEP } from "./sage-genji-test-support";

const SEED = 20261219;

// Each phase of Sage Genji owns its rig and, in the lantern phases (1, 3, 5, 8), its lantern: the script's EndPhase removes them at once.
const BOSS = "genji-sage";
const OWN = [["genji-rig-1", "genji-lantern"], ["genji-rig-2"], ["genji-rig-3", "genji-lantern"], ["genji-rig-4"], ["genji-rig-5", "genji-lantern"], ["genji-rig-6"], ["genji-rig-7"], ["genji-rig-8", "genji-lantern"]];
const helpers = (state: ReturnType<typeof createSimulation>) =>
  state.enemies.filter((enemy) => enemy.archetypeId !== BOSS && /^genji-(rig|lantern)/.test(enemy.archetypeId)).map((enemy) => enemy.archetypeId).sort();

test("a whole fight: from the first step of each phase only its rig and lantern exist, and in the damage phases the clock runs at x1 where the last lantern stood", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, SEED);
  let phaseSeen = -1;
  let lastLantern = { x: -6.5, y: 8 };
  let damageClock: { tick: number; elapsed: number } | undefined;
  while (state.phase === "playing" && state.elapsedSeconds < 500) {
    state.player.healthHp = 1e9;
    state.player.positionTiles = { ...lastLantern };
    advanceSimulation(state, STEP, IDLE_INPUT);
    const boss = state.enemies.find((enemy) => enemy.archetypeId === BOSS);
    if (!boss) break;
    const lantern = state.enemies.find((enemy) => enemy.archetypeId === "genji-lantern");
    if (lantern) lastLantern = { ...lantern.positionTiles };
    if (boss.phaseIndex !== phaseSeen && boss.restUntilTick === undefined) {
      phaseSeen = boss.phaseIndex;
      expect(helpers(state), `phase ${phaseSeen + 1}`).toEqual([...OWN[phaseSeen]!].sort());
      damageClock = [1, 3, 5, 6].includes(phaseSeen) ? { tick: state.surviveClockTicks, elapsed: state.elapsedSeconds } : undefined;
    }
    if (damageClock && boss.restUntilTick === undefined && state.elapsedSeconds - damageClock.elapsed > 10) {
      const ran = (state.surviveClockTicks - damageClock.tick) * STEP;
      expect(ran / (state.elapsedSeconds - damageClock.elapsed), `the clock at phase ${phaseSeen + 1}`).toBeCloseTo(1, 1);
      damageClock = undefined;
    }
  }
  expect([phaseSeen, state.phase]).toEqual([7, "cleared"]);
});
