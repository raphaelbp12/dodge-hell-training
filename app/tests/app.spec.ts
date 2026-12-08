import { expect, test, type Page } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { readCanvasPixels } from "./canvas-pixels.ts";
import { loadTestClip } from "./tagger-clip.ts";
import { hexToNumber, palette } from "../src/game/config/palette.ts";
import appearanceData from "../src/game/data/projectile-appearances.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import loomCoreData from "../src/game/data/enemies/loom-core.json" with { type: "json" };
import projectileData from "../src/game/data/projectiles.json" with { type: "json" };
import type {
  EnemyState,
  PlayerState,
  SessionPhase,
  ShardState,
  Vector2,
} from "../src/game/models.ts";
import type { AttemptResult } from "../src/game/session/session.ts";
import type { AttemptRecord } from "../src/storage/attempts.ts";

/**
 * `T` whose fields may also hold a Playwright asymmetric matcher such as
 * `expect.any(Number)`. Used with `satisfies` on exact expectations, it still
 * makes tsc report a field the model gains or drops.
 */
type Matching<T> = { [Key in keyof T]: T[Key] | ReturnType<typeof expect.any> };

// Derived from the authored data so a rulesVersion bump cannot leave a copy
// behind (lint rule test-drift/no-hardcoded-rules-version).
const WORM_RULES_VERSION = encounterData.encounters["crystal-worm"].rulesVersion;
const QUEEN_RULES_VERSION =
  encounterData.encounters["killer-bee-queen"].rulesVersion;

const groundColourValue = hexToNumber(palette.arena.ground);

const shardColourValues = (() => {
  const colours = new Set<string>();
  for (const appearance of Object.values(appearanceData.appearances)) {
    // Bombs are drawn through the polygon fallback, not the pixel textures.
    if (
      (appearance as { template: string }).template === "bomb-explosion"
    )
      continue;
    for (const colour of Object.values(
      (appearance as { palette: Record<string, string> }).palette,
    )) {
      if (colour === "#000000" || colour === "#FFFFFF") continue;
      colours.add(colour);
      const red = Math.round(Number.parseInt(colour.slice(1, 3), 16) * 0.55);
      const green = Math.round(Number.parseInt(colour.slice(3, 5), 16) * 0.55);
      const blue = Math.round(Number.parseInt(colour.slice(5, 7), 16) * 0.55);
      colours.add(
        `#${red.toString(16).padStart(2, "0")}${green
          .toString(16)
          .padStart(2, "0")}${blue.toString(16).padStart(2, "0")}`,
      );
    }
  }
  // The Crystal Worm shard keeps the original gold fallback.
  colours.add("#ffdf69");
  colours.add("#c9a948");
  return [...colours].map((colour) => Number.parseInt(colour.slice(1), 16));
})();

const controlledFrameMilliseconds = 250;
// Spawn geometry (G11-G15), kept in step with app/src/game/data/encounter.json.
const REPOSITORY_URL = "https://github.com/raphaelbp12/dodge-hell-training";
const SPAWN_RING_TILES = 0.75 * 4.3225;
// Pins spawn placement so the opening bearing is deterministic. This seed
// reproduces the north opening at (0, -3.241875) to six decimals (plan V34).
const NORTH_SEED = 229521;
// Step 23.1: the Home screen now defaults to the Killer Bee Queen (K14), but
// this whole spec's shard counts, spawn geometry and timings are authored
// against the Crystal Worm, so every navigation pins that encounter.
const seededUrl = (path = "./") =>
  `${path}${path.includes("?") ? "&" : "?"}seed=${NORTH_SEED}&encounter=crystal-worm`;
// The Crystal Worm spawns one worm, never repeated (DC-V34-5, plan V34).
const MAX_CONCURRENT_ENEMIES = 1;
const LIVE_SHARD_BOUND_PER_ENEMY = 6 * 11 * Math.ceil(3 / 4.9);
/** Distance of a position from the arena centre, in tiles. */
const centreDistance = (point: Vector2) => Math.hypot(point.x, point.y);

const bombAppearanceIds = new Set<string>();
const partsByAppearance = new Map<string, number>();
for (const [id, appearance] of Object.entries(appearanceData.appearances)) {
  if ((appearance as { template: string }).template === "bomb-explosion")
    bombAppearanceIds.add(id);
  const template = appearanceData.templates[
    (appearance as { template: keyof typeof appearanceData.templates }).template
  ];
  const rows = "rows" in template ? template.rows : [];
  partsByAppearance.set(
    id,
    rows.reduce(
      (total, row) => total + (row.match(/[^.]+/g)?.length ?? 0),
      0,
    ),
  );
}
const partsByProjectile = new Map<string, number>();
const appearanceByProjectile = new Map<string, string>();
for (const [id, projectile] of Object.entries(projectileData.projectiles)) {
  const appearance = (projectile as { appearance?: string }).appearance;
  if (appearance) appearanceByProjectile.set(id, appearance);
  partsByProjectile.set(
    id,
    Math.max(1, appearance ? partsByAppearance.get(appearance) ?? 1 : 1),
  );
}

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  const throttle = process.env.PLAYWRIGHT_CPU_THROTTLE_RATE;
  if (!throttle) return;
  const rate = Number(throttle);
  if (!Number.isFinite(rate) || rate < 1)
    throw new Error("PLAYWRIGHT_CPU_THROTTLE_RATE must be a number >= 1");
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate });
});

// Shape of the diagnostic payload returned by inspectEncounter, described from
// model primitives rather than importing SimulationState.
type Inspection = {
  rulesVersion: string;
  phase: "playing" | "ended";
  elapsedSeconds: number;
  hitsTaken: number;
  player: PlayerState;
  enemies: EnemyState[];
  /** The authored phase id each enemy's `phaseIndex` resolves to, in enemy order. */
  enemyPhaseIds: string[];
  nextEnemyId: number;
  nextSpawnSeconds: number;
  randomSeed: number;
  shards: ShardState[];
  volleysFired: number;
  ticksElapsed: number;
  accumulatorSeconds: number;
  debugSettings: Record<string, number | boolean>;
  sessionPhase: SessionPhase;
  countdownRemainingSeconds: number;
  attemptId: number;
  result: AttemptResult | null;
  paused: boolean;
  zoom: number;
  cameraRotationRadians: number;
  cameraRotationTurningSeconds: number;
  camera: Vector2;
  viewport: { width: number; height: number };
  keydownListeners: number;
  hitNumbers: {
    shardId: number;
    damageHp: number;
    ageSeconds: number;
    text: string;
    color: string;
    capGroupId: string | number;
    anchorWorldY: number;
    textWorldY: number;
    widthCssPixels: number;
    heightCssPixels: number;
  }[];
  bombsDetonated: number;
  bombExplosionsActive: number;
  bombExplosionFramesDrawn: number;
  fallbackShards: number;
  audio: {
    muted: boolean;
    requests: number;
    played: number;
    activeVoices: number;
  };
};

async function inspect(page: Page): Promise<Inspection> {
  return page.evaluate(async () => {
    const modulePath = new URL("src/game/phaser/encounter.ts", document.baseURI)
      .href;
    const adapter = await import(/* @vite-ignore */ modulePath);
    return adapter.inspectEncounter(
      document.querySelector('[aria-label="Encounter"]'),
    );
  });
}

async function finishCountdown(page: Page, resumeClock = true) {
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const status = page.getByLabel("Session status");
  for (
    let step = 0;
    step < 40 &&
    (await page.getByLabel("Survival time").textContent()) === "0.0 s";
    step++
  )
    await page.clock.runFor(100);
  await page.clock.runFor(100);
  await expect(status).toHaveText("Active");
  await expect(page.getByLabel("Survival time")).not.toHaveText("0.0 s");
  if (resumeClock) await page.clock.resume();
}

/**
 * Steps the installed fake clock one frame at a time, reading after each step,
 * until `done` accepts the value or `maxFrames` frames have run. The wait is
 * bounded in simulated frames, never wall time (lint rule
 * test-drift/no-clock-step-in-poll): a real-time poll timeout let a slow CI
 * runner stop before the awaited event. Returns the last value for the
 * caller's assertion. Each call's `maxFrames` is about five times the frames
 * the wait took in a local run (minimum 20), noted beside it.
 */
async function stepUntil<T>(
  page: Page,
  read: () => Promise<T>,
  done: (value: T) => boolean,
  maxFrames: number,
  frameMilliseconds = controlledFrameMilliseconds,
): Promise<T> {
  let value: T;
  let frames = 0;
  do {
    await page.clock.runFor(frameMilliseconds);
    value = await read();
    frames++;
  } while (!done(value) && frames < maxFrames);
  return value;
}

/**
 * Waits for `frames` browser animation frames, an observable replacement for a
 * fixed sleep when a test must see that state stays unchanged. The count is
 * the frames the old sleep covered at 60 Hz (200 ms = 12), noted beside each call.
 */
async function waitAnimationFrames(page: Page, frames: number) {
  await page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let remaining = count;
        const tick = () => (--remaining <= 0 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    frames,
  );
}

async function launch(page: Page, resumeClock = true) {
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, resumeClock);
  await expect
    .poll(async () => (await inspect(page))?.elapsedSeconds ?? 0)
    .toBeGreaterThan(0);
}

async function savedAttempts(page: Page) {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem("dodge-hell-training.attempts") ?? "null"),
  );
}

/**
 * Reads an exported value from the app's own source through the dev server,
 * so a spec asserts the current version instead of a copy that a bump leaves
 * behind (a draftVersion bump broke CI on PR #12). The spec cannot import
 * these modules in Node: their JSON imports carry no import attribute. Works
 * only on the dev server; the production preview serves no source module.
 */
async function sourceExport(page: Page, path: string, name: string): Promise<unknown> {
  return page.evaluate(
    async ([modulePath, exportName]) =>
      (await import(/* @vite-ignore */ new URL(modulePath, document.baseURI).href))[exportName],
    [path, name] as const,
  );
}

async function renderedPixels(page: Page) {
  const { data, region } = await readCanvasPixels(page.locator("canvas"));
  const width = region.width;
  const shardColourSet = new Set(shardColourValues);
  const shardColoursSeen = new Set<number>();
  const counts = {
    player: 0,
    enemy: 0,
    shards: 0,
    ground: 0,
    healthBar: 0,
    missingHealth: 0,
    hitText: 0,
  };
  let enemyX = 0;
  let enemyY = 0;
  for (let offset = 0; offset < data.length; offset += 4) {
    const red = data[offset]!;
    const green = data[offset + 1]!;
    const blue = data[offset + 2]!;
    if (red > 225 && green > 235 && blue > 225) counts.player++;
    if (red > 200 && green > 70 && green < 160 && blue < 150) {
      counts.enemy++;
      enemyX += (offset / 4) % width;
      enemyY += Math.floor(offset / 4 / width);
    }
    if (shardColourSet.has((red << 16) | (green << 8) | blue)) {
      counts.shards++;
      shardColoursSeen.add((red << 16) | (green << 8) | blue);
    }
    if (((red << 16) | (green << 8) | blue) === groundColourValue) counts.ground++;
    if (red === 85 && green === 214 && blue === 160) counts.healthBar++;
    if (red === 89 && green === 46 && blue === 57) counts.missingHealth++;
    if (red > 130 && green > 50 && green < 160 && blue > green && blue < red)
      counts.hitText++;
  }
  const survivalText = await page
    .locator('[aria-label="Survival time"]')
    .first()
    .textContent();
  return {
    ...counts,
    survivalSeconds: Number.parseFloat(survivalText ?? "NaN"),
    enemyX: counts.enemy ? enemyX / counts.enemy : null,
    enemyY: counts.enemy ? enemyY / counts.enemy : null,
    shardColoursSeen: [...shardColoursSeen],
  };
}

