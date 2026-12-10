import { expect, test, type Page } from "@playwright/test";
import { readCanvasPixels } from "./canvas-pixels.ts";
import type { Vector2 } from "../src/game/models.ts";
import {
  installControlledClock,
  WORM_RULES_VERSION,
  seededUrl,
  centreDistance,
  inspect,
  finishCountdown,
  waitAnimationFrames,
  launch,
  savedAttempts,
  sourceExport,
  renderedPixels,
  stepUntil,
} from "./helpers.ts";

/**
 * Measures the speed of an already-held movement key on the paused fake
 * clock. Two snapshots a fixed 200 ms of browser time apart cannot be
 * stretched by a slow runner into the 4.3225-tile arena wall (x of about
 * 3.68). The resize test's real-time polls had no such bound and read 6.859
 * instead of 7.061 t/s on CI.
 */
async function heldSpeed(page: Page) {
  // A few frames let Phaser apply the keydown before the first snapshot.
  await page.clock.runFor(50);
  const before = await inspect(page);
  await page.clock.runFor(200);
  const moved = await inspect(page);
  expect(moved.player.positionTiles.x).toBeLessThan(3.5);
  return {
    moved,
    tilesPerSecond:
      (moved.player.positionTiles.x - before.player.positionTiles.x) /
      (moved.elapsedSeconds - before.elapsedSeconds),
  };
}

test.beforeEach(async ({ page }) => installControlledClock(page));

