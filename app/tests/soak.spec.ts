import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import {
  installControlledClock,
  NORTH_SEED,
  MAX_CONCURRENT_ENEMIES,
  LIVE_SHARD_BOUND_PER_ENEMY,
  partsByProjectile,
  inspect,
  finishCountdown,
  launch,
  retrySnapshot,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

// @soak: a real-time 60-second run. CI gives each soak test its own job
// (.github/workflows/pages.yml), because Playwright shards are contiguous
// slices and these three would otherwise share one shard.
test("sustained play for 60 seconds and 25 retries retain bounded runtime resources", { tag: "@soak" }, async ({
  page,
}, testInfo) => {
  const browserSeconds = 60;
  const retryCount = 25;
  const millisecondsPerSecond = 1000;
  const movementSegmentSeconds = 4;
  const sampleMilliseconds = 250;
  test.setTimeout((browserSeconds + 30) * millisecondsPerSecond);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await launch(page);
  const canvas = await page.locator("canvas").elementHandle();
  const animationFrames = page.evaluate(
    (durationMilliseconds) =>
      new Promise<{
        frameCount: number;
        medianGapMilliseconds: number;
        p95GapMilliseconds: number;
        maximumGapMilliseconds: number;
      }>((resolve) => {
        const started = performance.now();
        let previous = started;
        const gaps: number[] = [];
        function measure(now: number) {
          gaps.push(now - previous);
          previous = now;
          if (now - started < durationMilliseconds)
            requestAnimationFrame(measure);
          else {
            gaps.sort((first, second) => first - second);
            resolve({
              frameCount: gaps.length,
              medianGapMilliseconds: gaps[Math.floor(gaps.length / 2)]!,
              p95GapMilliseconds: gaps[Math.floor(gaps.length * 0.95)]!,
              maximumGapMilliseconds: gaps[gaps.length - 1]!,
            });
          }
        }
        requestAnimationFrame(measure);
      }),
    browserSeconds * millisecondsPerSecond,
  );
  const route = ["d", "s", "a", "w"];
  const started = Date.now();
  let heldKey = "";
  let previous = await inspect(page);
  let simulatedSeconds = 0;
  let peakShards = 0;
  let peakHitNumbers = 0;
  let peakAudioVoices = 0;
  let peakEnemies = 0;
  let deaths = 0;
  let progressSamples = 0;
  let lastProgress = Date.now();
  while (Date.now() - started < browserSeconds * millisecondsPerSecond) {
    let state = await inspect(page);
    peakShards = Math.max(peakShards, state.shards.length);
    peakEnemies = Math.max(peakEnemies, state.enemies.length);
    peakHitNumbers = Math.max(peakHitNumbers, state.hitNumbers.length);
    peakAudioVoices = Math.max(peakAudioVoices, state.audio.activeVoices);
    // The cap is per entity (D-36-9): the player's numbers (shardId set) stay
    // within 16; enemy numbers (shardId null) have their own per-enemy caps.
    expect(
      state.hitNumbers.filter((number) => number.shardId !== null).length,
    ).toBeLessThanOrEqual(16);
    expect(state.audio.activeVoices).toBeLessThanOrEqual(4);
    expect(state.audio.requests).toBe(state.hitsTaken);
    // The bound scales with the concurrency cap.
    expect(state.enemies.length).toBeLessThanOrEqual(MAX_CONCURRENT_ENEMIES);
    expect(state.shards.length).toBeLessThanOrEqual(
      LIVE_SHARD_BOUND_PER_ENEMY * MAX_CONCURRENT_ENEMIES,
    );
    expect(
      state.shards.every((shard) => shard.ageSeconds < shard.lifetimeSeconds),
    ).toBe(true);
    expect(state.keydownListeners).toBe(1);
    await expect(page.locator("canvas")).toHaveCount(1);
    if (
      state.attemptId === previous.attemptId &&
      state.ticksElapsed > previous.ticksElapsed
    ) {
      simulatedSeconds += state.elapsedSeconds - previous.elapsedSeconds;
      progressSamples++;
      lastProgress = Date.now();
    }
    expect(Date.now() - lastProgress).toBeLessThan(2 * millisecondsPerSecond);
    if (state.sessionPhase === "ended") {
      deaths++;
      if (heldKey) await page.keyboard.up(heldKey);
      heldKey = "";
      state = await retrySnapshot(page);
      lastProgress = Date.now();
    }
    const nextKey =
      route[
        Math.floor(
          (Date.now() - started) /
            (movementSegmentSeconds * millisecondsPerSecond),
        ) % route.length
      ]!;
    if (heldKey !== nextKey) {
      if (heldKey) await page.keyboard.up(heldKey);
      heldKey = nextKey;
      await page.keyboard.down(heldKey);
    }
    previous = state;
    // oxlint-disable-next-line test-pixel-reads/no-wait-for-timeout -- : the fixed real-time sampling interval is what this test measures
    await page.waitForTimeout(sampleMilliseconds);
  }
  if (heldKey) await page.keyboard.up(heldKey);
  const frames = await animationFrames;
  expect(frames.frameCount).toBeGreaterThan(0);
  expect(progressSamples).toBeGreaterThan(0);
  const beforeRetries = await inspect(page);
  for (let index = 0; index < retryCount; index++) {
    const reset = await retrySnapshot(page);
    expect(reset.attemptId).toBe(beforeRetries.attemptId + index + 1);
    expect(reset.sessionPhase).toBe("playing");
    expect(reset.elapsedSeconds).toBe(0);
    expect(reset.hitsTaken).toBe(0);
    expect(reset.volleysFired).toBe(0);
    // Retry resets the spawn schedule, not just the enemies already in play.
    expect(reset.enemies).toHaveLength(1);
    expect(reset.enemies[0].spawnedAtSeconds).toBe(0);
    expect(reset.nextEnemyId).toBe(2);
    expect(reset.nextSpawnSeconds).toBeCloseTo(
      encounterData.encounters["crystal-worm"].spawns.firstSpawnSeconds,
      6,
    );
    expect(reset.shards).toEqual([]);
    expect(reset.player.healthHp).toBe(775);
    expect(reset.keydownListeners).toBe(1);
    await expect(page.locator("canvas")).toHaveCount(1);
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
  const metricsPath = testInfo.outputPath("sustained-validation.json");
  await writeFile(
    metricsPath,
    JSON.stringify(
      {
        browserSeconds,
        simulatedSeconds,
        deaths,
        peakShards,
        peakEnemies,
        shardBound: LIVE_SHARD_BOUND_PER_ENEMY * MAX_CONCURRENT_ENEMIES,
        shardBoundPerEnemy: LIVE_SHARD_BOUND_PER_ENEMY,
        enemyBound: MAX_CONCURRENT_ENEMIES,
        peakHitNumbers,
        peakAudioVoices,
        progressSamples,
        retryCount,
        ...frames,
      },
      null,
      2,
    ),
  );
  await testInfo.attach("sustained-validation", {
    path: metricsPath,
    contentType: "application/json",
  });
  await page.screenshot({
    path: testInfo.outputPath("after-25-retries.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
});

// Step 24.1: the Queen's phases 3 (index 2) and 6 (index 5) are the two
// densest. Drilled with god mode so the run never ends early, each gets its
// own real-browser frame-timing sample, compared against step 17.4's v4
// baseline (median 16ms, p95 19ms, max 113ms over 3709 frames at a peak of
// 162 shards - docs/implementation-plan-v4.md) rather than only simulated.
for (const [phaseIndex, label, phaseLabel, phaseId] of [
  [2, "phase-3", "Phase 3 - Pond Barrage", "phase-3-pond-barrage"],
  [5, "phase-6", "Phase 6 - Nests", "phase-6-nests"],
] as const) {
  test(`Queen ${label} drilled for 60 seconds stays within the derived shard bound and reports frame timing`, { tag: "@soak" }, async ({
    page,
  }, testInfo) => {
    const browserSeconds = 60;
    const millisecondsPerSecond = 1000;
    const movementSegmentSeconds = 4;
    const sampleMilliseconds = 250;
    test.setTimeout((browserSeconds + 90) * millisecondsPerSecond);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(
      `./?seed=${NORTH_SEED}&encounter=crystal-worm`,
    );
    await page.getByRole("button", { name: "Debug", exact: true }).click();
    await page.getByRole("checkbox", { name: "God mode", exact: true }).check();
    await page.getByRole("button", { name: "Close debug" }).click();
    await page.getByRole("radio", { name: "Killer Bee Queen" }).check();
    const panel = page.getByRole("complementary", { name: "Phase selection" });
    await panel.getByRole("checkbox", { name: phaseLabel }).check();
    // Loop stays checked: the drill must remain in this phase for the sample.
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await finishCountdown(page);
    expect((await inspect(page)).enemyPhaseIds[0]).toBe(phaseId);

    const { bound, partBound } = await page.evaluate(async () => {
      const modulePath = new URL(
        "src/game/config/encounter.ts",
        document.baseURI,
      ).href;
      const configModule = await import(/* @vite-ignore */ modulePath);
      const config = configModule.encounterConfigOf("killer-bee-queen");
      return {
        bound: configModule.liveShardBoundForEncounter(config),
        partBound: configModule.liveCollisionPartBoundForEncounter(config),
      };
    });

    const animationFrames = page.evaluate(
      (durationMilliseconds) =>
        new Promise<{
          frameCount: number;
          medianGapMilliseconds: number;
          p95GapMilliseconds: number;
          maximumGapMilliseconds: number;
        }>((resolve) => {
          const started = performance.now();
          let previous = started;
          const gaps: number[] = [];
          function measure(now: number) {
            gaps.push(now - previous);
            previous = now;
            if (now - started < durationMilliseconds)
              requestAnimationFrame(measure);
            else {
              gaps.sort((first, second) => first - second);
              resolve({
                frameCount: gaps.length,
                medianGapMilliseconds: gaps[Math.floor(gaps.length / 2)]!,
                p95GapMilliseconds: gaps[Math.floor(gaps.length * 0.95)]!,
                maximumGapMilliseconds: gaps[gaps.length - 1]!,
              });
            }
          }
          requestAnimationFrame(measure);
        }),
      browserSeconds * millisecondsPerSecond,
    );

    const route = ["d", "s", "a", "w"];
    const started = Date.now();
    let heldKey = "";
    let peakShards = 0;
    let peakEnemies = 0;
    let peakParts = 0;
    while (Date.now() - started < browserSeconds * millisecondsPerSecond) {
      const state = await inspect(page);
      peakShards = Math.max(peakShards, state.shards.length);
      peakEnemies = Math.max(peakEnemies, state.enemies.length);
      peakParts = Math.max(
        peakParts,
        state.shards.reduce(
          (total, shard) => total + (partsByProjectile.get(shard.projectileId) ?? 1),
          0,
        ),
      );
      expect(state.shards.length).toBeLessThanOrEqual(bound);
      const nextKey =
        route[
          Math.floor(
            (Date.now() - started) /
              (movementSegmentSeconds * millisecondsPerSecond),
          ) % route.length
        ]!;
      if (heldKey !== nextKey) {
        if (heldKey) await page.keyboard.up(heldKey);
        heldKey = nextKey;
        await page.keyboard.down(heldKey);
      }
      // oxlint-disable-next-line test-pixel-reads/no-wait-for-timeout -- : the fixed real-time sampling interval is what this test measures
      await page.waitForTimeout(sampleMilliseconds);
    }
    if (heldKey) await page.keyboard.up(heldKey);
    const frames = await animationFrames;
    const finalState = await inspect(page);
    expect(finalState.phase).toBe("playing");
    expect(finalState.player.healthHp).toBeGreaterThan(0);
    expect(frames.frameCount).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    expect(peakShards).toBeGreaterThan(20);
    expect(peakShards).toBeLessThanOrEqual(bound);
    expect(peakParts).toBeLessThanOrEqual(partBound);

    const metricsPath = testInfo.outputPath(`queen-${label}-drill.json`);
    await writeFile(
      metricsPath,
      JSON.stringify(
        {
          phaseIndex,
          label,
          bound,
          partBound,
          peakShards,
          peakParts,
          peakEnemies,
          ...frames,
        },
        null,
        2,
      ),
    );
    await testInfo.attach(`queen-${label}-drill`, {
      path: metricsPath,
      contentType: "application/json",
    });
  });
}