async function retrySnapshot(
  page: Page,
  source: "key" | "button" = "key",
): Promise<Inspection> {
  return page.evaluate(async (source) => {
    const modulePath = new URL("src/game/phaser/encounter.ts", document.baseURI)
      .href;
    const adapter = await import(/* @vite-ignore */ modulePath);
    if (source === "button") {
      const retry = document.querySelector(
        '[aria-labelledby="result-title"] button',
      );
      if (!(retry instanceof HTMLButtonElement))
        throw new Error("Missing result Retry button");
      retry.click();
    } else
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          code: "KeyR",
          keyCode: 82,
          bubbles: true,
          cancelable: true,
        }),
      );
    const snapshot = adapter.inspectEncounter(
      document.querySelector('[aria-label="Encounter"]'),
    );
    window.dispatchEvent(
      new KeyboardEvent("keyup", { code: "KeyR", keyCode: 82, bubbles: true }),
    );
    return snapshot;
  }, source);
}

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

test("the ?phase= drill URL parameter starts the named phase as a one-shot and suffixes rulesVersion, and an out-of-range value is ignored", async ({
  page,
}) => {
  await page.goto(`${seededUrl()}&phase=0`);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  const drilled = await inspect(page);
  expect(drilled.rulesVersion).toBe(`${WORM_RULES_VERSION}-drill-p0-once`);
  expect(drilled.enemies[0]?.phaseIndex).toBe(0);

  await page.goto(`${seededUrl()}&phase=99`);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  const ignored = await inspect(page);
  expect(ignored.rulesVersion).toBe(WORM_RULES_VERSION);
});

test("the Home encounter list defaults to the Killer Bee Queen, is keyboard operable, and ?encounter= selects a known id", async ({
  page,
}) => {
  await page.goto(`./?seed=${NORTH_SEED}`);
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
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
      }
      return box;
    };
    const bounds = {
      player: await bodyBounds(
        measured.player.positionTiles,
        (red, green, blue) => red > 225 && green > 235 && blue > 225,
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
    await page.clock.runFor(300);
    expect((await inspect(page)).elapsedSeconds).toBeGreaterThan(
      refocused.elapsedSeconds + 0.25,
    );
    expect((await inspect(page)).player.positionTiles).toEqual(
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
    await page.getByRole("checkbox", { name: "Mute hit audio" }).check();
    await expect(
      page.getByRole("checkbox", { name: "Mute hit audio" }),
    ).toBeChecked();
    await page.getByRole("checkbox", { name: "Mute hit audio" }).uncheck();
    for (const closeBy of ["Escape", "button"] as const) {
      const opener = page.getByRole("button", {
        name: "Controls",
        exact: true,
      });
      await opener.click();
      const dialog = page.getByRole("dialog", {
        name: "Controls",
        exact: true,
      });
      await expect(dialog).toBeVisible();
      const close = dialog.getByRole("button", { name: "Close", exact: true });
      await expect(close).toBeFocused();
      for (const key of ["Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        await expect(close).toBeFocused();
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
    await page.getByRole("button", { name: "Controls", exact: true }).click();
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
    expect(pixels.player).toBeGreaterThan(10);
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
    await expect(
      page.getByRole("checkbox", { name: "Mute hit audio" }),
    ).not.toBeChecked();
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

test("Start countdown freezes world, focus pause preserves it, and R skips countdown", async ({
  page,
}) => {
  await page.goto(seededUrl());
  await page.keyboard.press("r");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page))?.sessionPhase)
    .toBe("countdown");
  await page.keyboard.down("d");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  const paused = await inspect(page);
  await waitAnimationFrames(page, 12); // about 200 ms at 60 Hz
  expect(await inspect(page)).toEqual(paused);
  expect(paused.elapsedSeconds).toBe(0);
  expect(paused.volleysFired).toBe(0);
  expect(paused.player.positionTiles).toEqual({ x: 0, y: 0 } satisfies Vector2);
  expect(centreDistance(paused.enemies[0].positionTiles)).toBeCloseTo(
    SPAWN_RING_TILES,
    9,
  );
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page)).sessionPhase)
    .toBe("countdown");
  const reset = await retrySnapshot(page);
  expect(reset.sessionPhase).toBe("playing");
  expect(reset.countdownRemainingSeconds).toBe(0);
  expect(reset.elapsedSeconds).toBe(0);
  expect(reset.attemptId).toBe(2);
  await expect
    .poll(async () => (await inspect(page)).elapsedSeconds)
    .toBeGreaterThan(0);
  expect((await inspect(page)).player.positionTiles).toEqual({
    x: 0,
    y: 0,
  } satisfies Vector2);
  await page.keyboard.up("d");
});

test("held R restarts once, burst retry fully resets, and Escape resumes without stale input", async ({
  page,
}) => {
  await launch(page);
  const canvas = await page.locator("canvas").elementHandle();
  await page.keyboard.press("p");
  await expect
    .poll(async () => (await inspect(page)).volleysFired)
    .toBeGreaterThan(0);
  await page.keyboard.down("d");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeGreaterThan(0);
  const reset = await retrySnapshot(page);
  expect(reset.player).toEqual({
    positionTiles: { x: 0, y: 0 },
    healthHp: 775,
    combatRemainingSeconds: 0,
    honeyContactSeconds: 0,
    nextHoneyDamageAtSeconds: 0,
    conditionSeconds: {
      armorBroken: 0,
      confused: 0,
      cursed: 0,
      dazed: 0,
      exposed: 0,
      paralyzed: 0,
      petStasis: 0,
      quiet: 0,
      sick: 0,
      silenced: 0,
      slowed: 0,
      unstable: 0,
      weak: 0,
    },
  } satisfies PlayerState);
  expect(reset.enemies).toHaveLength(1);
  expect(reset.enemies[0]).toEqual({
    id: 1,
    archetypeId: "crystal-worm-child-head",
    positionTiles: reset.enemies[0].positionTiles,
    headingRadians: 0,
    spawnedAtSeconds: 0,
    attackClocks: [
      {
        attackId: "spiral-shards",
        ringPhaseRadians: 0,
        epochSeconds: 0,
        volleysAtEpoch: 0,
        initialDelaySeconds: 2,
        rotationEpochSeconds: 0,
        rotationPhaseAtEpoch: 0,
        volleysFired: 0,
      },
    ],
    nextContactEligibleSeconds: 0,
    movementPhaseRadians: 0,
    wanderTargetTiles: null,
    wanderRetargetAtSeconds: 0,
    healthHp: 15000,
    maxHealthHp: 15000,
    invulnerableUntilSeconds: 0,
    phaseIndex: 0,
    phaseEnteredAtSeconds: 0,
    subPhaseIndex: 0,
    subPhaseEnteredAtSeconds: 0,
    spawnedByEnemyId: null,
    despawnOnExit: false,
  } satisfies EnemyState);
  // A retry re-randomises the opening bearing, so pin the ring distance.
  expect(centreDistance(reset.enemies[0].positionTiles)).toBeCloseTo(
    SPAWN_RING_TILES,
    9,
  );
  expect(reset.shards).toEqual([]);
  expect(reset.volleysFired).toBe(0);
  expect(reset.ticksElapsed).toBe(0);
  expect(reset.accumulatorSeconds).toBe(0);
  expect(reset.hitsTaken).toBe(0);
  expect(reset.result).toBeNull();
  expect(reset.zoom).toBe(1.125);
  await waitAnimationFrames(page, 9); // about 150 ms at 60 Hz
  expect((await inspect(page)).player.positionTiles).toEqual({
    x: 0,
    y: 0,
  } satisfies Vector2);
  await page.keyboard.up("d");
  await page.keyboard.down("r");
  await expect.poll(async () => (await inspect(page)).attemptId).toBe(3);
  await page.keyboard.down("r");
  await page.keyboard.down("r");
  expect((await inspect(page)).attemptId).toBe(3);
  await page.keyboard.up("r");
  for (let attempt = 4; attempt <= 6; attempt++) {
    await page.keyboard.press("r");
    await expect
      .poll(async () => (await inspect(page)).attemptId)
      .toBe(attempt);
    expect((await inspect(page)).keydownListeners).toBe(1);
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
  }
  await page.keyboard.down("d");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => (await inspect(page)).sessionPhase)
    .toBe("paused");
  const paused = await inspect(page);
  await waitAnimationFrames(page, 12); // about 200 ms at 60 Hz
  expect(await inspect(page)).toEqual(paused);
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => (await inspect(page)).elapsedSeconds)
    .toBeGreaterThan(paused.elapsedSeconds);
  expect((await inspect(page)).player.positionTiles).toEqual(
    paused.player.positionTiles,
  );
  await page.keyboard.up("d");
  await page.keyboard.press("Escape");
  const fromPause = await retrySnapshot(page);
  expect(fromPause.sessionPhase).toBe("playing");
  expect(fromPause.elapsedSeconds).toBe(0);
  expect(fromPause.attemptId).toBe(7);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.keyboard.press("r");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page))?.sessionPhase)
    .toBe("countdown");
  expect((await inspect(page)).zoom).toBe(1.125);
  expect((await inspect(page)).result).toBeNull();
});

test("queued control events cannot replay a retry or pause within the same frame", async ({
  page,
}) => {
  await launch(page);
  const snapshot = await page.evaluate(async () => {
    const modulePath = new URL("src/game/phaser/encounter.ts", document.baseURI)
      .href;
    const adapter = await import(/* @vite-ignore */ modulePath);
    for (const [code, keyCode] of [
      ["KeyR", 82],
      ["Escape", 27],
    ] as const) {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          code,
          keyCode,
          bubbles: true,
          cancelable: true,
        }),
      );
      window.dispatchEvent(
        new KeyboardEvent("keyup", { code, keyCode, bubbles: true }),
      );
    }
    return adapter.inspectEncounter(
      document.querySelector('[aria-label="Encounter"]'),
    );
  });
  expect(snapshot.attemptId).toBe(2);
  expect(snapshot.sessionPhase).toBe("paused");
});

