import { expect, test } from "vitest";
import { fightOf } from "./moonlight-fight-test-support";
import { GENJI, SLOW, worstOf } from "./moonlight-paths-test-support";
import { STEP } from "./sage-genji-test-support";

// One whole fight of Sage Genji, seed 20261219, the player standing where the lantern last stood: simulated once, every check reads it.
const fight = () => fightOf("sage-genji", 20261219, "lantern");

// From sage-genji-hand-over.test.ts. Each phase of Sage Genji owns its rig and, in the lantern phases (1, 3, 5, 8), its lantern: the
// script's EndPhase removes them at once.
const OWN = [["genji-rig-1", "genji-lantern"], ["genji-rig-2"], ["genji-rig-3", "genji-lantern"], ["genji-rig-4"], ["genji-rig-5", "genji-lantern"], ["genji-rig-6"], ["genji-rig-7"], ["genji-rig-8", "genji-lantern"]];

test("a whole fight: from the first step of each phase only its rig and lantern exist, and in the damage phases the clock runs at x1 where the last lantern stood", { timeout: SLOW }, () => {
  let phaseSeen = -1;
  let damageClock: { tick: number; elapsed: number } | undefined;
  for (const step of fight().steps) {
    const { boss } = step;
    if (boss.phaseIndex !== phaseSeen && !boss.resting) {
      phaseSeen = boss.phaseIndex;
      const helpers = step.others.map(([, archetypeId]) => archetypeId).filter((archetypeId) => /^genji-(rig|lantern)/.test(archetypeId)).sort();
      expect(helpers, `phase ${phaseSeen + 1}`).toEqual([...OWN[phaseSeen]!].sort());
      damageClock = [1, 3, 5, 6].includes(phaseSeen) ? { tick: step.surviveClockTicks, elapsed: step.elapsed } : undefined;
    }
    if (damageClock && !boss.resting && step.elapsed - damageClock.elapsed > 10) {
      const ran = (step.surviveClockTicks - damageClock.tick) * STEP;
      expect(ran / (step.elapsed - damageClock.elapsed), `the clock at phase ${phaseSeen + 1}`).toBeCloseTo(1, 1);
      damageClock = undefined;
    }
  }
  expect([phaseSeen, fight().finalPhase]).toEqual([7, "cleared"]);
});

// From moonlight-paths.test.ts: the script moves a dancer by chasing a point of the phase's path at 8 tiles/s (`Follow`).
test("Genji stands on the script's path from 2 s of each phase (player follows the lantern: true)", { timeout: SLOW }, () => {
  worstOf(fight(), GENJI).forEach((distance, index) => expect(distance, `phase ${index + 1}`).toBeLessThanOrEqual(0.2));
});
