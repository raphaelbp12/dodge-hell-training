import { expect, test, type Page } from "@playwright/test";
import {
  installControlledClock,
  WORM_RULES_VERSION,
  seededUrl,
  inspect,
  finishCountdown,
  launch,
  sourceExport,
  stepUntil,
  trackGames,
  enableGodMode,
  ONE_STEP_MILLISECONDS,
  PLAYER_BODY_TILES,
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
});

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
  await trackGames(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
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
  // The shipped beveled-octagon body has its right-hand vertex at
  // (0.5 * width, 0.3 * height), and the circular arena clamps that vertex
  // against the wall.
  const { widthTiles, heightTiles } = PLAYER_BODY_TILES;
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeCloseTo(Math.sqrt(4.3225 ** 2 - (0.3 * heightTiles) ** 2) - 0.5 * widthTiles, 5);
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
  // Paused fake clock: the hold lasts exactly the simulated time stepped below.
  await launch(page, false);
  const { normal: rate } = (await sourceExport(
    page,
    "src/game/phaser/camera-rotation.ts",
    "CAMERA_ROTATION_RADIANS_PER_SECOND",
  )) as { normal: number };
  await page
    .getByRole("region", { name: "Encounter", exact: true })
    .evaluate((element) => (element as HTMLElement).focus());
  expect((await inspect(page)).cameraRotationRadians).toBe(0);
  const before = await inspect(page);
  await page.keyboard.down("e");
  // The hold window starts at the first frame that shows the key took effect.
  const holdMilliseconds = 400;
  const started = await stepUntil(
    page,
    async () =>
      (await inspect(page)).cameraRotationTurningSeconds -
      before.cameraRotationTurningSeconds,
    (turning) => turning > 0,
    20, // takes 1 frame; 20 is the cap
    ONE_STEP_MILLISECONDS,
  );
  expect(started).toBeGreaterThan(0);
  await page.clock.runFor(holdMilliseconds);
  await page.keyboard.up("e");
  const after = await inspect(page);
  // The rotation model's own clock: the frame deltas it was stepped with.
  const turningSeconds =
    after.cameraRotationTurningSeconds - before.cameraRotationTurningSeconds;
  expect(after.cameraRotationRadians).toBeGreaterThan(
    rate * turningSeconds * 0.99,
  );
  expect(after.cameraRotationRadians).toBeLessThan(
    rate * turningSeconds * 1.01,
  );
  // Replaces the old wall-clock bound: the model's turning time inside the
  // window equals the simulated time stepped, within one frame.
  expect(turningSeconds - started).toBeGreaterThan(
    holdMilliseconds / 1000 - ONE_STEP_MILLISECONDS / 1000,
  );
  expect(turningSeconds - started).toBeLessThan(
    holdMilliseconds / 1000 + ONE_STEP_MILLISECONDS / 1000,
  );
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

test("a changed key and the right mouse button move the player", async ({ page }) => {
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Options" }).click();
  const dialog = page.getByRole("dialog", { name: "Options" });
  await dialog.getByRole("tab", { name: "Keys" }).click();
  // Escape ends the wait and leaves the dialog open.
  await dialog.getByRole("button", { name: "Move right: D" }).click();
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Move right: D" }).click();
  await page.keyboard.press("t");
  await dialog.getByRole("button", { name: "Move left: A" }).click();
  await dialog.getByRole("heading", { name: "Fight", exact: true }).click({ button: "right" });
  await expect(dialog.getByRole("button", { name: "Move left: Right mouse" })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);

  const x = async () => (await inspect(page)).player.positionTiles.x;
  // Frames of 50 ms; a changed direction moves well past 0.5 tiles in 10 of them.
  const run = () => page.clock.runFor(500);
  const start = await x();
  await page.keyboard.down("t");
  await run();
  await page.keyboard.up("t");
  const right = await x();
  expect(right - start).toBeGreaterThan(0.5);

  const arena = (await page.getByLabel("Encounter").boundingBox())!;
  await page.mouse.move(arena.x + arena.width / 2, arena.y + arena.height / 2);
  await page.mouse.down({ button: "right" });
  await run();
  const left = await x();
  expect(right - left).toBeGreaterThan(0.5);
  // Let go outside the arena: the button is not left held.
  await page.mouse.move(1, 1);
  await page.mouse.up({ button: "right" });
  await run();
  const released = await x();
  await run();
  expect(await x()).toBeCloseTo(released, 5);
});