for (const width of [1440, 390]) {
  test(`death results, keyboard/button Retry and Home work at ${width}px`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    // Keep the fake clock paused so the death wait steps simulated frames
    // instead of playing ~15 real seconds; it resumes once the attempt ends.
    await launch(page, false);
    await page.keyboard.press("p");
    const canvas = await page.locator("canvas").elementHandle();
    const originalBox = await page
      .getByRole("region", { name: "Encounter", exact: true })
      .boundingBox();
    await expect(
      page.getByRole("button", { name: "Resume", exact: true }),
    ).toBeDisabled();
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).sessionPhase,
        (phase) => phase === "ended",
        250, // measured: 34-48 frames for this seeded death elsewhere
      ),
    ).toBe("ended");
    await page.clock.resume();
    const ended = await inspect(page);
    const saved = await savedAttempts(page);
    expect(saved.schemaVersion).toBe(
      await sourceExport(page, "src/storage/attempts.ts", "HISTORY_SCHEMA_VERSION"),
    );
    expect(saved.records).toHaveLength(1);
    expect(saved.records[0]).toEqual({
      id: expect.any(String),
      rulesVersion: ended.rulesVersion,
      outcome: "death",
      elapsedSeconds: ended.elapsedSeconds,
      hitsTaken: ended.hitsTaken,
    } satisfies Matching<AttemptRecord>);
    const results = page.getByRole("region", { name: "Attempt complete" });
    await expect(results).toBeVisible();
    await expect(results.getByLabel("Retained personal best")).toHaveText(
      `${ended.elapsedSeconds.toFixed(2)} s`,
    );
    await expect(
      results.getByRole("listitem", { name: /completed attempt/i }),
    ).toHaveCount(1);
    await expect(results.getByRole("heading")).toBeFocused();
    await expect(results).toContainText(`${ended.elapsedSeconds.toFixed(2)} s`);
    await expect(results.locator("dd").nth(1)).toHaveText(
      String(ended.hitsTaken),
    );
    expect(
      await page
        .getByRole("region", { name: "Encounter", exact: true })
        .boundingBox(),
    ).toEqual(originalBox);
    await expect(page.getByLabel("Survival time")).toHaveAttribute(
      "aria-live",
      "off",
    );
    await expect(page.getByRole("meter", { name: "Health" })).toHaveAttribute(
      "value",
      "0",
    );
    await expect(
      results.getByRole("button", { name: "Retry", exact: true }),
    ).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(
      results.getByRole("button", { name: "Retry", exact: true }),
    ).toBeFocused();
    const resultLayout = await results.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return {
        withinViewport:
          box.left >= 0 &&
          box.right <= innerWidth &&
          box.top >= 0 &&
          box.bottom <= innerHeight,
        overflow: element.scrollWidth > element.clientWidth,
        clippedText: [...element.querySelectorAll("h2, dd, button")].some(
          (child) => child.scrollWidth > child.clientWidth,
        ),
      };
    });
    expect(resultLayout).toEqual({
      withinViewport: true,
      overflow: false,
      clippedText: false,
    } satisfies typeof resultLayout);
    await page.screenshot({
      path: testInfo.outputPath(`results-${width}.png`),
      fullPage: true,
    });
    expect(ended.result).toEqual({
      attemptId: ended.attemptId,
      rulesVersion: ended.rulesVersion,
      outcome: "death",
      elapsedSeconds: ended.elapsedSeconds,
      hitsTaken: ended.hitsTaken,
    } satisfies AttemptResult);
    // Hit-audio voices end on the audio clock, so wait for them to drain, then
    // require every field, voices included, to stay frozen.
    await expect
      .poll(async () => (await inspect(page)).audio.activeVoices)
      .toBe(0);
    const settled = await inspect(page);
    expect({
      ...settled,
      audio: { ...settled.audio, activeVoices: ended.audio.activeVoices },
    }).toEqual(ended);
    await waitAnimationFrames(page, 12); // about 200 ms at 60 Hz
    expect(await inspect(page)).toEqual(settled);
    const reset = await retrySnapshot(page, width === 1440 ? "button" : "key");
    expect(reset.attemptId).toBe(ended.attemptId + 1);
    expect(reset.sessionPhase).toBe("playing");
    expect(reset.result).toBeNull();
    expect(reset.player.healthHp).toBe(775);
    expect(reset.elapsedSeconds).toBe(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await expect
      .poll(async () => (await inspect(page)).attemptId)
      .toBe(reset.attemptId + 1);
    expect((await inspect(page)).sessionPhase).toBe("playing");
    await expect(page.locator("canvas")).toHaveCount(1);
    expect((await inspect(page)).keydownListeners).toBe(1);
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
    await expect(results).toHaveCount(0);
    expect(await savedAttempts(page)).toEqual(saved);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.reload();
    expect(await savedAttempts(page)).toEqual(saved);
    await expect(page.getByLabel("Retained personal best")).toHaveText(
      `${ended.elapsedSeconds.toFixed(2)} s`,
    );
    await expect(
      page.getByRole("listitem", { name: /completed attempt/i }),
    ).toHaveCount(1);
    await page.screenshot({
      path: testInfo.outputPath(`history-${width}.png`),
      fullPage: true,
    });
    await expect(
      page.getByRole("button", { name: "Start", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await inspect(page))?.sessionPhase)
      .toBe("countdown");
  });
}

test("loaded history compares only compatible retained records", async ({
  page,
}) => {
  await page.goto(seededUrl());
  await page.evaluate(async () => {
    const storagePath = new URL("src/storage/attempts.ts", document.baseURI)
      .href;
    const configPath = new URL("src/game/config/encounter.ts", document.baseURI)
      .href;
    const { HISTORY_STORAGE_KEY, HISTORY_SCHEMA_VERSION } = await import(
      /* @vite-ignore */ storagePath
    );
    const { RULES_VERSION } = await import(/* @vite-ignore */ configPath);
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: HISTORY_SCHEMA_VERSION,
        records: [
          {
            id: "other",
            // A deliberately retired version: the record must stay "Other rules".
            // oxlint-disable-next-line test-drift/no-hardcoded-rules-version
            rulesVersion: "crystal-worm-child-head-paladin-v1",
            outcome: "death",
            elapsedSeconds: 999,
            hitsTaken: 1,
          },
          {
            id: "current",
            rulesVersion: RULES_VERSION,
            outcome: "death",
            elapsedSeconds: 20,
            hitsTaken: 7,
          },
        ],
      }),
    );
  });
  await page.reload();
  await expect(page.getByLabel("Retained personal best")).toHaveText("20.00 s");
  await expect(page.getByText("Other rules", { exact: true })).toBeVisible();
  await expect(page.getByText("999.00 s", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page))?.sessionPhase)
    .toBe("countdown");
  await retrySnapshot(page);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  expect((await savedAttempts(page)).records).toHaveLength(2);
  expect((await savedAttempts(page)).records[0]).toEqual({
    id: "other",
    // The retired version seeded above.
    // oxlint-disable-next-line test-drift/no-hardcoded-rules-version
    rulesVersion: "crystal-worm-child-head-paladin-v1",
    outcome: "death",
    elapsedSeconds: 999,
    hitsTaken: 1,
  } satisfies AttemptRecord);
});

for (const failure of ["corrupt", "blocked", "quota"] as const) {
  test(`${failure} storage still allows death, Retry, and Home`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((failure) => {
      if (failure === "corrupt")
        localStorage.setItem("dodge-hell-training.attempts", "{");
      if (failure === "blocked")
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new Error("SecurityError");
          },
        });
      if (failure === "quota")
        Storage.prototype.setItem = () => {
          throw new Error("QuotaExceededError");
        };
    }, failure);
    // Step simulated frames to the death instead of playing it in real time.
    await launch(page, false);
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).sessionPhase,
        (phase) => phase === "ended",
        250, // measured: 34-48 frames for this seeded death elsewhere
      ),
    ).toBe("ended");
    await page.clock.resume();
    await expect(
      page.getByText(/Results are kept for this visit only/),
    ).toBeVisible();
    const results = page.getByRole("region", { name: "Attempt complete" });
    await page.screenshot({
      path: testInfo.outputPath(`storage-${failure}.png`),
      fullPage: true,
    });
    await results.getByRole("button", { name: "Retry", exact: true }).click();
    await expect
      .poll(async () => (await inspect(page)).sessionPhase)
      .toBe("playing");
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Start", exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByRole("listitem", { name: /completed attempt/i }),
    ).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