test("selected values are the scored defaults without opening Debug", async ({
  page,
}) => {
  await launch(page);
  const state = await inspect(page);
  expect(state.rulesVersion).toBe(WORM_RULES_VERSION);
  expect(state.debugSettings).toMatchObject({
    headWidth: 1.25,
    headHeight: 1.25,
    emitterCount: 6,
    emitterRadiusTiles: 0.35,
    initialPhaseDegrees: 0,
    rotationDegreesPerSecond: 45,
    shotsPerEmitter: 11,
    shotIntervalSeconds: 0.19,
    cooldownSeconds: 3,
    initialCooldownSeconds: 2,
    projectileDamageHp: 160,
    projectileSpeedTilesPerSecond: 8,
    reversalSeconds: 1.5,
    lifetimeSeconds: 3,
    projectileWidth: 1.45,
    projectileHeight: 0.65,
    godMode: false,
    chaseArenaCenter: false,
    matchPlayerToHead: true,
  });
  await page.getByRole("button", { name: "Debug", exact: true }).click();
  await page.getByRole("button", { name: "Load selected values" }).click();
  expect((await inspect(page)).rulesVersion).toBe(WORM_RULES_VERSION);
  await expect(page.getByText("Debug attempt / not saved")).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test(`live enemy debug sliders, god mode and safe Retry work at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.goto(seededUrl());
    await page.getByRole("button", { name: "Debug", exact: true }).click();
    await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
    await page.getByRole("checkbox", { name: "Chase arena center" }).check();
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await finishCountdown(page);
    await expect
      .poll(async () => (await inspect(page))?.elapsedSeconds ?? 0)
      .toBeGreaterThan(0);
    // Starting closes the home-screen Debug aside (V7); reopen it to tune live.
    await page.getByRole("button", { name: "Debug", exact: true }).click();
    const setRange = async (label: string, value: number) => {
      await page
        .getByRole("slider", { name: label, exact: true })
        .evaluate((element, value) => {
          const input = element as HTMLInputElement;
          Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
          )!.set!.call(input, String(value));
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }, value);
    };
    const sliders = page.getByRole("slider");
    // Tracks DEBUG_PARAMETERS: 17 tuning sliders after Spawn X/Y retired
    // (G05), plus two player-size sliders (G08) and the Spawn ring slider;
    // plan V34 retired First spawn, Spawn interval and Max concurrent (DC-V34-8).
    await expect(sliders).toHaveCount(20);
    await page.getByRole("button", { name: "Load selected values" }).click();
    await expect
      .poll(async () => (await inspect(page)).debugSettings)
      .toMatchObject({
        headWidth: 1.25,
        headHeight: 1.25,
        emitterCount: 6,
        emitterRadiusTiles: 0.35,
        initialPhaseDegrees: 0,
        rotationDegreesPerSecond: 45,
        shotsPerEmitter: 11,
        shotIntervalSeconds: 0.19,
        cooldownSeconds: 3,
        initialCooldownSeconds: 2,
        projectileDamageHp: 160,
        projectileSpeedTilesPerSecond: 8,
        reversalSeconds: 1.5,
        lifetimeSeconds: 3,
        projectileWidth: 1.45,
        projectileHeight: 0.65,
        godMode: true,
        chaseArenaCenter: true,
        matchPlayerToHead: true,
      });
    await expect(
      page.getByRole("checkbox", { name: "Match player to head" }),
    ).toBeChecked();
    await setRange("Chase speed", 0);
    // Chase arena center is on, so raise the chase speed and wait for the
    // enemy to reach the centred player; its opening bearing is seeded (G14).
    // One enemy, parked a few tiles north of the player: enemies draw before
    // the player, so one sitting on it would be occluded. Spawn X/Y is retired
    // (G05), so the chase does the placing.
    // Reproduce the horizontal separation the retired Spawn X/Y sliders used
    // to set up (G05): park one enemy at the arena centre, then walk the player
    // east. The canvas is only ~8 tiles tall at 1440 and far less at 390, so
    // vertical separation would put a body off-screen. Shards draw above
    // bodies, so shrink and expire them first to leave clean silhouettes.
    await setRange("Emitter count", 1);
    await setRange("Projectile lifetime", 0.1);
    await setRange("Projectile width", 0.1);
    await setRange("Projectile height", 0.1);
    await setRange("Chase speed", 12);
    await expect
      .poll(async () => (await inspect(page)).enemies.length)
      .toBe(1);
    await expect
      .poll(
        async () =>
          centreDistance((await inspect(page)).enemies[0].positionTiles),
        { timeout: 20000 },
      )
      .toBeLessThan(0.5);
    await setRange("Chase speed", 0);
    // Movement keys are only sampled while the arena itself holds focus.
    await page
      .getByRole("region", { name: "Encounter", exact: true })
      .evaluate((element) => (element as HTMLElement).focus());
    await page.keyboard.down("d");
    // Release early: poll latency carries the player about 2.7 tiles further
    // at 7.06 tiles/second, and the 390px canvas is only ~6 tiles half-wide,
    // so overshooting clips the enemy against the left edge.
    await expect
      .poll(async () => (await inspect(page)).player.positionTiles.x, {
        timeout: 10000,
      })
      .toBeGreaterThan(1.5);
    await page.keyboard.up("d");
    const separation = await inspect(page);
    expect(separation.player.positionTiles.x).toBeLessThan(5.2);
    // The player's health bar is hidden under god mode (plan V31 D-31-16) and
    // debug enemies carry no health, so measure the bar with god mode off.
    const godMode = page.getByRole("checkbox", {
      name: "God mode",
      exact: true,
    });
    await godMode.uncheck();
    await expect
      .poll(async () => (await inspect(page)).debugSettings.godMode)
      .toBe(false);
    await waitAnimationFrames(page, 3); // let the bar draw
    const canvas = page.locator("canvas");
    // Each body is measured in a region around where it is drawn: the camera
    // follows the player, so the player sits at the canvas centre and an
    // enemy at its tile offset (SAFE-44, plan V37 D-37-2). A whole-canvas
    // scan would also match the other entity's pixels.
    const tilePixels = (await sourceExport(
      page,
      "src/game/phaser/presentation.ts",
      "pixelsPerTile",
    )) as number;
    // Measure only once nothing moves: two consecutive samples agree on the
    // player and the enemy, so the +-40 px regions cannot clip a moving body.
    let previousPositions = "";
    await expect
      .poll(
        async () => {
          const sample = await inspect(page);
          const positions = JSON.stringify([
            sample.player.positionTiles,
            sample.enemies[0].positionTiles,
          ]);
          const settled = positions === previousPositions;
          previousPositions = positions;
          return settled;
        },
        { intervals: [50] },
      )
      .toBe(true);
    const measured = await inspect(page);
    const canvasScale = await canvas.evaluate(
      (element) => (element as HTMLCanvasElement).width / element.clientWidth,
    );
    const canvasCentre = await canvas.evaluate((element) => ({
      x: (element as HTMLCanvasElement).width / 2,
      y: (element as HTMLCanvasElement).height / 2,
    }));
    const bodyMarginPixels = 40;
    const bodyBounds = async (
      tiles: { x: number; y: number },
      matches: (red: number, green: number, blue: number) => boolean,
      ignore?: { left: number; top: number; right: number; bottom: number },
    ) => {
      const pixelsPerTileOnCanvas = tilePixels * measured.zoom * canvasScale;
      const frame = await readCanvasPixels(canvas, {
        x: Math.round(
          canvasCentre.x +
            (tiles.x - measured.player.positionTiles.x) * pixelsPerTileOnCanvas -
            bodyMarginPixels,
        ),
        y: Math.round(
          canvasCentre.y +
            (tiles.y - measured.player.positionTiles.y) * pixelsPerTileOnCanvas -
            bodyMarginPixels,
        ),
        width: bodyMarginPixels * 2,
        height: bodyMarginPixels * 2,
      });
      const box = { left: Infinity, right: -1, top: Infinity, bottom: -1 };
      for (let offset = 0; offset < frame.data.length; offset += 4) {
        if (
          !matches(
            frame.data[offset]!,
            frame.data[offset + 1]!,
            frame.data[offset + 2]!,
          )
        )
          continue;
        const x = frame.region.x + ((offset / 4) % frame.region.width),
          y = frame.region.y + Math.floor(offset / 4 / frame.region.width);
        if (
          ignore &&
          x >= ignore.left &&
          x <= ignore.right &&
          y >= ignore.top &&
          y <= ignore.bottom
        )
          continue;
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
      }
      return box;
    };
    // The time label (plan V48) is drawn above the player; skip only its own rectangle,
    // mapped from world pixels to canvas pixels, plus a few pixels for a growing string.
    const label = measured.timeCounter.bounds;
    const labelMarginPixels = 4;
    const labelPixels = {
      left:
        canvasCentre.x +
        (label.x - measured.player.positionTiles.x * tilePixels) * measured.zoom * canvasScale -
        labelMarginPixels,
      top:
        canvasCentre.y +
        (label.y - measured.player.positionTiles.y * tilePixels) * measured.zoom * canvasScale -
        labelMarginPixels,
      right:
        canvasCentre.x +
        (label.x + label.width - measured.player.positionTiles.x * tilePixels) *
          measured.zoom *
          canvasScale +
        labelMarginPixels,
      bottom:
        canvasCentre.y +
        (label.y + label.height - measured.player.positionTiles.y * tilePixels) *
          measured.zoom *
          canvasScale +
        labelMarginPixels,
    };
    const bounds = {
      player: await bodyBounds(
        measured.player.positionTiles,
        (red, green, blue) => red > 225 && green > 235 && blue > 225,
        labelPixels,
      ),
      enemy: await bodyBounds(
        measured.enemies[0].positionTiles,
        (red, green, blue) =>
          red > 200 && green > 70 && green < 160 && blue < 150,
      ),
    };
    // The bar is searched only in the player's own columns, in a band below
    // the body: an enemy's bar is the same green and set barTop before
    // (SAFE-44, plan V37 D-37-2).
    const barBandPixels = 16;
    const band = await readCanvasPixels(canvas, {
      x: bounds.player.left,
      y: bounds.player.bottom + 1,
      width: bounds.player.right - bounds.player.left + 1,
      height: barBandPixels,
    });
    let barTop = Number.POSITIVE_INFINITY;
    for (let offset = 0; offset < band.data.length; offset += 4) {
      if (
        band.data[offset] === 85 &&
        band.data[offset + 1] === 214 &&
        band.data[offset + 2] === 160
      )
        barTop = Math.min(
          barTop,
          band.region.y + Math.floor(offset / 4 / band.region.width),
        );
    }
    const matchingBodies = {
      sizes: Object.values(bounds).map((body) => ({
        width: body.right - body.left + 1,
        height: body.bottom - body.top + 1,
      })),
      barGap: barTop - bounds.player.bottom - 1,
    };
    for (const body of matchingBodies.sizes) {
      expect(body.width).toBeGreaterThanOrEqual(39);
      expect(body.width).toBeLessThanOrEqual(41);
      expect(body.height).toBeGreaterThanOrEqual(39);
      expect(body.height).toBeLessThanOrEqual(41);
    }
    expect(matchingBodies.barGap).toBeGreaterThanOrEqual(5);
    expect(matchingBodies.barGap).toBeLessThanOrEqual(7);
    await godMode.check();
    await page.screenshot({
      path: testInfo.outputPath(`selected-values-${width}.png`),
      fullPage: true,
    });
    const before = await inspect(page);
    for (const slider of await sliders.all()) {
      await slider.focus();
      await slider.press("Home");
      const key = await slider.getAttribute("data-debug-parameter");
      expect((await inspect(page)).debugSettings[key!]).toBe(
        Number(await slider.inputValue()),
      );
    }
    // Restore the real projectile settings that the body measurement
    // suppressed, then make the next hit lethal. Spawn X/Y are retired (G05),
    // so the chase brings the enemy back onto the player.
    await page.getByRole("button", { name: "Load selected values" }).click();
    await setRange("Projectile damage", 1000);
    await setRange("Chase speed", 12);
    await expect
      .poll(async () => (await inspect(page)).elapsedSeconds)
      .toBeGreaterThan(before.elapsedSeconds + 1);
    // The chase may still be closing the last fraction of a tile after one
    // second (SAFE-44 repeat run), so wait for it to arrive.
    await expect
      .poll(async () => (await inspect(page)).enemies[0].positionTiles)
      .toEqual({ x: 0, y: 0 } satisfies Vector2);
    const protectedState = await inspect(page);
    expect(protectedState.hitsTaken).toBe(0);
    expect(protectedState.player.healthHp).toBe(775);
    expect(protectedState.audio.requests).toBe(0);
    expect(protectedState.shards.length).toBeGreaterThan(0);
    expect(protectedState.enemies[0].positionTiles).toEqual({
      x: 0,
      y: 0,
    } satisfies Vector2);
    const debugPixels = await renderedPixels(page);
    expect(debugPixels.player).toBeGreaterThan(0);
    expect(debugPixels.shards).toBeGreaterThan(0);
    expect(debugPixels.ground).toBeGreaterThan(1000);
    await page.keyboard.press("r");
    expect((await inspect(page)).attemptId).toBe(before.attemptId);
    await page.screenshot({
      path: testInfo.outputPath(`debug-live-${width}.png`),
      fullPage: true,
    });
    await page
      .getByRole("checkbox", { name: "God mode", exact: true })
      .uncheck();
    await expect(
      page.getByRole("heading", { name: "Attempt complete" }),
    ).toBeVisible();
    expect(await savedAttempts(page)).toBeNull();
    await expect(
      page.getByText("Debug attempt / not saved").last(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Reset defaults" }).click();
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    expect((await inspect(page)).rulesVersion).toBe(WORM_RULES_VERSION);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page
      .getByRole("button", { name: "Close debug", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Debug", exact: true }),
    ).toBeFocused();
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await expect(
      page.getByRole("button", { name: "Resume", exact: true }),
    ).toBeEnabled();
    await page.keyboard.down("w");
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    await page.getByRole("region", { name: "Encounter", exact: true }).click();
    const refocused = await inspect(page);
    // Bounded in simulated frames, not a fixed 300 ms: a CI run advanced only
    // 15 of 18 fixed steps in 300 ms and landed exactly on the 0.25 s margin.
    // Locally this takes 3 steps of 100 ms; 20 is the stepUntil minimum.
    const resumed = await stepUntil(
      page,
      () => inspect(page),
      (state) => state.elapsedSeconds > refocused.elapsedSeconds + 0.25,
      20,
      100,
    );
    expect(resumed.elapsedSeconds).toBeGreaterThan(
      refocused.elapsedSeconds + 0.25,
    );
    expect(resumed.player.positionTiles).toEqual(
      refocused.player.positionTiles,
    );
    await page.keyboard.up("w");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`debug-closed-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Home", exact: true }).click();
    expect(await savedAttempts(page)).toBeNull();
  });
}

