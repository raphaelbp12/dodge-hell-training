import { expect, test } from "vitest";
import { damagingShotsInRests } from "./moonlight-checks-test-support";
import { fightOf } from "./moonlight-fight-test-support";
import { SLOW } from "./moonlight-paths-test-support";

// From moonlight-pending-hits.test.ts (seed 777): the player follows the lantern, the normal way to play. A fight of its own, so that
// Vitest runs it in parallel with the others.
test("Drummer Kaguya, seed 777: no damaging shot appears or changes into a hit in a rest", { timeout: SLOW }, () => {
  expect(damagingShotsInRests(fightOf("drummer-kaguya", 777, "lantern"))).toEqual([]);
});
