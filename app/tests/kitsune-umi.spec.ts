import { expect, test, type Page } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import { enableGodMode, enemyCount, finishCountdown, inspect, installControlledClock, seededUrl, startFromHome, stepUntil, trackGames } from "./helpers.ts";

const umi = encounterData.encounters["kitsune-umi"];
const zone = umi.surviveZone;

test.beforeEach(async ({ page }) => installControlledClock(page));

/** Test seam on the running scene, as `enableGodMode` uses it: stands the player on the lantern, optionally moving the survive clock. */
async function standOnLantern(page: Page, clockSeconds?: number) {
  await page.evaluate(
    ({ archetype, target }) => {
      const games = (window as unknown as { trackedGames: { scene: { scenes: { session: { simulation: any } }[] } }[] }).trackedGames;
      const simulation = games.at(-1)!.scene.scenes[0].session.simulation;
      const lantern = simulation.enemies.find((enemy: any) => enemy.archetypeId === archetype);
      if (lantern) simulation.player.positionTiles = { ...lantern.positionTiles };
      if (target !== undefined) simulation.surviveClockTicks = Math.round(target / simulation.config.simulation.fixedStepSeconds);
    },
    { archetype: zone.archetype, target: clockSeconds },
  );
}

test("Kitsune Umi starts from Training in its rectangular room with one boss", async ({ page }) => {
  test.setTimeout(120_000);
  await startFromHome(page, umi.displayName, false);
  const opening = await inspect(page);
  expect(opening.rulesVersion).toBe(umi.rulesVersion);
  expect(opening.player.positionTiles).toEqual(umi.playerSpawnTiles);
  for (const archetype of [umi.primaryArchetype, "umi-boss", zone.archetype]) expect(enemyCount(opening, archetype)).toBe(1);
  const running = (opening as unknown as { config: { arena: { shape: unknown } } }).config.arena.shape;
  const { hazards: _hazards, ...shape } = arenaData.arenas[umi.arenaId as "umi-room"];
  expect(running).toEqual(shape);
});

test("standing at the centre doubles the survive clock and the fight clears at the goal", async ({ page }) => {
  // About 5 s of fight in 250 ms frames with two or three page round trips each; CPU-starved runners are far slower.
  test.setTimeout(300_000);
  await page.goto(seededUrl());
  await trackGames(page);
  await page.getByRole("radio", { name: umi.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
  const remaining = page.getByText(/^Survive \d/);
  await expect(remaining).not.toContainText("x2");
  // Charging takes 3 s, 12 frames of 250 ms; the bound is five times that.
  const text = await stepUntil(
    page,
    async () => {
      await standOnLantern(page);
      return (await remaining.textContent()) ?? "";
    },
    (value) => value.includes("x2"),
    60,
  );
  expect(text).toContain("x2");
  // Every bullet is drawn from its sprite, none from the polygon fallback.
  const view = await inspect(page);
  expect(view.shards.length).toBeGreaterThan(0);
  expect(view.fallbackShards).toBe(0);
  // Just short of the goal: the jump ends the phase at once, so a 4.5 s rest (18 frames) comes first, then about 1 s
  // of lit clock (4 frames); 22 frames in all, and the bound is 40.
  await standOnLantern(page, umi.surviveSeconds - 2);
  const ended = await stepUntil(
    page,
    async () => {
      await standOnLantern(page);
      return inspect(page);
    },
    (value) => value.result !== null,
    40,
  );
  expect(ended.result?.outcome).toBe("cleared");
});
