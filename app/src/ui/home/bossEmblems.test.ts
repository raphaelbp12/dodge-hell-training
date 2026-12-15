import { expect, test } from "vitest";
import { ENCOUNTER_LIST } from "../../game/config/encounter";
import { BOSS_EMBLEMS } from "./bossEmblems";

test("every encounter has its own emblem", () => {
  for (const { id } of ENCOUNTER_LIST) expect(BOSS_EMBLEMS[id], id).toBeDefined();
});

test("the Orrery emblem is two concentric orbit circles with a dot on each", () => {
  const paths = BOSS_EMBLEMS.orrery!;
  expect(paths.filter((path) => path.filled)).toHaveLength(2);
  expect(paths.filter((path) => !path.filled)).toHaveLength(2);
});
