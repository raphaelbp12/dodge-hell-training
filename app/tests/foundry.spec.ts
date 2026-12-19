import { expect, test, type Page } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import crucibleData from "../src/game/data/enemies/foundry-crucible.json" with { type: "json" };
import {
  enableGodMode,
  finishCountdown,
  inspect,
  installControlledClock,
  NORTH_SEED,
  showCustomBosses,
  startFromHome,
  stepUntil,
  trackGames,
} from "./helpers.ts";

const foundry = encounterData.encounters.foundry;
const phases = crucibleData.phases;
const furnaces = phases[2];
const lastHeat = phases[3];
const furnaceSpawn = furnaces.spawns![0];
const furnaceId = furnaceSpawn.archetype;

test.beforeEach(async ({ page }) => {
  await installControlledClock(page);
  await showCustomBosses(page);
});

/**
 * Test seam on the running scene, as `cutBossHealth` uses it: leaves each furnace one hit point, so the
 * sword puts it out in a single step instead of the 8 s a real furnace takes.
 */
async function weakenFurnaces(page: Page, archetypeId: string) {
  await page.evaluate((id) => {
    const games = (window as unknown as { trackedGames: { scene: { scenes: { session: { simulation: { enemies: { archetypeId: string; healthHp: number | null }[] } } }[] } }[] }).trackedGames;
    for (const enemy of games.at(-1)!.scene.scenes[0].session.simulation.enemies) {
      if (enemy.archetypeId === id) enemy.healthHp = 1;
    }
  }, archetypeId);
}

/** Stands the player 1.5 tiles short of a furnace, on the line to the arena centre, and aims the sword at it. */
async function swingAt(page: Page, furnace: { x: number; y: number }) {
  const distance = Math.hypot(furnace.x, furnace.y);
  const stand = { x: furnace.x * (1 - 1.5 / distance), y: furnace.y * (1 - 1.5 / distance) };
  await page.evaluate((position) => {
    const games = (window as unknown as { trackedGames: { scene: { scenes: { session: { simulation: any } }[] } }[] }).trackedGames;
    games.at(-1)!.scene.scenes[0].session.simulation.player.positionTiles = position;
  }, stand);
  // The aim is the pointer direction from the canvas centre, which is the player (the camera is unrotated).
  const box = (await page.locator("canvas").boundingBox())!;
  await page.mouse.move(
    box.x + box.width / 2 + (furnace.x / distance) * 100,
    box.y + box.height / 2 + (furnace.y / distance) * 100,
  );
}

test("Foundry starts from its Training card with its own name and arena (plan V60 phase 171)", async ({ page }) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  await startFromHome(page, foundry.displayName, false);
  const opening = await inspect(page);
  expect(opening.rulesVersion).toBe(foundry.rulesVersion);
  expect(opening.enemies.filter((enemy) => enemy.archetypeId === foundry.primaryArchetype)).toHaveLength(1);
  expect(opening.player.positionTiles).toEqual(foundry.playerSpawnTiles);
  expect(opening.enemyPhaseIds[0]).toBe(phases[0].id);
  // The running game's own arena shape, read from its simulation config, equals the authored entry.
  const running = (opening as unknown as { config: { arena: { shape: Record<string, unknown> } } }).config.arena.shape;
  const { kind, centerTiles, flatHalfWidthTiles, cornerSumTiles } = arenaData.arenas[foundry.arenaId as "foundry-octagon"];
  expect(running).toMatchObject({ kind, centerTiles, flatHalfWidthTiles, cornerSumTiles });
});

test("a drill of phases 3 and 4 shows three furnaces and putting them out ends the phase early", async ({ page }) => {
  // About 10 s of fight in 250 ms frames with a page round trip per frame; CPU-starved runners are far slower.
  test.setTimeout(300_000);
  await page.goto(`./?seed=${NORTH_SEED}&encounter=foundry&phase=2,3`);
  await trackGames(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
  // Drill entry spawns the furnaces on the first step; 20 frames is the floor and about 4 are needed.
  const opening = await stepUntil(
    page,
    () => inspect(page),
    (view) => view.enemies.filter((enemy) => enemy.archetypeId === furnaceId).length >= furnaceSpawn.count,
    20,
  );
  expect(opening.enemyPhaseIds[0]).toBe(furnaces.id);
  expect(opening.enemies.filter((enemy) => enemy.archetypeId === furnaceId)).toHaveLength(furnaceSpawn.count);
  const started = opening.elapsedSeconds;
  await weakenFurnaces(page, furnaceId);
  // A furnace cannot be hurt for its first seconds; 20 frames is the floor and about 10 are needed.
  const ready = await stepUntil(
    page,
    () => inspect(page),
    (view) => view.enemies.every((enemy) => enemy.archetypeId !== furnaceId || view.elapsedSeconds >= enemy.invulnerableUntilSeconds),
    40,
  );
  const targets = ready.enemies.filter((enemy) => enemy.archetypeId === furnaceId).map((enemy) => enemy.positionTiles);
  expect(targets).toHaveLength(furnaceSpawn.count);
  expect(ready.enemyPhaseIds[0]).toBe(furnaces.id);
  // Each furnace falls on the first step the sword is on it; 20 frames is the floor, 1 to 2 are needed.
  for (const target of targets) {
    await swingAt(page, target);
    await stepUntil(
      page,
      () => inspect(page),
      (view) => !view.enemies.some((enemy) => enemy.archetypeId === furnaceId && enemy.positionTiles.x === target.x && enemy.positionTiles.y === target.y),
      20,
    );
  }
  const entered = await stepUntil(
    page,
    () => inspect(page),
    (view) => view.enemyPhaseIds[0] === lastHeat.id,
    20,
  );
  expect(entered.enemyPhaseIds[0]).toBe(lastHeat.id);
  expect(entered.enemies.filter((enemy) => enemy.archetypeId === furnaceId)).toHaveLength(0);
  expect(entered.elapsedSeconds - started).toBeLessThan(furnaces.exitAfterSeconds!);
});
