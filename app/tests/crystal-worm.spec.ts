import { expect, test } from "@playwright/test";
import { palette } from "../src/game/config/palette.ts";
import {
  installControlledClock,
  controlledFrameMilliseconds,
  seededUrl,
  centreDistance,
  inspect,
  finishCountdown,
  stepUntil,
  waitAnimationFrames,
  launch,
  sourceExport,
  renderedPixels,
  retrySnapshot,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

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
  test.setTimeout(120_000); // up to 80 inspected frames on a CPU-starved runner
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
  // Inspect once per controlled frame (250 ms, one damage window), so every new
  // number is seen. Stop a few windows after the cap is first reached: those
  // windows still add numbers, so they prove the cap holds without running the
  // fight further (60 inspections of 1.5 s each took 78 s on CI).
  const windowsPastCap = 8;
  let capReachedAt: number | undefined;
  // 80 frames (20 s of fight) is five times the 16 a local run needs to reach the cap.
  for (
    let step = 0;
    step < 80 && (capReachedAt === undefined || step < capReachedAt + windowsPastCap);
    step++
  ) {
    await page.clock.runFor(controlledFrameMilliseconds);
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
      if (count === maxPerEntity) capReachedAt ??= step;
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
