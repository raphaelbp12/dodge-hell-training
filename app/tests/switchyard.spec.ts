import { expect, test, type Page } from "@playwright/test";
import arenaData from "../src/game/data/arena.json" with { type: "json" };
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import shunterData from "../src/game/data/enemies/switchyard-shunter.json" with { type: "json" };
import {
  enableGodMode,
  finishCountdown,
  inspect,
  installControlledClock,
  NORTH_SEED,
  seededUrl,
  showCustomBosses,
  startFromHome,
  stepUntil,
  trackGames,
} from "./helpers.ts";

const switchyard = encounterData.encounters.switchyard;
const lamp = switchyard.surviveZone;
const phases = shunterData.phases;
const marshalling = phases[0];
const signals = phases[1];

test.beforeEach(async ({ page }) => {
  await installControlledClock(page);
  await showCustomBosses(page);
});

type Simulation = { player: { positionTiles: { x: number; y: number }; healthHp: number } };

/** Test seam on the running scene, as `enableGodMode` uses it: the live simulation state. */
async function editPlayer(page: Page, change: { positionTiles?: { x: number; y: number }; healthHp?: number }) {
  await page.evaluate((edit) => {
    const games = (window as unknown as { trackedGames: { scene: { scenes: { session: { simulation: Simulation } }[] } }[] }).trackedGames;
    Object.assign(games.at(-1)!.scene.scenes[0].session.simulation.player, edit);
  }, change);
}

/** Puts the player at `stand` and aims the sword straight north, the way the player faces from the canvas centre. */
async function standAndAim(page: Page, stand: { x: number; y: number }) {
  await editPlayer(page, { positionTiles: stand });
  const box = (await page.locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 100);
}

/** Tiles south of the Shunter at which the sword (3.778 tiles long) reaches its body. */
const STRIKE_DISTANCE_TILES = 2;
/** Tiles away from the Shunter at which the sword cannot reach it. */
const FAR_DISTANCE_TILES = 8;

test("Switchyard starts from its Training card with its own name and arena (plan V61 phase 179)", async ({ page }) => {
  // A CPU-starved runner needs many simulated frames and page round trips.
  test.setTimeout(120_000);
  await startFromHome(page, switchyard.displayName, false);
  const opening = await inspect(page);
  expect(opening.rulesVersion).toBe(switchyard.rulesVersion);
  expect(opening.enemies.filter((enemy) => enemy.archetypeId === switchyard.primaryArchetype)).toHaveLength(1);
  expect(opening.player.positionTiles).toEqual(switchyard.playerSpawnTiles);
  expect(opening.enemyPhaseIds[0]).toBe(marshalling.id);
  // The running game's own arena shape, read from its simulation config, equals the authored entry.
  const running = (opening as unknown as { config: { arena: { shape: Record<string, unknown> } } }).config.arena.shape;
  const { kind, centerTiles, flatHalfWidthTiles, cornerSumTiles } = arenaData.arenas[switchyard.arenaId as "switchyard-octagon"];
  expect(running).toMatchObject({ kind, centerTiles, flatHalfWidthTiles, cornerSumTiles });
});

test("striking the Shunter in phase 1 shows the clock's multiplier and moving out of reach removes it", async ({ page }) => {
  // About 3 s of fight in 250 ms frames with several page round trips per frame; CPU-starved runners are far slower.
  test.setTimeout(300_000);
  await page.goto(seededUrl());
  await trackGames(page);
  await page.getByRole("radio", { name: switchyard.displayName, exact: true }).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
  const multiplier = page.getByText(`x${marshalling.strikeClockMultiplier}`, { exact: true });
  // The counter sits in the playfield's corner; before any strike it shows no multiplier.
  await expect(page.getByText(`Phase 1 of ${phases.length}`)).toBeVisible();
  expect(await multiplier.count()).toBe(0);
  /** Stands the player where `stand` says, from the Shunter's position (it keeps moving between platforms), and reads the HUD. */
  const follow = async (stand: (shunter: { x: number; y: number }) => { x: number; y: number }) => {
    const view = await inspect(page);
    const shunter = view.enemies.find((enemy) => enemy.archetypeId === switchyard.primaryArchetype)!.positionTiles;
    await standAndAim(page, stand(shunter));
    return multiplier.count();
  };
  const near = (shunter: { x: number; y: number }) => ({ x: shunter.x, y: shunter.y + STRIKE_DISTANCE_TILES });
  // Far on the side of the arena that has room: a platform at y = 5.5 leaves only the north.
  const far = (shunter: { x: number; y: number }) => ({ x: shunter.x, y: shunter.y + (shunter.y > 0 ? -FAR_DISTANCE_TILES : FAR_DISTANCE_TILES) });
  // The Shunter holds still for its 2 s telegraph and then walks to the first platform, 5.5 tiles at 4 tiles/s.
  // About 14 frames are needed; the bound is five times that.
  const struck = await stepUntil(page, () => follow(near), (count) => count > 0, 70);
  expect(struck).toBe(1);
  // The HUD can trail the simulation by a frame; two or three are needed after the sword is out of reach.
  const cleared = await stepUntil(page, () => follow(far), (count) => count === 0, 20);
  expect(cleared).toBe(0);
});

test("a drill of phase 2 shows Sick for this phase, and standing at the lamp raises health", async ({ page }) => {
  // About 8 s of fight in 250 ms frames with a page round trip or two per frame; CPU-starved runners are far slower.
  test.setTimeout(300_000);
  await page.goto(`./?seed=${NORTH_SEED}&encounter=switchyard&phase=1`);
  await trackGames(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await finishCountdown(page, false);
  await enableGodMode(page);
  const lampEnemy = async () => (await inspect(page)).enemies.find((enemy) => enemy.archetypeId === lamp.archetype);
  // Drill entry spawns the lamp on the first step; 20 frames is the floor and about 4 are needed.
  const opening = await stepUntil(page, () => inspect(page), (view) => view.enemies.some((enemy) => enemy.archetypeId === lamp.archetype), 20);
  expect(opening.enemyPhaseIds[0]).toBe(signals.id);
  // The condition is set a step after the phase starts and shows as lasting for the phase; 20 frames is the floor, 1 to 2 are needed.
  const sick = page.getByRole("list", { name: "Active conditions" }).getByRole("listitem").filter({ hasText: "Sick" });
  const shown = await stepUntil(page, () => sick.count(), (count) => count > 0, 20);
  expect(shown).toBe(1);
  await expect(sick).toContainText("This phase");
  // Hurt the player, then stand on the lamp: it lights after its charge and heals from then on.
  const hurt = Math.round((await inspect(page)).player.healthHp / 2);
  await editPlayer(page, { healthHp: hurt });
  // Charging takes chargeSeconds (8 frames of 250 ms), healing at healHpPerSecond adds a few hp per frame; the bound is five times the charge.
  const frames = Math.ceil((lamp.chargeSeconds + 2) / 0.25) * 5;
  const healed = await stepUntil(
    page,
    async () => {
      await editPlayer(page, { positionTiles: (await lampEnemy())!.positionTiles });
      return (await inspect(page)).player.healthHp;
    },
    (health) => health > hurt,
    frames,
  );
  expect(healed).toBeGreaterThan(hurt);
  expect(lamp.healHpPerSecond).toBeGreaterThan(0);
});