// @soak: a real-time 60-second run. CI gives each soak test its own job
// (.github/workflows/pages.yml), because Playwright shards are contiguous
// slices and these three would otherwise share one shard.
test("sustained play for 60 seconds and 25 retries retain bounded runtime resources", { tag: "@soak" }, async ({
  page,
}, testInfo) => {
  const browserSeconds = 60;
  const retryCount = 25;
  const millisecondsPerSecond = 1000;
  const movementSegmentSeconds = 4;
  const sampleMilliseconds = 250;
  test.setTimeout((browserSeconds + 30) * millisecondsPerSecond);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await launch(page);
  const canvas = await page.locator("canvas").elementHandle();
  const animationFrames = page.evaluate(
    (durationMilliseconds) =>
      new Promise<{
        frameCount: number;
        medianGapMilliseconds: number;
        p95GapMilliseconds: number;
        maximumGapMilliseconds: number;
      }>((resolve) => {
        const started = performance.now();
        let previous = started;
        const gaps: number[] = [];
        function measure(now: number) {
          gaps.push(now - previous);
          previous = now;
          if (now - started < durationMilliseconds)
            requestAnimationFrame(measure);
          else {
            gaps.sort((first, second) => first - second);
            resolve({
              frameCount: gaps.length,
              medianGapMilliseconds: gaps[Math.floor(gaps.length / 2)]!,
              p95GapMilliseconds: gaps[Math.floor(gaps.length * 0.95)]!,
              maximumGapMilliseconds: gaps[gaps.length - 1]!,
            });
          }
        }
        requestAnimationFrame(measure);
      }),
    browserSeconds * millisecondsPerSecond,
  );
  const route = ["d", "s", "a", "w"];
  const started = Date.now();
  let heldKey = "";
  let previous = await inspect(page);
  let simulatedSeconds = 0;
  let peakShards = 0;
  let peakHitNumbers = 0;
  let peakAudioVoices = 0;
  let peakEnemies = 0;
  let deaths = 0;
  let progressSamples = 0;
  let lastProgress = Date.now();
  while (Date.now() - started < browserSeconds * millisecondsPerSecond) {
    let state = await inspect(page);
    peakShards = Math.max(peakShards, state.shards.length);
    peakEnemies = Math.max(peakEnemies, state.enemies.length);
    peakHitNumbers = Math.max(peakHitNumbers, state.hitNumbers.length);
    peakAudioVoices = Math.max(peakAudioVoices, state.audio.activeVoices);
    // The cap is per entity (D-36-9): the player's numbers (shardId set) stay
    // within 16; enemy numbers (shardId null) have their own per-enemy caps.
    expect(
      state.hitNumbers.filter((number) => number.shardId !== null).length,
    ).toBeLessThanOrEqual(16);
    expect(state.audio.activeVoices).toBeLessThanOrEqual(4);
    expect(state.audio.requests).toBe(state.hitsTaken);
    // The bound scales with the concurrency cap.
    expect(state.enemies.length).toBeLessThanOrEqual(MAX_CONCURRENT_ENEMIES);
    expect(state.shards.length).toBeLessThanOrEqual(
      LIVE_SHARD_BOUND_PER_ENEMY * MAX_CONCURRENT_ENEMIES,
    );
    expect(
      state.shards.every((shard) => shard.ageSeconds < shard.lifetimeSeconds),
    ).toBe(true);
    expect(state.keydownListeners).toBe(1);
    await expect(page.locator("canvas")).toHaveCount(1);
    if (
      state.attemptId === previous.attemptId &&
      state.ticksElapsed > previous.ticksElapsed
    ) {
      simulatedSeconds += state.elapsedSeconds - previous.elapsedSeconds;
      progressSamples++;
      lastProgress = Date.now();
    }
    expect(Date.now() - lastProgress).toBeLessThan(2 * millisecondsPerSecond);
    if (state.sessionPhase === "ended") {
      deaths++;
      if (heldKey) await page.keyboard.up(heldKey);
      heldKey = "";
      state = await retrySnapshot(page);
      lastProgress = Date.now();
    }
    const nextKey =
      route[
        Math.floor(
          (Date.now() - started) /
            (movementSegmentSeconds * millisecondsPerSecond),
        ) % route.length
      ]!;
    if (heldKey !== nextKey) {
      if (heldKey) await page.keyboard.up(heldKey);
      heldKey = nextKey;
      await page.keyboard.down(heldKey);
    }
    previous = state;
    // oxlint-disable-next-line test-pixel-reads/no-wait-for-timeout -- : the fixed real-time sampling interval is what this test measures
    await page.waitForTimeout(sampleMilliseconds);
  }
  if (heldKey) await page.keyboard.up(heldKey);
  const frames = await animationFrames;
  expect(frames.frameCount).toBeGreaterThan(0);
  expect(progressSamples).toBeGreaterThan(0);
  const beforeRetries = await inspect(page);
  for (let index = 0; index < retryCount; index++) {
    const reset = await retrySnapshot(page);
    expect(reset.attemptId).toBe(beforeRetries.attemptId + index + 1);
    expect(reset.sessionPhase).toBe("playing");
    expect(reset.elapsedSeconds).toBe(0);
    expect(reset.hitsTaken).toBe(0);
    expect(reset.volleysFired).toBe(0);
    // Retry resets the spawn schedule, not just the enemies already in play.
    expect(reset.enemies).toHaveLength(1);
    expect(reset.enemies[0].spawnedAtSeconds).toBe(0);
    expect(reset.nextEnemyId).toBe(2);
    expect(reset.nextSpawnSeconds).toBeCloseTo(
      encounterData.encounters["crystal-worm"].spawns.firstSpawnSeconds,
      6,
    );
    expect(reset.shards).toEqual([]);
    expect(reset.player.healthHp).toBe(775);
    expect(reset.keydownListeners).toBe(1);
    await expect(page.locator("canvas")).toHaveCount(1);
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
  const metricsPath = testInfo.outputPath("sustained-validation.json");
  await writeFile(
    metricsPath,
    JSON.stringify(
      {
        browserSeconds,
        simulatedSeconds,
        deaths,
        peakShards,
        peakEnemies,
        shardBound: LIVE_SHARD_BOUND_PER_ENEMY * MAX_CONCURRENT_ENEMIES,
        shardBoundPerEnemy: LIVE_SHARD_BOUND_PER_ENEMY,
        enemyBound: MAX_CONCURRENT_ENEMIES,
        peakHitNumbers,
        peakAudioVoices,
        progressSamples,
        retryCount,
        ...frames,
      },
      null,
      2,
    ),
  );
  await testInfo.attach("sustained-validation", {
    path: metricsPath,
    contentType: "application/json",
  });
  await page.screenshot({
    path: testInfo.outputPath("after-25-retries.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
});

// Step 24.1: the Queen's phases 3 (index 2) and 6 (index 5) are the two
// densest. Drilled with god mode so the run never ends early, each gets its
// own real-browser frame-timing sample, compared against step 17.4's v4
// baseline (median 16ms, p95 19ms, max 113ms over 3709 frames at a peak of
// 162 shards - docs/implementation-plan-v4.md) rather than only simulated.
for (const [phaseIndex, label, phaseLabel, phaseId] of [
  [2, "phase-3", "Phase 3 - Pond Barrage", "phase-3-pond-barrage"],
  [5, "phase-6", "Phase 6 - Nests", "phase-6-nests"],
] as const) {
  test(`Queen ${label} drilled for 60 seconds stays within the derived shard bound and reports frame timing`, { tag: "@soak" }, async ({
    page,
  }, testInfo) => {
    const browserSeconds = 60;
    const millisecondsPerSecond = 1000;
    const movementSegmentSeconds = 4;
    const sampleMilliseconds = 250;
    test.setTimeout((browserSeconds + 90) * millisecondsPerSecond);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(
      `./?seed=${NORTH_SEED}&encounter=crystal-worm`,
    );
    await page.getByRole("button", { name: "Debug", exact: true }).click();
    await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
    await page.getByRole("button", { name: "Close debug" }).click();
    await page.getByRole("radio", { name: "Killer Bee Queen" }).check();
    const panel = page.getByRole("complementary", { name: "Phase selection" });
    await panel.getByRole("checkbox", { name: phaseLabel }).check();
    // Loop stays checked: the drill must remain in this phase for the sample.
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await finishCountdown(page);
    expect((await inspect(page)).enemyPhaseIds[0]).toBe(phaseId);

    const { bound, partBound } = await page.evaluate(async () => {
      const modulePath = new URL(
        "src/game/config/encounter.ts",
        document.baseURI,
      ).href;
      const configModule = await import(/* @vite-ignore */ modulePath);
      const config = configModule.encounterConfigOf("killer-bee-queen");
      return {
        bound: configModule.liveShardBoundForEncounter(config),
        partBound: configModule.liveCollisionPartBoundForEncounter(config),
      };
    });

    const animationFrames = page.evaluate(
      (durationMilliseconds) =>
        new Promise<{
          frameCount: number;
          medianGapMilliseconds: number;
          p95GapMilliseconds: number;
          maximumGapMilliseconds: number;
        }>((resolve) => {
          const started = performance.now();
          let previous = started;
          const gaps: number[] = [];
          function measure(now: number) {
            gaps.push(now - previous);
            previous = now;
            if (now - started < durationMilliseconds)
              requestAnimationFrame(measure);
            else {
              gaps.sort((first, second) => first - second);
              resolve({
                frameCount: gaps.length,
                medianGapMilliseconds: gaps[Math.floor(gaps.length / 2)]!,
                p95GapMilliseconds: gaps[Math.floor(gaps.length * 0.95)]!,
                maximumGapMilliseconds: gaps[gaps.length - 1]!,
              });
            }
          }
          requestAnimationFrame(measure);
        }),
      browserSeconds * millisecondsPerSecond,
    );

    const route = ["d", "s", "a", "w"];
    const started = Date.now();
    let heldKey = "";
    let peakShards = 0;
    let peakEnemies = 0;
    let peakParts = 0;
    while (Date.now() - started < browserSeconds * millisecondsPerSecond) {
      const state = await inspect(page);
      peakShards = Math.max(peakShards, state.shards.length);
      peakEnemies = Math.max(peakEnemies, state.enemies.length);
      peakParts = Math.max(
        peakParts,
        state.shards.reduce(
          (total, shard) => total + (partsByProjectile.get(shard.projectileId) ?? 1),
          0,
        ),
      );
      expect(state.shards.length).toBeLessThanOrEqual(bound);
      const nextKey =
        route[
          Math.floor(
            (Date.now() - started) /
              (movementSegmentSeconds * millisecondsPerSecond),
          ) % route.length
        ]!;
      if (heldKey !== nextKey) {
        if (heldKey) await page.keyboard.up(heldKey);
        heldKey = nextKey;
        await page.keyboard.down(heldKey);
      }
      // oxlint-disable-next-line test-pixel-reads/no-wait-for-timeout -- : the fixed real-time sampling interval is what this test measures
      await page.waitForTimeout(sampleMilliseconds);
    }
    if (heldKey) await page.keyboard.up(heldKey);
    const frames = await animationFrames;
    const finalState = await inspect(page);
    expect(finalState.phase).toBe("playing");
    expect(finalState.player.healthHp).toBeGreaterThan(0);
    expect(frames.frameCount).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    expect(peakShards).toBeGreaterThan(20);
    expect(peakShards).toBeLessThanOrEqual(bound);
    expect(peakParts).toBeLessThanOrEqual(partBound);

    const metricsPath = testInfo.outputPath(`queen-${label}-drill.json`);
    await writeFile(
      metricsPath,
      JSON.stringify(
        {
          phaseIndex,
          label,
          bound,
          partBound,
          peakShards,
          peakParts,
          peakEnemies,
          ...frames,
        },
        null,
        2,
      ),
    );
    await testInfo.attach(`queen-${label}-drill`, {
      path: metricsPath,
      contentType: "application/json",
    });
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
  await finishCountdown(page);
  await expect
    .poll(async () => (await inspect(page))?.elapsedSeconds ?? 0)
    .toBeGreaterThan(0);
  await page.keyboard.down("d");
  // The 4.3225-tile arena wall stops the player at x of about 3.68 within
  // 0.8 s, so the speed is read from two back-to-back snapshots taken well
  // short of the wall rather than from a span the poll interval can stretch
  // into it.
  let before = await inspect(page);
  let moved = before;
  await expect
    .poll(async () => {
      before = await inspect(page);
      moved = await inspect(page);
      return (
        before.player.positionTiles.x > 0.3 &&
        moved.player.positionTiles.x < 3.5 &&
        moved.elapsedSeconds > before.elapsedSeconds
      );
    })
    .toBe(true);
  await page.keyboard.up("d");
  expect(
    (moved.player.positionTiles.x - before.player.positionTiles.x) /
      (moved.elapsedSeconds - before.elapsedSeconds),
  ).toBeCloseTo(7.0613333333, 6);
  expect(moved.camera.x).toBeCloseTo(moved.player.positionTiles.x, 6);
  expect(moved.camera.y).toBeCloseTo(moved.player.positionTiles.y, 6);
  expect(moved.keydownListeners).toBe(1);

  await page.keyboard.down("p");
  await expect.poll(async () => (await inspect(page)).zoom).toBe(1.125);
  await page.keyboard.down("p");
  await page.keyboard.up("p");
  expect((await inspect(page)).zoom).toBe(1.125);
  for (let press = 0; press < 24; press++) await page.keyboard.press("p");
  await expect.poll(async () => (await inspect(page)).zoom).toBe(3);
  for (let press = 0; press < 32; press++) await page.keyboard.press("o");
  await expect.poll(async () => (await inspect(page)).zoom).toBe(0.25);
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

test("focus loss freezes simulation until explicit resume and clears held input", async ({
  page,
}) => {
  await launch(page);
  await page.keyboard.down("d");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeGreaterThan(0.5);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const paused = await inspect(page);
  await page.keyboard.up("d");
  await page.keyboard.press("p");
  await page.clock.runFor(300);
  expect(await inspect(page)).toEqual(paused);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.clock.runFor(100);
  const resumed = await inspect(page);
  expect(resumed.elapsedSeconds).toBeGreaterThan(paused.elapsedSeconds);
  expect(resumed.player.positionTiles).toEqual(paused.player.positionTiles);
  expect(resumed.zoom).toBe(paused.zoom);
  expect(resumed.elapsedSeconds - paused.elapsedSeconds).toBeLessThan(0.2);
  await page.getByRole("button", { name: "Home", exact: true }).focus();
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  const unfocused = await inspect(page);
  await page.keyboard.press("d");
  expect((await inspect(page)).player.positionTiles).toEqual(
    unfocused.player.positionTiles,
  );
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  const hidden = await inspect(page);
  await page.clock.runFor(300);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect((await inspect(page)).elapsedSeconds).toBe(hidden.elapsedSeconds);
  expect((await inspect(page)).paused).toBe(true);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.clock.runFor(100);
  expect((await inspect(page)).elapsedSeconds).toBeGreaterThan(
    hidden.elapsedSeconds,
  );
});

test("real Phaser ticks pursue, fire, register hits and reduce health", async ({
  page,
}) => {
  await launch(page);
  const initial = await inspect(page);
  await expect
    .poll(async () => (await inspect(page)).volleysFired, { timeout: 6000 })
    .toBeGreaterThanOrEqual(4);
  const burst = await inspect(page);
  expect(centreDistance(burst.enemies[0].positionTiles)).toBeLessThan(
    centreDistance(initial.enemies[0].positionTiles),
  );
  expect(burst.shards.length).toBeGreaterThanOrEqual(16);
  // The 4.3225-tile arena puts the player within one volley's reach, so the
  // run ends (about 0.77 s after the first volley) before a shard's 1.5 s
  // reversal; the next test observes the reversal under god mode.
  // Hit numbers fade in real time, so the snapshot is the one the poll accepted.
  let hit = await inspect(page);
  await expect
    .poll(
      async () => {
        hit = await inspect(page);
        return hit.hitNumbers.length;
      },
      { timeout: 4000, intervals: [50] },
    )
    .toBeGreaterThan(0);
  expect(hit.hitsTaken).toBeGreaterThan(0);
  expect(hit.audio.requests).toBe(hit.hitsTaken);
  expect(hit.audio.played).toBeGreaterThan(0);
  expect(hit.player.healthHp).toBeLessThan(775);
  expect(hit.hitNumbers.length).toBeGreaterThan(0);
  expect(
    hit.hitNumbers
      .filter((number) => number.shardId !== null)
      .every((number) => number.damageHp === 128 && number.text === "-128"),
  ).toBe(true);
  expect(hit.shards.some((shard) => shard.hasHitPlayer)).toBe(true);
  expect(
    hit.shards.every((shard) => shard.ageSeconds < shard.lifetimeSeconds),
  ).toBe(true);
  await page.keyboard.press("Escape");
  const frozen = (await inspect(page)).hitNumbers;
  await waitAnimationFrames(page, 15); // about 250 ms at 60 Hz
  expect((await inspect(page)).hitNumbers).toEqual(frozen);
  expect((await retrySnapshot(page)).hitNumbers).toEqual([]);
});

test("enemy damage numbers appear white above the enemy", async ({
  page,
}) => {
  test.setTimeout(240_000); // 360 real Phaser frames of the worm fight are slow
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Debug", exact: true }).click();
  await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
  await page.getByRole("button", { name: "Close debug" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  // Aim the always-on weapon at the enemy: the aim is the pointer direction from
  // the canvas centre, which is the player (the camera starts unrotated).
  const start = await inspect(page);
  const box = (await page.locator("canvas").boundingBox())!;
  const toEnemy = {
    x: start.enemies[0].positionTiles.x - start.player.positionTiles.x,
    y: start.enemies[0].positionTiles.y - start.player.positionTiles.y,
  };
  const length = Math.hypot(toEnemy.x, toEnemy.y);
  await page.mouse.move(
    box.x + box.width / 2 + (toEnemy.x / length) * 100,
    box.y + box.height / 2 + (toEnemy.y / length) * 100,
  );
  const cap = (await sourceExport(
    page,
    "src/game/phaser/presentation.ts",
    "presentation",
  )) as { hitNumbers: { maxPerEntity: number } };
  const maxPerEntity = cap.hitNumbers.maxPerEntity;
  const pixelsPerTile = (await sourceExport(
    page,
    "src/game/phaser/presentation.ts",
    "pixelsPerTile",
  )) as number;
  // The weapon sums damage per 0.25 s window and numbers live 0.9 s, so only
  // about four coexist per enemy and the cap of 16 never binds. The page's
  // `presentation` module is the app's own instance (same URL), and the number
  // field holds its `hitNumbers` object by reference, so lengthening the
  // lifetime here lets more than the cap's worth coexist. No production change.
  await page.evaluate(async () => {
    const module = await import(
      /* @vite-ignore */ new URL("src/game/phaser/presentation.ts", document.baseURI).href
    );
    module.presentation.hitNumbers.lifetimeSeconds = 60;
  });
  // Top edge of an enemy body, in tiles relative to its centre, from its data.
  const topOffsetTiles = new Map<string, number>();
  const topOffsetOf = async (archetypeId: string) => {
    if (!topOffsetTiles.has(archetypeId))
      topOffsetTiles.set(
        archetypeId,
        await page.evaluate(async (id) => {
          const module = await import(
            /* @vite-ignore */ new URL("src/game/config/encounter.ts", document.baseURI).href
          );
          const config = module.encounterConfigOf("crystal-worm");
          const vertices = module.archetypeOf(config, id).verticesTiles as { y: number }[];
          return Math.min(...vertices.map((vertex) => vertex.y));
        }, archetypeId),
      );
    return topOffsetTiles.get(archetypeId)!;
  };
  let sawNumber = false;
  // Enemies can die (or others spawn) while numbers fade; keep each enemy's last seen top edge.
  const enemyTopWorldY = new Map<string | number, number>();
  const mostByGroup = new Map<string | number, number>();
  // Inspect every sixth frame (100 ms): well under the 0.25 s window, so peaks are seen.
  for (let step = 0; step < 60; step++) {
    await page.clock.runFor(controlledFrameMilliseconds * 6);
    const view = await inspect(page);
    for (const e of view.enemies)
      enemyTopWorldY.set(
        e.id,
        (e.positionTiles.y + (await topOffsetOf(e.archetypeId))) * pixelsPerTile,
      );
    const numbers = view.hitNumbers.filter((n) => n.shardId === null);
    const counts = new Map<string | number, number>();
    for (const number of numbers) {
      sawNumber = true;
      counts.set(number.capGroupId, (counts.get(number.capGroupId) ?? 0) + 1);
      expect(number.color).toBe(palette.enemyHitNumber.fill);
      expect(number.text).toMatch(/^-\d+$/);
      // Screen y grows downward: above the enemy means the number's bottom edge
      // (text origin is bottom-centre) is at a smaller world y than the enemy's top edge.
      expect(number.textWorldY).toBeLessThan(enemyTopWorldY.get(number.capGroupId)!);
    }
    for (const [group, count] of counts) {
      expect(count).toBeLessThanOrEqual(maxPerEntity);
      mostByGroup.set(group, Math.max(mostByGroup.get(group) ?? 0, count));
    }
  }
  expect(sawNumber).toBe(true);
  // The cap binds: some enemy reached exactly the cap and none went above it.
  expect(Math.max(...mostByGroup.values())).toBe(maxPerEntity);
});

test("real Phaser shards reverse under god mode in the smaller arena", async ({
  page,
}) => {
  // Without god mode the first volley ends the run before the 1.5 s reversal.
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Debug", exact: true }).click();
  await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
  await page.getByRole("button", { name: "Close debug" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  await expect
    .poll(
      async () =>
        (await inspect(page)).shards.some((shard) => shard.hasReversed),
      { timeout: 6000 },
    )
    .toBe(true);
  const reversed = (await inspect(page)).shards.filter(
    (shard) => shard.hasReversed,
  );
  expect(
    reversed.every((shard) => shard.ageSeconds >= shard.reversalAgeSeconds),
  ).toBe(true);
});

for (const mode of ["muted", "unavailable"] as const) {
  test(`${mode} audio never blocks hits, results or retry`, async ({
    page,
  }) => {
    // The stepped frames are CPU-bound (software rendering), so the cost
    // follows the canvas size: a phone-sized viewport halves the wall time and
    // keeps the test well inside the 30 s default.
    await page.setViewportSize({ width: 390, height: 844 });
    if (mode === "unavailable")
      await page.addInitScript(() => {
        Object.defineProperty(window, "AudioContext", { value: undefined });
        Object.defineProperty(window, "webkitAudioContext", {
          value: undefined,
        });
      });
    // Step simulated frames to the first hit and the death instead of
    // playing them in real time.
    await launch(page, false);
    if (mode === "muted") {
      await page.getByRole("checkbox", { name: "Mute hit audio" }).check();
      await page.getByRole("button", { name: "Resume", exact: true }).click();
    }
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).hitNumbers.length,
        (hits) => hits > 0,
        80, // measured: 14-15 frames to the first seeded hit elsewhere
      ),
    ).toBeGreaterThan(0);
    const silent = await inspect(page);
    expect(silent.audio.requests).toBe(silent.hitsTaken);
    expect(silent.audio.played).toBe(0);
    if (mode === "muted") {
      await page.getByRole("checkbox", { name: "Mute hit audio" }).uncheck();
      await page.getByRole("button", { name: "Resume", exact: true }).click();
      expect(
        await stepUntil(
          page,
          async () => (await inspect(page)).audio.played,
          (played) => played > 0,
          80, // a hit every few frames once firing
        ),
      ).toBeGreaterThan(0);
    }
    const results = page.getByRole("region", { name: "Attempt complete" });
    expect(
      await stepUntil(page, () => results.isVisible(), (shown) => shown, 250),
    ).toBe(true);
    await page.clock.resume();
    const ended = await inspect(page);
    expect(ended.audio.requests).toBe(ended.hitsTaken);
    expect(ended.audio.activeVoices).toBeLessThanOrEqual(4);
    const reset = await retrySnapshot(page);
    expect(reset.audio).toMatchObject({
      requests: 0,
      played: 0,
      activeVoices: 0,
    });
    expect(reset.hitNumbers).toEqual([]);
  });
}

for (const phase of ["countdown", "playing", "paused"] as const) {
  test(`Controls isolates ${phase} and requires explicit Resume without catch-up`, async ({
    page,
  }) => {
    await page.goto(seededUrl());
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect
      .poll(async () => (await inspect(page))?.sessionPhase)
      .toBe("countdown");
    // finishCountdown advances the fake clock deterministically; waiting on
    // the real 3s countdown overran the default 5s expect timeout in CI.
    if (phase !== "countdown") await finishCountdown(page);
    if (phase === "paused") await page.keyboard.press("Escape");
    const canvas = await page.locator("canvas").elementHandle();
    await page.keyboard.down("w");
    const opener = page.getByRole("button", { name: "Controls", exact: true });
    await opener.click();
    await expect(page.getByRole("dialog", { name: "Controls" })).toBeVisible();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const frozen = await inspect(page);
    for (const key of ["a", "s", "d", "r", "o", "p"])
      await page.keyboard.press(key);
    await page.clock.runFor(250);
    const unchanged = (state: Inspection) => ({
      player: state.player,
      enemies: state.enemies,
      shards: state.shards,
      ticks: state.ticksElapsed,
      zoom: state.zoom,
      attemptId: state.attemptId,
      countdown: state.countdownRemainingSeconds,
    });
    expect(unchanged(await inspect(page))).toEqual(unchanged(frozen));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(page.getByLabel("Paused overlay")).toBeVisible();
    await page.clock.runFor(200);
    expect((await inspect(page)).sessionPhase).toBe("paused");
    expect(unchanged(await inspect(page))).toEqual(unchanged(frozen));
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    await page.clock.runFor(200);
    const resumed = await inspect(page);
    expect(resumed.player.positionTiles).toEqual(frozen.player.positionTiles);
    expect(resumed.attemptId).toBe(frozen.attemptId);
    if (phase === "countdown") {
      expect(resumed.sessionPhase).toBe("countdown");
      expect(resumed.countdownRemainingSeconds).toBeGreaterThan(
        frozen.countdownRemainingSeconds - 0.4,
      );
    } else {
      expect(resumed.sessionPhase).toBe("playing");
      expect(resumed.elapsedSeconds - frozen.elapsedSeconds).toBeGreaterThan(0);
      expect(resumed.elapsedSeconds - frozen.elapsedSeconds).toBeLessThan(0.4);
    }
    await page.keyboard.up("w");
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
    expect(resumed.keydownListeners).toBe(1);
  });
}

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
  await page.keyboard.down("d");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeGreaterThan(0.5);
  const moving = await inspect(page);
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeGreaterThan(moving.player.positionTiles.x + 1);
  const after = await inspect(page);
  await page.keyboard.up("d");
  expect(
    (after.player.positionTiles.x - moving.player.positionTiles.x) /
      (after.elapsedSeconds - moving.elapsedSeconds),
  ).toBeCloseTo(7.0613333333, 6);
  await expect
    .poll(async () => (await inspect(page)).volleysFired)
    .toBeGreaterThan(0);
  const firing = await inspect(page);
  const first = firing.shards.find((shard) => shard.id === 1)!;
  expect(firing.elapsedSeconds - first.ageSeconds).toBeCloseTo(2, 10);
});

for (const width of [1440, 390]) {
  for (const zoom of [0.25, 1, 3]) {
    test(`real hit feedback stays readable at ${zoom}x zoom at ${width}px`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await launch(page, false);
      const current = (await inspect(page)).zoom;
      for (
        let press = 0;
        press < Math.round(Math.abs(zoom - current) / 0.125);
        press++
      )
        await page.keyboard.press(zoom < current ? "o" : "p");
      await retrySnapshot(page);
      expect(
        await stepUntil(
          page,
          async () => (await inspect(page)).hitNumbers.length,
          (hits) => hits > 0,
          80, // measured: 14-15 frames
        ),
      ).toBeGreaterThan(0);
      await page.keyboard.press("Escape");
      const state = await inspect(page);
      expect(state.zoom).toBe(zoom);
      expect(state.hitNumbers.length).toBeGreaterThan(0);
      for (const number of state.hitNumbers.filter(
        (hitNumber) => hitNumber.shardId !== null,
      )) {
        expect(number.text).toBe("-128");
        expect(number.widthCssPixels).toBeGreaterThan(30);
        expect(number.widthCssPixels).toBeLessThan(70);
        expect(number.heightCssPixels).toBeGreaterThan(15);
        expect(number.heightCssPixels).toBeLessThan(40);
      }
      await page.screenshot({
        path: testInfo.outputPath(`feedback-${width}-${zoom}.png`),
        fullPage: true,
      });
      await expect
        .poll(async () => (await renderedPixels(page)).hitText, {
          intervals: [50],
        })
        .toBeGreaterThan(5);
      await page.getByRole("button", { name: "Resume", exact: true }).click();
    });
  }
}

for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  test(`renders readable nonblank arena at ${viewport.width}px without layout overlap`, async ({
    page,
  }, testInfo) => {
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
      .poll(async () => (await inspect(page))?.sessionPhase)
      .toBe("countdown");
    const countdownBox = await page
      .getByRole("region", { name: "Encounter", exact: true })
      .boundingBox();
    const camera = await page.evaluate(async () => {
      const path = new URL("src/game/config/encounter.ts", document.baseURI)
        .href;
      return (await import(/* @vite-ignore */ path)).ENCOUNTER_CONFIG.camera;
    });
    for (const target of [
      camera.minZoom,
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
      await expect.poll(async () => (await inspect(page)).zoom).toBe(target);
      await expect
        .poll(async () => (await renderedPixels(page)).player)
        .toBeGreaterThan(10);
      await expect
        .poll(async () => (await renderedPixels(page)).healthBar)
        .toBeGreaterThan(150);
      await page.screenshot({
        path: testInfo.outputPath(`geometry-${viewport.width}-${target}.png`),
        fullPage: true,
      });
    }
    await expect
      .poll(async () => (await inspect(page)).elapsedSeconds)
      .toBeGreaterThan(0);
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
    await expect
      .poll(async () => (await inspect(page)).shards.length, { timeout: 6000 })
      .toBeGreaterThan(0);
    const state = await inspect(page);
    const arenaBox = await page
      .getByRole("region", { name: "Encounter", exact: true })
      .boundingBox();
    expect(state.viewport.width).toBe(arenaBox!.width);
    let pixels = await renderedPixels(page);
    if (viewport.width > 600)
      await expect
        .poll(async () => {
          pixels = await renderedPixels(page);
          return pixels.enemy;
        })
        .toBeGreaterThan(10);
    // Shards draw above bodies and can cover the small player for a frame, so
    // poll for a sample that shows it instead of asserting on a single frame
    // (SAFE-39: one 390px sample read 0 on CI).
    await expect
      .poll(async () => {
        pixels = await renderedPixels(page);
        return pixels.player;
      })
      .toBeGreaterThan(10);
    // Pursuit brings the enemy into a viewport only ~11 tiles tall, and
    // shards cover bodies, so wait for one sample that shows both.
    await expect
      .poll(
        async () => {
          pixels = await renderedPixels(page);
          return viewport.width > 600
            ? Math.min(pixels.shards, pixels.enemy)
            : pixels.shards;
        },
        { timeout: 25000 },
      )
      .toBeGreaterThan(10);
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

test("a direct Queen ?phase= link starts the requested phase", async ({
  page,
}) => {
  await page.goto(
    `./?seed=${NORTH_SEED}&encounter=killer-bee-queen&phase=2&loop=1`,
  );
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  expect((await inspect(page)).enemyPhaseIds[0]).toBe("phase-3-pond-barrage");
});

// Plan v10 phase 40: the Queen's phase-3 drill starts her at the arena
// centre (step 40.1, replacing the old farthest-from-player 16.2-tile walk
// in), and the centre sits inside Killer Honey's pond, so this one case also
// re-verifies the pond's two already-implemented player-visible effects
// (plan v10 phase 39) in the browser: flat 60 HP/1.0s damage while idle, and
// the 0.75x speed multiplier measured by driving out of the pond onto safe
// floor.
test("a Queen phase-3 drill spawns her at the arena centre; the pond damages an idle player and slows a moving one", async ({
  page,
}) => {
  // About 150 sequential inspect() round trips (each a dynamic import plus an
  // evaluate) take over 30s on a CPU-starved runner, so the default timeout
  // failed this test twice in a row on CI (SAFE-39). Every slice is bounded
  // by its loop, so a longer budget cannot hide a hang.
  test.setTimeout(120_000);
  await page.goto(
    `./?seed=${NORTH_SEED}&encounter=killer-bee-queen&phase=2&loop=1`,
  );
  await page.getByRole("button", { name: "Start", exact: true }).click();
  // Leave the fake clock paused so every measurement advances the simulation
  // by an exact 100ms slice instead of racing real-time poll latency, which
  // made the speed ratio swing between 1.47 and 4.66 on the CI runner.
  await finishCountdown(page, false);

  const spawned = await inspect(page);
  expect(spawned.enemies[0].positionTiles).toEqual({
    x: 0,
    y: 0,
  } satisfies Vector2);

  // Since 2026-11-19 the Queen's player spawns at (3.527, 3.527), off the
  // pond, so walk north-west to the arena centre first. Movement keys are only
  // sampled while the arena itself holds focus.
  await page
    .getByRole("region", { name: "Encounter", exact: true })
    .evaluate((element) => (element as HTMLElement).focus());
  await page.keyboard.down("w");
  await page.keyboard.down("a");
  for (
    let slice = 0;
    slice < 100 && (await inspect(page)).player.positionTiles.x > 0.1;
    slice++
  )
    await page.clock.runFor(20);
  await page.keyboard.up("w");
  await page.keyboard.up("a");
  const centred = await inspect(page);
  expect(Math.abs(centred.player.positionTiles.x)).toBeLessThan(0.3);
  expect(Math.abs(centred.player.positionTiles.y)).toBeLessThan(0.3);

  // Idle in the pond: health falls by exactly HONEY_DAMAGE_HP on each 1.0s
  // tick, in step with hitsTaken.
  const before = await inspect(page);
  let afterHit = before;
  for (
    let slice = 0;
    slice < 20 && afterHit.hitsTaken === before.hitsTaken;
    slice++
  ) {
    await page.clock.runFor(100);
    afterHit = await inspect(page);
  }
  expect(afterHit.hitsTaken).toBe(before.hitsTaken + 1);
  // A wide-ish band, not an exact -60: passive regen keeps ticking between
  // the hit landing and this sample observing it.
  expect(afterHit.player.healthHp).toBeLessThan(before.player.healthHp - 45);
  expect(afterHit.player.healthHp).toBeGreaterThan(before.player.healthHp - 75);

  // Drive east in fixed slices, measuring tiles/second inside the pond
  // (halfDiagonal 3.5 tiles) and on the safe floor beyond it but short of the
  // outer honey ring (7.5-9.5 tiles).
  await page.keyboard.down("d");
  const samples: { x: number; elapsedSeconds: number }[] = [];
  for (let slice = 0; slice < 40; slice++) {
    await page.clock.runFor(100);
    const { player, elapsedSeconds } = await inspect(page);
    samples.push({ x: player.positionTiles.x, elapsedSeconds });
    if (player.positionTiles.x > 7.2) break;
  }
  await page.keyboard.up("d");

  let pondDistance = 0;
  let pondSeconds = 0;
  let floorDistance = 0;
  let floorSeconds = 0;
  for (let index = 1; index < samples.length; index++) {
    const from = samples[index - 1];
    const to = samples[index];
    const seconds = to.elapsedSeconds - from.elapsedSeconds;
    if (seconds <= 0) continue;
    const midpoint = (from.x + to.x) / 2;
    if (midpoint > 0.5 && midpoint < 3.3) {
      pondDistance += to.x - from.x;
      pondSeconds += seconds;
    } else if (midpoint > 3.7 && midpoint < 7.2) {
      floorDistance += to.x - from.x;
      floorSeconds += seconds;
    }
  }
  const speedRatio = pondDistance / pondSeconds / (floorDistance / floorSeconds);
  // The pond is only 3.5 tiles wide, so a window short enough to stay fully
  // inside it also keeps the honey-entry one-step lag (the multiplier starts
  // applying the step AFTER the player first stands in honey) a sizeable
  // share of the measured distance, biasing this ratio above the flat 0.75.
  // A wide band, not a tight match to 0.75, still demonstrates the pond
  // measurably slows the player by something in the honey multiplier's
  // authored 0.50-0.75 range rather than leaving speed unaffected.
  expect(speedRatio).toBeLessThan(0.95);
  expect(speedRatio).toBeGreaterThan(0.6);
});

test("the Home phase panel starts a two-phase one-shot drill at the first selected phase", async ({
  page,
}) => {
  await page.goto(`./?seed=${NORTH_SEED}&encounter=killer-bee-queen`);
  const panel = page.getByRole("complementary", { name: "Phase selection" });
  await expect(panel).toBeVisible();
  await panel
    .getByRole("checkbox", { name: "Phase 3 - Pond Barrage" })
    .check();
  await panel
    .getByRole("checkbox", { name: "Phase 5 - Color Return" })
    .check();
  const loop = panel.getByRole("checkbox", { name: "Loop" });
  await expect(loop).toBeChecked();
  await loop.uncheck();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  const state = await inspect(page);
  expect(state.rulesVersion).toBe(`${QUEEN_RULES_VERSION}-drill-p2-4-once`);
  expect(state.enemyPhaseIds[0]).toBe("phase-3-pond-barrage");
});

test("the live phase panel pauses, applies, resumes, and handles result/retry/home", async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  await page.goto(`./?seed=${NORTH_SEED}&encounter=killer-bee-queen`);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);

  const phasesButton = page.getByRole("button", {
    name: "Phases",
    exact: true,
  });
  await expect(phasesButton).toHaveAttribute("aria-expanded", "false");
  const beforeLayout = await page.evaluate(() => {
    const arena = document
      .querySelector('[aria-label="Encounter"]')!
      .getBoundingClientRect();
    const canvas = document
      .querySelector('[aria-label="Encounter"] canvas')!
      .getBoundingClientRect();
    return {
      arenaWidth: arena.width,
      canvasWidth: canvas.width,
      arenaRight: arena.right,
    };
  });
  await phasesButton.click();
  await expect(phasesButton).toHaveAttribute("aria-expanded", "true");

  const panel = page.getByRole("complementary", { name: "Phase selection" });
  await expect(panel).toBeVisible();
  expect((await inspect(page)).paused).toBe(true);

  // The panel overlays the right 320 px; the arena, canvas and camera do not
  // reflow or recenter.
  const layout = await page.evaluate(() => {
    const arena = document
      .querySelector('[aria-label="Encounter"]')!
      .getBoundingClientRect();
    const canvas = document
      .querySelector('[aria-label="Encounter"] canvas')!
      .getBoundingClientRect();
    const phasePanel = document
      .querySelector("#phase-selector")!
      .getBoundingClientRect();
    return {
      arenaWidth: arena.width,
      canvasWidth: canvas.width,
      arenaRight: arena.right,
      panelLeft: phasePanel.left,
      panelRight: phasePanel.right,
      panelWidth: phasePanel.width,
    };
  });
  const viewportWidth = page.viewportSize()!.width;
  expect(layout.arenaWidth).toBe(beforeLayout.arenaWidth);
  expect(layout.canvasWidth).toBe(beforeLayout.canvasWidth);
  expect(layout.canvasWidth).toBe(layout.arenaWidth);
  expect(layout.arenaRight).toBe(viewportWidth);
  expect(layout.panelWidth).toBe(320);
  expect(layout.panelRight).toBeCloseTo(layout.arenaRight, 0);
  expect(layout.panelLeft).toBeCloseTo(layout.arenaRight - 320, 0);
  const framed = await inspect(page);
  expect(framed.viewport.width).toBe(beforeLayout.canvasWidth);
  expect(framed.camera.x).toBeCloseTo(framed.player.positionTiles.x, 1);
  expect(framed.camera.y).toBeCloseTo(framed.player.positionTiles.y, 1);

  await expect(panel.getByLabel("Now playing")).toBeVisible();

  await panel
    .getByRole("checkbox", { name: "Phase 3 - Pond Barrage" })
    .check();
  await panel.getByRole("checkbox", { name: "Loop" }).uncheck();
  await panel.getByRole("button", { name: "Apply", exact: true }).click();
  expect((await inspect(page)).paused).toBe(true);
  expect((await inspect(page)).enemyPhaseIds[0]).toBe("phase-3-pond-barrage");
  await expect(panel).toBeVisible();
  await expect(panel.getByLabel("Now playing")).toContainText(
    "Phase 3 - Pond Barrage",
  );
  await page.screenshot({
    path: testInfo.outputPath("live-phase-panel.png"),
    fullPage: true,
  });

  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page)).paused)
    .toBe(false);
  await expect(panel).not.toBeVisible();

  expect(
    await stepUntil(
      page,
      async () => (await inspect(page)).sessionPhase,
      (phase) => phase === "ended",
      65, // measured: 13 one-second frames (re-measured in phase 107)
      1000,
    ),
  ).toBe("ended");
  const results = page.getByRole("region", { name: "Attempt complete" });
  await expect(results).toBeVisible();

  await results.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(panel).not.toBeVisible();
  await page.getByRole("button", { name: "Phases", exact: true }).click();
  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole("checkbox", { name: "Phase 3 - Pond Barrage" }),
  ).toBeChecked();
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await expect(panel).not.toBeVisible();

  await page.getByRole("button", { name: "Home", exact: true }).click();
  const homePanel = page.getByRole("complementary", {
    name: "Phase selection",
  });
  await expect(homePanel).toBeVisible();
  await expect(
    homePanel.getByRole("radio", { name: "Full fight" }),
  ).toBeChecked();
  await expect(
    homePanel.getByRole("checkbox", { name: "Phase 3 - Pond Barrage" }),
  ).not.toBeChecked();
});

test("the Crystal Worm Debug panel drops the phase drill and keeps Next sub-phase a no-op", async ({
  page,
}) => {
  await page.goto(`./?seed=${NORTH_SEED}&encounter=crystal-worm`);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await page.getByRole("button", { name: "Debug", exact: true }).click();
  const debug = page.getByRole("complementary", { name: "Enemy debug tools" });
  await expect(debug).toBeVisible();
  await expect(debug.getByLabel("Jump to phase")).toHaveCount(0);
  await expect(
    debug.getByRole("checkbox", { name: "Loop this phase" }),
  ).toHaveCount(0);
  await expect(debug.getByText("Phase drill")).toHaveCount(0);
  expect((await inspect(page)).enemies[0].subPhaseIndex).toBe(0);

  await debug.getByRole("button", { name: "Next sub-phase" }).click();

  expect((await inspect(page)).enemies[0].subPhaseIndex).toBe(0);
});

test("the Killer Bee Queen renders per-family pixel-art shards", async ({
  page,
}, testInfo) => {
  await page.goto(
    `./?seed=${NORTH_SEED}&encounter=killer-bee-queen&phase=0&loop=1`,
  );
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  expect(
    await stepUntil(
      page,
      async () => (await renderedPixels(page)).shards,
      (shards) => shards > 10,
      50, // measured: 10 frames
    ),
  ).toBeGreaterThan(10);
  const pixels = await renderedPixels(page);
  expect(pixels.shardColoursSeen.length).toBeGreaterThan(2);
  const pixelState = await inspect(page);
  const liveFamilies = new Set(
    pixelState.shards
      .map((shard) => appearanceByProjectile.get(shard.projectileId))
      .filter(
        (family): family is string =>
          family !== undefined && !bombAppearanceIds.has(family),
      ),
  );
  expect(liveFamilies.size).toBeGreaterThan(1);
  expect(pixelState.fallbackShards).toBe(0);
  expect(pixels.shardColoursSeen).not.toContain(0xffdf69);
  expect(pixels.shardColoursSeen).not.toContain(0xc9a948);
  await page.screenshot({
    path: testInfo.outputPath("queen-pixel-shards.png"),
    fullPage: true,
  });
  await testInfo.attach("queen-pixel-shards", {
    path: testInfo.outputPath("queen-pixel-shards.png"),
    contentType: "image/png",
  });
});

test("the Killer Bee Queen plays a bomb detonation effect", async ({
  page,
}, testInfo) => {
  await page.goto(
    `./?seed=${NORTH_SEED}&encounter=crystal-worm&phase=6&loop=1`,
  );
  await page.getByRole("button", { name: "Debug", exact: true }).click();
  await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
  await page.getByRole("button", { name: "Close debug" }).click();
  await page.getByRole("radio", { name: "Killer Bee Queen" }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  expect(
    await stepUntil(
      page,
      async () => {
        const state = await inspect(page);
        return state.bombsDetonated > 0 && state.bombExplosionsActive > 0;
      },
      (exploding) => exploding,
      220, // measured: 9 50-millisecond frames (re-measured in phase 107)
      50,
    ),
  ).toBe(true);
  expect((await inspect(page)).bombExplosionFramesDrawn).toBeGreaterThan(0);
  await page.screenshot({
    path: testInfo.outputPath("queen-bomb-detonation.png"),
    fullPage: true,
  });
  await testInfo.attach("queen-bomb-detonation", {
    path: testInfo.outputPath("queen-bomb-detonation.png"),
    contentType: "image/png",
  });
  await page.clock.runFor(300);
  const afterCleanup = await inspect(page);
  expect(afterCleanup.bombExplosionsActive).toBe(0);
  expect(afterCleanup.phase).toBe("playing");
  expect(afterCleanup.player.healthHp).toBeGreaterThan(0);
});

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
  await page.getByRole("link", { name: "Video tagger", exact: true }).click();
  await expect(tagger).toBeVisible();
  expect(errors).toEqual([]);
});

test("the tagger preview panel shows, resizes and persists without a video", async ({
  page,
}) => {
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  const study = {
    schemaVersion: 2,
    encounterId: "killer-bee-queen",
    provenance: {
      sourceUrl: null,
      fileName: "preview.mp4",
      frameRate: 30,
      durationSeconds: 60,
    },
    recordedAt: "2026-11-05T12:00:00.000Z",
    tags: [
      {
        timeSeconds: 10,
        phaseIndex: 0,
        spriteId: "bee-shot",
        pattern: "fixed-ring",
        shots: 4,
      },
    ],
  };
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "study.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(study)),
  });
  const tagStep = page.getByRole("button", { name: /^Attacks/ });
  await tagStep.click();
  const canvas = page.getByLabel("Tag preview canvas");
  const side = async () => {
    const box = (await canvas.boundingBox())!;
    return [Math.round(box.width), Math.round(box.height)];
  };
  await expect(canvas).toBeVisible();
  await expect.poll(side).toEqual([480, 480]);
  await expect(page.getByText("Open a video to see the preview")).toBeVisible();

  await page.getByRole("button", { name: "Hide preview" }).click();
  await expect(canvas).toHaveCount(0);
  await page.getByRole("button", { name: "Show preview" }).click();
  await expect(canvas).toBeVisible();

  await page.getByRole("button", { name: "Small", exact: true }).click();
  await expect.poll(side).toEqual([320, 320]);
  await page.getByRole("button", { name: "Large", exact: true }).click();
  await expect.poll(side).toEqual([720, 720]);

  await page.getByRole("button", { name: "Video size large" }).click();
  await page.getByRole("button", { name: "Hide preview" }).click();
  await page.reload();
  await tagStep.click();
  await expect(
    page.getByRole("button", { name: "Video size large" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(canvas).toHaveCount(0);
  await page.getByRole("button", { name: "Show preview" }).click();
  await expect.poll(side).toEqual([720, 720]);
});

test("the attack editor edits a track whose attack id repeats in another phase", async ({
  page,
}) => {
  // The committed study's phase 1 track "blue-bomb-ring" shares its attack id
  // with the phase 2 track "blue-bomb-ring-2". The game only requires attack
  // ids to be unique within one phase, so the edit must be accepted.
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  await page
    .locator('input[type="file"][accept*="json"]')
    .setInputFiles(
      fileURLToPath(new URL("../../docs/killer-bee-queen-study-TFclwuPtC94.json", import.meta.url)),
    );
  await page.getByRole("button", { name: /^Attacks/ }).click();
  await page
    .getByRole("list", { name: "Attack tracks" })
    .getByRole("button", { name: /^1 .*blue-bomb-ring phase-1/ })
    .click();
  const editor = page.getByRole("group", { name: "Editing blue-bomb-ring" });
  const arms = editor.getByLabel("Arms of blue-bomb-ring");
  await expect(arms).toHaveValue("8");
  await arms.fill("6");
  await arms.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(arms).toHaveValue("6");
});

test("the structure step marks a boundary, a telegraph end and an invulnerable span by key", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  await loadTestClip(page);
  await page.getByRole("button", { name: /^Structure/ }).click();
  const frameTime = async () =>
    Number.parseFloat((await page.getByLabel("Current frame time").textContent()) ?? "0");
  const goTo = async (seconds: string) => {
    await page.getByLabel("Go to time").fill(seconds);
    await page.getByLabel("Go to time").press("Enter");
    await expect.poll(frameTime).toBeGreaterThan(Number(seconds) - 0.1);
    await expect(page.getByRole("button", { name: /^Segment starts here/ })).toBeEnabled();
  };
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(frameTime).toBeGreaterThan(0.2);
  await page.getByRole("button", { name: "Pause", exact: true }).click();

  const structure = page.getByRole("region", { name: "Structure" });
  await goTo("0.5");
  await page.keyboard.press("s");
  await expect(structure.getByRole("combobox", { name: /^Segment of boundary/ })).toHaveCount(1);
  await goTo("1");
  await page.keyboard.press("t");
  await expect(structure.getByRole("cell", { name: /s, \d+ frames/ })).toBeVisible();
  await page.keyboard.press("i");
  await expect(structure.getByRole("button", { name: /Invulnerable ends here/ })).toBeVisible();
  await goTo("1.5");
  await page.keyboard.press("i");
  await expect(structure.getByText(/long/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Structure/ })).toContainText("1 boundary");

  // E20: a click in a track's row selects that track.
  const rows = page.getByLabel("Timeline tracks");
  const box = (await rows.boundingBox())!;
  await rows.click({ position: { x: box.width / 2, y: 14 * 2 + 7 } });
  await expect(rows).not.toHaveAttribute("data-selected-row", "scratch");
});