test("launches one Phaser canvas and cleans it up across repeated mounts", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto(seededUrl());
  await expect(
    page.getByRole("heading", { name: "Crystal Worm", level: 1 }),
  ).toBeVisible();
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(page.locator("canvas")).toHaveCount(1);
    // Advance the fake clock instead of racing the real 3s countdown, which
    // overran the default 5s expect timeout on the slower CI runner.
    await finishCountdown(page);
    await expect(page.getByLabel("Survival time")).not.toHaveText("0.0 s");
    expect((await inspect(page)).keydownListeners).toBe(1);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.locator("canvas")).toHaveCount(0);
  }
  expect(pageErrors).toEqual([]);
});

test("WASD uses world speed and camera stays centered at the arena edge through zoom", async ({
  page,
}) => {
  // Reaching the far wall takes longer than survival now that enemies arrive
  // over time, and this test is about movement, camera and zoom. God mode
  // isolates those from survival.
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Debug", exact: true }).click();
  await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
  await page.getByRole("button", { name: "Close debug" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await page.keyboard.down("d");
  const { moved, tilesPerSecond } = await heldSpeed(page);
  await page.keyboard.up("d");
  await page.clock.resume();
  expect(tilesPerSecond).toBeCloseTo(7.0613333333, 6);
  expect(moved.camera.x).toBeCloseTo(moved.player.positionTiles.x, 6);
  expect(moved.camera.y).toBeCloseTo(moved.player.positionTiles.y, 6);
  expect(moved.keydownListeners).toBe(1);

  await page.keyboard.down("p");
  await expect.poll(async () => (await inspect(page)).zoom).toBe(1.125);
  await page.keyboard.down("p");
  await page.keyboard.up("p");
  expect((await inspect(page)).zoom).toBe(1.125);
  const camera = (await sourceExport(
    page,
    "src/game/config/encounter.ts",
    "ENCOUNTER_CONFIG",
  )) as { camera: { minZoom: number; maxZoom: number; zoomStep: number } };
  // From 1.125, step up to the last grid value below max, then verify the
  // final press clamps exactly at max and a further press changes nothing.
  const { maxZoom, minZoom, zoomStep } = camera.camera;
  const upToLimit = Math.ceil((maxZoom - 1.125) / zoomStep);
  for (let press = 0; press < upToLimit - 1; press++)
    await page.keyboard.press("p");
  await expect
    .poll(async () => (await inspect(page)).zoom)
    .toBeLessThan(maxZoom);
  await page.keyboard.press("p");
  await expect.poll(async () => (await inspect(page)).zoom).toBe(maxZoom);
  await page.keyboard.press("p");
  expect((await inspect(page)).zoom).toBe(maxZoom);
  const downToLimit = Math.ceil((maxZoom - minZoom) / zoomStep);
  for (let press = 0; press < downToLimit - 1; press++)
    await page.keyboard.press("o");
  await expect
    .poll(async () => (await inspect(page)).zoom)
    .toBeGreaterThan(minZoom);
  await page.keyboard.press("o");
  await expect.poll(async () => (await inspect(page)).zoom).toBe(minZoom);
  await page.keyboard.press("o");
  expect((await inspect(page)).zoom).toBe(minZoom);
  await page.keyboard.down("d");
  // The debug preset matches the player to the 1.25-tile head, so the
  // beveled-octagon's right-hand vertex is (0.625, 0.375) and the circular
  // arena clamps that vertex against the wall.
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeCloseTo(Math.sqrt(4.3225 ** 2 - 0.375 ** 2) - 0.625, 5);
  await page.keyboard.up("d");
  const edge = await inspect(page);
  expect(edge.camera.x).toBeCloseTo(edge.player.positionTiles.x, 6);
  await page.keyboard.down("w");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.y)
    .toBeLessThan(-0.5);
  await page.keyboard.up("w");
  await page.keyboard.down("a");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeLessThan(15);
  await page.keyboard.up("a");
  await page.keyboard.down("s");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.y)
    .toBeGreaterThan(0);
  await page.keyboard.up("s");
});

