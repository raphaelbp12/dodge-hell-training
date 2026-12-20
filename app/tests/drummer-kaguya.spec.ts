import { expect, test } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import kaguyaData from "../src/game/data/enemies/kaguya-drummer.json" with { type: "json" };
import { NORTH_SEED, finishCountdown, inspect, installControlledClock, startFromHome, stepUntil } from "./helpers.ts";

const kaguya = encounterData.encounters["drummer-kaguya"];

test.beforeEach(async ({ page }) => {
  await installControlledClock(page);
});

test("Drummer Kaguya starts from the Training list in the Moonlight courtyard, with her first phase, her lantern and her pattern helper", async ({ page }) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  await startFromHome(page, kaguya.displayName, false);
  const opening = await inspect(page);
  expect(opening.rulesVersion).toBe(kaguya.rulesVersion);
  expect(opening.player.positionTiles).toEqual(kaguya.playerSpawnTiles);
  expect(opening.enemyPhaseIds[0]).toBe(kaguyaData.phases[0].id);
  const running = (opening as unknown as { config: { arena: { shape: Record<string, unknown> } } }).config.arena.shape;
  const { hazards: _hazards, ...shape } = arenaData.arenas[kaguya.arenaId as "moonlight-courtyard"];
  expect(running).toMatchObject(shape);
  // The helper and the lantern spawn on the first steps of the fight; 20 frames is the floor and 1 or 2 are needed.
  const begun = await stepUntil(
    page,
    () => inspect(page),
    (view) => view.enemies.some((enemy) => enemy.archetypeId === kaguya.surviveZone.archetype),
    20,
  );
  expect(begun.enemies.map((enemy) => enemy.archetypeId)).toContain(kaguya.primaryArchetype);
  expect(begun.enemies.map((enemy) => enemy.archetypeId)).toContain(kaguya.surviveZone.archetype);
});

test("a ?phase= link starts Thunder Dome, her first damage phase, at that phase", async ({ page }) => {
  test.setTimeout(120_000);
  const index = kaguyaData.phases.findIndex((phase) => phase.id === "phase-2-thunder-dome");
  await page.goto(`./?seed=${NORTH_SEED}&encounter=drummer-kaguya&phase=${index}`);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  expect((await inspect(page)).enemyPhaseIds[0]).toBe("phase-2-thunder-dome");
});
