import { expect, test } from "@playwright/test";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import { finishCountdown, inspect, launch, seededUrl, waitAnimationFrames } from "./helpers.ts";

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
