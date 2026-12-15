import { expect, test, type Page } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import difficultyData from "../src/game/data/difficulties.json" with { type: "json" };
import easyPlaylist from "../src/game/data/playlists/easy.json" with { type: "json" };
import {
  enableGodMode,
  finishCountdown,
  inspect,
  installControlledClock,
  openChallenge,
  startFromHome,
  startRun,
  stepUntil,
} from "./helpers.ts";

const orrery = encounterData.encounters.orrery;
const zone = orrery.surviveZone;
const orreryIndex = easyPlaylist.entries.findIndex((entry) => entry.encounterId === "orrery");
const orreryEasy = difficultyData.encounters.orrery.easy;

test.beforeEach(async ({ page }) => installControlledClock(page));

/** Test seam on the running scene, as `enableGodMode` uses it: the live simulation state. */
async function editSimulation(page: Page, edit: "skip" | { x: number; y: number }) {
  await page.evaluate((change) => {
    const games = (window as unknown as { trackedGames: { scene: { scenes: { session: { simulation: any } }[] } }[] }).trackedGames;
    const state = games.at(-1)!.scene.scenes[0].session.simulation;
    // A survive goal and a defeat or drill goal both end in the cleared phase, which the next step turns into a result.
    if (change === "skip") state.phase = "cleared";
    else state.player.positionTiles = change;
  }, edit);
}

/** Standing on the zone's enemy keeps the player inside its radius, whatever the enemy's own motion. */
async function standOnLamp(page: Page) {
  const lamp = (await inspect(page)).enemies.find((enemy) => enemy.archetypeId === zone.archetype)!;
  await editSimulation(page, lamp.positionTiles);
}

test("Orrery starts from Training with its name and its zone enemy", async ({ page }) => {
  test.setTimeout(120_000);
  await startFromHome(page, orrery.displayName, false);
  const opening = await inspect(page);
  expect(opening.rulesVersion).toBe(orrery.rulesVersion);
  expect(opening.enemies.filter((enemy) => enemy.archetypeId === orrery.primaryArchetype)).toHaveLength(1);
  expect(opening.enemies.filter((enemy) => enemy.archetypeId === zone.archetype).length).toBeGreaterThan(0);
  expect(opening.player.positionTiles).toEqual(orrery.playerSpawnTiles);
  // The running game's own arena shape, read from its simulation config, equals the authored `orrery-circle` entry.
  const running = (opening as unknown as { config: { arena: { shape: { kind: string; centerTiles: unknown; radiusTiles: number } } } }).config.arena.shape;
  expect(orrery.arenaId).toBe("orrery-circle");
  const { kind, centerTiles, radiusTiles } = arenaData.arenas["orrery-circle"];
  expect(running.kind).toBe(kind);
  expect(running.centerTiles).toEqual(centerTiles);
  expect(running.radiusTiles).toBe(radiusTiles);
  expect(radiusTiles).toBe(11.5);
});

test("in a Challenge run the Lamp doubles the survive clock and the fight clears early", async ({ page }) => {
  // About 5 skipped fights, then a 16 s fight in 250 ms frames with one page round trip per frame; CPU-starved runners are far slower.
  test.setTimeout(600_000);
  await openChallenge(page);
  await startRun(page, easyPlaylist.displayName);
  await finishCountdown(page, false);
  for (let index = 0; index < orreryIndex; index++) {
    await enableGodMode(page);
    await editSimulation(page, "skip");
    // One frame past the skip ends the fight; five frames is slack for the 60 Hz step loop.
    const skipped = await stepUntil(page, () => inspect(page), (view) => view.result !== null, 5);
    expect(skipped.result?.outcome).toBe("cleared");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await finishCountdown(page, false);
  }
  await expect(page.getByLabel("Challenge entry")).toHaveText(
    `Fight ${orreryIndex + 1} of ${easyPlaylist.entries.length}, Easy`,
  );
  await enableGodMode(page);
  const remaining = page.getByLabel("Time remaining");
  await expect(remaining).not.toContainText("x2");
  // Charge: stand on the Lamp for the charge time; about 2 s is 8 frames of 250 ms, the bound is five times that.
  const frames = Math.ceil((zone.chargeSeconds + 1) / 0.25) * 5;
  let lit = false;
  let steps = 0;
  while (!lit && steps++ < frames) {
    await standOnLamp(page);
    await page.clock.runFor(250);
    lit = (await remaining.textContent())?.includes("x2") ?? false;
  }
  expect(lit).toBe(true);
  // Lit: the displayed time falls at the zone's multiplier times the elapsed time.
  const seconds = async () => Number.parseFloat((await remaining.textContent())!);
  const before = { shown: await seconds(), elapsed: (await inspect(page)).elapsedSeconds };
  await standOnLamp(page);
  await page.clock.runFor(1000);
  const view = await inspect(page);
  const dropped = before.shown - (await seconds());
  expect(dropped / (view.elapsedSeconds - before.elapsed)).toBeCloseTo(zone.clockMultiplier, 0);
  // Keep standing there: the goal is reached before the elapsed time is, 70 frames of 250 ms against a 30 s goal.
  const ended = await stepUntil(
    page,
    async () => {
      await standOnLamp(page);
      return inspect(page);
    },
    (value) => value.result !== null,
    Math.ceil(orreryEasy.surviveSeconds / 0.25),
  );
  expect(ended.result?.outcome).toBe("cleared");
  expect(ended.result!.elapsedSeconds).toBeLessThan(orreryEasy.surviveSeconds);
});
