import { expect, test, type Page } from "@playwright/test";
import difficultyData from "../src/game/data/difficulties.json" with { type: "json" };
import easyPlaylist from "../src/game/data/playlists/easy.json" with { type: "json" };
import hardPlaylist from "../src/game/data/playlists/hard.json" with { type: "json" };
import normalPlaylist from "../src/game/data/playlists/normal.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import {
  finishCountdown,
  inspect,
  installControlledClock,
  seededUrl,
  stepUntil,
  WORM_RULES_VERSION,
} from "./helpers.ts";

type PlaylistFile = { id: string; displayName: string; entries: { encounterId: string; difficulty: string }[] };
const playlists: PlaylistFile[] = [easyPlaylist, normalPlaylist, hardPlaylist];
const easy = easyPlaylist as PlaylistFile;
const encounters = encounterData.encounters as Record<string, { displayName: string }>;
const surviveSecondsOf = (encounterId: string, difficulty: string): number | undefined =>
  (difficultyData.encounters as Record<string, Record<string, { surviveSeconds?: number }>>)[encounterId][difficulty]
    .surviveSeconds;
const label = (word: string) => `${word[0].toUpperCase()}${word.slice(1)}`;
const entryLine = (index: number, playlist: PlaylistFile) =>
  `Fight ${index + 1} of ${playlist.entries.length}, ${label(playlist.entries[index].difficulty)}`;

/** The best-result storage key, read through the dev server so a rename cannot leave a copy behind. */
async function bestKey(page: Page) {
  return page.evaluate(async () =>
    (await import(/* @vite-ignore */ new URL("src/storage/challenge.ts", document.baseURI).href)).CHALLENGE_STORAGE_KEY as string,
  );
}

type Scene = { session: { simulation: { debugSettings: unknown } } };
type TrackedWindow = { trackedGames?: { scene: { scenes: Scene[] } }[] };

/**
 * The Challenge screen hides the debug panel, so a spec that must outlive a survive entry gives the running
 * scene god mode. Phaser keeps no game registry and is not a window global, so this test seam re-imports the
 * Phaser module URL the served adapter imports (the same instance) and records each game as it boots.
 * No app code reads it. Call it once per page load, before the first Start.
 */
