import { expect, test, type Page } from "@playwright/test";
import difficultyData from "../src/game/data/difficulties.json" with { type: "json" };
import easyPlaylist from "../src/game/data/playlists/easy.json" with { type: "json" };
import hardPlaylist from "../src/game/data/playlists/hard.json" with { type: "json" };
import normalPlaylist from "../src/game/data/playlists/normal.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import {
  cutBossHealth,
  enableGodMode,
  finishCountdown,
  inspect,
  installControlledClock,
  openChallenge,
  NORTH_SEED,
  seededUrl,
  setSurviveClock,
  sourceExport,
  startRun,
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

const nav = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name, exact: true });

async function startPlaylist(page: Page, playlist: PlaylistFile) {
  await startRun(page, playlist.displayName);
  await finishCountdown(page, false);
}

/** Steps the controlled clock until the attempt ends; `maxFrames` is the bound in frames of `frameMilliseconds`. */
async function stepToResult(page: Page, maxFrames: number, frameMilliseconds: number) {
  const view = await stepUntil(page, () => inspect(page), (value) => value.result !== null, maxFrames, frameMilliseconds);
  expect(view.result).not.toBeNull();
  return view.result!;
}

/** Ends a Queen fight by health: 0.4 is below the goals of both her Challenge fights (0.6 and 0.45). */
async function clearQueenFight(page: Page) {
  await cutBossHealth(page, 0.4);
  // The next step sees the health; the 20-frame floor is the bound.
  return stepToResult(page, 20, 250);
}

test.beforeEach(async ({ page }) => installControlledClock(page));

test("the Challenge tab opens Challenge and shows each playlist's entries when selected", async ({ page }) => {
  await openChallenge(page);
  await expect(nav(page, "Challenge")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("radio", { name: "Easy", exact: true })).toBeChecked();
  for (const playlist of playlists) {
    await page.getByRole("radio", { name: playlist.displayName, exact: true }).check();
    const card = page.getByRole("region", { name: playlist.displayName, exact: true });
    const fights = card.getByRole("group", { name: "Fights" }).getByRole("listitem");
    await expect(fights).toHaveCount(playlist.entries.length);
    for (const [index, entry] of playlist.entries.entries()) {
      await expect(fights.nth(index)).toContainText(String(index + 1));
      // Each fight states its goal: a time to survive, or a boss health to reach.
      const seconds = surviveSecondsOf(entry.encounterId, entry.difficulty);
      await expect(fights.nth(index)).toContainText(seconds === undefined ? /Cut to \d+% health/ : `Survive ${seconds} s`);
    }
    await expect(card.getByRole("list", { name: "What this difficulty changes" }).getByRole("listitem")).not.toHaveCount(0);
  }
  expect(playlists.map((playlist) => playlist.displayName)).toEqual(["Easy", "Normal", "Hard"]);
  await expect(page.getByRole("radio")).toHaveCount(playlists.length);
});

