import { expect, test } from "@playwright/test";
import { readCanvasPixels } from "./canvas-pixels.ts";
import {
  installControlledClock,
  WORM_RULES_VERSION,
  REPOSITORY_URL,
  NORTH_SEED,
  seededUrl,
  inspect,
  finishCountdown,
  stepUntil,
  renderedPixels,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

// 650 px is the itch.io window-sized overlay on a 1366 x 768 laptop (docs/itch-io/page.md).
const ITCH_OVERLAY_HEIGHT = 650;
const START_RUN_MAX_BOTTOM = 450;
const NAVBAR_MAX_HEIGHT = 64;

test("the Challenge landing fits the itch.io overlay and the navbar stays one row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: ITCH_OVERLAY_HEIGHT });
  await page.goto(`./?seed=${NORTH_SEED}`);
  const bottomOf = async (locator: ReturnType<typeof page.locator>) => {
    await expect(locator).toBeVisible();
    const box = (await locator.boundingBox())!;
    return box.y + box.height;
  };
  expect(await bottomOf(page.getByRole("button", { name: "Start run", exact: true }))).toBeLessThanOrEqual(START_RUN_MAX_BOTTOM);
  expect(await bottomOf(page.locator("[data-phase-preview]"))).toBeLessThanOrEqual(ITCH_OVERLAY_HEIGHT);
  expect(
    await bottomOf(page.getByText("Found a bug or have a suggestion? Tell us on Discord.")),
  ).toBeLessThanOrEqual(ITCH_OVERLAY_HEIGHT);
  await page.setViewportSize({ width: 1024, height: 700 });
  // The header sits inside <main>, so it has no banner role; select the element.
  const banner = (await page.locator("header").first().boundingBox())!;
  expect(banner.height).toBeLessThanOrEqual(NAVBAR_MAX_HEIGHT);
});

test("the Home encounter list defaults to the Killer Bee Queen, is keyboard operable, and ?encounter= selects a known id", async ({
  page,
}) => {
  await page.goto(`./?seed=${NORTH_SEED}&encounter=killer-bee-queen`);
  const queenRadio = page.getByRole("radio", { name: "Killer Bee Queen" });
  const wormRadio = page.getByRole("radio", { name: "Crystal Worm" });
  await expect(queenRadio).toBeChecked();
  await expect(wormRadio).not.toBeChecked();
  await wormRadio.focus();
  await page.keyboard.press("Space");
  await expect(wormRadio).toBeChecked();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  expect((await inspect(page)).rulesVersion).toBe(WORM_RULES_VERSION);

  await page.goto(seededUrl());
  await expect(wormRadio).toBeChecked();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  expect((await inspect(page)).rulesVersion).toBe(WORM_RULES_VERSION);
});

