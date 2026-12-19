import { expect, test, type Page } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import mikoData from "../src/game/data/enemies/miko-dancer.json" with { type: "json" };
import { NORTH_SEED, enableGodMode, enemyCount, finishCountdown, inspect, installControlledClock, startFromHome, stepUntil, trackGames } from "./helpers.ts";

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

/** A drill of one of her phases, found by its id so that the order of the phases may change. */
async function drill(page: Page, phaseId: string) {
  const index = mikoData.phases.findIndex((phase) => phase.id === phaseId);
  expect(index).toBeGreaterThanOrEqual(0);
  await page.goto(`./?seed=${NORTH_SEED}&encounter=dancer-miko&phase=${index}`);
  await trackGames(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
}

test("a drill of Vestiges of Bygone Seasons has her lantern and the two edge walkers, and shows Sick and Drought", async ({ page }) => {
  // About 2.5 s of fight in 250 ms frames with a page round trip each; CPU-starved runners are far slower.
  test.setTimeout(120_000);
  await drill(page, "phase-3-vestiges-of-bygone-seasons");
  // The walkers and the lantern are born with the phase (the lantern only appears on screen after a few frames): 20 frames is the floor, about 10 are needed.
  const view = await stepUntil(
    page,
    () => inspect(page),
    (state) => ["miko-lantern", "miko-walker-1", "miko-walker-2"].every((id) => enemyCount(state, id) === 1),
    50,
  );
  expect(view.enemyPhaseIds[0]).toBe("phase-3-vestiges-of-bygone-seasons");
  const conditions = page.getByRole("list", { name: "Active conditions" }).getByRole("listitem");
  for (const name of ["Sick", "Drought"]) expect(await stepUntil(page, () => conditions.filter({ hasText: name }).count(), (count) => count > 0, 20)).toBe(1);
});

test("a drill of Falling Petals is a damage phase with no lantern and no condition", async ({ page }) => {
  test.setTimeout(120_000);
  await drill(page, "phase-4-falling-petals");
  const view = await stepUntil(page, () => inspect(page), (state) => state.shards.length > 0, 20);
  expect(view.enemyPhaseIds[0]).toBe("phase-4-falling-petals");
  expect(enemyCount(view, "miko-lantern")).toBe(0);
  await expect(page.getByRole("list", { name: "Active conditions" }).getByRole("listitem")).toHaveCount(0);
});

test("a drill of Life's Everlasting Bloom has her lantern and Sick", async ({ page }) => {
  test.setTimeout(120_000);
  await drill(page, "phase-5-lifes-everlasting-bloom");
  // The lantern is born with the phase: 20 frames is the floor, about 3 are needed.
  const view = await stepUntil(page, () => inspect(page), (state) => enemyCount(state, "miko-lantern") === 1, 20);
  expect(view.enemyPhaseIds[0]).toBe("phase-5-lifes-everlasting-bloom");
  const conditions = page.getByRole("list", { name: "Active conditions" }).getByRole("listitem");
  expect(await stepUntil(page, () => conditions.filter({ hasText: "Sick" }).count(), (count) => count > 0, 20)).toBe(1);
});
