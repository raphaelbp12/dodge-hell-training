import { expect, type Page } from "@playwright/test";
import { readCanvasPixels } from "./canvas-pixels.ts";
import appearanceData from "../src/game/data/projectile-appearances.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import pixelArt from "../src/ui/art/pixel-art.json" with { type: "json" };
import projectileData from "../src/game/data/projectiles.json" with { type: "json" };
import { hexToNumber, palette } from "../src/game/config/palette.ts";
import { decorColours } from "../src/game/phaser/fx/decor/palette.ts";
import type { EnemyState, PlayerState, SessionPhase, ShardState, Vector2 } from "../src/game/models.ts";
import type { AttemptResult } from "../src/game/session/session.ts";
import { CUSTOM_BOSSES_STORAGE_KEY } from "../src/storage/featureFlags.ts";

/**
 * `T` whose fields may also hold a Playwright asymmetric matcher such as
 * `expect.any(Number)`. Used with `satisfies` on exact expectations, it still
 * makes tsc report a field the model gains or drops.
 */
export type Matching<T> = { [Key in keyof T]: T[Key] | ReturnType<typeof expect.any> };

// Derived from the authored data so a rulesVersion bump cannot leave a copy
// behind (lint rule test-drift/no-hardcoded-rules-version).
export const WORM_RULES_VERSION = encounterData.encounters["crystal-worm"].rulesVersion;
export const QUEEN_RULES_VERSION =
  encounterData.encounters["killer-bee-queen"].rulesVersion;

/** The shipped player body's size in tiles, from encounter.json. */
export const PLAYER_BODY_TILES = encounterData.player.body;
export const groundColourValue =hexToNumber(palette.arena.ground);

export const shardColourValues = (() => {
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

export const controlledFrameMilliseconds = 250;
// Spawn geometry (G11-G15), kept in step with app/src/game/data/encounter.json.
export const REPOSITORY_URL = "https://github.com/raphaelbp12/dodge-hell-training";
export const SPAWN_RING_TILES = 0.75 * 4.3225;
// Pins spawn placement so the opening bearing is deterministic. This seed
// reproduces the north opening at (0, -3.241875) to six decimals (plan V34).
export const NORTH_SEED = 229521;
// Step 23.1: the Home screen now defaults to the Killer Bee Queen (K14), but
// this whole spec's shard counts, spawn geometry and timings are authored
// against the Crystal Worm, so every navigation pins that encounter.
export const seededUrl = (path = "./") =>
  `${path}${path.includes("?") ? "&" : "?"}seed=${NORTH_SEED}&encounter=crystal-worm`;
// The Crystal Worm spawns one worm, never repeated (DC-V34-5, plan V34).
export const MAX_CONCURRENT_ENEMIES = 1;
export const LIVE_SHARD_BOUND_PER_ENEMY = 6 * 11 * Math.ceil(3 / 4.9);
/** Distance of a position from the arena centre, in tiles. */
export const centreDistance = (point: Vector2) => Math.hypot(point.x, point.y);

export const bombAppearanceIds = new Set<string>();
export const partsByAppearance = new Map<string, number>();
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
export const partsByProjectile = new Map<string, number>();
export const appearanceByProjectile = new Map<string, string>();
for (const [id, projectile] of Object.entries(projectileData.projectiles)) {
  const appearance = (projectile as { appearance?: string }).appearance;
  if (appearance) appearanceByProjectile.set(id, appearance);
  partsByProjectile.set(
    id,
    Math.max(1, appearance ? partsByAppearance.get(appearance) ?? 1 : 1),
  );
}

export async function installControlledClock(page: Page) {
  await page.clock.install();
  const throttle = process.env.PLAYWRIGHT_CPU_THROTTLE_RATE;
  if (!throttle) return;
  const rate = Number(throttle);
  if (!Number.isFinite(rate) || rate < 1)
    throw new Error("PLAYWRIGHT_CPU_THROTTLE_RATE must be a number >= 1");
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate });
}

