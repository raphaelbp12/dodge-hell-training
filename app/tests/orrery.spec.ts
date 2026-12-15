import { expect, test, type Page } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import coreData from "../src/game/data/enemies/orrery-core.json" with { type: "json" };
import { enableGodMode, finishCountdown, inspect, installControlledClock, seededUrl, startFromHome, stepUntil, trackGames } from "./helpers.ts";

const orrery = encounterData.encounters.orrery;
const zone = orrery.surviveZone;
const goal = orrery.surviveSeconds;
const phases = coreData.phases;

test.beforeEach(async ({ page }) => installControlledClock(page));

/** Test seam on the running scene, as `enableGodMode` uses it: the live simulation state. */
async function editSimulation(page: Page, position: { x: number; y: number }) {
  await page.evaluate((change) => {
    const games = (window as unknown as { trackedGames: { scene: { scenes: { session: { simulation: any } }[] } }[] }).trackedGames;
    games.at(-1)!.scene.scenes[0].session.simulation.player.positionTiles = change;
  }, position);
}

/** How far short of a threshold `setSurviveClock` leaves the clock, in clock seconds. */
const SECONDS_BEFORE = 2;

/** The same seam: moves the survive clock, which the goal and each phase's exit read, to `seconds`. */
async function setSurviveClock(page: Page, seconds: number) {
  await page.evaluate((target) => {
    const games = (window as unknown as { trackedGames: { scene: { scenes: { session: { simulation: any } }[] } }[] }).trackedGames;
    const simulation = games.at(-1)!.scene.scenes[0].session.simulation;
    simulation.surviveClockTicks = Math.round(target / simulation.config.simulation.fixedStepSeconds);
  }, seconds);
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
  const { kind, centerTiles, radiusTiles } = arenaData.arenas[orrery.arenaId as "orrery-circle"];
  expect(running.kind).toBe(kind);
  expect(running.centerTiles).toEqual(centerTiles);
  expect(running.radiusTiles).toBe(radiusTiles);
});

test("in the normal fight the Lamp doubles the survive clock and the fight clears at the goal", async ({ page }) => {
  // About 10 s of fight in 250 ms frames with two or three page round trips per frame; CPU-starved runners are far slower.
  test.setTimeout(300_000);
  await page.goto(seededUrl());
  await trackGames(page);
  await page.getByRole("radio", { name: orrery.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
  const remaining = page.getByText(/^Survive \d/);
  await expect(remaining).toBeVisible();
  // Just after the countdown the clock has barely moved from the goal.
  expect(Number.parseFloat(/Survive\s*([\d.]+)/.exec((await remaining.textContent())!)![1])).toBeGreaterThan(goal - 5);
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
  const seconds = async () => Number.parseFloat(/Survive\s*([\d.]+)/.exec((await remaining.textContent())!)![1]);
  const before = { shown: await seconds(), elapsed: (await inspect(page)).elapsedSeconds };
  await standOnLamp(page);
  await page.clock.runFor(1000);
  const view = await inspect(page);
  const dropped = before.shown - (await seconds());
  expect(dropped / (view.elapsedSeconds - before.elapsed)).toBeCloseTo(zone.clockMultiplier, 0);
  // The counter in the playfield's corner names the phase; each phase starts when the clock has run the earlier ones' seconds.
  // The clock is set just short of each threshold, so the test plays seconds of the fight and not all of it; the
  // simulation tests play it whole. Each wait below is about 1 s of lit clock, 4 frames of 250 ms; the bound is 20.
  await expect(page.getByText(`Phase 1 of ${phases.length}`)).toBeVisible();
  expect((await inspect(page)).enemyPhaseIds[0]).toBe(phases[0].id);
  let threshold = 0;
  for (let next = 1; next < phases.length; next++) {
    threshold += phases[next - 1].exitAfterClockSeconds!;
    await setSurviveClock(page, threshold - SECONDS_BEFORE);
    const entered = await stepUntil(
      page,
      async () => {
        await standOnLamp(page);
        return inspect(page);
      },
      (value) => value.enemyPhaseIds[0] === phases[next].id,
      20,
    );
    expect(entered.enemyPhaseIds[0]).toBe(phases[next].id);
    expect(entered.result).toBeNull();
    // The HUD is published on its own interval, so it can trail the simulation by a frame, and the clock is paused:
    // step until the counter shows the phase. One or two frames; the bound is 20.
    const counter = page.getByText(`Phase ${next + 1} of ${phases.length}`);
    const shown = await stepUntil(
      page,
      async () => {
        await standOnLamp(page);
        return counter.count();
      },
      (count) => count > 0,
      20,
    );
    expect(shown).toBe(1);
  }
  // The goal is the phases' clock seconds together.
  expect(threshold + phases.at(-1)!.exitAfterClockSeconds!).toBe(goal);
  await setSurviveClock(page, goal - SECONDS_BEFORE);
  const ended = await stepUntil(
    page,
    async () => {
      // Read first: once the fight is cleared there is no Lamp left to stand on.
      const value = await inspect(page);
      if (value.result === null) await standOnLamp(page);
      return value;
    },
    (value) => value.result !== null,
    20,
  );
  expect(ended.result?.outcome).toBe("cleared");
  expect(ended.result!.elapsedSeconds).toBeLessThan(goal);
  // The clock ends on the goal, to within the one step that crosses it.
  expect(ended.result!.surviveClockSeconds!).toBeGreaterThanOrEqual(goal);
  expect(ended.result!.surviveClockSeconds!).toBeLessThan(goal + 1);
});
