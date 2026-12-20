import { expect, test } from "@playwright/test";
import { installControlledClock, seededUrl } from "./helpers.ts";

// A first visit: none of the stored options the config gives every other spec.
test.use({ storageState: { cookies: [], origins: [] } });

test("a first visit opens Options; closing it leaves Enter to start the run", async ({ page }) => {
  await installControlledClock(page);
  await page.goto(seededUrl());
  const dialog = page.getByRole("dialog", { name: "Options", exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("tab", { name: "Graphics" })).toBeFocused();

  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByLabel("Session status")).toHaveText("Starting");
});
