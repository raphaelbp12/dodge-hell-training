import { expect, test, type Page } from "@playwright/test";
import { installControlledClock } from "./helpers.ts";

/** Horizontal distance from the arrow's centre to a tab's centre, in px. */
async function arrowOffset(page: Page, tab: string) {
  const arrow = (await page.locator("[data-tour-arrow]").boundingBox())!;
  const button = (await page.locator(`[data-page="${tab}"]`).boundingBox())!;
  return Math.abs(arrow.x + arrow.width / 2 - (button.x + button.width / 2));
}

test("the game opens on Training and the tour points at each tab and opens it", async ({ page }) => {
  await installControlledClock(page);
  // Paused before the load, so only runFor moves the rotation.
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.goto("./");
  const tab = (name: string) => page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name, exact: true });
  await expect(tab("Training")).toHaveAttribute("aria-current", "page");
  const bar = page.locator("[data-page-tour]");
  await expect(bar.getByRole("button")).toHaveText("Try to beat yourself in the Challenges.");
  await expect.poll(() => arrowOffset(page, "challenge")).toBeLessThanOrEqual(1);

  await page.clock.runFor(5_000);
  await expect(bar.getByRole("button")).toHaveText("Watch your best runs and share them with friends.");
  await expect.poll(() => arrowOffset(page, "replays")).toBeLessThanOrEqual(1);

  await bar.getByRole("button").click();
  await expect(tab("Replays")).toHaveAttribute("aria-current", "page");
});
