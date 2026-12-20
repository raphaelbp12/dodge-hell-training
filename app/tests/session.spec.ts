import { expect, test } from "@playwright/test";
import { PALADIN_DERIVED_STATS } from "../src/game/config/stats.ts";
import type { EnemyState, PlayerState, Vector2 } from "../src/game/models.ts";
import type { AttemptResult } from "../src/game/session/session.ts";
import type { AttemptRecord } from "../src/storage/attempts.ts";
import {
  installControlledClock,
  SPAWN_RING_TILES,
  seededUrl,
  centreDistance,
  inspect,
  finishCountdown,
  stepUntil,
  waitAnimationFrames,
  launch,
  savedAttempts,
  sourceExport,
  retrySnapshot,
} from "./helpers.ts";
import type { Matching, Inspection } from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

test("Start countdown freezes world, focus pause preserves it, and R skips countdown", async ({
  page,
}) => {
  await page.goto(seededUrl());
  await page.keyboard.press("r");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page))?.sessionPhase)
    .toBe("countdown");
  await page.keyboard.down("d");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  const paused = await inspect(page);
  await waitAnimationFrames(page, 12); // about 200 ms at 60 Hz
  expect(await inspect(page)).toEqual(paused);
  expect(paused.elapsedSeconds).toBe(0);
  expect(paused.volleysFired).toBe(0);
  expect(paused.player.positionTiles).toEqual({ x: 0, y: 0 } satisfies Vector2);
  expect(centreDistance(paused.enemies[0].positionTiles)).toBeCloseTo(
    SPAWN_RING_TILES,
    9,
  );
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page)).sessionPhase)
    .toBe("countdown");
  const reset = await retrySnapshot(page);
  expect(reset.sessionPhase).toBe("playing");
  expect(reset.countdownRemainingSeconds).toBe(0);
  expect(reset.elapsedSeconds).toBe(0);
  expect(reset.attemptId).toBe(2);
  await expect
    .poll(async () => (await inspect(page)).elapsedSeconds)
    .toBeGreaterThan(0);
  expect((await inspect(page)).player.positionTiles).toEqual({
    x: 0,
    y: 0,
  } satisfies Vector2);
  await page.keyboard.up("d");
});

