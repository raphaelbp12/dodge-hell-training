import { expect, test } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import mikoData from "../src/game/data/enemies/miko-dancer.json" with { type: "json" };
import { inspect, installControlledClock, startFromHome, stepUntil } from "./helpers.ts";

const miko = encounterData.encounters["dancer-miko"];

test.beforeEach(async ({ page }) => {
  await installControlledClock(page);
});

test("Dancer Miko starts from the Training list with her arena, her lantern and both conditions", async ({ page }) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  await startFromHome(page, miko.displayName, false);
  const opening = await inspect(page);
  expect(opening.rulesVersion).toBe(miko.rulesVersion);
  expect(opening.player.positionTiles).toEqual(miko.playerSpawnTiles);
  expect(opening.enemyPhaseIds[0]).toBe(mikoData.phases[0].id);
  const running = (opening as unknown as { config: { arena: { shape: Record<string, unknown> } } }).config.arena.shape;
  const { hazards: _hazards, ...shape } = arenaData.arenas[miko.arenaId as "moonlight-courtyard"];
  expect(running).toMatchObject(shape);
  // The lantern spawns on the first steps of the fight; 20 frames is the floor and 1 or 2 are needed.
  const begun = await stepUntil(
    page,
    () => inspect(page),
    (view) => view.enemies.some((enemy) => enemy.archetypeId === miko.surviveZone.archetype),
    20,
  );
  expect(begun.enemies.map((enemy) => enemy.archetypeId)).toEqual([miko.primaryArchetype, miko.surviveZone.archetype]);
  const conditions = page.getByRole("list", { name: "Active conditions" }).getByRole("listitem");
  for (const name of ["Sick", "Drought"]) {
    // The HUD shows a condition a frame or two after the step that sets it.
    const shown = await stepUntil(page, () => conditions.filter({ hasText: name }).count(), (count) => count > 0, 20);
    expect(shown).toBe(1);
  }
});