// Shape of the diagnostic payload returned by inspectEncounter, described from
// model primitives rather than importing SimulationState.
export type Inspection = {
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
  overlaysVisible: boolean;
  /** Draw-command and text counts of the presentation overlays (V50). */
  drawn: { weaponZoneCommands: number; conditionChips: number; healthBarCommands: number };
  cameraRotationRadians: number;
  cameraRotationTurningSeconds: number;
  camera: Vector2;
  viewport: { width: number; height: number };
  keydownListeners: number;
  timeCounter: {
    text: string;
    visible: boolean;
    rotation: number;
    bounds: { x: number; y: number; width: number; height: number };
  };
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

type Scene = {
  session: {
    simulation: {
      debugSettings: unknown;
      surviveClockTicks: number;
      enemies: { archetypeId: string; healthHp: number | null; maxHealthHp: number | null }[];
      config: { primaryArchetypeId: string; simulation: { fixedStepSeconds: number } };
    };
  };
};
type TrackedWindow = { trackedGames?: { scene: { scenes: Scene[] } }[] };

/**
 * The app has no debug panel (#108), so a spec that must outlive a fight gives the running scene god mode.
 * Phaser keeps no game registry and is not a window global, so this test seam re-imports the Phaser module
 * URL the served adapter imports (the same instance) and records each game as it boots.
 * No app code reads it. Call it once per page load, before the first Start.
 */
export async function trackGames(page: Page) {
  await page.evaluate(async () => {
    const source = await (await fetch(new URL("src/game/phaser/encounter.ts", document.baseURI))).text();
    const path = /\/[\w./-]*node_modules\/\.vite\/deps\/phaser\.js\?v=\w+/.exec(source)?.[0];
    if (!path) throw new Error("Phaser module URL not found");
    const phaser = (await import(/* @vite-ignore */ new URL(path, document.baseURI).href)).default;
    const boot = phaser.Game.prototype.boot;
    const games: NonNullable<TrackedWindow["trackedGames"]> = [];
    (window as TrackedWindow).trackedGames = games;
    phaser.Game.prototype.boot = function (this: (typeof games)[number]) {
      games.push(this);
      return boot.call(this);
    };
  });
}

/** Turns on god mode in the newest tracked game; needs `trackGames` first. */
export async function enableGodMode(page: Page) {
  await page.evaluate(async () => {
    const debug = await import(/* @vite-ignore */ new URL("src/game/config/debug.ts", document.baseURI).href);
    const games = (window as TrackedWindow).trackedGames!;
    // Only the simulation's flag changes: `setDebugSettings` would swap in the debug configuration and drop the survive goal.
    games.at(-1)!.scene.scenes[0].session.simulation.debugSettings = { ...debug.DEFAULT_DEBUG_SETTINGS, godMode: true };
  });
}

/**
 * Moves the newest tracked game's survive clock, which the goal and each phase's clock exit read,
 * to `seconds`; needs `trackGames` first. Lets a spec play the seconds around a threshold, not the whole fight.
 */
export async function setSurviveClock(page: Page, seconds: number) {
  await page.evaluate((target) => {
    const simulation = (window as TrackedWindow).trackedGames!.at(-1)!.scene.scenes[0].session.simulation;
    simulation.surviveClockTicks = Math.round(target / simulation.config.simulation.fixedStepSeconds);
  }, seconds);
}

/**
 * Cuts the newest tracked game's boss to `fraction` of its health, as the weapon would, so a spec
 * can end a phase without playing it; needs `trackGames` first.
 */
export async function cutBossHealth(page: Page, fraction: number) {
  await page.evaluate((target) => {
    const { simulation } = (window as TrackedWindow).trackedGames!.at(-1)!.scene.scenes[0].session;
    const boss = simulation.enemies.find((enemy) => enemy.archetypeId === simulation.config.primaryArchetypeId)!;
    boss.healthHp = boss.maxHealthHp! * target;
  }, fraction);
}

export async function inspect(page: Page): Promise<Inspection> {
  return page.evaluate(async () => {
    const modulePath = new URL("src/game/phaser/encounter.ts", document.baseURI)
      .href;
    const adapter = await import(/* @vite-ignore */ modulePath);
    return adapter.inspectEncounter(
      document.querySelector('[aria-label="Encounter"]'),
    );
  });
}

export async function finishCountdown(page: Page, resumeClock = true) {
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
export async function stepUntil<T>(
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

/** One 60 Hz simulation step in milliseconds, for specs that advance the controlled clock a step at a time. */
export const ONE_STEP_MILLISECONDS = 1000 / 60;

/** Oryx 3's card holds three encounters; its phase picker names them. */
const ORYX_3_FIGHTS: Readonly<Record<string, string>> = {
  [encounterData.encounters.miasma.displayName]: "Miasma",
  [encounterData.encounters.leucoryx.displayName]: "Leucoryx",
  [encounterData.encounters.celestial.displayName]: "Celestial",
};

/** Turns the "Custom bosses" feature flag on for every page load of this test; call it before the first `goto`. */
export async function showCustomBosses(page: Page) {
  await page.addInitScript((key) => localStorage.setItem(key, "true"), CUSTOM_BOSSES_STORAGE_KEY);
}

/** Picks an encounter on the Training page by its display name. */
export async function selectEncounter(page: Page, displayName: string) {
  const fight = ORYX_3_FIGHTS[displayName];
  if (fight) await page.getByRole("radio", { name: "Oryx 3", exact: true }).check();
  await page.getByRole("radio", { name: fight ?? displayName, exact: true }).check();
}

/** Opens Home, picks the encounter by its display name, starts it and finishes the countdown. */
export async function startFromHome(page: Page, displayName: string, resumeClock = true) {
  await page.goto(seededUrl());
  await selectEncounter(page, displayName);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, resumeClock);
}

/** Steps the controlled clock until `expectedEnemies` enemies exist; the 20-frame floor is the bound. */
export async function openingView(page: Page, expectedEnemies: number) {
  return stepUntil(page, () => inspect(page), (view) => view.enemies.length >= expectedEnemies, 20);
}

/** How many enemies of one archetype a view holds. */
export function enemyCount(view: Inspection, archetype: string) {
  return view.enemies.filter((enemy) => enemy.archetypeId === archetype).length;
}

/**
 * Waits for `frames` browser animation frames, an observable replacement for a
 * fixed sleep when a test must see that state stays unchanged. The count is
 * the frames the old sleep covered at 60 Hz (200 ms = 12), noted beside each call.
 */
export async function waitAnimationFrames(page: Page, frames: number) {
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

export async function launch(page: Page, resumeClock = true) {
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, resumeClock);
  await expect
    .poll(async () => (await inspect(page))?.elapsedSeconds ?? 0)
    .toBeGreaterThan(0);
}

export async function savedAttempts(page: Page) {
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
export async function sourceExport(page: Page, path: string, name: string): Promise<unknown> {
  return page.evaluate(
    async ([modulePath, exportName]) =>
      (await import(/* @vite-ignore */ new URL(modulePath, document.baseURI).href))[exportName],
    [path, name] as const,
  );
}

/** Calls a function exported by a dev-server source module inside the page (same import as `sourceExport`). */
export async function sourceCall(
  page: Page,
  path: string,
  name: string,
  ...args: unknown[]
): Promise<unknown> {
  return page.evaluate(
    async ([modulePath, exportName, callArgs]) =>
      (await import(/* @vite-ignore */ new URL(modulePath as string, document.baseURI).href))[
        exportName as string
      ](...(callArgs as unknown[])),
    [path, name, args] as const,
  );
}

/** The boss of the fight `seededUrl` pins is a sprite, so its pixels are known by its own colours, which no shot shares. */
const wormColourValues = new Set(pixelArt["crystal-worm"].palette.map(hexToNumber));

/** `enemy` counts coral bodies and the Crystal Worm's sprite. */
export async function renderedPixels(page: Page) {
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
    if (
      (red > 225 && green > 235 && blue > 225) ||
      ((red << 16) | (green << 8) | blue) === decorColours.carapace
    )
      counts.player++;
    if (
      (red > 200 && green > 70 && green < 160 && blue < 150) ||
      wormColourValues.has((red << 16) | (green << 8) | blue)
    ) {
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

export async function retrySnapshot(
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

/** The replay half of the inspector payload (null outside a replay). */
export type PlaybackInspection = {
  step: number;
  totalSteps: number;
  scannedSteps: number;
  fixedStepSeconds: number;
  marks: ({ kind: "hit"; step: number; damageHp: number } | { kind: "phase"; step: number; phaseIndex: number })[];
  speed: number;
  atEnd: boolean;
  verified: boolean | null;
};

/** `inspect` plus the replay fields, which `Inspection` does not list. */
export async function inspectReplay(page: Page) {
  return (await inspect(page)) as Inspection & {
    playback: PlaybackInspection | null;
    replayAimRadians: number | null;
  };
}

/** A replay file of an idle Crystal Worm run under NORTH_SEED (the idle Paladin dies on its own). */
export function idleReplayFile(overrides: Record<string, unknown> = {}) {
  return {
    formatVersion: 1,
    rulesVersion: WORM_RULES_VERSION,
    encounterId: "crystal-worm",
    seed: NORTH_SEED,
    fixedStepSeconds: 1 / 60,
    durationSteps: 900,
    hitsTaken: 0,
    inputs: [{ step: 0, input: { north: false, south: false, east: false, west: false } }],
    ...overrides,
  };
}

/** Opens the game on its landing page, Challenge: a URL with no encounter parameter. */
export async function openChallenge(page: Page) {
  await page.goto(`./?seed=${NORTH_SEED}`);
  await trackGames(page);
  await expect(page.getByRole("button", { name: "Start run", exact: true })).toBeVisible();
}

/** Selects a Challenge difficulty by its label ("Easy") and starts the run; the caller finishes the countdown. */
export async function startRun(page: Page, difficulty: string) {
  await page.getByRole("radio", { name: difficulty, exact: true }).check();
  await page.getByRole("button", { name: "Start run", exact: true }).click();
}

/** Opens the Replays page through the navbar, from the Training page. */
export async function openReplays(page: Page) {
  await page.goto(seededUrl());
  await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Replays", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Replays", exact: true })).toBeVisible();
}

/** Loads `file` through the Replays screen, watches it and finishes the countdown on the paused clock. */
export async function watchLoadedReplay(page: Page, file: object) {
  await openReplays(page);
  await page.getByLabel("Load replay file").setInputFiles({
    name: "run.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "Watch loaded replay" }).click();
  await finishCountdown(page, false);
}

/** Steps `frames` controlled frames. */
export async function stepFrames(page: Page, frames: number) {
  for (let frame = 0; frame < frames; frame++) await page.clock.runFor(controlledFrameMilliseconds);
}
