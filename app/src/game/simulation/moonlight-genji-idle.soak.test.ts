import { expect, test } from "vitest";
import { lastVolleys, restOutcome } from "./moonlight-checks-test-support";
import { fightOf } from "./moonlight-fight-test-support";
import { GENJI, SLOW, worstOf } from "./moonlight-paths-test-support";

// One whole fight of Sage Genji, seed 20261219, the player idle in the corner (-6.5, 8): simulated once, every check below reads it.
const fight = () => fightOf("sage-genji", 20261219, "idle");

// From moonlight-last-volley.test.ts: the script ticks a phase before it ends it (`RunPhase`, then `EndPhase`): the volley due on the
// step a phase ends still leaves, from the helpers too.
test("Sage Genji: the volleys due on the step a phase ends still leave", { timeout: SLOW }, () => {
  // Typed from the script (the volleys it still fires on the step a phase ends: RunLater, RunPhase, then EndPhase), damaging shots only: phase 1 his own wave of 20 `genji-g-6` shots, due at 60.0 s; phases 5, 6 and 7 rigs of 32, 4 and 9.
  expect(lastVolleys(fight())).toEqual([20, 0, 0, 0, 32, 4, 9]);
});

// From moonlight-rests.test.ts: the script's EndPhase removes every helper of a phase, and the script waits: in a rest nothing fires,
// and the next phase starts with its own helpers only (no helper, helper of a helper or shot-maker of the phase before is left).
test("sage-genji: a whole fight fires nothing in any rest and leaves none of the old helpers at the next phase start", { timeout: SLOW }, () => {
  const outcome = restOutcome(fight());
  expect(outcome.restShots, "shots fired in rests").toBe(0);
  expect(outcome.leftOver).toEqual([]);
});

// From moonlight-paths.test.ts: the script moves a dancer by chasing a point of the phase's path at 8 tiles/s (`Follow`).
test("Genji stands on the script's path from 2 s of each phase (player follows the lantern: false)", { timeout: SLOW }, () => {
  worstOf(fight(), GENJI).forEach((distance, index) => expect(distance, `phase ${index + 1}`).toBeLessThanOrEqual(0.2));
});