test("captures only unmodified gameplay keys while focused and removes capture on close", async ({
  page,
}) => {
  await launch(page);
  const dispatch = () =>
    page.evaluate(() => {
      function key(code: string, keyCode: number, ctrlKey = false) {
        const event = new KeyboardEvent("keydown", {
          code,
          keyCode,
          ctrlKey,
          bubbles: true,
          cancelable: true,
        });
        window.dispatchEvent(event);
        window.dispatchEvent(
          new KeyboardEvent("keyup", { code, keyCode, bubbles: true }),
        );
        return event.defaultPrevented;
      }
      return {
        movement: key("KeyW", 87),
        unrelated: key("ArrowDown", 40),
        browserShortcut: key("KeyW", 87, true),
      };
    });
  expect(await dispatch()).toEqual({
    movement: true,
    unrelated: false,
    browserShortcut: false,
  } satisfies Awaited<ReturnType<typeof dispatch>>);
  await page.getByRole("button", { name: "Home", exact: true }).focus();
  expect((await dispatch()).movement).toBe(false);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  expect((await dispatch()).movement).toBe(false);
});

test("resize preserves zoom, movement speed, camera center and the simulation attack clock", async ({
  page,
}) => {
  await launch(page);
  await page.keyboard.press("p");
  await expect.poll(async () => (await inspect(page)).zoom).toBe(1.125);
  const beforeResize = await inspect(page);
  await page.setViewportSize({ width: 800, height: 650 });
  await expect.poll(async () => (await inspect(page)).viewport.width).toBe(800);
  const resized = await inspect(page);
  expect(resized.zoom).toBe(1.125);
  expect(resized.elapsedSeconds).toBeGreaterThanOrEqual(
    beforeResize.elapsedSeconds,
  );
  expect(resized.camera.x).toBeCloseTo(resized.player.positionTiles.x, 6);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.keyboard.down("d");
  const { tilesPerSecond } = await heldSpeed(page);
  await page.keyboard.up("d");
  await page.clock.resume();
  expect(tilesPerSecond).toBeCloseTo(7.0613333333, 6);
  await expect
    .poll(async () => (await inspect(page)).volleysFired)
    .toBeGreaterThan(0);
  const firing = await inspect(page);
  const first = firing.shards.find((shard) => shard.id === 1)!;
  expect(firing.elapsedSeconds - first.ageSeconds).toBeCloseTo(2, 10);
});

