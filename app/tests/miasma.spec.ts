import { expect, test } from "@playwright/test";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import cubeData from "../src/game/data/enemies/miasma-cube.json" with { type: "json" };
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import {
  controlledFrameMilliseconds,
  finishCountdown,
  inspect,
  installControlledClock,
  seededUrl,
  stepUntil,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

const miasma = encounterData.encounters.miasma;
const countOf = (archetype: string) =>
  cubeData.phases[0].spawns.find((spawn) => spawn.archetype === archetype)!.count;

async function startMiasmaFromHome(page: import("@playwright/test").Page) {
  await page.goto(seededUrl());
  await page.getByRole("radio", { name: miasma.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page);
}

test("Miasma starts from Home with its cube, green and red portals in a square arena (docs/miasma-encounter.md v2)", async ({
  page,
}) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  await startMiasmaFromHome(page);
  const total = 1 + countOf("miasma-portal") + countOf("miasma-red-portal");
  // Spawns happen on cube entry; wait on observable enemy counts, not time.
  // Local run: about 1 frame; the bound is the 20-frame floor.
  const opening = await stepUntil(page, () => inspect(page), (view) => view.enemies.length >= total, 20);
  expect(opening.rulesVersion).toBe(miasma.rulesVersion);
  const count = (archetype: string) =>
    opening.enemies.filter((enemy) => enemy.archetypeId === archetype).length;
  expect(opening.enemies).toHaveLength(total);
  expect(count(miasma.primaryArchetype)).toBe(1);
  expect(count("miasma-portal")).toBe(countOf("miasma-portal"));
  expect(count("miasma-red-portal")).toBe(countOf("miasma-red-portal"));
  expect(opening.player.positionTiles).toEqual(miasma.playerSpawnTiles);

  const arena = await page.evaluate(async () => {
    const path = new URL("src/game/config/encounter.ts", document.baseURI).href;
    const module = await import(/* @vite-ignore */ path);
    return module.encounterConfigOf("miasma").arena.shape;
  });
  expect(arena.kind).toBe("square");
  expect(miasma.arenaId).toBe("miasma-square");
  expect(arena.halfWidthTiles).toBe(arenaData.arenas["miasma-square"].halfWidthTiles);
});

test("Miasma's live entities and shots stay within the runtime contract, and the fight stays elapsed-time-only", async ({
  page,
}) => {
  // About 12 page round trips plus a bound lookup; allow a CPU-starved runner.
  test.setTimeout(180_000);
  await startMiasmaFromHome(page);
  const { shardBound, minionCap } = await page.evaluate(async () => {
    const path = new URL("src/game/config/encounter.ts", document.baseURI).href;
    const module = await import(/* @vite-ignore */ path);
    const config = module.encounterConfigOf("miasma");
    return {
      shardBound: module.liveShardBoundForEncounter(config) as number,
      minionCap: config.maxConcurrentMinions as number,
    };
  });
  let before = (await inspect(page)).elapsedSeconds;
  let sawShots = false;
  // Short enough that the idle player is not yet hit under the fixed seed.
  for (let sample = 0; sample < 12; sample++) {
    // One controlled frame per sample; elapsed time must advance every time.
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
    sawShots ||= view.shards.length > 0;
    // The fight ends only on the player's death, and reports elapsed seconds.
    if (view.phase === "ended") {
      expect(view.result?.outcome).toBe("death");
      expect(view.result?.rulesVersion).toBe(miasma.rulesVersion);
      expect(view.result?.elapsedSeconds).toBeGreaterThan(0);
      break;
    }
    expect(view.result).toBeNull();
  }
  expect(sawShots).toBe(true);
  // No goal, exit or score UI: the HUD offers only the elapsed time.
  await expect(page.getByLabel("Survival time")).toBeVisible();
  for (const name of [/score/i, /goal/i, /exit/i, /milestone/i])
    await expect(page.getByText(name)).toHaveCount(0);
});
