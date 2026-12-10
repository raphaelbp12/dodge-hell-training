import { expect, test } from "@playwright/test";
import { inspect, launch, sourceCall } from "./helpers.ts";

// Plan V48 phase 145: the elapsed-time label over the player.

test("the time counter shows the formatter's label for the session's elapsed time", async ({
  page,
}) => {
  await launch(page);
  await expect
    .poll(async () => (await inspect(page)).timeCounter.text)
    .not.toBe("0.0s");
  // One inspection carries both the label and the clock it was drawn from.
  const view = await inspect(page);
  const label = view.timeCounter.text;
  const expected = await sourceCall(
    page,
    "src/game/phaser/time-counter.ts",
    "formatTimeCounter",
    view.elapsedSeconds,
  );
  expect(label).toBe(expected);
});

test("the time counter stays upright under a rotated camera", async ({ page }) => {
  await launch(page);
  await page
    .getByRole("region", { name: "Encounter", exact: true })
    .evaluate((element) => (element as HTMLElement).focus());
  await page.keyboard.down("e");
  await expect
    .poll(async () => (await inspect(page)).cameraRotationRadians)
    .toBeGreaterThan(0.6);
  await page.keyboard.up("e");
  const view = await inspect(page);
  // The inspected angle is the rotation state; the Phaser camera turns by its negation,
  // and the text counter-rotates that, so its rotation equals the state angle.
  expect(view.timeCounter.rotation - view.cameraRotationRadians).toBeCloseTo(0, 10);
});
