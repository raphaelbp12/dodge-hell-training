import { expect, test } from "@playwright/test";
import type { Vector2 } from "../src/game/models.ts";
import {
  installControlledClock,
  NORTH_SEED,
  bombAppearanceIds,
  appearanceByProjectile,
  inspect,
  finishCountdown,
  stepUntil,
  renderedPixels,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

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
