import { expect, test } from "@playwright/test";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import loomCoreData from "../src/game/data/enemies/loom-core.json" with { type: "json" };
import {
  installControlledClock,
  NORTH_SEED,
  inspect,
  finishCountdown,
  showCustomBosses,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => {
  await installControlledClock(page);
  await showCustomBosses(page);
});

test("Loom starts with its core, its shuttles and its wall posts (plan V40 phase 124)", async ({
  page,
}) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  const loom = encounterData.encounters.loom;
  const entry = loomCoreData.phases[0].spawns;
  const countOf = (archetype: string) =>
    entry.find((spawn) => spawn.archetype === archetype)!.count;
  await page.goto(`./?seed=${NORTH_SEED}&encounter=loom`);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  // Spawns happen on core entry; wait on observable enemy counts, not time.
  const total = 1 + countOf("loom-shuttle") + countOf("loom-post");
  await expect
    .poll(async () => (await inspect(page))?.enemies.length ?? 0, { timeout: 60_000 })
    .toBe(total);
  const enemies = (await inspect(page)).enemies;
  const count = (archetype: string) =>
    enemies.filter((enemy) => enemy.archetypeId === archetype).length;
  expect(count(loom.primaryArchetype)).toBe(1);
  expect(count("loom-shuttle")).toBe(countOf("loom-shuttle"));
  expect(count("loom-post")).toBe(countOf("loom-post"));
});
