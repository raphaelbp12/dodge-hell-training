import { expect, test } from "vitest";
import { BOSS_EMBLEMS } from "./bossEmblems";

test("the Orrery emblem is two concentric orbit circles with a dot on each", () => {
  const paths = BOSS_EMBLEMS.orrery!;
  expect(paths.filter((path) => path.filled)).toHaveLength(2);
  expect(paths.filter((path) => !path.filled)).toHaveLength(2);
});
