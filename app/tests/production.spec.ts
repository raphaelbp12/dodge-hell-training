import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import type { AttemptRecord } from "../src/storage/attempts.ts";
import {
  installControlledClock,
  WORM_RULES_VERSION,
  seededUrl,
  finishCountdown,
  stepUntil,
  savedAttempts,
  renderedPixels,
} from "./helpers.ts";
import type { Matching } from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

for (const width of [1440, 390]) {
  test(`production assets and repeated practice work at ${width}px under the Pages project path`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(160_000);
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    const errors: string[] = [];
    const requests: { url: string; method: string; type: string }[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) =>
      requests.push({
        url: request.url(),
        method: request.method(),
        type: request.resourceType(),
      }),
    );
    const response = await page.goto(seededUrl());
    expect(response?.ok()).toBe(true);
    expect(new URL(page.url()).pathname).toBe("/dodge-hell-training/");
    await expect(
      page.getByRole("heading", { name: "Changelog" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    expect(
      await page
        .locator("h1, h2, button, a")
        .evaluateAll((elements) =>
          elements.some((element) => element.scrollWidth > element.clientWidth),
        ),
    ).toBe(false);
    await page.screenshot({
      path: testInfo.outputPath(`release-home-${width}.png`),
      fullPage: true,
    });
    for (const closeBy of ["Escape", "button"] as const) {
      const opener = page.getByRole("button", {
        name: "Options",
        exact: true,
      });
      await opener.click();
      const dialog = page.getByRole("dialog", {
        name: "Options",
        exact: true,
      });
      await expect(dialog).toBeVisible();
      const close = dialog.getByRole("button", { name: "Close", exact: true });
      await expect(dialog.getByRole("tab", { name: "Graphics", exact: true })).toBeFocused();
      await dialog.getByRole("tab", { name: "Sounds", exact: true }).click();
      const mute = dialog.getByRole("checkbox", { name: "Mute", exact: true });
      await mute.check();
      await expect(mute).toBeChecked();
      await mute.uncheck();
      await dialog.getByRole("tab", { name: "Keys", exact: true }).click();
      // The native modal keeps focus out of the page behind it.
      for (const key of ["Tab", "Tab", "Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        expect(
          await dialog.evaluate(
            (element) => element.contains(document.activeElement) || document.activeElement === document.body,
          ),
        ).toBe(true);
      }
      expect(
        await dialog.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return (
            box.left >= 0 &&
            box.right <= innerWidth &&
            box.top >= 0 &&
            box.bottom <= innerHeight &&
            ![...element.querySelectorAll("h2, dt, dd, button")].some(
              (child) => child.scrollWidth > child.clientWidth,
            )
          );
        }),
      ).toBe(true);
      await page.screenshot({
        path: testInfo.outputPath(`release-controls-${width}.png`),
        fullPage: true,
      });
      if (closeBy === "Escape") await page.keyboard.press("Escape");
      else await close.click();
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
      await expect(page.locator("canvas")).toHaveCount(0);
    }
    const assets = await page
      .locator('script[src], link[rel="stylesheet"]')
      .evaluateAll((elements) =>
        elements.map((element) =>
          element instanceof HTMLScriptElement
            ? element.src
            : (element as HTMLLinkElement).href,
        ),
      );
    expect(assets.length).toBeGreaterThanOrEqual(2);
    for (const asset of assets) {
      expect(new URL(asset).pathname).toMatch(
        /^\/dodge-hell-training\/assets\//,
      );
      const resource = await page.request.get(asset);
      expect(resource.ok()).toBe(true);
      expect(resource.headers()["content-type"]).toMatch(/javascript|css/);
    }
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page.getByLabel("Session status")).toHaveText("Starting");
    await expect(page.getByLabel("Survival time")).toHaveText("0.0 s");
    await finishCountdown(page, false);
    const beforeControls = await renderedPixels(page);
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await expect(page.getByLabel("Session status")).toHaveText("Paused");
    const frozenTime = await page.getByLabel("Survival time").textContent();
    for (const key of ["w", "r", "o", "p"]) await page.keyboard.press(key);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByLabel("Paused overlay")).toBeVisible();
    await expect(page.getByLabel("Survival time")).toHaveText(frozenTime!);
    expect((await renderedPixels(page)).player).toBe(beforeControls.player);
    await page.screenshot({
      path: testInfo.outputPath(`release-paused-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    await expect(page.getByLabel("Session status")).toHaveText("Active");
    if (width === 1440) {
      await page.keyboard.press("o");
      await page.keyboard.press("o");
      expect(
        await stepUntil(
          page,
          async () => (await renderedPixels(page)).enemy,
          (enemy) => enemy > 10,
          20, // measured: 1 frame
        ),
      ).toBeGreaterThan(10);
      for (const [key, axis, direction] of [
        ["w", "enemyY", 1],
        ["d", "enemyX", -1],
        ["a", "enemyX", 1],
        ["s", "enemyY", -1],
      ] as const) {
        const before = await renderedPixels(page);
        expect(before.enemy).toBeGreaterThan(10);
        await page.keyboard.down(key);
        try {
          expect(
            await stepUntil(
              page,
              async () => {
                const position = (await renderedPixels(page))[axis];
                return position === null
                  ? 0
                  : (position - before[axis]!) * direction;
              },
              (moved) => moved > 8,
              20, // measured: 1 frame
            ),
          ).toBeGreaterThan(8);
        } finally {
          await page.keyboard.up(key);
        }
      }
      const beforeZoom = await renderedPixels(page);
      await page.keyboard.press("p");
      expect(
        await stepUntil(
          page,
          async () => (await renderedPixels(page)).player,
          (player) => player > beforeZoom.player,
          20, // measured: 1 frame
        ),
      ).toBeGreaterThan(beforeZoom.player);
      const zoomed = await renderedPixels(page);
      await page.keyboard.press("o");
      expect(
        await stepUntil(
          page,
          async () => (await renderedPixels(page)).player,
          (player) => player < zoomed.player,
          20, // measured: 1 frame
        ),
      ).toBeLessThan(zoomed.player);
    } else {
      await page.keyboard.press("o");
      await page.keyboard.press("o");
    }
    await page.keyboard.press("Escape");
    await expect(page.getByLabel("Session status")).toHaveText("Paused");
    const pausedTime = await page.getByLabel("Survival time").textContent();
    await page.clock.runFor(200);
    await expect(page.getByLabel("Survival time")).toHaveText(pausedTime!);
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    await expect(page.getByLabel("Session status")).toHaveText("Active");
    await page.keyboard.press("r");
    await expect(page.getByLabel("Survival time")).toHaveText("0.0 s");
    await expect(page.getByRole("meter", { name: "Health" })).toHaveAttribute(
      "value",
      "775",
    );
    // The same 0.2 s into a fresh run as the restored session is read at.
    const restartedPixels = await stepUntil(
      page,
      () => renderedPixels(page),
      (snapshot) => snapshot.survivalSeconds >= 0.2,
      5,
      50,
    );
    expect(
      await stepUntil(
        page,
        async () => {
          const snapshot = await renderedPixels(page);
          return (
            snapshot.survivalSeconds >= 1 &&
            snapshot.survivalSeconds < 2 &&
            snapshot.shards === 0
          );
        },
        (quietSecond) => quietSecond,
        25, // measured: 5 frames
      ),
    ).toBe(true);
    expect(
      await stepUntil(
        page,
        async () => (await renderedPixels(page)).shards,
        (shards) => shards > 5,
        20, // measured: 4 frames
      ),
    ).toBeGreaterThan(5);
    const pixels = await renderedPixels(page);
    // Read before the first volley, which covers the whole player. The time counter's digits alone count about 15.
    expect(restartedPixels.player).toBeGreaterThan(30); // measured: 55
    expect(pixels.healthBar).toBeGreaterThan(150);
    expect(pixels.ground).toBeGreaterThan(1000);
    const layout = await page.evaluate(() => {
      const hud = document
        .querySelector('[aria-label="Session HUD"]')!
        .getBoundingClientRect();
      const arena = document
        .querySelector('[aria-label="Encounter"]')!
        .getBoundingClientRect();
      return {
        overlaps:
          hud.left < arena.right &&
          arena.left < hud.right &&
          hud.top < arena.bottom &&
          arena.top < hud.bottom,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(layout.overlaps).toBe(false);
    expect(layout.overflow).toBe(false);
    await page.screenshot({
      path: testInfo.outputPath(`release-encounter-${width}.png`),
      fullPage: true,
    });
    expect(
      await stepUntil(
        page,
        async () =>
          Number(
            await page
              .getByRole("meter", { name: "Health" })
              .getAttribute("value"),
          ),
        (health) => health < 775,
        25, // measured: 5 frames
      ),
    ).toBeLessThan(775);
    await expect
      .poll(async () => (await renderedPixels(page)).missingHealth)
      .toBeGreaterThan(5);
    await expect
      .poll(async () => (await renderedPixels(page)).hitText, {
        intervals: [50],
      })
      .toBeGreaterThan(5);
    await page.screenshot({
      path: testInfo.outputPath(`release-feedback-${width}.png`),
      fullPage: true,
    });
    const results = page.getByRole("region", { name: "Attempt complete" });
    const completed = [];
    for (let attempt = 1; attempt <= 2; attempt++) {
      expect(
        // measured: 34-48 frames
        await stepUntil(page, () => results.isVisible(), (shown) => shown, 250),
      ).toBe(true);
      await expect(
        results.getByRole("group", { name: "Final hit amounts" }),
      ).toContainText("-128");
      await expect(page.getByRole("meter", { name: "Health" })).toHaveAttribute(
        "value",
        "0",
      );
      // The player's bar is empty; the 240 green pixels left are the worm's own
      // full bar (it has 15,000 HP since plan V35 and is not drained here).
      expect((await renderedPixels(page)).healthBar).toBe(240);
      expect((await renderedPixels(page)).missingHealth).toBeGreaterThan(150);
      const saved = await savedAttempts(page);
      // A literal: this path also runs on the production preview, which serves
      // no source module for sourceExport to read.
      expect(saved.schemaVersion).toBe(1);
      expect(saved.records).toHaveLength(attempt);
      expect(
        new Set(saved.records.map((record: { id: string }) => record.id)).size,
      ).toBe(attempt);
      const record = saved.records[0];
      expect(record).toEqual({
        id: expect.any(String),
        rulesVersion: WORM_RULES_VERSION,
        outcome: "death",
        elapsedSeconds: expect.any(Number),
        hitsTaken: expect.any(Number),
      } satisfies Matching<AttemptRecord>);
      expect(record.elapsedSeconds).toBeGreaterThan(0);
      expect(record.hitsTaken).toBeGreaterThan(0);
      await expect(results.locator("dd").nth(0)).toHaveText(
        `${record.elapsedSeconds.toFixed(2)} s`,
      );
      await expect(results.locator("dd").nth(1)).toHaveText(
        String(record.hitsTaken),
      );
      expect(
        await results.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return (
            box.left >= 0 &&
            box.right <= innerWidth &&
            box.top >= 0 &&
            box.bottom <= innerHeight &&
            ![element, ...element.querySelectorAll("h2, dd, button")].some(
              (child) => child.scrollWidth > child.clientWidth,
            )
          );
        }),
      ).toBe(true);
      completed.push(record);
      if (attempt === 1) {
        await page.screenshot({
          path: testInfo.outputPath(`release-results-${width}.png`),
          fullPage: true,
        });
        await results
          .getByRole("button", { name: "Retry", exact: true })
          .click();
        await expect(results).toHaveCount(0);
        await expect(page.getByLabel("Survival time")).toHaveText("0.0 s");
        for (let retry = 0; retry < 5; retry++) {
          await page.keyboard.press("r");
          await expect(page.getByLabel("Survival time")).toHaveText("0.0 s");
          await expect(
            page.getByRole("meter", { name: "Health" }),
          ).toHaveAttribute("value", "775");
          await expect(page.locator("canvas")).toHaveCount(1);
        }
        expect(await savedAttempts(page)).toEqual(saved);
      }
    }
    const saved = await savedAttempts(page);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.reload();
    expect(await savedAttempts(page)).toEqual(saved);
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await page.getByRole("tab", { name: "Sounds", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "Mute", exact: true })).not.toBeChecked();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(
      page.getByRole("listitem", { name: /completed attempt/i }),
    ).toHaveCount(2);
    await expect(page.getByLabel("Retained personal best")).toHaveText(
      `${Math.max(...completed.map((record) => record.elapsedSeconds)).toFixed(2)} s`,
    );
    await page.screenshot({
      path: testInfo.outputPath(`release-history-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(page.getByLabel("Session status")).toHaveText("Starting");
    await finishCountdown(page, false);
    const restoredPixels = await renderedPixels(page);
    // Compared with the frame just after the restart, not the later one: in
    // the 4.3225-tile arena the worm and the first volley's shards cover the
    // player's pixels within 2 s.
    expect(
      Math.abs(restoredPixels.player - restartedPixels.player),
    ).toBeLessThan(
      restartedPixels.player * 0.1 + 4,
    );
    await page.getByRole("button", { name: "Home", exact: true }).click();
    expect(await savedAttempts(page)).toEqual(saved);
    expect(
      requests.every(
        (request) =>
          request.method === "GET" &&
          !["fetch", "xhr", "websocket"].includes(request.type) &&
          new URL(request.url).origin === new URL(page.url()).origin &&
          new URL(request.url).pathname.startsWith("/dodge-hell-training/"),
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
    await writeFile(
      testInfo.outputPath(`release-verification-${width}.json`),
      JSON.stringify(
        {
          url: page.url(),
          browser: testInfo.project.name,
          width,
          completed,
          pixels,
          requests,
          pageErrors: errors,
        },
        null,
        2,
      ),
    );
  });
}

test("production assets serve the tagger under the Pages project path", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const tagger = page.getByRole("heading", { name: / tagger$/, level: 1 });
  const response = await page.goto("./?tagger=1");
  expect(response?.ok()).toBe(true);
  expect(new URL(page.url()).pathname).toBe("/dodge-hell-training/");
  await expect(tagger).toBeVisible();
  await page.goto("./");
  // The footer link opens a new tab, so it cannot replace the game inside the itch.io iframe.
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("link", { name: "Video tagger", exact: true }).click(),
  ]);
  popup.on("pageerror", (error) => errors.push(error.message));
  await expect(
    popup.getByRole("heading", { name: / tagger$/, level: 1 }),
  ).toBeVisible();
  expect(new URL(popup.url()).pathname).toBe("/dodge-hell-training/");
  expect(errors).toEqual([]);
});