test("held R restarts once, burst retry fully resets, and Escape resumes without stale input", async ({
  page,
}) => {
  // CPU-starved runners: stepped frames over inspect() round trips need more than 5 s.
  test.setTimeout(90_000);
  // The fake clock stays paused for the whole test: time advances only by the
  // frames stepped here, so the outcome never depends on machine speed.
  const stepFor = <T>(read: () => Promise<T>, done: (value: T) => boolean) =>
    stepUntil(page, read, done, 60); // each wait takes 1-9 frames of 250 ms; 60 is the cap
  await launch(page, false);
  const canvas = await page.locator("canvas").elementHandle();
  await page.keyboard.press("p");
  expect(
    await stepFor(
      async () => (await inspect(page)).volleysFired,
      (volleys) => volleys > 0,
    ),
  ).toBeGreaterThan(0);
  await page.keyboard.down("d");
  expect(
    await stepFor(
      async () => (await inspect(page)).player.positionTiles.x,
      (x) => x > 0,
    ),
  ).toBeGreaterThan(0);
  const reset = await retrySnapshot(page);
  expect(reset.player).toEqual({
    positionTiles: { x: 0, y: 0 },
    healthHp: 775,
    combatRemainingSeconds: 0,
    speedTilesPerSecond: PALADIN_DERIVED_STATS.speedTilesPerSecond,
    honeyContactSeconds: 0,
    nextHoneyDamageAtSeconds: 0,
    conditionSeconds: {
      armorBroken: 0,
      confused: 0,
      cursed: 0,
      dazed: 0,
      exposed: 0,
      paralyzed: 0,
      petStasis: 0,
      quiet: 0,
      sick: 0,
      silenced: 0,
      slowed: 0,
      unstable: 0,
      weak: 0,
      drought: 0,
      bleeding: 0,
    },
    permanentConditions: [],
    phaseConditions: [],
    bleeding: null,
  } satisfies PlayerState);
  expect(reset.enemies).toHaveLength(1);
  expect(reset.enemies[0]).toEqual({
    id: 1,
    archetypeId: "crystal-worm-child-head",
    positionTiles: reset.enemies[0].positionTiles,
    headingRadians: 0,
    spawnedAtSeconds: 0,
    attackClocks: [
      {
        attackId: "spiral-shards",
        ringPhaseRadians: 0,
        epochSeconds: 0,
        volleysAtEpoch: 0,
        initialDelaySeconds: 2,
        rotationEpochSeconds: 0,
        rotationPhaseAtEpoch: 0,
        volleysFired: 0,
      },
    ],
    nextContactEligibleSeconds: 0,
    movementPhaseRadians: 0,
    // The spawn point is the enemy's home (Shade return cycle, phase 142).
    spawnHomeTiles: reset.enemies[0].positionTiles,
    wanderTargetTiles: null,
    wanderRetargetAtSeconds: 0,
    healthHp: 15000,
    maxHealthHp: 15000,
    invulnerableUntilSeconds: 0,
    phaseIndex: 0,
    phaseEnteredAtSeconds: 0,
    phaseEnteredAtClockTicks: 0,
    subPhaseIndex: 0,
    subPhaseEnteredAtSeconds: 0,
    spawnedByEnemyId: null,
    despawnOnExit: false,
  } satisfies EnemyState);
  // A retry re-randomises the opening bearing, so pin the ring distance.
  expect(centreDistance(reset.enemies[0].positionTiles)).toBeCloseTo(
    SPAWN_RING_TILES,
    9,
  );
  expect(reset.shards).toEqual([]);
  expect(reset.volleysFired).toBe(0);
  expect(reset.ticksElapsed).toBe(0);
  expect(reset.accumulatorSeconds).toBe(0);
  expect(reset.hitsTaken).toBe(0);
  expect(reset.result).toBeNull();
  expect(reset.zoom).toBe(1.125);
  await page.clock.runFor(150); // about 150 ms at 60 Hz
  expect((await inspect(page)).player.positionTiles).toEqual({
    x: 0,
    y: 0,
  } satisfies Vector2);
  await page.keyboard.up("d");
  await page.keyboard.down("r");
  expect(
    await stepFor(
      async () => (await inspect(page)).attemptId,
      (id) => id === 3,
    ),
  ).toBe(3);
  await page.keyboard.down("r");
  await page.keyboard.down("r");
  await page.clock.runFor(250);
  expect((await inspect(page)).attemptId).toBe(3);
  await page.keyboard.up("r");
  for (let attempt = 4; attempt <= 6; attempt++) {
    await page.keyboard.press("r");
    expect(
      await stepFor(
        async () => (await inspect(page)).attemptId,
        (id) => id === attempt,
      ),
    ).toBe(attempt);
    expect((await inspect(page)).keydownListeners).toBe(1);
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
  }
  await page.keyboard.down("d");
  expect(
    await stepFor(
      async () => (await inspect(page)).player.positionTiles.x,
      (x) => x > 0,
    ),
  ).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  expect(
    await stepFor(
      async () => (await inspect(page)).sessionPhase,
      (phase) => phase === "paused",
    ),
  ).toBe("paused");
  const paused = await inspect(page);
  await page.clock.runFor(200); // about 200 ms at 60 Hz
  expect(await inspect(page)).toEqual(paused);
  await page.keyboard.press("Escape");
  expect(
    await stepFor(
      async () => (await inspect(page)).elapsedSeconds,
      (elapsed) => elapsed > paused.elapsedSeconds,
    ),
  ).toBeGreaterThan(paused.elapsedSeconds);
  expect((await inspect(page)).player.positionTiles).toEqual(
    paused.player.positionTiles,
  );
  await page.keyboard.up("d");
  await page.keyboard.press("Escape");
  const fromPause = await retrySnapshot(page);
  expect(fromPause.sessionPhase).toBe("playing");
  expect(fromPause.elapsedSeconds).toBe(0);
  expect(fromPause.attemptId).toBe(7);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.keyboard.press("r");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  expect(
    await stepFor(
      async () => (await inspect(page))?.sessionPhase,
      (phase) => phase === "countdown",
    ),
  ).toBe("countdown");
  expect((await inspect(page)).zoom).toBe(1.125);
  expect((await inspect(page)).result).toBeNull();
});

