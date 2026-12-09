import { expect, test } from "@playwright/test";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import kingData from "../src/game/data/enemies/patience-king.json" with { type: "json" };
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import projectileData from "../src/game/data/projectiles.json" with { type: "json" };
import turretData from "../src/game/data/enemies/patience-turret.json" with { type: "json" };
import {
  controlledFrameMilliseconds,
  finishCountdown,
  inspect,
  installControlledClock,
  seededUrl,
  stepUntil,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

const patience = encounterData.encounters.patience;
const countOf = (archetype: string) =>
  kingData.phases[0].spawns.find((spawn) => spawn.archetype === archetype)!.count;
const TURRETS = countOf("patience-turret");
const SHADES = countOf("patience-shade");
// The King itself plus the authored opening minions.
const TOTAL = 1 + TURRETS + SHADES;
const speedChoices = turretData.phases[0].attacks[0].speedChoicesTilesPerSecond;
const turretRange = projectileData.projectiles["patience-turret-red"].motion.rangeTiles;

async function startPatienceFromHome(page: import("@playwright/test").Page) {
  await page.goto(seededUrl());
  await page.getByRole("radio", { name: patience.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
}

test("Patience starts from Home with one King, its turrets and Shades in a 30 x 30 square arena (docs/patience-encounter.md v1)", async ({
  page,
}) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  await startPatienceFromHome(page);
  // Opening enemies exist from the first update; wait on the observable count, not time.
  // Local run: about 1 frame; the bound is the 20-frame floor.
  const opening = await stepUntil(page, () => inspect(page), (view) => view.enemies.length >= TOTAL, 20);
  expect(opening.rulesVersion).toBe(patience.rulesVersion);
  const count = (archetype: string) =>
    opening.enemies.filter((enemy) => enemy.archetypeId === archetype).length;
  expect(opening.enemies).toHaveLength(TOTAL);
  expect(count(patience.primaryArchetype)).toBe(1);
  expect(count("patience-turret")).toBe(TURRETS);
  expect(count("patience-shade")).toBe(SHADES);
  expect(opening.player.positionTiles).toEqual(patience.playerSpawnTiles);

  const arena = await page.evaluate(async () => {
    const path = new URL("src/game/config/encounter.ts", document.baseURI).href;
    const module = await import(/* @vite-ignore */ path);
    return module.encounterConfigOf("patience").arena.shape;
  });
  expect(arena.kind).toBe("square");
  expect(patience.arenaId).toBe("patience-square");
  expect(arena.halfWidthTiles).toBe(arenaData.arenas["patience-square"].halfWidthTiles);
  // 30 x 30 tiles: twice the half width on each side.
  expect(2 * arena.halfWidthTiles).toBe(30);
});

test("Sick, Silenced and Drought show as Until death and stay while the fight runs", async ({ page }) => {
  // About 10 page round trips on a CPU-starved runner.
  test.setTimeout(120_000);
  await startPatienceFromHome(page);
  const conditions = page.getByRole("list", { name: "Active conditions" });
  const rows = conditions.getByRole("listitem");
  const expectChips = async () => {
    await expect(rows).toHaveCount(patience.permanentConditions.length);
    for (const [label, inert] of [
      ["Sick", false],
      ["Silenced", true],
      ["Drought", true],
    ] as const) {
      const row = rows.filter({ hasText: label });
      await expect(row).toHaveCount(1);
      await expect(row).toContainText("Until death");
      if (inert) await expect(row).toContainText("(inert)");
    }
    await expect(conditions.getByText("Exposed")).toHaveCount(0);
  };
  await expectChips();
  // The chips are still the same later in the fight: nothing ticks them down.
  const before = (await inspect(page)).elapsedSeconds;
  // Local run: about 4 frames to advance a second; the bound is the 20-frame floor.
  const later = await stepUntil(
    page,
    () => inspect(page),
    (view) => view.elapsedSeconds >= before + 1 || view.phase === "ended",
    20,
    controlledFrameMilliseconds,
  );
  expect(later.elapsedSeconds).toBeGreaterThan(before);
  if (later.phase !== "ended") await expectChips();
  expect(later.player.permanentConditions).toEqual(patience.permanentConditions);
});

test("Patience's shots stay within the runtime contract, and the fight stays elapsed-time-only", async ({ page }) => {
  // About 40 page round trips plus a bound lookup; allow a CPU-starved runner.
  test.setTimeout(240_000);
  await startPatienceFromHome(page);
  const { shardBound, minionCap } = await page.evaluate(async () => {
    const path = new URL("src/game/config/encounter.ts", document.baseURI).href;
    const module = await import(/* @vite-ignore */ path);
    const config = module.encounterConfigOf("patience");
    return {
      shardBound: module.liveShardBoundForEncounter(config) as number,
      minionCap: config.maxConcurrentMinions as number,
    };
  });
  let before = (await inspect(page)).elapsedSeconds;
  let sawTurretShot = false;
  let sawShadeRing = false;
  // Step until a Shade ring (step 110, about 14 frames of 8 steps) and a turret shot have both been seen.
  // Local run: about 16 frames; the bound is a 40-frame allowance.
  for (let sample = 0; sample < 40 && !(sawTurretShot && sawShadeRing); sample++) {
    const view = await stepUntil(
      page,
      () => inspect(page),
      (next) => next.elapsedSeconds > before,
      20,
      controlledFrameMilliseconds,
    );
    expect(view.elapsedSeconds).toBeGreaterThan(before);
    before = view.elapsedSeconds;
    expect(view.shards.length).toBeLessThanOrEqual(shardBound);
    expect(view.enemies.length).toBeLessThanOrEqual(1 + minionCap);
    for (const shard of view.shards) {
      const speed = Math.hypot(shard.velocityTilesPerSecond.x, shard.velocityTilesPerSecond.y);
      if (shard.projectileId.startsWith("patience-turret-")) {
        sawTurretShot = true;
        // Selected speed and the 77-tile range give the lifetime; the catalog speed 2 is never forced.
        expect(speedChoices.some((choice) => Math.abs(choice - speed) < 1e-6)).toBe(true);
        expect(shard.lifetimeSeconds).toBeCloseTo(turretRange / speed, 6);
      } else if (shard.projectileId.startsWith("patience-shade-")) {
        sawShadeRing = true;
        expect(speed).toBeCloseTo(4, 6);
      }
    }
    // The fight ends only on the player's death, and reports elapsed seconds.
    if (view.phase === "ended") {
      expect(view.result?.outcome).toBe("death");
      expect(view.result?.rulesVersion).toBe(patience.rulesVersion);
      expect(view.result?.elapsedSeconds).toBeGreaterThan(0);
      break;
    }
    expect(view.result).toBeNull();
  }
  expect(sawTurretShot).toBe(true);
  expect(sawShadeRing).toBe(true);
  // No phase progress, goal, exit or score UI: the HUD offers only the elapsed time. (The app-wide
  // "Phases" dossier button is chrome every encounter shows, so only a phase counter or transition is refused.)
  await expect(page.getByLabel("Survival time")).toBeVisible();
  for (const name of [/score/i, /goal/i, /exit/i, /milestone/i, /phase \d|phase complete|next phase|cleared/i])
    await expect(page.getByText(name)).toHaveCount(0);
});
