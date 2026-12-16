import { expect, test } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import type { Vector2 } from "../src/game/models.ts";
import {
  controlledFrameMilliseconds,
  enableGodMode,
  enemyCount,
  finishCountdown,
  inspect,
  installControlledClock,
  openingView,
  seededUrl,
  setSurviveClock,
  startFromHome,
  stepUntil,
  trackGames,
} from "./helpers.ts";

const leucoryx = encounterData.encounters.leucoryx;
const arena = arenaData.arenas[leucoryx.arenaId as keyof typeof arenaData.arenas] as {
  kind: string;
  centerTiles: { x: number; y: number };
  halfWidthTiles: number;
  halfHeightTiles: number;
};
const goal = leucoryx.surviveSeconds;
/** How far short of the goal `setSurviveClock` leaves the clock, in seconds. */
const SECONDS_BEFORE = 2;

test.beforeEach(async ({ page }) => installControlledClock(page));

test("O3: Leucoryx counter starts from Home with its opening enemies and rectangular arena", async ({
  page,
}) => {
  test.setTimeout(120_000);
  // The clock stays paused: a resumed one runs the fight between page round trips.
  await startFromHome(page, leucoryx.displayName, false);
  // 1 cylinder + 16 guns + 25 hidden tank columns exist from the first update.
  const opening = await openingView(page, 42);
  expect(opening.rulesVersion).toBe(leucoryx.rulesVersion);
  expect(enemyCount(opening, leucoryx.primaryArchetype)).toBe(1);
  expect(enemyCount(opening, "leucoryx-gun")).toBe(16);
  expect(enemyCount(opening, "leucoryx-tank-column")).toBe(25);
  expect(opening.enemies).toHaveLength(42);
  expect(opening.player.positionTiles).toEqual(leucoryx.playerSpawnTiles);
  const cylinder = opening.enemies.find(
    (enemy) => enemy.archetypeId === leucoryx.primaryArchetype,
  )!;
  const placement = leucoryx.spawns.placement;
  if (placement.rule !== "arena-offset") throw new Error("arena-offset placement expected");
  expect(cylinder.positionTiles).toEqual({
    x: arena.centerTiles.x + placement.offsetTiles.x,
    y: arena.centerTiles.y + placement.offsetTiles.y,
  } satisfies Vector2);
  const running = (
    opening as unknown as {
      config: {
        arena: {
          shape: {
            kind: string;
            centerTiles: unknown;
            halfWidthTiles?: number;
            halfHeightTiles?: number;
          };
        };
      };
    }
  ).config.arena.shape;
  expect(running.kind).toBe(arena.kind);
  expect(running.centerTiles).toEqual(arena.centerTiles);
  expect(running.halfWidthTiles).toBe(arena.halfWidthTiles);
  expect(running.halfHeightTiles).toBe(arena.halfHeightTiles);
});

test("the normal fight shows the survive goal and clears at 60 s with the player alive", async ({
  page,
}) => {
  // Rendering all 60 s of portal waves took 4 min locally and timed out at 300 s on CI (PR #171), so the
  // clock is set just short of the goal and the test plays its last seconds; the simulation tests play it whole.
  // About 2 s is 8 frames of 250 ms; the bound is five times that.
  test.setTimeout(120_000);
  await page.goto(seededUrl());
  await trackGames(page);
  await page.getByRole("radio", { name: leucoryx.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
  const remaining = page.getByText(/^Survive \d/);
  await expect(remaining).toBeVisible();
  const shown = Number.parseFloat(
    /Survive\s*([\d.]+)/.exec((await remaining.textContent())!)![1],
  );
  expect(shown).toBeGreaterThan(goal - 5);
  const jumpedAt = (await inspect(page)).elapsedSeconds;
  await setSurviveClock(page, goal - SECONDS_BEFORE);
  const ended = await stepUntil(
    page,
    () => inspect(page),
    (value) => value.result !== null,
    Math.ceil(SECONDS_BEFORE / (controlledFrameMilliseconds / 1000)) * 5,
  );
  expect(ended.result?.outcome).toBe("cleared");
  // The paused clock runs no step between the read and the jump, so the clear lands exactly the remaining seconds later.
  expect(ended.result!.elapsedSeconds - jumpedAt).toBeCloseTo(SECONDS_BEFORE, 6);
  expect(ended.player.healthHp).toBeGreaterThan(0);
});