test("holding E turns the camera at the module's rate and Z resets it", async ({
  page,
}) => {
  await launch(page);
  const rate = (await sourceExport(
    page,
    "src/game/phaser/camera-rotation.ts",
    "CAMERA_ROTATION_RADIANS_PER_SECOND",
  )) as number;
  await page
    .getByRole("region", { name: "Encounter", exact: true })
    .evaluate((element) => (element as HTMLElement).focus());
  expect((await inspect(page)).cameraRotationRadians).toBe(0);
  const before = await inspect(page);
  await page.keyboard.down("e");
  // The fixed hold window starts at the first sample that shows the key took
  // effect, so a late key registration under load is not counted as held time.
  const holdMilliseconds = 400;
  let turningAtStart = 0;
  await expect
    .poll(
      async () => {
        const turning =
          (await inspect(page)).cameraRotationTurningSeconds -
          before.cameraRotationTurningSeconds;
        if (turning > 0 && turningAtStart === 0) turningAtStart = turning;
        return turning;
      },
      { intervals: [20] },
    )
    .toBeGreaterThan(0);
  // Hold until the rotation model's own clock has advanced by the window.
  await expect
    .poll(
      async () =>
        (await inspect(page)).cameraRotationTurningSeconds -
        before.cameraRotationTurningSeconds -
        turningAtStart,
      { intervals: [10] },
    )
    .toBeGreaterThanOrEqual(holdMilliseconds / 1000);
  await page.keyboard.up("e");
  const after = await inspect(page);
  // The rotation model's own clock: the frame deltas it was stepped with.
  const turningSeconds =
    after.cameraRotationTurningSeconds - before.cameraRotationTurningSeconds;
  expect(turningSeconds).toBeGreaterThan(0.2);
  expect(after.cameraRotationRadians).toBeGreaterThan(
    rate * turningSeconds * 0.99,
  );
  expect(after.cameraRotationRadians).toBeLessThan(
    rate * turningSeconds * 1.01,
  );
  // Wall-clock sanity: the model's turning time inside the window is about the
  // 0.4 s the key was held.
  expect(turningSeconds - turningAtStart).toBeGreaterThan(0.4 * 0.85);
  expect(turningSeconds - turningAtStart).toBeLessThan(0.4 * 1.15 + 0.1);
  await page.keyboard.press("z");
  const reset = await inspect(page);
  expect(reset.cameraRotationRadians).toBe(0);
  expect(reset.cameraRotationTurningSeconds).toBe(0);
});

