import { expect, test } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import genjiData from "../src/game/data/enemies/genji-sage.json" with { type: "json" };
import { inspect, installControlledClock, startFromHome, stepUntil } from "./helpers.ts";

const genji = encounterData.encounters["sage-genji"];
const first = genjiData.phases[0];

test.beforeEach(async ({ page }) => {
  await installControlledClock(page);
});

test("Sage Genji starts from the Training list with his arena, his hidden rig, his lantern and Silenced", async ({ page }) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  await startFromHome(page, genji.displayName, false);
  const opening = await inspect(page);
  expect(opening.rulesVersion).toBe(genji.rulesVersion);
  expect(opening.player.positionTiles).toEqual(genji.playerSpawnTiles);
  expect(opening.enemyPhaseIds[0]).toBe(first.id);
  const running = (opening as unknown as { config: { arena: { shape: Record<string, unknown> } } }).config.arena.shape;
  const { hazards: _hazards, ...shape } = arenaData.arenas[genji.arenaId as "moonlight-courtyard"];
  expect(running).toMatchObject(shape);
  // The rig and the lantern spawn on the first steps of the fight; 20 frames is the floor and 1 or 2 are needed.
  const begun = await stepUntil(
    page,
    () => inspect(page),
    (view) => view.enemies.some((enemy) => enemy.archetypeId === genji.surviveZone.archetype),
    20,
  );
  expect(begun.enemies.map((enemy) => enemy.archetypeId)).toEqual([genji.primaryArchetype, first.spawns[0].archetype, genji.surviveZone.archetype]);
  const conditions = page.getByRole("list", { name: "Active conditions" }).getByRole("listitem");
  // The HUD shows a condition a frame or two after the step that sets it.
  const shown = await stepUntil(page, () => conditions.filter({ hasText: "Silenced" }).count(), (count) => count > 0, 20);
  expect(shown).toBe(1);
});
