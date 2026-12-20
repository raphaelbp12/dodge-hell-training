import { expect, test, type Page } from "@playwright/test";
import { derivePlayerStats, PALADIN_STATS } from "../src/game/config/stats.ts";
import {
  finishCountdown,
  idleReplayFile,
  inspect,
  installControlledClock,
  openChallenge,
  openReplays,
  savedAttempts,
  seededUrl,
  startRun,
  stepUntil,
  WORM_RULES_VERSION,
} from "./helpers.ts";

// A first visit: none of the stored options the config gives every other spec.
test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => installControlledClock(page));

const optionsDialog = (page: Page) => page.getByRole("dialog", { name: "Options", exact: true });
const close = (page: Page) => optionsDialog(page).getByRole("button", { name: "Close", exact: true }).click();
const tab = (page: Page, name: string) => optionsDialog(page).getByRole("tab", { name, exact: true }).click();
const startupBox = (page: Page) =>
  optionsDialog(page).getByRole("checkbox", { name: "Do not open this dialog on startup" });

/** Turns the countdown off in the dialog that opened by itself, and keeps it from opening again. */
async function turnCountdownOff(page: Page) {
  await optionsDialog(page).getByRole("checkbox", { name: "Start countdown" }).uncheck();
  await startupBox(page).check();
  await close(page);
}

/** The fight is running within 2 s of clock, so no 3 s countdown ran. The caller has paused the clock. */
async function expectActiveAtOnce(page: Page) {
  const status = page.getByLabel("Session status");
  // Frames of 100 ms; the scene boots in a few of them.
  expect(await stepUntil(page, () => status.textContent(), (text) => text === "Active", 20, 100)).toBe("Active");
}

const pauseClock = async (page: Page) => page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));

/** Holds D on the paused clock and expects the distance that `speed` SPD covers in the time simulated. */
async function expectTravel(page: Page, speed: number) {
  const before = await inspect(page);
  await page.keyboard.down("d");
  // Short of the arena edge at any speed.
  await page.clock.runFor(300);
  await page.keyboard.up("d");
  const after = await inspect(page);
  const seconds = after.elapsedSeconds - before.elapsedSeconds;
  expect(seconds).toBeGreaterThan(0.2);
  const { speedTilesPerSecond } = derivePlayerStats({ ...PALADIN_STATS, speed });
  expect((after.player.positionTiles.x - before.player.positionTiles.x) / seconds).toBeCloseTo(speedTilesPerSecond, 5);
}

test("a first visit opens Options; closing it leaves Enter to start the run", async ({ page }) => {
  await page.goto(seededUrl());
  const dialog = optionsDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("tab", { name: "Game" })).toBeFocused();

  await close(page);
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByLabel("Session status")).toHaveText("Starting");
});

test("the startup box keeps the dialog closed after a reload, and every changed option stays", async ({ page }) => {
  await page.goto(seededUrl());
  const dialog = optionsDialog(page);
  await dialog.getByRole("slider", { name: "Player speed" }).fill("60");
  await dialog.getByRole("radio", { name: "Fast" }).check();
  await dialog.getByRole("checkbox", { name: "Start countdown" }).uncheck();
  await tab(page, "Graphics");
  await dialog.getByRole("checkbox", { name: "Particles" }).uncheck();
  await tab(page, "Sounds");
  await dialog.getByRole("slider", { name: "Volume" }).fill("30");
  await dialog.getByRole("checkbox", { name: "Mute" }).check();
  await tab(page, "Keys");
  await dialog.getByRole("button", { name: "Move right: D" }).click();
  await page.keyboard.press("t");
  await startupBox(page).check();
  await close(page);

  await page.reload();
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.keyboard.press("k");
  await expect(startupBox(page)).toBeChecked();
  await expect(dialog.getByRole("slider", { name: "Player speed" })).toHaveValue("60");
  await expect(dialog.getByRole("radio", { name: "Fast" })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "Start countdown" })).not.toBeChecked();
  await tab(page, "Graphics");
  await expect(dialog.getByRole("checkbox", { name: "Particles" })).not.toBeChecked();
  await tab(page, "Sounds");
  await expect(dialog.getByRole("slider", { name: "Volume" })).toHaveValue("30");
  await expect(dialog.getByRole("checkbox", { name: "Mute" })).toBeChecked();
  await tab(page, "Keys");
  await expect(dialog.getByRole("button", { name: "Move right: T" })).toBeVisible();
});