test("the attacks step marks volleys by key and deletes an end mark", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  await loadTestClip(page);
  const frameTime = async () =>
    Number.parseFloat((await page.getByLabel("Current frame time").textContent()) ?? "0");
  const goTo = async (seconds: string) => {
    await page.getByLabel("Go to time").fill(seconds);
    await page.getByLabel("Go to time").press("Enter");
    await expect
      .poll(frameTime, { timeout: 20_000 })
      .toBeGreaterThan(Number(seconds) - 0.1);
    await waitAnimationFrames(page, 36); // about 600 ms at 60 Hz
  };
  await page.getByRole("button", { name: /^Structure/ }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(frameTime).toBeGreaterThan(0.2);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await goTo("0.1");
  await page.keyboard.press("s");

  await page.getByRole("button", { name: /^Attacks/ }).click();
  await page.getByRole("heading", { name: "Attack tracks" }).click();
  await page.keyboard.press("1");
  const tracks = page.getByRole("list", { name: "Attack tracks" });
  await expect(tracks.getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
  const marks = page.getByRole("table", { name: /^Marks of / });
  for (const time of ["0.5", "1", "1.5"]) {
    await goTo(time);
    await page.keyboard.press("Enter");
  }
  await expect(marks.getByRole("row")).toHaveCount(4);
  await page.keyboard.press("x");
  await expect(page.getByText(/^End mark at 1\.\d{3} s/)).toBeVisible();
  await page.keyboard.press("Delete");
  await expect(marks.getByRole("row")).toHaveCount(3);
  // Plan V23 Q17 removed the fit and every Accept control.
  await expect(page.getByRole("button", { name: /^Accept/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Attacks/ })).toContainText("2 marks on 1 tracks");
});

test.describe("timeline tagger", () => {
  test("boundaries, marks and a span are recorded by key, and Reconcile copies the monster file", async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("./?tagger=1");
    const dismiss = page.getByRole("button", { name: "Dismiss list" });
    if (await dismiss.isVisible()) await dismiss.click();
    await loadTestClip(page);
    const frameTime = async () =>
      Number.parseFloat((await page.getByLabel("Current frame time").textContent()) ?? "0");
    const goTo = async (seconds: string) => {
      await page.getByLabel("Go to time").fill(seconds);
      await page.getByLabel("Go to time").press("Enter");
      await expect
        .poll(frameTime, { timeout: 20_000 })
        .toBeGreaterThan(Number(seconds) - 0.1);
      await waitAnimationFrames(page, 36); // about 600 ms at 60 Hz
    };
    await page.getByRole("button", { name: /^Structure/ }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect.poll(frameTime).toBeGreaterThan(0.2);
    await page.getByRole("button", { name: "Pause", exact: true }).click();

    const structure = page.getByRole("region", { name: "Structure" });
    for (const time of ["0.2", "0.4"]) {
      await goTo(time);
      await page.keyboard.press("s");
    }
    await expect(structure.getByRole("combobox", { name: /^Segment of boundary/ })).toHaveCount(2);

    await page.getByRole("button", { name: /^Attacks/ }).click();
    await page.getByRole("heading", { name: "Attack tracks" }).click();
    await page.keyboard.press("1");
    for (const time of ["0.8", "1.2", "1.6"]) {
      await goTo(time);
      await page.keyboard.press("Enter");
    }
    await expect(page.getByRole("table", { name: /^Marks of / }).getByRole("row")).toHaveCount(4);
    await expect(page.getByRole("button", { name: /^Attacks/ })).toContainText("3 marks on 1 tracks");

    await page.getByRole("button", { name: /^Structure/ }).click();
    await goTo("2");
    await page.keyboard.press("i");
    await goTo("2.4");
    await page.keyboard.press("i");
    await expect(structure.getByText(/long/)).toHaveCount(1);

    await page.getByRole("button", { name: /^Reconcile/ }).click();
    const reconcile = page.getByRole("region", { name: "Reconcile" });
    await expect(
      reconcile.getByRole("list", { name: "Warnings" }).or(reconcile.getByText("No warnings.")),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Reconcile/ })).toContainText(/\d+ warnings?/);
    await reconcile.getByRole("button", { name: "Copy file" }).click();
    await expect(reconcile.getByRole("status")).toHaveText("Copied.");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('"id": "blue-bomb-ring"');
    await expect(reconcile.getByLabel("Monster file text")).toHaveValue(/"id": "blue-bomb-ring"/);
  });
});

