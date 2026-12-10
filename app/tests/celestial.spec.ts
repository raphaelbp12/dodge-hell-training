import { expect, test } from "@playwright/test";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import projectileData from "../src/game/data/projectiles.json" with { type: "json" };
import {
  controlledFrameMilliseconds,
  finishCountdown,
  inspect,
  installControlledClock,
  seededUrl,
  stepUntil,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

const celestial = encounterData.encounters.celestial;
// One prism, four gunners and the portal spawner exist from the first update (docs/celestial-encounter.md v1).
const OPENING = 6;
const PORTAL_CAP = 31;

async function startCelestialFromHome(page: import("@playwright/test").Page) {
  await page.goto(seededUrl());
  await page.getByRole("radio", { name: celestial.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  // The clock stays paused: a resumed one runs the fight between page round trips, so a slow runner skips steps.
  await finishCountdown(page, false);
}

test("Celestial starts from Home with one prism, four gunners and one spawner in the octagonal arena", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await startCelestialFromHome(page);
  // Local run: about 1 frame; the bound is the 20-frame floor.
  const opening = await stepUntil(page, () => inspect(page), (view) => view.enemies.length >= OPENING, 20);
  expect(opening.rulesVersion).toBe(celestial.rulesVersion);
  const count = (archetype: string) => opening.enemies.filter((enemy) => enemy.archetypeId === archetype).length;
  expect(count("celestial-prism")).toBe(1);
  expect(count("celestial-gunner")).toBe(4);
  expect(count("celestial-spawner")).toBe(1);
  expect(opening.player.positionTiles).toEqual(celestial.playerSpawnTiles);

  expect(celestial.arenaId).toBe("celestial-octagon");
});

test("portal hazards appear harmless, fade and disappear, and every shot and entity stays within the runtime contract", async ({
  page,
}) => {
  // About 60 page round trips plus a bound lookup; allow a CPU-starved runner.
  test.setTimeout(300_000);
  await startCelestialFromHome(page);
  const { shardBound, minionCap } = await page.evaluate(async () => {
    const path = new URL("src/game/config/encounter.ts", document.baseURI).href;
    const module = await import(/* @vite-ignore */ path);
    const config = module.encounterConfigOf("celestial");
    return {
      shardBound: module.liveShardBoundForEncounter(config) as number,
      minionCap: config.maxConcurrentMinions as number,
    };
  });
  const catalog = projectileData.projectiles;
  const speeds = new Map([
    ["celestial-prism-large", catalog["celestial-prism-large"].speedTilesPerSecond],
    ["celestial-prism-medium", catalog["celestial-prism-medium"].speedTilesPerSecond],
    ["celestial-prism-small", catalog["celestial-prism-small"].speedTilesPerSecond],
    ["celestial-gunner", catalog["celestial-gunner"].speedTilesPerSecond],
  ]);
  let before = (await inspect(page)).elapsedSeconds;
  let firstPortalId: number | null = null;
  const portalPhases: string[] = [];
  let portalGone = false;
  let sawPrismShot = false;
  let sawGunnerShot = false;
  // A wave arrives at step 26; its portals last 107 steps (about 7 frames of 15 steps), the prism's first volley is step 193.
  // Local run: about 20 frames; the bound is a 60-frame allowance.
  for (let sample = 0; sample < 60 && !(portalGone && sawPrismShot && sawGunnerShot); sample++) {
    const view = await stepUntil(
      page,
      () => inspect(page),
      (next) => next.elapsedSeconds > before,
      20,
      controlledFrameMilliseconds,
    );
    before = view.elapsedSeconds;
    expect(view.shards.length).toBeLessThanOrEqual(shardBound);
    expect(view.enemies.length).toBeLessThanOrEqual(1 + minionCap);
    const portals = view.enemies
      .map((enemy, index) => ({ enemy, phase: view.enemyPhaseIds[index] }))
      .filter(({ enemy }) => enemy.archetypeId === "celestial-portal");
    expect(portals.length).toBeLessThanOrEqual(PORTAL_CAP);
    if (firstPortalId === null && portals.length > 0) firstPortalId = portals[0].enemy.id;
    if (firstPortalId !== null) {
      const tracked = portals.find(({ enemy }) => enemy.id === firstPortalId);
      if (tracked === undefined) portalGone = true;
      else if (portalPhases[portalPhases.length - 1] !== tracked.phase) portalPhases.push(tracked.phase);
    }
    for (const shard of view.shards) {
      const speed = Math.hypot(shard.velocityTilesPerSecond.x, shard.velocityTilesPerSecond.y);
      expect(speed).toBeCloseTo(speeds.get(shard.projectileId)!, 6);
      expect(speed * shard.lifetimeSeconds).toBeCloseTo(
        catalog[shard.projectileId as "celestial-gunner"].motion.rangeTiles,
        6,
      );
      if (shard.projectileId === "celestial-gunner") sawGunnerShot = true;
      else sawPrismShot = true;
    }
    if (view.phase === "ended") break;
    expect(view.result).toBeNull();
  }
  // Harmless first, then fading, then gone. The 10-step damaging phase is shorter than a frame, so it need not be sampled.
  expect(portalPhases[0]).toBe("idle");
  expect(portalPhases).toContain("fading");
  expect(portalGone).toBe(true);
  expect(sawPrismShot).toBe(true);
  expect(sawGunnerShot).toBe(true);
  // No goal, exit or score UI: the HUD offers only the elapsed time.
  await expect(page.getByLabel("Survival time")).toBeVisible();
  for (const name of [/score/i, /goal/i, /exit/i, /milestone/i, /phase \d|phase complete|next phase|cleared/i])
    await expect(page.getByText(name)).toHaveCount(0);
});

type Page = import("@playwright/test").Page;
type Vector = { x: number; y: number };
const ONE_STEP_MILLISECONDS = 1000 / 60;
const KEYS = { north: "w", south: "s", east: "d", west: "a" } as const;

/** Holds exactly the movement keys that point from `from` toward `to` (a dead band of `band` tiles per axis). */
async function steer(page: Page, held: Set<string>, from: Vector, to: Vector | null, band = 0.2) {
  const want = new Set<string>();
  if (to !== null) {
    if (to.x - from.x > band) want.add(KEYS.east);
    if (from.x - to.x > band) want.add(KEYS.west);
    if (to.y - from.y > band) want.add(KEYS.south);
    if (from.y - to.y > band) want.add(KEYS.north);
  }
  for (const key of [...held])
    if (!want.has(key)) {
      await page.keyboard.up(key);
      held.delete(key);
    }
  for (const key of want)
    if (!held.has(key)) {
      await page.keyboard.down(key);
      held.add(key);
    }
}
const focusArena = (page: Page) =>
  page.getByRole("region", { name: "Encounter", exact: true }).evaluate((element) => (element as HTMLElement).focus());

test("walking into a portal takes one contact hit while it is damaging, and only then does the result show elapsed time", async ({
  page,
}) => {
  // Single-step frames: up to about 1500 page round trips; allow a CPU-starved runner.
  test.setTimeout(600_000);
  await startCelestialFromHome(page);
  await focusArena(page);
  const held = new Set<string>();
  let contact: { portalId: number; before: string | undefined; phase: string; hits: number } | null = null;
  const lastPhase = new Map<number, string>();
  let view = await inspect(page);
  // Local run: contact within about 90 single-step frames of the first wave; the bound allows 600.
  for (let frame = 0; frame < 600 && contact === null && view.phase === "playing"; frame++) {
    const portals = view.enemies
      .map((enemy, index) => ({ enemy, phase: view.enemyPhaseIds[index] }))
      .filter(({ enemy }) => enemy.archetypeId === "celestial-portal");
    const reachable = portals
      .filter(({ phase }) => phase === "idle" || phase === "damaging")
      .map(({ enemy }) => ({ enemy, distance: Math.hypot(enemy.positionTiles.x - view.player.positionTiles.x, enemy.positionTiles.y - view.player.positionTiles.y) }))
      .sort((a, b) => a.distance - b.distance)[0];
    for (const { enemy, phase } of portals) if (phase === "idle") lastPhase.set(enemy.id, phase);
    await steer(page, held, view.player.positionTiles, reachable?.enemy.positionTiles ?? null);
    view = await stepUntil(page, () => inspect(page), () => true, 1, ONE_STEP_MILLISECONDS);
    // A contact hit is tagged with the negative id of the enemy that dealt it.
    const hit = view.hitNumbers.find((number) => number.shardId < 0);
    if (hit !== undefined) {
      const index = view.enemies.findIndex((enemy) => enemy.id === -hit.shardId);
      contact = { portalId: -hit.shardId, before: lastPhase.get(-hit.shardId), phase: view.enemyPhaseIds[index], hits: view.hitsTaken };
    }
  }
  await steer(page, held, view.player.positionTiles, null);
  expect(contact, "a portal contact hit").not.toBeNull();
  expect(view.enemies.find((enemy) => enemy.id === contact!.portalId)?.archetypeId).toBe("celestial-portal");
  // The portal was last seen harmless or already damaging, and the hit shows with it damaging (exact steps: the simulation test).
  expect(contact!.before, "the portal was observed harmless before the hit").toBe("idle");
  expect(["damaging", "fading"]).toContain(contact!.phase);
  expect(contact!.hits).toBeGreaterThanOrEqual(1);
  expect(view.phase).toBe("playing");
  // Before death: no result screen, only the HUD time.
  await expect(page.getByRole("heading", { name: "Attempt complete" })).toHaveCount(0);
  expect(view.result).toBeNull();

  // Stand still until the attempt ends, then the result screen reports elapsed time and hits only.
  // Local run: well under 600 frames of 250 ms; the bound is 1200 frames (5 simulated minutes).
  view = await stepUntil(page, () => inspect(page), (next) => next.phase === "ended", 1200, controlledFrameMilliseconds);
  expect(view.phase).toBe("ended");
  expect(view.result?.outcome).toBe("death");
  const heading = page.getByRole("heading", { name: "Attempt complete" });
  await expect(heading).toBeVisible();
  const results = page.locator("section[aria-labelledby=result-title]");
  await expect(results.locator("dd").first()).toHaveText(`${view.result!.elapsedSeconds.toFixed(2)} s`);
  await expect(results.getByText("Hits taken")).toBeVisible();
  for (const name of [/score/i, /goal/i, /milestone/i, /boss progress/i, /reached/i])
    await expect(results.getByText(name)).toHaveCount(0);
});

test("the player is held inside the octagon: flat sides at 18.5 tiles and corner faces at |x| + |y| = 25", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(seededUrl());
  await page.getByRole("button", { name: "Debug", exact: true }).click();
  await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
  await page.getByRole("button", { name: "Close debug" }).click();
  await page.getByRole("radio", { name: celestial.displayName }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await focusArena(page);
  const { flatHalfWidthTiles, cornerSumTiles } = arenaData.arenas["celestial-octagon"];
  const held = new Set<string>();
  // Hold a direction until the position stops changing for 3 frames, then release and return the resting position.
  const slide = async (keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.down(key);
      held.add(key);
    }
    let last = (await inspect(page)).player.positionTiles;
    let still = 0;
    // Local run: about 5 frames of 250 ms per slide; the bound is 40.
    for (let frame = 0; frame < 40 && still < 3; frame++) {
      const next = (await stepUntil(page, () => inspect(page), () => true, 1, controlledFrameMilliseconds)).player.positionTiles;
      still = Math.hypot(next.x - last.x, next.y - last.y) < 1e-9 ? still + 1 : 0;
      last = next;
    }
    for (const key of [...held]) {
      await page.keyboard.up(key);
      held.delete(key);
    }
    return last;
  };
  const south = await slide([KEYS.south]);
  expect(south.y).toBeLessThanOrEqual(flatHalfWidthTiles);
  expect(south.y).toBeGreaterThan(flatHalfWidthTiles - 1);
  const southeast = await slide([KEYS.south, KEYS.east]);
  expect(Math.abs(southeast.x) + Math.abs(southeast.y)).toBeLessThanOrEqual(cornerSumTiles + 1e-6);
  expect(Math.abs(southeast.x) + Math.abs(southeast.y)).toBeGreaterThan(cornerSumTiles - 1.5);
  const east = await slide([KEYS.north, KEYS.east]);
  expect(Math.abs(east.x)).toBeLessThanOrEqual(flatHalfWidthTiles);
  expect(Math.abs(east.x) + Math.abs(east.y)).toBeLessThanOrEqual(cornerSumTiles + 1e-6);
});
