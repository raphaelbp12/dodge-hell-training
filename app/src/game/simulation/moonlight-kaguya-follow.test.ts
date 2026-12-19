import { expect, test } from "vitest";
import { damagingShotsInRests } from "./moonlight-checks-test-support";
import { fightOf } from "./moonlight-fight-test-support";
import { KAGUYA, SLOW, worstOf } from "./moonlight-paths-test-support";
import { SEED } from "./kaguya-test-support";

// One whole fight of Drummer Kaguya, seed 20261219, the player standing where the lantern last stood (the normal way to play):
// simulated once, every check below reads it.
const fight = () => fightOf("drummer-kaguya", SEED, "lantern");

// From moonlight-paths.test.ts.
test("Kaguya stands on the script's path from 2 s of each phase (player follows the lantern: true)", { timeout: SLOW }, () => {
  worstOf(fight(), KAGUYA).forEach((distance, index) => expect(distance, `phase ${index + 1}`).toBeLessThanOrEqual(0.2));
});

// From moonlight-pending-hits.test.ts: the script's EndPhase clears every pending action, so a strike or a drum already marked when
// the phase ends (the lantern shortens it) never hits. The player follows the lantern, the normal way to play. Nothing that hurts
// appears, or changes into a hit, while the boss rests.
test("Drummer Kaguya, seed 20261219: no damaging shot appears or changes into a hit in a rest", { timeout: SLOW }, () => {
  expect(damagingShotsInRests(fight())).toEqual([]);
});