test("a legacy study converts with a notice and a reload restores the v6 session", async ({
  page,
}) => {
  await page.goto("./?tagger=1");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  const legacy = {
    schemaVersion: 2,
    encounterId: "killer-bee-queen",
    provenance: { sourceUrl: null, fileName: "legacy.mp4", frameRate: 30, durationSeconds: 60 },
    recordedAt: "2026-11-05T12:00:00.000Z",
    tags: [
      { timeSeconds: 10, phaseIndex: 2, spriteId: "bee-shot", pattern: "fixed-ring", shots: 4 },
    ],
  };
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(legacy)),
  });
  await expect(page.getByRole("status").filter({ hasText: /was converted/ })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  // An edit makes the study dirty, so the autosave writes a current-version
  // draft.
  await page.getByLabel(/presented frame rate/i).fill("60");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(window.localStorage)
          .filter((key) => key.startsWith("dodge-hell-training.tagger-session."))
          .map((key) => JSON.parse(window.localStorage.getItem(key)!).draftVersion),
      ),
    )
    .toEqual([
      await sourceExport(page, "src/research/taggerSessions.ts", "SESSION_DRAFT_VERSION"),
    ]);
  await page.reload();
  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("button", { name: /^Structure/ }).click();
  await expect(page.getByRole("button", { name: /^Structure/ })).toContainText("1 boundary");
  await expect(page.getByRole("button", { name: /^Attacks/ })).toContainText("1 marks on 1 tracks");
});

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

test("Loom starts with its core, its shuttles and its wall posts (plan V40 phase 124)", async ({
  page,
}) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  const loom = encounterData.encounters.loom;
  const entry = loomCoreData.phases[0].spawns;
  const countOf = (archetype: string) =>
    entry.find((spawn) => spawn.archetype === archetype)!.count;
  await page.goto(`./?seed=${NORTH_SEED}&encounter=loom`);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
  // Spawns happen on core entry; wait on observable enemy counts, not time.
  const total = 1 + countOf("loom-shuttle") + countOf("loom-post");
  await expect
    .poll(async () => (await inspect(page))?.enemies.length ?? 0, { timeout: 60_000 })
    .toBe(total);
  const enemies = (await inspect(page)).enemies;
  const count = (archetype: string) =>
    enemies.filter((enemy) => enemy.archetypeId === archetype).length;
  expect(count(loom.primaryArchetype)).toBe(1);
  expect(count("loom-shuttle")).toBe(countOf("loom-shuttle"));
  expect(count("loom-post")).toBe(countOf("loom-post"));
});