test("queued control events cannot replay a retry or pause within the same frame", async ({
  page,
}) => {
  await launch(page);
  const snapshot = await page.evaluate(async () => {
    const modulePath = new URL("src/game/phaser/encounter.ts", document.baseURI)
      .href;
    const adapter = await import(/* @vite-ignore */ modulePath);
    for (const [code, keyCode] of [
      ["KeyR", 82],
      ["Escape", 27],
    ] as const) {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          code,
          keyCode,
          bubbles: true,
          cancelable: true,
        }),
      );
      window.dispatchEvent(
        new KeyboardEvent("keyup", { code, keyCode, bubbles: true }),
      );
    }
    return adapter.inspectEncounter(
      document.querySelector('[aria-label="Encounter"]'),
    );
  });
  expect(snapshot.attemptId).toBe(2);
  expect(snapshot.sessionPhase).toBe("paused");
});

for (const width of [1440, 390]) {
  test(`death results, keyboard/button Retry and Home work at ${width}px`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    // Keep the fake clock paused so the death wait steps simulated frames
    // instead of playing ~15 real seconds; it resumes once the attempt ends.
    await launch(page, false);
    await page.keyboard.press("p");
    const canvas = await page.locator("canvas").elementHandle();
    const originalBox = await page
      .getByRole("region", { name: "Encounter", exact: true })
      .boundingBox();
    await expect(
      page.getByRole("button", { name: "Resume", exact: true }),
    ).toBeDisabled();
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).sessionPhase,
        (phase) => phase === "ended",
        250, // measured: 34-48 frames for this seeded death elsewhere
      ),
    ).toBe("ended");
    await page.clock.resume();
    const ended = await inspect(page);
    const saved = await savedAttempts(page);
    expect(saved.schemaVersion).toBe(
      await sourceExport(page, "src/storage/attempts.ts", "HISTORY_SCHEMA_VERSION"),
    );
    expect(saved.records).toHaveLength(1);
    expect(saved.records[0]).toEqual({
      id: expect.any(String),
      rulesVersion: ended.rulesVersion,
      outcome: "death",
      elapsedSeconds: ended.elapsedSeconds,
      hitsTaken: ended.hitsTaken,
    } satisfies Matching<AttemptRecord>);
    const results = page.getByRole("region", { name: "Attempt complete" });
    await expect(results).toBeVisible();
    await expect(results.getByLabel("Retained personal best")).toHaveText(
      `${ended.elapsedSeconds.toFixed(2)} s`,
    );
    await expect(
      results.getByRole("listitem", { name: /completed attempt/i }),
    ).toHaveCount(1);
    await expect(results.getByRole("heading")).toBeFocused();
    await expect(results).toContainText(`${ended.elapsedSeconds.toFixed(2)} s`);
    await expect(results.locator("dd").nth(1)).toHaveText(
      String(ended.hitsTaken),
    );
    expect(
      await page
        .getByRole("region", { name: "Encounter", exact: true })
        .boundingBox(),
    ).toEqual(originalBox);
    await expect(page.getByLabel("Survival time")).toHaveAttribute(
      "aria-live",
      "off",
    );
    await expect(page.getByRole("meter", { name: "Health" })).toHaveAttribute(
      "value",
      "0",
    );
    await expect(
      results.getByRole("button", { name: "Retry", exact: true }),
    ).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(
      results.getByRole("button", { name: "Retry", exact: true }),
    ).toBeFocused();
    const resultLayout = await results.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return {
        withinViewport:
          box.left >= 0 &&
          box.right <= innerWidth &&
          box.top >= 0 &&
          box.bottom <= innerHeight,
        overflow: element.scrollWidth > element.clientWidth,
        clippedText: [...element.querySelectorAll("h2, dd, button")].some(
          (child) => child.scrollWidth > child.clientWidth,
        ),
      };
    });
    expect(resultLayout).toEqual({
      withinViewport: true,
      overflow: false,
      clippedText: false,
    } satisfies typeof resultLayout);
    await page.screenshot({
      path: testInfo.outputPath(`results-${width}.png`),
      fullPage: true,
    });
    expect(ended.result).toEqual({
      attemptId: ended.attemptId,
      rulesVersion: ended.rulesVersion,
      outcome: "death",
      elapsedSeconds: ended.elapsedSeconds,
      hitsTaken: ended.hitsTaken,
    } satisfies AttemptResult);
    // Hit-audio voices end on the audio clock, so wait for them to drain, then
    // require every field, voices included, to stay frozen.
    await expect
      .poll(async () => (await inspect(page)).audio.activeVoices)
      .toBe(0);
    const settled = await inspect(page);
    expect({
      ...settled,
      audio: { ...settled.audio, activeVoices: ended.audio.activeVoices },
    }).toEqual(ended);
    await waitAnimationFrames(page, 12); // about 200 ms at 60 Hz
    expect(await inspect(page)).toEqual(settled);
    const reset = await retrySnapshot(page, width === 1440 ? "button" : "key");
    expect(reset.attemptId).toBe(ended.attemptId + 1);
    expect(reset.sessionPhase).toBe("playing");
    expect(reset.result).toBeNull();
    expect(reset.player.healthHp).toBe(775);
    expect(reset.elapsedSeconds).toBe(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await expect
      .poll(async () => (await inspect(page)).attemptId)
      .toBe(reset.attemptId + 1);
    expect((await inspect(page)).sessionPhase).toBe("playing");
    await expect(page.locator("canvas")).toHaveCount(1);
    expect((await inspect(page)).keydownListeners).toBe(1);
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
    await expect(results).toHaveCount(0);
    expect(await savedAttempts(page)).toEqual(saved);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.reload();
    expect(await savedAttempts(page)).toEqual(saved);
    await expect(page.getByLabel("Retained personal best")).toHaveText(
      `${ended.elapsedSeconds.toFixed(2)} s`,
    );
    await expect(
      page.getByRole("listitem", { name: /completed attempt/i }),
    ).toHaveCount(1);
    await page.screenshot({
      path: testInfo.outputPath(`history-${width}.png`),
      fullPage: true,
    });
    await expect(
      page.getByRole("button", { name: "Start", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await inspect(page))?.sessionPhase)
      .toBe("countdown");
  });
}

