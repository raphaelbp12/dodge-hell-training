import { expect, test } from "@playwright/test";

// A first visit, so the Options dialog opens over the frame at startup.
test.use({ storageState: { cookies: [], origins: [] } });

// itch.io embeds the game in an iframe with scrolling="no", and its fullscreen
// button only enlarges that frame (docs/itch-io/page.md, issue #162). The page
// itself must provide the scroll, or the Home footer is unreachable.
test("the Home footer scrolls into view inside a scrolling=no frame", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.setContent(
    `<body style="margin:0"><iframe src="${baseURL}" scrolling="no" style="border:0;width:1280px;height:720px"></iframe></body>`,
  );
  const sourceLink = page
    .frameLocator("iframe")
    .getByRole("link", { name: "Source code" });
  const dialog = page.frameLocator("iframe").getByRole("dialog", { name: "Options" });
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(sourceLink).toBeAttached();
  await expect(sourceLink).not.toBeInViewport();
  // The page edge, away from controls that might take the wheel themselves.
  await page.mouse.move(8, 400);
  await page.mouse.wheel(0, 5000);
  await expect(sourceLink).toBeInViewport();
});