test("the bare URL opens Training; on the Challenge tab Enter on Start run starts fight 1 of Easy", async ({ page }) => {
  await page.goto(`./?seed=${NORTH_SEED}`);
  await expect(nav(page, "Training")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeFocused();
  await nav(page, "Challenge").click();
  // A tab switch does not move focus, so Start run is focused here.
  await page.getByRole("button", { name: "Start run", exact: true }).focus();
  // Exactly one live preview on the landing, none during a run.
  await expect(page.locator("[data-phase-preview]")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await finishCountdown(page, false);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(0, easy));
  await expect(page.locator("[data-phase-preview]")).toHaveCount(0);
});

test("the landing preview releases its WebGL context each time it switches boss", async ({ page }) => {
  // Phaser's destroy leaves the context alive and a browser keeps only about 16 (review of PR 166).
  type Tracked = { webglContexts: Set<WebGLRenderingContext> };
  await page.addInitScript(() => {
    const contexts = new Set<WebGLRenderingContext>();
    (window as unknown as Tracked).webglContexts = contexts;
    const getContext = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const context = getContext.apply(this, args);
      if (context && String(args[0]).includes("webgl")) contexts.add(context as WebGLRenderingContext);
      return context;
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  // The suite runs with reduced motion, which shows no live preview.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await installControlledClock(page);
  await openChallenge(page);
  const counts = () =>
    page.evaluate(() => {
      const contexts = [...(window as unknown as Tracked).webglContexts];
      return { created: contexts.length, live: contexts.filter((context) => !context.isContextLost()).length };
    });
  await expect(page.locator("[data-phase-preview] canvas")).toHaveCount(1);
  const first = await counts();
  expect(first.live).toBeGreaterThan(0);
  const milliseconds = Number(await sourceExport(page, "src/ui/ChallengeScreen.tsx", "SHOWCASE_SECONDS")) * 1000;
  for (let switches = 1; switches <= 4; switches++) {
    // Fires the showcase interval once; the next preview then asks for its own context.
    await page.clock.fastForward(milliseconds);
    await expect.poll(async () => (await counts()).created).toBeGreaterThanOrEqual(first.created + switches);
  }
  expect((await counts()).live).toBeLessThanOrEqual(first.live);
});

test("the navbar reaches Training and Replays and back to Challenge", async ({ page }) => {
  await openChallenge(page);
  await nav(page, "Training").click();
  await expect(nav(page, "Training")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();
  await nav(page, "Replays").click();
  await expect(page.getByRole("heading", { name: "Replays", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveCount(0);
  await nav(page, "Challenge").click();
  await expect(nav(page, "Challenge")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Start run", exact: true })).toBeVisible();
});

test("an encounter parameter opens Training with Start focused", async ({ page }) => {
  await page.goto(seededUrl());
  await expect(nav(page, "Training")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: "Start run", exact: true })).toHaveCount(0);
});

test("a cleared entry offers Next and the next entry starts with full health", async ({ page }) => {
  test.setTimeout(120_000);
  await openChallenge(page);
  await startPlaylist(page, easy);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(0, easy));
  // The first two fights are won by cutting the Queen's health, so they have no timer.
  await expect(page.getByLabel("Time remaining")).toHaveCount(0);
  await expect(page.getByLabel("Session HUD")).toContainText(/Cut the boss to \d+% health/);
  // Nothing sits under the playfield in a run: the attempt history waits for the results panel.
  await expect(page.getByRole("region", { name: "Attempt history" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Phases", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Debug", exact: true })).toHaveCount(0);
  await expect(nav(page, "Replays")).toHaveCount(0);
  const fullHealth = (await inspect(page)).player.healthHp;
  expect((await clearQueenFight(page)).outcome).toBe("cleared");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download replay" })).toHaveCount(0);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await finishCountdown(page, false);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(1, easy));
  expect((await inspect(page)).player.healthHp).toBe(fullHealth);

  // The third fight is won by the clock.
  expect((await clearQueenFight(page)).outcome).toBe("cleared");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await finishCountdown(page, false);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(2, easy));
  const seconds = surviveSecondsOf(easy.entries[2].encounterId, easy.entries[2].difficulty)!;
  await expect(page.getByLabel("Time remaining")).toBeVisible();
  await expect(page.getByLabel("Session HUD")).toContainText(`Survive ${seconds} s`);
  await enableGodMode(page);
  await setSurviveClock(page, seconds - 1);
  // 1 s is 4 frames of 250 ms; the 20-frame floor is the bound.
  expect((await stepToResult(page, 20, 250)).outcome).toBe("cleared");
});

test("a death ends the run, offers only a new run, and the best result survives a reload", async ({ page }) => {
  test.setTimeout(240_000);
  await openChallenge(page);
  await startPlaylist(page, easy);
  expect((await clearQueenFight(page)).outcome).toBe("cleared");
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
  await expect(nav(page, "Training")).toHaveCount(0);
  await page.getByRole("button", { name: "Quit run", exact: true }).click();
  await expect(page.getByRole("region", { name: easy.displayName, exact: true })).toContainText(
    `Best run: 1 of ${easy.entries.length} fights`,
  );
  await nav(page, "Training").click();
  await nav(page, "Challenge").click();
  await startRun(page, easy.displayName);
  await finishCountdown(page, false);
  await expect(page.getByLabel("Challenge entry")).toHaveText(entryLine(0, easy));

  // Reloading during a run abandons it and reopens the game on Training.
  await page.reload();
  await expect(nav(page, "Training")).toHaveAttribute("aria-current", "page");
  await nav(page, "Challenge").click();
  await expect(nav(page, "Challenge")).toHaveAttribute("aria-current", "page");
  await expect(page.getByLabel("Challenge entry")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start run", exact: true })).toBeVisible();

  // The failed run cleared one entry; the playlist screen shows it, and it is stored.
  const key = await bestKey(page);
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).not.toBeNull();
  await nav(page, "Challenge").click();
  const card = page.getByRole("region", { name: easy.displayName, exact: true });
  await expect(card).toContainText(`Best run: 1 of ${easy.entries.length} fights`);
});

test("Training keeps its controls and starts its default encounter", async ({ page }) => {
  await page.goto(seededUrl());
  await expect(nav(page, "Training")).toHaveAttribute("aria-current", "page");
  await expect(nav(page, "Replays")).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await expect(page.getByRole("button", { name: "Phases", exact: true })).toBeVisible();
  await expect(page.getByLabel("Challenge entry")).toHaveCount(0);
  await expect(page.getByLabel("Time remaining")).toHaveCount(0);
  expect((await inspect(page)).rulesVersion).toBe(WORM_RULES_VERSION);
});