/** Sets 60 SPD in the dialog that opened by itself, and keeps it from opening again. */
async function setSixtySpeed(page: Page) {
  await optionsDialog(page).getByRole("slider", { name: "Player speed" }).fill("60");
  await startupBox(page).check();
  await close(page);
}

test("60 SPD moves the Training player and marks its record", async ({ page }) => {
  // A whole fight stepped to its end, slow on a CPU-starved runner (SAFE-39).
  test.setTimeout(90_000);
  await page.goto(seededUrl());
  await setSixtySpeed(page);

  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await expectTravel(page, 60);
  // The player left to idle dies on its own; frames of 250 ms, the fight's death needs under 50.
  const ended = await stepUntil(page, () => inspect(page), (view) => view.result !== null, 250);
  expect(ended.result).not.toBeNull();
  await expect.poll(async () => (await savedAttempts(page))?.records[0]?.rulesVersion).toBe(
    `${WORM_RULES_VERSION}-spd60`,
  );
});

test("with 60 SPD set, Challenge still moves at the Paladin's own speed", async ({ page }) => {
  await openChallenge(page);
  await setSixtySpeed(page);
  await startRun(page, "Easy");
  await finishCountdown(page, false);
  await expectTravel(page, PALADIN_STATS.speed);
});

test("with the countdown off, a Training fight begins at once", async ({ page }) => {
  await page.goto(seededUrl());
  await turnCountdownOff(page);
  await pauseClock(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expectActiveAtOnce(page);
});

test("with the countdown off, a Challenge fight begins at once", async ({ page }) => {
  await openChallenge(page);
  await turnCountdownOff(page);
  await pauseClock(page);
  await startRun(page, "Easy");
  await expectActiveAtOnce(page);
});

test("with the countdown off, a replay begins at once", async ({ page }) => {
  await page.goto(seededUrl());
  await turnCountdownOff(page);
  await openReplays(page);
  await page.getByLabel("Load replay file").setInputFiles({
    name: "run.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(idleReplayFile())),
  });
  await pauseClock(page);
  await page.getByRole("button", { name: "Watch loaded replay" }).click();
  await expectActiveAtOnce(page);
});

test("muting from a replay's Options button leaves the replay paused until Play", async ({ page }) => {
  await page.goto(seededUrl());
  await startupBox(page).check();
  await close(page);
  await openReplays(page);
  await page.getByLabel("Load replay file").setInputFiles({
    name: "run.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(idleReplayFile())),
  });
  await page.getByRole("button", { name: "Watch loaded replay" }).click();
  await finishCountdown(page, false);

  await page.getByRole("button", { name: "Options", exact: true }).click();
  await tab(page, "Sounds");
  await optionsDialog(page).getByRole("checkbox", { name: "Mute" }).check();
  await close(page);
  await expect(page.getByLabel("Session status")).toHaveText("Paused");
  const paused = await inspect(page);
  expect(paused.audio.muted).toBe(true);
  await page.clock.runFor(1_000);
  expect((await inspect(page)).elapsedSeconds).toBe(paused.elapsedSeconds);

  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.clock.runFor(500);
  expect((await inspect(page)).elapsedSeconds).toBeGreaterThan(paused.elapsedSeconds);
});

test("at 390x844 every tab is reachable, the panel scrolls and the footer shows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(seededUrl());
  const dialog = optionsDialog(page);
  const panel = dialog.getByRole("tabpanel");
  for (const name of ["Game", "Graphics", "Sounds", "Keys"]) {
    await tab(page, name);
    await expect(dialog.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(dialog.getByRole("tab", { name, exact: true })).toBeInViewport({ ratio: 1 });
    await expect(panel).toBeVisible();
    await expect(startupBox(page)).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("button", { name: "Close", exact: true })).toBeInViewport({ ratio: 1 });
  }
  // The key list is the longest panel: its last line is reached by scrolling it.
  const last = dialog.getByText("The Help page explains every status effect.");
  expect(await panel.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(last).not.toBeInViewport();
  await panel.hover();
  await page.mouse.wheel(0, 5000);
  await expect(last).toBeInViewport();
});
