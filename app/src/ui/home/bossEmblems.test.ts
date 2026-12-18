import { expect, test } from "vitest";
import { BOSS_EMBLEMS } from "./bossEmblems";

test("the Orrery emblem is two concentric orbit circles with a dot on each", () => {
  const paths = BOSS_EMBLEMS.orrery!;
  expect(paths.filter((path) => path.filled)).toHaveLength(2);
  expect(paths.filter((path) => !path.filled)).toHaveLength(2);
});

test("the Foundry emblem is one ring with a dot where each furnace stands: one below, two above (y points down)", () => {
  const paths = BOSS_EMBLEMS.foundry!;
  expect(paths.filter((path) => !path.filled)).toHaveLength(1);
  const dots = paths.filter((path) => path.filled).map((path) => path.d.match(/^M([\d.]+) ([\d.]+)/)!.slice(1).map(Number));
  // A circle path starts at its left edge, so the centre is x + r; r is 4.
  const centres = dots.map(([x, y]) => [Math.round((x! + 4) * 10) / 10, y]).sort((a, b) => a[1]! - b[1]! || a[0]! - b[0]!);
  expect(centres).toEqual([[11.2, 20], [52.8, 20], [32, 56]]);
});