test("loaded history compares only compatible retained records", async ({
  page,
}) => {
  await page.goto(seededUrl());
  await page.evaluate(async () => {
    const storagePath = new URL("src/storage/attempts.ts", document.baseURI)
      .href;
    const configPath = new URL("src/game/config/encounter.ts", document.baseURI)
      .href;
    const { HISTORY_STORAGE_KEY, HISTORY_SCHEMA_VERSION } = await import(
      /* @vite-ignore */ storagePath
    );
    const { RULES_VERSION } = await import(/* @vite-ignore */ configPath);
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: HISTORY_SCHEMA_VERSION,
        records: [
          {
            id: "other",
            // A deliberately retired version: the record must stay "Other rules".
            // oxlint-disable-next-line test-drift/no-hardcoded-rules-version
            rulesVersion: "crystal-worm-child-head-paladin-v1",
            outcome: "death",
            elapsedSeconds: 999,
            hitsTaken: 1,
          },
          {
            id: "current",
            rulesVersion: RULES_VERSION,
            outcome: "death",
            elapsedSeconds: 20,
            hitsTaken: 7,
          },
        ],
      }),
    );
  });
  await page.reload();
  await expect(page.getByLabel("Retained personal best")).toHaveText("20.00 s");
  await expect(page.getByText("Other rules", { exact: true })).toBeVisible();
  await expect(page.getByText("999.00 s", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect
    .poll(async () => (await inspect(page))?.sessionPhase)
    .toBe("countdown");
  await retrySnapshot(page);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  expect((await savedAttempts(page)).records).toHaveLength(2);
  expect((await savedAttempts(page)).records[0]).toEqual({
    id: "other",
    // The retired version seeded above.
    // oxlint-disable-next-line test-drift/no-hardcoded-rules-version
    rulesVersion: "crystal-worm-child-head-paladin-v1",
    outcome: "death",
    elapsedSeconds: 999,
    hitsTaken: 1,
  } satisfies AttemptRecord);
});

for (const failure of ["corrupt", "blocked", "quota"] as const) {
  test(`${failure} storage still allows death, Retry, and Home`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((failure) => {
      if (failure === "corrupt")
        localStorage.setItem("dodge-hell-training.attempts", "{");
      if (failure === "blocked")
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new Error("SecurityError");
          },
        });
      if (failure === "quota")
        Storage.prototype.setItem = () => {
          throw new Error("QuotaExceededError");
        };
    }, failure);
    // Blocked storage remembers nothing, so the Options dialog opens at every load (DC-V63-4).
    const options = page.getByRole("dialog", { name: "Options" });
    await page.addLocatorHandler(options, () => options.getByRole("button", { name: "Close" }).click());
    // Step simulated frames to the death instead of playing it in real time.
    await launch(page, false);
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).sessionPhase,
        (phase) => phase === "ended",
        250, // measured: 34-48 frames for this seeded death elsewhere
      ),
    ).toBe("ended");
    await page.clock.resume();
    await expect(
      page.getByText(/Results are kept for this visit only/),
    ).toBeVisible();
    const results = page.getByRole("region", { name: "Attempt complete" });
    await page.screenshot({
      path: testInfo.outputPath(`storage-${failure}.png`),
      fullPage: true,
    });
    await results.getByRole("button", { name: "Retry", exact: true }).click();
    await expect
      .poll(async () => (await inspect(page)).sessionPhase)
      .toBe("playing");
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Start", exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByRole("listitem", { name: /completed attempt/i }),
    ).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

