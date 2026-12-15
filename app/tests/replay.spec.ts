import { expect, test } from "@playwright/test";
import {
  idleReplayFile,
  installControlledClock,
  WORM_RULES_VERSION,
  finishCountdown,
  inspect,
  openReplays,
  savedAttempts,
  stepUntil,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

// An idle Paladin under NORTH_SEED dies on its own (about step 166), so the file needs no moves.
// durationSteps 900 leaves margin: the replay ends at the death, not at the file's length.
const load = async (page: import("@playwright/test").Page, rulesVersion: string) => {
  await openReplays(page);
  await page.getByLabel("Load replay file").setInputFiles({
    name: "run.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(idleReplayFile({ rulesVersion }))),
  });
  await page.getByRole("button", { name: "Watch loaded replay" }).click();
};

test("a loaded replay shows health bars, ends on its own and saves nothing", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("./");
  await load(page, WORM_RULES_VERSION);
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toHaveCount(0);
  await expect(page.getByRole("meter", { name: "Health" })).toBeVisible();
  await expect(page.getByRole("status", { name: "Rules version notice" })).toHaveCount(0);
  // Step the fake clock a frame at a time instead of sleeping.
  await finishCountdown(page, false);
  expect(
    await stepUntil(
      page,
      async () => (await inspect(page)).sessionPhase,
      (phase) => phase === "ended",
      250, // the seeded idle death needs about 12 frames of 250 ms
    ),
  ).toBe("ended");
  await page.clock.resume();
  await expect(page.getByRole("heading", { name: "Replay ended" })).toBeVisible();
  expect(await savedAttempts(page)).toBeNull();
  // Started from the Replays screen, Stop returns there.
  await page.getByRole("button", { name: "Stop", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Replays", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Training", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();
});

test("a replay from another rules version shows the banner and still plays", async ({
  page,
}) => {
  await load(page, "an-older-rules-version");
  const banner = page.getByRole("status", { name: "Rules version notice" });
  await expect(banner).toContainText("an-older-rules-version");
  await expect(banner).toContainText(WORM_RULES_VERSION);
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
});
