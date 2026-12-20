import { expect, test } from "vitest";
import { lastVolleys, restOutcome, strikesAtEnd } from "./moonlight-checks-test-support";
import { fightOf } from "./moonlight-fight-test-support";
import { KAGUYA, SLOW, worstOf } from "./moonlight-paths-test-support";
import { SEED, distance } from "./kaguya-test-support";

// One whole fight of Drummer Kaguya, seed 20261219, the player idle in the corner (-6.5, 8): simulated once, every check below reads it.
const fight = () => fightOf("drummer-kaguya", SEED, "idle");

// From kaguya-helpers.test.ts.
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

test("a whole fight: at the start of each phase only its helpers and lantern exist, and the lantern stands idle through the rest", { timeout: SLOW }, () => {
  let phaseSeen = -1;
  let restStart: { x: number; y: number } | undefined;
  for (const step of fight().steps) {
    const { boss, lantern } = step;
    if (boss.resting && lantern) {
      restStart ??= { ...lantern };
      expect(distance(lantern, restStart), `the lantern stands still in the rest after phase ${boss.phaseIndex + 1}`).toBeLessThan(1e-6);
    } else restStart = undefined;
    if (boss.phaseIndex !== phaseSeen && !boss.resting) {
      phaseSeen = boss.phaseIndex;
      const helpers = step.others.map(([, archetypeId]) => archetypeId).filter((archetypeId) => /^kaguya-/.test(archetypeId)).sort();
      expect(helpers, ids[phaseSeen]).toEqual([...OWN[phaseSeen]!].sort());
    }
  }
  expect([phaseSeen, fight().finalPhase]).toEqual([6, "cleared"]);
  expect(fight().finalElapsed).toBeCloseTo(365.6 + 2 * 5.4 + 3 * 5.2 + 7.3, 0);
});

// From moonlight-last-volley.test.ts: the script ticks a phase before it ends it (`RunPhase`, then `EndPhase`): the volley due on the
// step a phase ends still leaves, from the helpers too.
test("Drummer Kaguya: the volleys due on the step a phase ends still leave", { timeout: SLOW }, () => {
  // Typed from the script, damaging shots only: phase 1 the pinwheels due at 60.0 s (4 + 4) and the 7 strikes whose hit is due that step; phase 2 the bolts due at 46.4 s (3); phase 5 the 8 balls due at 46.4 s and the 4 strikes due then.
  expect(lastVolleys(fight())).toEqual([15, 3, 0, 0, 12, 0]);
});

// From moonlight-pending-border.test.ts: the script runs the pending actions before it runs and ends a phase, so a strike due on the
// very step the phase ends lands, and one due a step later never does. Both sides of that border, in the phases whose strikes are lists (1 and 5).
test.each([
  ["phase 1", 0, "kaguya-strike-r-hit", "kaguya-strike-r", 7],
  ["phase 5", 4, "kaguya-strike-s-hit", "kaguya-strike-s", 4],
] as const)("%s: the strikes due on the step the phase ends land, the later ones are cleared", { timeout: SLOW }, (_name, phaseIndex, hit, waiting, due) => {
  const result = strikesAtEnd(fight(), phaseIndex, hit, waiting);
  expect(result.landed).toBe(due);
  expect(result.waitingLeft).toBe(0);
  expect(result.later).toBe(0);
});

// From moonlight-rests.test.ts: the script's EndPhase removes every helper of a phase, and the script waits: in a rest nothing fires,
// and the next phase starts with its own helpers only (no helper, helper of a helper or shot-maker of the phase before is left).
test("drummer-kaguya: a whole fight fires nothing in any rest and leaves none of the old helpers at the next phase start", { timeout: SLOW }, () => {
  const outcome = restOutcome(fight());
  expect(outcome.restShots, "shots fired in rests").toBe(0);
  expect(outcome.leftOver).toEqual([]);
});

// From moonlight-paths.test.ts: the script moves a dancer by chasing a point of the phase's path at 8 tiles/s (`Follow`).
test("Kaguya stands on the script's path from 2 s of each phase (player follows the lantern: false)", { timeout: SLOW }, () => {
  worstOf(fight(), KAGUYA).forEach((distance, index) => expect(distance, `phase ${index + 1}`).toBeLessThanOrEqual(0.2));
});