test("with the camera turned, A moves the player to the screen-left, not along world x", async ({
  page,
}) => {
  await launch(page);
  await page
    .getByRole("region", { name: "Encounter", exact: true })
    .evaluate((element) => (element as HTMLElement).focus());
  await page.keyboard.down("e");
  await expect
    .poll(async () => (await inspect(page)).cameraRotationRadians)
    .toBeGreaterThan(0.6);
  await page.keyboard.up("e");
  const turned = await inspect(page);
  const angle = turned.cameraRotationRadians;
  // Released early at 0.6 rad so poll lag cannot carry the angle near π.
  expect(Math.sin(angle)).toBeGreaterThan(0.3);
  await page.keyboard.down("a");
  await expect
    .poll(async () => {
      const { x, y } = (await inspect(page)).player.positionTiles;
      return Math.hypot(
        x - turned.player.positionTiles.x,
        y - turned.player.positionTiles.y,
      );
    })
    .toBeGreaterThan(0.6);
  await page.keyboard.up("a");
  const moved = await inspect(page);
  const dx = moved.player.positionTiles.x - turned.player.positionTiles.x;
  const dy = moved.player.positionTiles.y - turned.player.positionTiles.y;
  const distance = Math.hypot(dx, dy);
  expect(distance).toBeGreaterThan(0.5);
  // Screen-left (-1, 0) turned clockwise by the camera angle (y down).
  const expectedX = -Math.cos(angle);
  const expectedY = -Math.sin(angle);
  expect(dx / distance).toBeCloseTo(expectedX, 1);
  expect(dy / distance).toBeCloseTo(expectedY, 1);
  // Not the world-fixed direction: A at angle 0 would move along -x only.
  expect(Math.abs(dy) / distance).toBeGreaterThan(0.3);
});
