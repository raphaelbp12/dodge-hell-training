import { expect, test, type Page } from "@playwright/test";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import {
  finishCountdown,
  inspect,
  installControlledClock,
  launch,
  seededUrl,
  stepUntil,
  waitAnimationFrames,
} from "./helpers.ts";

const patience = encounterData.encounters.patience;

// Plan V50 phase 147: the H key hides and shows the hit zone, condition chips and time counter.

test("H hides and shows the overlays once per press and the choice survives Retry", async ({
  page,
}) => {
  await launch(page);
  expect((await inspect(page)).overlaysVisible).toBe(true);
  expect((await inspect(page)).timeCounter.visible).toBe(true);
  const canvas = await page.getByLabel("Encounter").boundingBox();
  await page.mouse.move(canvas!.x + canvas!.width * 0.75, canvas!.y + canvas!.height * 0.5);
  await expect.poll(async () => (await inspect(page)).drawn.weaponZoneCommands).toBeGreaterThan(0);

  await page.keyboard.press("h");
  await expect.poll(async () => (await inspect(page)).overlaysVisible).toBe(false);
  await expect.poll(async () => (await inspect(page)).timeCounter.visible).toBe(false);
  // The hit zone is no longer drawn but the health bar still is.
  await expect.poll(async () => (await inspect(page)).drawn.weaponZoneCommands).toBe(0);
  expect((await inspect(page)).drawn.healthBarCommands).toBeGreaterThan(0);

  // A held key (repeat) flips once: the down event with no repeat is the only flip.
  await page.keyboard.down("h");
  await page.keyboard.down("h");
  await page.keyboard.up("h");
  await expect.poll(async () => (await inspect(page)).overlaysVisible).toBe(true);
  await expect.poll(async () => (await inspect(page)).timeCounter.visible).toBe(true);

  await page.keyboard.press("h");
  await expect.poll(async () => (await inspect(page)).overlaysVisible).toBe(false);
  const before = (await inspect(page)).attemptId;
  await page.keyboard.press("r");
  await expect.poll(async () => (await inspect(page)).attemptId).toBeGreaterThan(before);
  expect((await inspect(page)).overlaysVisible).toBe(false);
});

test("H is ignored while paused", async ({ page }) => {
  await launch(page);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await inspect(page)).paused).toBe(true);
  await page.keyboard.press("h");
  await waitAnimationFrames(page, 12); // 200 ms at 60 Hz
  expect((await inspect(page)).overlaysVisible).toBe(true);
});