for (const closeBy of ["Escape", "k"] as const) {
  test(`Options opened over the pause card closes with ${closeBy} and leaves the fight paused`, async ({
    page,
  }) => {
    await launch(page, false);
    const status = page.getByLabel("Session status");
    const pauseCard = page.getByLabel("Paused overlay");
    const dialog = page.getByRole("dialog", { name: "Options", exact: true });
    await page.keyboard.press("Escape");
    await expect(pauseCard).toBeVisible();
    const pausedTime = await page.getByLabel("Survival time").textContent();

    await page.keyboard.press("k");
    await expect(dialog).toBeVisible();
    // The dialog opens on its first tab, with its title in view.
    await expect(dialog.getByRole("heading", { name: "Options" })).toBeInViewport();
    await expect(dialog.getByRole("tab", { name: "Game" })).toBeFocused();

    await page.keyboard.press(closeBy);
    await expect(dialog).toHaveCount(0);
    // The key closed the dialog only: the fight under it did not resume.
    await expect(pauseCard).toBeVisible();
    await expect(status).toHaveText("Paused");
    await page.clock.runFor(200);
    await expect(page.getByLabel("Survival time")).toHaveText(pausedTime!);

    // With the dialog gone, Escape belongs to the fight again.
    await page.keyboard.press("Escape");
    await expect(pauseCard).toHaveCount(0);
    await expect(status).toHaveText("Active");
  });
}

