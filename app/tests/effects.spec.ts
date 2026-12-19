import { expect, test } from "@playwright/test";
import {
  finishCountdown,
  inspect,
  renderedPixels,
  seededUrl,
  stepUntil,
} from "./helpers";

// Browser runs draw with software WebGL, where the screen-sized effect layers
// (backdrop, particles, playfield vignette) are skipped: they halved the frame
// rate on the CI runner. This test forces them on, so they are still drawn in
// a browser once per run, on the paused clock so their cost cannot race it.
test("full effects draw through a whole attempt without errors and keep bodies readable", async ({
  page,
}) => {
  // Round trips of inspect() and pixel reads with every layer drawn in software.
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(seededUrl("./?effects=full"));
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Encounter", exact: true }),
  ).toHaveAttribute("data-effects", "full");
  await finishCountdown(page, false);
  const frameMilliseconds = 50;
  expect(
    await stepUntil(
      page,
      async () => (await inspect(page)).shards.length,
      (count) => count > 0,
      200, // the first volley is due 2 s after the countdown: about 40 frames
      frameMilliseconds,
    ),
  ).toBeGreaterThan(0);
  // Shots draw above bodies and can cover the small player for a frame, as in home.spec.ts.
  const pixels = await stepUntil(page, () => renderedPixels(page), ({ player }) => player > 10, 40, frameMilliseconds);
  expect(pixels.player).toBeGreaterThan(10);
  expect(pixels.enemy).toBeGreaterThan(10);
  expect(pixels.healthBar).toBeGreaterThan(150);
  // The idle player is hit and dies about 2.8 s in, so hit, graze, death and
  // end-of-attempt effects all run before this returns: about 60 frames.
  const phase: string = await stepUntil(
    page,
    async () => (await inspect(page)).sessionPhase,
    (value) => value === "ended",
    300,
    frameMilliseconds,
  );
  expect(phase).toBe("ended");
  expect(errors).toEqual([]);
});
