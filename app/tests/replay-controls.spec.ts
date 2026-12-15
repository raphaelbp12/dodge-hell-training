import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import encounterData from "../src/game/data/encounter.json" with { type: "json" };
import easyPlaylist from "../src/game/data/playlists/easy.json" with { type: "json" };
import {
  finishCountdown,
  idleReplayFile,
  installControlledClock,
  inspect,
  inspectReplay,
  launch,
  openReplays,
  savedAttempts,
  stepFrames,
  stepUntil,
  watchLoadedReplay,
  controlledFrameMilliseconds,
  ONE_STEP_MILLISECONDS,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

// A bundled bot run: 1800 steps and no hits, so a long, safe replay for transport tests.
const loomFile = JSON.parse(readFileSync(new URL("../replays/bot-loom.json", import.meta.url), "utf8"));
// One controlled frame is controlledFrameMilliseconds of fake time: 15 whole fixed steps at 1x.
const stepsPerFrame = (controlledFrameMilliseconds / 1000) * encounterData.simulation.fixedStepHz;

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const playbackOf = async (page: Page) => (await inspectReplay(page)).playback!;
const stepOf = async (page: Page) => (await playbackOf(page)).step;

test("transport buttons pause, step frames, skip 5 seconds and restart", async ({ page }) => {
  // Measured: about 25 frames and 15 page round trips; allow a CPU-starved runner.
  test.setTimeout(120_000);
  await watchLoadedReplay(page, loomFile);
  await stepFrames(page, 2);
  const skipSteps = Math.round(5 / (await playbackOf(page)).fixedStepSeconds);
  await button(page, "Pause").click();
  await expect(button(page, "Play")).toBeVisible();
  const paused = await stepOf(page);
  await stepFrames(page, 3);
  expect(await stepOf(page)).toBe(paused);
  await button(page, "Next frame").click();
  expect(await stepOf(page)).toBe(paused + 1);
  await button(page, "Previous frame").click();
  expect(await stepOf(page)).toBe(paused);
  await button(page, "Forward 5 seconds").click();
  expect(await stepOf(page)).toBe(paused + skipSteps);
  await button(page, "Back 5 seconds").click();
  expect(await stepOf(page)).toBe(paused);
  // Clamped at the start: paused is under 5 seconds in, so skipping back lands on 0.
  await button(page, "Back 5 seconds").click();
  expect(await stepOf(page)).toBe(Math.max(0, paused - skipSteps));
  await button(page, "Play").click();
  await expect(button(page, "Pause")).toBeVisible();
  await stepFrames(page, 2);
  const playing = await stepOf(page);
  expect(playing).toBeGreaterThan(0);
  await button(page, "Restart").click();
  // Restart resets to the start and plays on; at most a frame has run since.
  expect(await stepOf(page)).toBeLessThan(playing);
  await expect(button(page, "Pause")).toBeVisible();
  await stepFrames(page, 1);
  expect(await stepOf(page)).toBeGreaterThan(0);
  // Forward past the end clamps to the timeline end.
  const { totalSteps } = await playbackOf(page);
  await button(page, "Pause").click();
  for (let skip = 0; skip < Math.ceil(totalSteps / skipSteps) + 1; skip++)
    await button(page, "Forward 5 seconds").click();
  expect(await stepOf(page)).toBe(totalSteps);
});

test("the keyboard plays, pauses and steps frames", async ({ page }) => {
  test.setTimeout(90_000); // about 12 frames and 10 round trips
  await watchLoadedReplay(page, loomFile);
  await stepFrames(page, 1);
  await page.keyboard.press("Space");
  await expect(button(page, "Play")).toBeVisible();
  const paused = await stepOf(page);
  await stepFrames(page, 2);
  expect(await stepOf(page)).toBe(paused);
  await page.keyboard.press(".");
  expect(await stepOf(page)).toBe(paused + 1);
  await page.keyboard.press(",");
  expect(await stepOf(page)).toBe(paused);
  await page.keyboard.press("ArrowRight");
  const skipped = await stepOf(page);
  expect(skipped).toBeGreaterThan(paused);
  await page.keyboard.press("ArrowLeft");
  expect(await stepOf(page)).toBe(paused);
  await page.keyboard.press("Space");
  await expect(button(page, "Pause")).toBeVisible();
  await stepFrames(page, 1);
  expect(await stepOf(page)).toBeGreaterThan(paused);
});

test("frame keys step from the live step while the shown view is stale", async ({ page }) => {
  test.setTimeout(120_000); // about 15 short clock steps and 10 round trips
  await watchLoadedReplay(page, loomFile);
  await page.getByRole("radio", { name: "4x", exact: true }).click();
  const slider = page.getByRole("slider", { name: "Replay position" });
  // A short clock step, under the HUD publish interval, leaves the React view behind the scene.
  const behind = await stepUntil(
    page,
    async () => (await stepOf(page)) - Number(await slider.inputValue()),
    (lag) => lag >= 2,
    40, // measured: 2-3 steps of 50 ms
    3 * ONE_STEP_MILLISECONDS,
  );
  expect(behind).toBeGreaterThanOrEqual(2);
  for (const [key, delta] of [[".", 1], [",", -1]] as const) {
    const before = await stepOf(page);
    await page.keyboard.press(key);
    expect(await stepOf(page)).toBe(before + delta);
    expect((await inspect(page)).sessionPhase).toBe("paused");
  }
});

test("speed scales the steps taken per frame", async ({ page }) => {
  test.setTimeout(120_000); // 24 frames, measured 2-3 s idle
  await watchLoadedReplay(page, loomFile);
  const framesToMeasure = 8;
  const measure = async (speed: string) => {
    await page.getByRole("radio", { name: speed, exact: true }).click();
    // Restart returns to step 0 and keeps the chosen speed.
    await button(page, "Restart").click();
    await stepFrames(page, 1); // the first frame after a restart skips its delta and is not a whole frame
    const before = await stepOf(page);
    await stepFrames(page, framesToMeasure);
    return (await stepOf(page)) - before;
  };
  // 8 frames of 15 whole steps at 1x; 4x steps four times as many and 0.25x a quarter
  // (accumulated delta * speed, whole fixed steps).
  const base = framesToMeasure * stepsPerFrame;
  expect(await measure("1x")).toBe(base);
  expect(await measure("4x")).toBe(base * 4);
  expect(await measure("0.25x")).toBe(base / 4);
});

test("timeline marks list the hits and the verified flag compares with the file", async ({ page }) => {
  test.setTimeout(120_000); // 3 loads, about 30 frames, measured 5 s idle
  // First pass: let the idle run show how long it lasts and how many hits it takes.
  await watchLoadedReplay(page, idleReplayFile());
  await stepFrames(page, 1);
  const first = await playbackOf(page);
  const hitMarks = first.marks.filter((mark) => mark.kind === "hit");
  expect(hitMarks.length).toBeGreaterThan(0);
  expect(first.verified).toBe(false); // the file claims 0 hits and 900 steps
  await expect(page.getByText("This playback differs from the recording (hits or length).")).toBeVisible();
  // It runs to the end with as many hits as there are marks.
  await stepUntil(page, () => inspect(page), (view) => view.sessionPhase === "ended", 40);
  expect((await inspect(page)).hitsTaken).toBe(hitMarks.length);
  // Next hit lands before the first hit's step.
  await button(page, "Back 5 seconds").click();
  expect(await stepOf(page)).toBe(0);
  await button(page, "Next hit").click();
  const jumped = await stepOf(page);
  expect(jumped).toBeGreaterThan(0);
  expect(jumped).toBeLessThanOrEqual(hitMarks[0]!.step);

  // Second pass: a file that matches what the idle run does is verified.
  await watchLoadedReplay(page, idleReplayFile({ durationSteps: first.totalSteps, hitsTaken: hitMarks.length }));
  await stepFrames(page, 1);
  const matching = await playbackOf(page);
  expect(matching.verified).toBe(true);
  expect(matching.totalSteps).toBe(first.totalSteps);
  await expect(page.getByText("This playback differs from the recording (hits or length).")).toHaveCount(0);
});

test("a recorded aim is drawn without pointer movement and no aim draws none", async ({ page }) => {
  test.setTimeout(90_000);
  const aimed = idleReplayFile({
    inputs: [{ step: 0, input: { north: false, south: false, east: false, west: false, aimRadians: 1 } }],
  });
  await watchLoadedReplay(page, aimed);
  await stepFrames(page, 1);
  const withAim = await inspectReplay(page);
  expect(withAim.replayAimRadians).toBe(1);
  expect(withAim.drawn.weaponZoneCommands).toBeGreaterThan(0);

  await watchLoadedReplay(page, idleReplayFile());
  await stepFrames(page, 1);
  const withoutAim = await inspectReplay(page);
  expect(withoutAim.replayAimRadians).toBeNull();
  expect(withoutAim.drawn.weaponZoneCommands).toBe(0);
});

test("clicking transport controls keeps the replay running; a window blur pauses it", async ({ page }) => {
  test.setTimeout(90_000); // about 10 frames and 10 round trips
  await watchLoadedReplay(page, loomFile);
  await stepFrames(page, 1);
  await page.getByRole("radio", { name: "2x", exact: true }).click();
  await stepFrames(page, 2);
  expect((await inspect(page)).sessionPhase).toBe("playing");
  await button(page, "Back 5 seconds").click();
  const afterSkip = await stepOf(page);
  await stepFrames(page, 2);
  expect((await inspect(page)).sessionPhase).toBe("playing");
  expect(await stepOf(page)).toBeGreaterThan(afterSkip);
  await expect(button(page, "Pause")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(button(page, "Play")).toBeVisible();
  const paused = await stepOf(page);
  await stepFrames(page, 2);
  expect(await stepOf(page)).toBe(paused);
});

test("the viewer's zoom key works after a transport click moved focus off the canvas", async ({ page }) => {
  test.setTimeout(60_000); // about 6 frames and 5 round trips
  await watchLoadedReplay(page, loomFile);
  await stepFrames(page, 1);
  await page.getByRole("radio", { name: "2x", exact: true }).click();
  const before = (await inspect(page)).zoom;
  await page.keyboard.press("KeyP");
  await stepFrames(page, 2);
  expect((await inspect(page)).zoom).toBeGreaterThan(before);
});

test("the Replay ended region appears at the end, hides when scrubbing back and Watch again restarts", async ({
  page,
}) => {
  test.setTimeout(90_000); // about 15 frames
  await watchLoadedReplay(page, idleReplayFile());
  await stepUntil(page, () => playbackOf(page), (view) => view.atEnd, 40);
  const ended = page.getByRole("region", { name: "Replay ended" });
  await expect(ended).toBeVisible();
  await expect(ended.getByRole("button", { name: "Watch again" })).toBeVisible();
  await button(page, "Back 5 seconds").click();
  await expect(ended).toHaveCount(0);
  await expect(button(page, "Play")).toBeVisible();
  await button(page, "Play").click();
  await stepUntil(page, () => playbackOf(page), (view) => view.atEnd, 40);
  await expect(ended).toBeVisible();
  await ended.getByRole("button", { name: "Watch again" }).click();
  await expect(ended).toHaveCount(0);
  expect((await playbackOf(page)).atEnd).toBe(false);
  await expect(button(page, "Pause")).toBeVisible();
});

test("a finished Training attempt saves, replays identically, persists and deletes", async ({ page }) => {
  // Measured: about 40 frames for the live death, 15 for the replay, 30 round trips.
  test.setTimeout(240_000);
  await launch(page, false);
  await stepUntil(
    page,
    async () => (await inspect(page)).sessionPhase,
    (phase) => phase === "ended",
    250, // measured: 34-48 frames for this seeded death
  );
  const attempt = await inspect(page);
  // A saved replay is named after the encounter it recorded.
  const nickname = encounterData.encounters["crystal-worm"].displayName;
  await expect(page.getByText("Best run saved to Replays")).toBeVisible();
  await button(page, "Save replay").click();
  await expect(page.getByRole("button", { name: `Saved as ${nickname}` })).toBeDisabled();

  await button(page, "Watch replay").click();
  await expect(page.getByRole("group", { name: "Replay controls" })).toBeVisible();
  const replayed = await stepUntil(page, () => inspectReplay(page), (view) => view.playback?.atEnd === true, 250); // 5x the live death's frames, minimum
  expect(replayed.hitsTaken).toBe(attempt.hitsTaken);
  expect(replayed.ticksElapsed).toBe(attempt.ticksElapsed);
  await page.getByRole("button", { name: "Stop", exact: true }).first().click();
  await expect(button(page, "Start")).toBeVisible();
  // A replay never writes history: only the live attempt is there.
  expect((await savedAttempts(page)).records).toHaveLength(1);

  const encounter = encounterData.encounters["crystal-worm"].displayName;
  const listed = async () => {
    await button(page, "Replays").click();
    const best = page.getByRole("region", { name: "Your best trainings" });
    const saved = page.getByRole("region", { name: "Your saved replays" });
    return { best, saved };
  };
  let { best, saved } = await listed();
  await expect(best).toContainText(encounter);
  await expect(best.getByRole("button", { name: /^Watch / })).toHaveCount(1);
  await expect(saved.getByRole("button", { name: `Watch ${nickname}` })).toHaveCount(1);

  await page.reload();
  ({ best, saved } = await listed());
  await expect(best.getByRole("button", { name: /^Watch / })).toHaveCount(1);
  await expect(saved.getByRole("button", { name: `Watch ${nickname}` })).toHaveCount(1);

  await saved.getByRole("button", { name: `Delete ${nickname}` }).click();
  await expect(saved.getByText("Delete this replay?")).toBeVisible();
  await saved.getByRole("button", { name: `Confirm delete ${nickname}` }).click();
  // The confirm prompt already hides the Watch button, so wait for the card itself to go: reloading
  // before the delete has committed brought the replay back once in 30 runs.
  await expect(saved.getByRole("heading", { name: nickname })).toHaveCount(0);
  await expect(saved.getByRole("button", { name: `Watch ${nickname}` })).toHaveCount(0);
  await expect(best.getByRole("button", { name: /^Watch / })).toHaveCount(1);

  await page.reload();
  ({ best, saved } = await listed());
  await expect(saved.getByRole("button", { name: `Watch ${nickname}` })).toHaveCount(0);
  await expect(best.getByRole("button", { name: /^Watch / })).toHaveCount(1);
});

test("a loaded Challenge run plays fight by fight: the title counts the fights and Next fight moves on", async ({
  page,
}) => {
  test.setTimeout(120_000); // one load, about 10 frames and 10 round trips
  // One idle second of each of the Easy playlist's first two entries.
  const fights = easyPlaylist.entries.slice(0, 2).map(({ encounterId, ...challenge }) =>
    idleReplayFile({ encounterId, durationSteps: encounterData.simulation.fixedStepHz, challenge }),
  );
  await watchLoadedReplay(page, { formatVersion: 2, playlistId: easyPlaylist.id, rulesVersion: "any", fights });
  const shell = page.locator("main[data-encounter]");
  const ended = page.getByRole("region", { name: "Replay ended" });
  await expect(shell).toHaveAttribute("data-encounter", fights[0].encounterId);
  await expect(page.getByText("fight 1 of 2").first()).toBeVisible();
  await stepUntil(page, () => playbackOf(page), (view) => view.atEnd, 40);
  await ended.getByRole("button", { name: "Next fight" }).click();
  await expect(shell).toHaveAttribute("data-encounter", fights[1].encounterId);
  await expect(page.getByText("fight 2 of 2").first()).toBeVisible();
  // Next fight builds a new runtime; its scene must be running before it is inspected.
  await finishCountdown(page, false);
  await stepUntil(page, () => playbackOf(page), (view) => view.atEnd, 40);
  await expect(ended.getByRole("button", { name: "Watch again" })).toBeVisible();
  await expect(ended.getByRole("button", { name: "Next fight" })).toHaveCount(0);
});

test("the Replays screen lists the bundled bot runs and Watch Loom plays the Loom", async ({ page }) => {
  test.setTimeout(90_000);
  await openReplays(page);
  const bots = page.getByRole("region", { name: "Bot runs" });
  const displayNameOf = (id: string) => (encounterData.encounters as Record<string, { displayName: string }>)[id].displayName;
  // A bundled card is titled by the encounter its file recorded.
  for (const id of ["crystal-worm", "loom", "patience"])
    await expect(bots.getByRole("button", { name: `Watch ${displayNameOf(id)}` })).toBeVisible();
  await bots.getByRole("button", { name: `Watch ${displayNameOf(loomFile.encounterId)}` }).click();
  await expect(page.getByRole("group", { name: "Replay controls" })).toBeVisible();
  expect(Object.keys(encounterData.encounters)).toContain(loomFile.encounterId);
  await expect(page.locator("main[data-encounter]")).toHaveAttribute("data-encounter", loomFile.encounterId);
});