// PR #186 review: K removed the focused Phases panel, focus fell to <body>, and the fight heard neither Esc nor R.
test("Escape still resumes after K opened Options over the Phases panel", async ({ page }) => {
  await launch(page, false);
  const status = page.getByLabel("Session status");
  const dialog = page.getByRole("dialog", { name: "Options", exact: true });
  await page.getByRole("button", { name: "Phases", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Phase selection" })).toBeVisible();

  await page.keyboard.press("k");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Paused overlay")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(status).toHaveText("Active");
});

test("focus loss freezes simulation until explicit resume and clears held input", async ({
  page,
}) => {
  await launch(page);
  await page.keyboard.down("d");
  await expect
    .poll(async () => (await inspect(page)).player.positionTiles.x)
    .toBeGreaterThan(0.5);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const paused = await inspect(page);
  await page.keyboard.up("d");
  await page.keyboard.press("p");
  await page.clock.runFor(300);
  expect(await inspect(page)).toEqual(paused);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.clock.runFor(100);
  const resumed = await inspect(page);
  expect(resumed.elapsedSeconds).toBeGreaterThan(paused.elapsedSeconds);
  expect(resumed.player.positionTiles).toEqual(paused.player.positionTiles);
  expect(resumed.zoom).toBe(paused.zoom);
  expect(resumed.elapsedSeconds - paused.elapsedSeconds).toBeLessThan(0.2);
  await page.getByRole("button", { name: "Home", exact: true }).focus();
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  const unfocused = await inspect(page);
  await page.keyboard.press("d");
  expect((await inspect(page)).player.positionTiles).toEqual(
    unfocused.player.positionTiles,
  );
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  const hidden = await inspect(page);
  await page.clock.runFor(300);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect((await inspect(page)).elapsedSeconds).toBe(hidden.elapsedSeconds);
  expect((await inspect(page)).paused).toBe(true);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.clock.runFor(100);
  expect((await inspect(page)).elapsedSeconds).toBeGreaterThan(
    hidden.elapsedSeconds,
  );
});

for (const mode of ["muted", "unavailable"] as const) {
  test(`${mode} audio never blocks hits, results or retry`, async ({
    page,
  }) => {
    // The stepped frames are CPU-bound (software rendering), so the cost
    // follows the canvas size: a phone-sized viewport halves the wall time and
    // keeps the test well inside the 30 s default.
    await page.setViewportSize({ width: 390, height: 844 });
    if (mode === "unavailable")
      await page.addInitScript(() => {
        Object.defineProperty(window, "AudioContext", { value: undefined });
        Object.defineProperty(window, "webkitAudioContext", {
          value: undefined,
        });
      });
    // Step simulated frames to the first hit and the death instead of
    // playing them in real time.
    await launch(page, false);
    const setMuted = async (muted: boolean) => {
      await page.getByRole("button", { name: "Options", exact: true }).click();
      await page.getByRole("tab", { name: "Sounds", exact: true }).click();
      await page.getByRole("checkbox", { name: "Mute", exact: true }).setChecked(muted);
      await page.getByRole("button", { name: "Close", exact: true }).click();
      await page.getByRole("button", { name: "Resume", exact: true }).click();
    };
    if (mode === "muted") await setMuted(true);
    expect(
      await stepUntil(
        page,
        async () => (await inspect(page)).hitNumbers.length,
        (hits) => hits > 0,
        80, // measured: 14-15 frames to the first seeded hit elsewhere
      ),
    ).toBeGreaterThan(0);
    const silent = await inspect(page);
    expect(silent.audio.requests).toBe(silent.hitsTaken);
    expect(silent.audio.played).toBe(0);
    if (mode === "muted") {
      await setMuted(false);
      expect(
        await stepUntil(
          page,
          async () => (await inspect(page)).audio.played,
          (played) => played > 0,
          80, // a hit every few frames once firing
        ),
      ).toBeGreaterThan(0);
    }
    const results = page.getByRole("region", { name: "Attempt complete" });
    expect(
      await stepUntil(page, () => results.isVisible(), (shown) => shown, 250),
    ).toBe(true);
    await page.clock.resume();
    const ended = await inspect(page);
    expect(ended.audio.requests).toBe(ended.hitsTaken);
    expect(ended.audio.activeVoices).toBeLessThanOrEqual(4);
    const reset = await retrySnapshot(page);
    expect(reset.audio).toMatchObject({
      requests: 0,
      played: 0,
      activeVoices: 0,
    });
    expect(reset.hitNumbers).toEqual([]);
  });
}

for (const phase of ["countdown", "playing", "paused"] as const) {
  test(`Options isolates ${phase} and requires explicit Resume without catch-up`, async ({
    page,
  }) => {
    await page.goto(seededUrl());
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect
      .poll(async () => (await inspect(page))?.sessionPhase)
      .toBe("countdown");
    // finishCountdown advances the fake clock deterministically; waiting on
    // the real 3s countdown overran the default 5s expect timeout in CI.
    if (phase !== "countdown") await finishCountdown(page);
    if (phase === "paused") await page.keyboard.press("Escape");
    const canvas = await page.locator("canvas").elementHandle();
    await page.keyboard.down("w");
    const opener = page.getByRole("button", { name: "Options", exact: true });
    await opener.click();
    await expect(page.getByRole("dialog", { name: "Options" })).toBeVisible();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const frozen = await inspect(page);
    for (const key of ["a", "s", "d", "r", "o", "p"])
      await page.keyboard.press(key);
    await page.clock.runFor(250);
    const unchanged = (state: Inspection) => ({
      player: state.player,
      enemies: state.enemies,
      shards: state.shards,
      ticks: state.ticksElapsed,
      zoom: state.zoom,
      attemptId: state.attemptId,
      countdown: state.countdownRemainingSeconds,
    });
    expect(unchanged(await inspect(page))).toEqual(unchanged(frozen));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(page.getByLabel("Paused overlay")).toBeVisible();
    await page.clock.runFor(200);
    expect((await inspect(page)).sessionPhase).toBe("paused");
    expect(unchanged(await inspect(page))).toEqual(unchanged(frozen));
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    await page.clock.runFor(200);
    const resumed = await inspect(page);
    expect(resumed.player.positionTiles).toEqual(frozen.player.positionTiles);
    expect(resumed.attemptId).toBe(frozen.attemptId);
    if (phase === "countdown") {
      expect(resumed.sessionPhase).toBe("countdown");
      expect(resumed.countdownRemainingSeconds).toBeGreaterThan(
        frozen.countdownRemainingSeconds - 0.4,
      );
    } else {
      expect(resumed.sessionPhase).toBe("playing");
      expect(resumed.elapsedSeconds - frozen.elapsedSeconds).toBeGreaterThan(0);
      expect(resumed.elapsedSeconds - frozen.elapsedSeconds).toBeLessThan(0.4);
    }
    await page.keyboard.up("w");
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas"),
      ),
    ).toBe(true);
    expect(resumed.keydownListeners).toBe(1);
  });
}