for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  test(`renders readable nonblank arena at ${viewport.width}px without layout overlap`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000); // many stepped inspect()/pixel round trips (SAFE-39)
    await page.setViewportSize(viewport);
    await page.goto(seededUrl());
    await expect(
      page.getByRole("button", { name: "Start", exact: true }),
    ).toBeFocused();
    await expect(
      page.getByRole("heading", { name: "Changelog" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Enemy reference" }),
    ).toHaveAttribute(
      "href",
      "https://www.realmeye.com/wiki/crystal-worm-child",
    );
    // Footer identifies the source and the deployed build.
    await expect(
      page.getByRole("link", { name: "Source code" }),
    ).toHaveAttribute("href", REPOSITORY_URL);
    // The footer is nested inside <main>, so per the HTML/ARIA spec it has no
    // implicit landmark role here; scope by the element itself instead.
    const commitLink = page
      .locator("footer")
      .getByRole("link", { name: /^[0-9a-f]{7}$/ });
    await expect(commitLink).toHaveCount(1);
    const commitHref = await commitLink.getAttribute("href");
    const commitText = (await commitLink.textContent())!.trim();
    expect(commitHref).toMatch(
      new RegExp(`^${REPOSITORY_URL}/commit/[0-9a-f]{7,40}$`),
    );
    // The link target starts with the short form that is displayed.
    expect(commitHref!.split("/commit/")[1]).toContain(commitText);
    await expect(page.getByText(/Deployed build/)).toBeVisible();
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
      path: testInfo.outputPath(`home-${viewport.width}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Enter");
    await expect
      // Waits for the scene to boot, not for game time; a starved runner needs more than 5 s.
      .poll(async () => (await inspect(page))?.sessionPhase, { timeout: 30_000 })
      .toBe("countdown");
    const countdownBox = await page
      .getByRole("region", { name: "Encounter", exact: true })
      .boundingBox();
    const camera = await page.evaluate(async () => {
      const path = new URL("src/game/config/encounter.ts", document.baseURI)
        .href;
      return (await import(/* @vite-ignore */ path)).ENCOUNTER_CONFIG.camera;
    });
    // minZoom (0.05) is off the zoomStep grid and shrinks the player to ~1px,
    // so exercise a grid-aligned zoom-out where the player stays visible.
    expect(camera.minZoom).toBeLessThan(0.5);
    // Freeze the fake clock so the fight cannot end (and the zoom keys stop
    // being accepted) while the zoom sequence runs; time advances only by the
    // stepped frames below, never by machine speed.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const stepFrameMilliseconds = 50;
    for (const target of [
      0.5,
      camera.defaultZoom,
      camera.maxZoom,
      camera.defaultZoom,
    ]) {
      const current = (await inspect(page)).zoom;
      for (
        let step = 0;
        step < Math.round(Math.abs(target - current) / camera.zoomStep);
        step++
      ) {
        await page.keyboard.press(target < current ? "o" : "p");
      }
      expect(
        await stepUntil(
          page,
          async () => (await inspect(page)).zoom,
          (zoom) => zoom === target,
          40, // zoom applies on the next frame; 20 is generous at 50 ms
          stepFrameMilliseconds,
        ),
      ).toBe(target);
      expect(
        (
          await stepUntil(
            page,
            async () => (await renderedPixels(page)).player,
            (player) => player > 10,
            40,
            stepFrameMilliseconds,
          )
        ),
      ).toBeGreaterThan(10);
      expect(
        await stepUntil(
          page,
          async () => (await renderedPixels(page)).healthBar,
          (healthBar) => healthBar > 150,
          40,
          stepFrameMilliseconds,
        ),
      ).toBeGreaterThan(150);
      await page.screenshot({
        path: testInfo.outputPath(`geometry-${viewport.width}-${target}.png`),
        fullPage: true,
      });
    }
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).elapsedSeconds,
        (elapsed) => elapsed > 0,
        100, // the 3 s countdown is the only wait: at most 60 frames of 50 ms
        stepFrameMilliseconds,
      ),
    ).toBeGreaterThan(0);
    expect(
      await page
        .getByRole("region", { name: "Encounter", exact: true })
        .boundingBox(),
    ).toEqual(countdownBox);
    await expect(page.getByLabel("Primary stats")).toContainText("42 VIT");
    await expect(page.getByLabel("Primary stats")).toContainText("41 SPD");
    await expect(page.getByLabel("Primary stats")).toContainText("32 DEF");
    await page.keyboard.press("o");
    await page.keyboard.press("o");
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).shards.length,
        (count) => count > 0,
        100, // first volley is due 2 s after the countdown: about 40 frames of 50 ms
        stepFrameMilliseconds,
      ),
    ).toBeGreaterThan(0);
    const state = await inspect(page);
    const arenaBox = await page
      .getByRole("region", { name: "Encounter", exact: true })
      .boundingBox();
    expect(state.viewport.width).toBe(arenaBox!.width);
    let pixels = await renderedPixels(page);
    if (viewport.width > 600)
      expect(
        await stepUntil(
          page,
          async () => (pixels = await renderedPixels(page)).enemy,
          (enemy) => enemy > 10,
          40,
          stepFrameMilliseconds,
        ),
      ).toBeGreaterThan(10);
    // Shards draw above bodies and can cover the small player for a frame, so
    // step until a sample shows it instead of asserting on a single frame
    // (SAFE-39: one 390px sample read 0 on CI).
    expect(
      await stepUntil(
        page,
        async () => (pixels = await renderedPixels(page)).player,
        (player) => player > 10,
        40,
        stepFrameMilliseconds,
      ),
    ).toBeGreaterThan(10);
    // Pursuit brings the enemy into a viewport only ~11 tiles tall, and
    // shards cover bodies, so step until one sample shows both.
    const bodiesAndShards = (sample: typeof pixels) =>
      viewport.width > 600 ? Math.min(sample.shards, sample.enemy) : sample.shards;
    expect(
      await stepUntil(
        page,
        async () => bodiesAndShards((pixels = await renderedPixels(page))),
        (visible) => visible > 10,
        200, // the original wait allowed 25 s real time; frames are 50 ms here
        stepFrameMilliseconds,
      ),
    ).toBeGreaterThan(10);
    expect(pixels.ground).toBeGreaterThan(1000);
    if (viewport.width > 600) expect(pixels.enemy).toBeGreaterThan(10);
    const boxes = await page.evaluate(() => {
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
    expect(boxes.overlaps).toBe(false);
    expect(boxes.overflow).toBe(false);
    await page.screenshot({
      path: testInfo.outputPath(`encounter-${viewport.width}.png`),
      fullPage: true,
    });
    await testInfo.attach("encounter", {
      path: testInfo.outputPath(`encounter-${viewport.width}.png`),
      contentType: "image/png",
    });
  });
}

test.describe("live phase preview", () => {
  test.use({ reducedMotion: "no-preference" });

  test("draws on Home, follows the phase, and is gone after Start", async ({
    page,
  }) => {
    await page.goto(`./?seed=${NORTH_SEED}&encounter=killer-bee-queen`);
    const preview = page.locator("[data-phase-preview] canvas");
    await expect(preview).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Start", exact: true }),
    ).toBeFocused();
    await page.getByRole("checkbox", { name: "Phase 3 - Pond Barrage" }).check();
    await expect
      .poll(async () => {
        const { data } = await readCanvasPixels(preview);
        const colours = new Set<number>();
        for (let offset = 0; offset < data.length; offset += 40)
          colours.add(
            (data[offset]! << 16) | (data[offset + 1]! << 8) | data[offset + 2]!,
          );
        return colours.size;
      })
      .toBeGreaterThan(3);
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page.locator("[data-phase-preview]")).toHaveCount(0);
  });

  test("keeps the whole canvas inside its frame after the encounter changes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(seededUrl());
    await expect(page.locator("[data-phase-preview] canvas")).toHaveCount(1);
    await page.getByRole("radio", { name: "Killer Bee Queen" }).check();
    // The canvas is floored to whole pixels, so it may be under one pixel short.
    await expect
      .poll(() =>
        page.locator("[data-phase-preview]").evaluate((host) => {
          const canvas = host.querySelector("canvas");
          if (!canvas) return Number.NaN;
          return Math.floor(
            host.getBoundingClientRect().height - canvas.getBoundingClientRect().height,
          );
        }),
      )
      .toBe(0);
  });
});