test("H hides the condition chips as well as the hit zone and counter", async ({ page }) => {
  await page.goto(seededUrl());
  await page.getByRole("radio", { name: patience.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  await expect
    .poll(async () => (await inspect(page)).drawn.conditionChips)
    .toBe(patience.permanentConditions.length);
  await page.keyboard.press("h");
  await expect.poll(async () => (await inspect(page)).drawn.conditionChips).toBe(0);
  await page.keyboard.press("h");
  await expect
    .poll(async () => (await inspect(page)).drawn.conditionChips)
    .toBe(patience.permanentConditions.length);
});

test("one H press hides the hit zone, chips and time counter together and a second shows them", async ({
  page,
}) => {
  await page.goto(seededUrl());
  await page.getByRole("radio", { name: patience.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  const canvas = await page.getByLabel("Encounter").boundingBox();
  await page.mouse.move(canvas!.x + canvas!.width * 0.75, canvas!.y + canvas!.height * 0.5);
  const shown = async () => {
    const state = await inspect(page);
    return [
      state.drawn.weaponZoneCommands > 0,
      state.drawn.conditionChips === patience.permanentConditions.length,
      state.timeCounter.visible,
    ];
  };
  await expect.poll(shown).toEqual([true, true, true]);
  await page.keyboard.press("h");
  await expect.poll(shown).toEqual([false, false, false]);
  await page.keyboard.press("h");
  await expect.poll(shown).toEqual([true, true, true]);
});

test("damage numbers still draw while the overlays are hidden", async ({ page }) => {
  await launch(page);
  await page.keyboard.press("h");
  await expect.poll(async () => (await inspect(page)).overlaysVisible).toBe(false);
  // Hit numbers fade in real time, so keep the snapshot the poll accepted.
  let hit = await inspect(page);
  await expect
    .poll(
      async () => {
        hit = await inspect(page);
        return hit.hitNumbers.length;
      },
      { timeout: 10000, intervals: [50] },
    )
    .toBeGreaterThan(0);
  expect(hit.overlaysVisible).toBe(false);
  expect(hit.hitNumbers[0].text).toMatch(/^-\d+/);
  expect(hit.hitNumbers[0].widthCssPixels).toBeGreaterThan(0);
});

// Starts a seeded run on the controlled clock, aims the weapon at the enemy and
// optionally hides the overlays, so shown and hidden runs get the same input.
async function startAimedRun(page: Page, hide: boolean) {
  await installControlledClock(page);
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  const start = await inspect(page);
  const box = (await page.locator("canvas").boundingBox())!;
  const toEnemy = {
    x: start.enemies[0].positionTiles.x - start.player.positionTiles.x,
    y: start.enemies[0].positionTiles.y - start.player.positionTiles.y,
  };
  const length = Math.hypot(toEnemy.x, toEnemy.y);
  await page.mouse.move(
    box.x + box.width / 2 + (toEnemy.x / length) * 100,
    box.y + box.height / 2 + (toEnemy.y / length) * 100,
  );
  if (hide) await page.keyboard.press("h");
  expect((await inspect(page)).overlaysVisible).toBe(!hide);
  return start;
}

test("a hidden hit zone still damages the enemy", async ({ page }) => {
  const start = await startAimedRun(page, true);
  const state = await stepUntil(
    page,
    () => inspect(page),
    (current) => (current.enemies[0].healthHp as number) < (start.enemies[0].healthHp as number),
    80, // generous bound on frames until the first weapon hit
  );
  expect(state.enemies[0].healthHp).toBeLessThan(start.enemies[0].healthHp as number);
  expect(state.overlaysVisible).toBe(false);
  expect(state.drawn.weaponZoneCommands).toBe(0);
});

test("simulation state is identical with the overlays shown and hidden for the same input", async ({
  browser,
}) => {
  const shownContext = await browser.newContext();
  const hiddenContext = await browser.newContext();
  const shownPage = await shownContext.newPage();
  const hiddenPage = await hiddenContext.newPage();
  await startAimedRun(shownPage, false);
  await startAimedRun(hiddenPage, true);
  const frame = 1000 / 60; // one 60 Hz frame per step
  const elapsedOf = async (page: Page) => (await inspect(page)).elapsedSeconds;
  // Frame timing in a real browser makes the two runs land on neighbouring simulation
  // steps, so advance whichever run is behind until both sit on the same elapsed time.
  const sameStep = async () => {
    let shownAt = await elapsedOf(shownPage);
    let hiddenAt = await elapsedOf(hiddenPage);
    for (let step = 0; step < 30 && Math.abs(shownAt - hiddenAt) > 1e-9; step++) {
      if (shownAt < hiddenAt) shownAt = await stepUntil(shownPage, () => elapsedOf(shownPage), () => true, 1, frame);
      else hiddenAt = await stepUntil(hiddenPage, () => elapsedOf(hiddenPage), () => true, 1, frame);
    }
  };
  for (const page of [shownPage, hiddenPage])
    await stepUntil(
      page,
      () => elapsedOf(page),
      (elapsed) => elapsed >= 2,
      600, // 2 s of play is about 120 frames; five times that
      frame,
    );
  await sameStep();
  const read = async (page: Page) => {
    const state = await inspect(page);
    // Enemy health is left out: the weapon samples the pointer once per frame, so its
    // damage varies by a few ticks between any two real-browser runs (shown or hidden).
    // The hidden hit zone test above covers damage itself.
    return {
      player: state.player,
      enemies: state.enemies.map(({ healthHp: _healthHp, ...enemy }) => enemy),
      elapsedSeconds: state.elapsedSeconds,
    };
  };
  const shown = await read(shownPage);
  const hidden = await read(hiddenPage);
  await shownContext.close();
  await hiddenContext.close();
  expect(shown.elapsedSeconds).toBeGreaterThanOrEqual(2);
  expect(hidden).toEqual(shown);
});

