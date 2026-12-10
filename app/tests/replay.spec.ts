import { expect, test } from "@playwright/test";
import {
  installControlledClock,
  NORTH_SEED,
  WORM_RULES_VERSION,
  finishCountdown,
  inspect,
  savedAttempts,
  stepUntil,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

// An idle Paladin under this seed dies on its own, so the file needs no moves.
const replayFile = (rulesVersion: string) =>
  JSON.stringify({
    formatVersion: 1,
    rulesVersion,
    encounterId: "crystal-worm",
    seed: NORTH_SEED,
    fixedStepSeconds: 1 / 60,
    durationSteps: 1,
    hitsTaken: 0,
    inputs: [
      { step: 0, input: { north: false, south: false, east: false, west: false } },
    ],
  });

const load = (page: import("@playwright/test").Page, rulesVersion: string) =>
  page.getByLabel("Load replay").setInputFiles({
    name: "run.json",
    mimeType: "application/json",
    buffer: Buffer.from(replayFile(rulesVersion)),
  });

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
      250, // the seeded idle death takes 34-48 frames in session.spec.ts
    ),
  ).toBe("ended");
  await page.clock.resume();
  await expect(page.getByRole("heading", { name: "Replay ended" })).toBeVisible();
  expect(await savedAttempts(page)).toBeNull();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();
});

test("a replay from another rules version shows the banner and still plays", async ({
  page,
}) => {
  await page.goto("./");
  await load(page, "an-older-rules-version");
  const banner = page.getByRole("status", { name: "Rules version notice" });
  await expect(banner).toContainText("an-older-rules-version");
  await expect(banner).toContainText(WORM_RULES_VERSION);
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
});