async function trackGames(page: Page) {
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

async function enableGodMode(page: Page) {
  await page.evaluate(async () => {
    const debug = await import(/* @vite-ignore */ new URL("src/game/config/debug.ts", document.baseURI).href);
    const games = (window as TrackedWindow).trackedGames!;
    // Only the simulation's flag changes: `setDebugSettings` would swap in the debug configuration and drop the survive goal.
    games.at(-1)!.scene.scenes[0].session.simulation.debugSettings = { ...debug.DEFAULT_DEBUG_SETTINGS, godMode: true };
  });
}

async function openChallenge(page: Page) {
  await page.goto(seededUrl());
  await trackGames(page);
  await page.getByRole("button", { name: "Challenge", exact: true }).click();
}

async function startPlaylist(page: Page, playlist: PlaylistFile) {
  await page.getByRole("region", { name: playlist.displayName, exact: true }).getByRole("button", { name: "Start" }).click();
  await finishCountdown(page, false);
}

/** Steps the controlled clock until the attempt ends; `maxFrames` is the bound in frames of `frameMilliseconds`. */
async function stepToResult(page: Page, maxFrames: number, frameMilliseconds: number) {
  const view = await stepUntil(page, () => inspect(page), (value) => value.result !== null, maxFrames, frameMilliseconds);
  expect(view.result).not.toBeNull();
  return view.result!;
}

test.beforeEach(async ({ page }) => installControlledClock(page));

test("the header switch opens the Challenge screen with every playlist and its entries", async ({ page }) => {
  await openChallenge(page);
  await expect(page.getByRole("button", { name: "Challenge", exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const playlist of playlists) {
    const card = page.getByRole("region", { name: playlist.displayName, exact: true });
    // A card holds two lists: what its difficulty changes, and its fights.
    const fights = card.getByRole("list", { name: "Fights" }).getByRole("listitem");
    await expect(fights).toHaveCount(playlist.entries.length);
    for (const [index, entry] of playlist.entries.entries()) {
      await expect(fights.nth(index)).toContainText(encounters[entry.encounterId].displayName);
      // Each fight states its goal: a time to survive, or a boss health to reach.
      const seconds = surviveSecondsOf(entry.encounterId, entry.difficulty);
      await expect(fights.nth(index)).toContainText(seconds === undefined ? "boss" : `Survive ${seconds} s`);
    }
    await expect(card.getByRole("list", { name: "What this difficulty changes" }).getByRole("listitem")).not.toHaveCount(0);
  }
  expect(playlists.map((playlist) => playlist.displayName)).toEqual(["Easy", "Normal", "Hard"]);
  await expect(page.getByRole("button", { name: "Replays", exact: true })).toHaveCount(0);
});

test("a cleared entry offers Next and the next entry starts with full health", async ({ page }) => {
  // Measured: 30 frames of 1000 ms take about 17 s idle and 60 s under one busy loop per core.
  test.setTimeout(240_000);
  await openChallenge(page);
  await startPlaylist(page, easy);
  const first = easy.entries[0];
  const surviveSeconds = surviveSecondsOf(first.encounterId, first.difficulty)!;
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(0, easy));
  const countdown = page.getByLabel("Time remaining");
  await expect(countdown).toBeVisible();
  await expect(page.getByLabel("Session HUD")).toContainText(`Survive ${surviveSeconds} s`);
  // Nothing sits under the playfield in a run: the attempt history waits for the results panel.
  await expect(page.getByRole("region", { name: "Attempt history" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Phases", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Debug", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Replays", exact: true })).toHaveCount(0);
  const fullHealth = (await inspect(page)).player.healthHp;
  await enableGodMode(page);
  // 30 s survive time / 1 s steps = 30 frames; the bound is five times that.
  const result = await stepToResult(page, Math.ceil(surviveSeconds) * 5, 1000);
  expect(result.outcome).toBe("cleared");
  expect(result.elapsedSeconds).toBeGreaterThanOrEqual(surviveSeconds);
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download replay" })).toHaveCount(0);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await finishCountdown(page, false);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(1, easy));
  expect((await inspect(page)).player.healthHp).toBe(fullHealth);
});

test("a death ends the run, offers only a new run, and the best result survives a reload", async ({ page }) => {
  // Measured: the entry-1 clear plus a death take about 28 s idle and 102 s under one busy loop per core.
  test.setTimeout(240_000);
  await openChallenge(page);
  await startPlaylist(page, easy);
  const first = easy.entries[0];
  await enableGodMode(page);
  expect((await stepToResult(page, Math.ceil(surviveSecondsOf(first.encounterId, first.difficulty)!) * 5, 1000)).outcome).toBe("cleared");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await finishCountdown(page, false);
  // Entry 2 without god mode: the standing player dies. 120 frames of 250 ms is 30 s of simulated time.
  expect((await stepToResult(page, 120, 250)).outcome).toBe("death");
  const panel = page.getByRole("region", { name: /./ }).filter({ has: page.getByRole("heading", { level: 2 }) });
  await expect(panel.getByText(`Run over at fight 2 of ${easy.entries.length}`)).toBeVisible();
  await expect(panel).toContainText(encounters[easy.entries[1].encounterId].displayName);
  await expect(page.getByRole("button", { name: "New run", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "New run", exact: true }).click();
  await finishCountdown(page, false);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(0, easy));

  // Leaving the new run abandons it; the playlist screen already shows the failed run's best result.
  // A run hides the page header, so it is left from its own menu.
  await expect(page.getByRole("button", { name: "Training", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Quit run", exact: true }).click();
  await expect(page.getByRole("region", { name: easy.displayName, exact: true })).toContainText(
    `Best run: 1 of ${easy.entries.length} fights`,
  );
  await page.getByRole("button", { name: "Training", exact: true }).click();
  await page.getByRole("button", { name: "Challenge", exact: true }).click();
  await page.getByRole("region", { name: easy.displayName, exact: true }).getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(0, easy));

  // Reloading during a run abandons it and opens Training.
  await page.reload();
  await expect(page.getByRole("button", { name: "Training", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Challenge entry")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();

  // The failed run cleared one entry; the playlist screen shows it, and it is stored.
  const key = await bestKey(page);
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).not.toBeNull();
  await page.getByRole("button", { name: "Challenge", exact: true }).click();
  const card = page.getByRole("region", { name: easy.displayName, exact: true });
  await expect(card).toContainText(`Best run: 1 of ${easy.entries.length} fights`);
});

test("Training keeps its controls and starts its default encounter", async ({ page }) => {
  await page.goto(seededUrl());
  await expect(page.getByRole("button", { name: "Training", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Debug", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Replays", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await expect(page.getByRole("button", { name: "Phases", exact: true })).toBeVisible();
  await expect(page.getByLabel("Challenge entry")).toHaveCount(0);
  await expect(page.getByLabel("Time remaining")).toHaveCount(0);
  expect((await inspect(page)).rulesVersion).toBe(WORM_RULES_VERSION);
});
