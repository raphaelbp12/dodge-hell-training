import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadTestClip } from "./tagger-clip.ts";
import {
  installControlledClock,
  waitAnimationFrames,
  sourceExport,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => installControlledClock(page));

test("the tagger preview panel shows, resizes and persists without a video", async ({
  page,
}) => {
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  const study = {
    schemaVersion: 2,
    encounterId: "killer-bee-queen",
    provenance: {
      sourceUrl: null,
      fileName: "preview.mp4",
      frameRate: 30,
      durationSeconds: 60,
    },
    recordedAt: "2026-11-05T12:00:00.000Z",
    tags: [
      {
        timeSeconds: 10,
        phaseIndex: 0,
        spriteId: "bee-shot",
        pattern: "fixed-ring",
        shots: 4,
      },
    ],
  };
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "study.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(study)),
  });
  const tagStep = page.getByRole("button", { name: /^Attacks/ });
  await tagStep.click();
  const canvas = page.getByLabel("Tag preview canvas");
  const side = async () => {
    const box = (await canvas.boundingBox())!;
    return [Math.round(box.width), Math.round(box.height)];
  };
  await expect(canvas).toBeVisible();
  await expect.poll(side).toEqual([480, 480]);
  await expect(page.getByText("Open a video to see the preview")).toBeVisible();

  await page.getByRole("button", { name: "Hide preview" }).click();
  await expect(canvas).toHaveCount(0);
  await page.getByRole("button", { name: "Show preview" }).click();
  await expect(canvas).toBeVisible();

  await page.getByRole("button", { name: "Small", exact: true }).click();
  await expect.poll(side).toEqual([320, 320]);
  await page.getByRole("button", { name: "Large", exact: true }).click();
  await expect.poll(side).toEqual([720, 720]);

  await page.getByRole("button", { name: "Video size large" }).click();
  await page.getByRole("button", { name: "Hide preview" }).click();
  await page.reload();
  await tagStep.click();
  await expect(
    page.getByRole("button", { name: "Video size large" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(canvas).toHaveCount(0);
  await page.getByRole("button", { name: "Show preview" }).click();
  await expect.poll(side).toEqual([720, 720]);
});

test("the attack editor edits a track whose attack id repeats in another phase", async ({
  page,
}) => {
  // The committed study's phase 1 track "blue-bomb-ring" shares its attack id
  // with the phase 2 track "blue-bomb-ring-2". The game only requires attack
  // ids to be unique within one phase, so the edit must be accepted.
  const studyPath = fileURLToPath(
    new URL("../../docs/killer-bee-queen-study-TFclwuPtC94.json", import.meta.url),
  );
  const study = JSON.parse(readFileSync(studyPath, "utf8")) as {
    tracks: { attack: { id: string; pattern: { arms?: number } } }[];
  };
  const rings = study.tracks.filter((track) => track.attack.id === "blue-bomb-ring");
  // Phase 1 comes first; phase 2's ring (8 arms) must differ so the test can tell them apart.
  const phase1Arms = String(rings[0].attack.pattern.arms);
  expect(rings).toHaveLength(2);
  expect(String(rings[1].attack.pattern.arms)).not.toBe(phase1Arms);
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  await page.locator('input[type="file"][accept*="json"]').setInputFiles(studyPath);
  await page.getByRole("button", { name: /^Attacks/ }).click();
  await page
    .getByRole("list", { name: "Attack tracks" })
    .getByRole("button", { name: /^1 .*blue-bomb-ring phase-1/ })
    .click();
  const editor = page.getByRole("group", { name: "Editing blue-bomb-ring" });
  const arms = editor.getByLabel("Arms of blue-bomb-ring");
  await expect(arms).toHaveValue(phase1Arms);
  await arms.fill("6");
  await arms.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(arms).toHaveValue("6");
});

test("the structure step marks a boundary, a telegraph end and an invulnerable span by key", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  await loadTestClip(page);
  await page.getByRole("button", { name: /^Structure/ }).click();
  const frameTime = async () =>
    Number.parseFloat((await page.getByLabel("Current frame time").textContent()) ?? "0");
  const goTo = async (seconds: string) => {
    await page.getByLabel("Go to time").fill(seconds);
    await page.getByLabel("Go to time").press("Enter");
    await expect.poll(frameTime).toBeGreaterThan(Number(seconds) - 0.1);
    await expect(page.getByRole("button", { name: /^Segment starts here/ })).toBeEnabled();
  };
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(frameTime).toBeGreaterThan(0.2);
  await page.getByRole("button", { name: "Pause", exact: true }).click();

  const structure = page.getByRole("region", { name: "Structure" });
  await goTo("0.5");
  await page.keyboard.press("s");
  await expect(structure.getByRole("combobox", { name: /^Segment of boundary/ })).toHaveCount(1);
  await goTo("1");
  await page.keyboard.press("t");
  await expect(structure.getByRole("cell", { name: /s, \d+ frames/ })).toBeVisible();
  await page.keyboard.press("i");
  await expect(structure.getByRole("button", { name: /Invulnerable ends here/ })).toBeVisible();
  await goTo("1.5");
  await page.keyboard.press("i");
  await expect(structure.getByText(/long/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Structure/ })).toContainText("1 boundary");

  // E20: a click in a track's row selects that track.
  const rows = page.getByLabel("Timeline tracks");
  const box = (await rows.boundingBox())!;
  await rows.click({ position: { x: box.width / 2, y: 14 * 2 + 7 } });
  await expect(rows).not.toHaveAttribute("data-selected-row", "scratch");
});

test("the attacks step marks volleys by key and deletes an end mark", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("./?tagger=1");
  const dismiss = page.getByRole("button", { name: "Dismiss list" });
  if (await dismiss.isVisible()) await dismiss.click();
  await loadTestClip(page);
  const frameTime = async () =>
    Number.parseFloat((await page.getByLabel("Current frame time").textContent()) ?? "0");
  const goTo = async (seconds: string) => {
    await page.getByLabel("Go to time").fill(seconds);
    await page.getByLabel("Go to time").press("Enter");
    await expect
      .poll(frameTime, { timeout: 20_000 })
      .toBeGreaterThan(Number(seconds) - 0.1);
    await waitAnimationFrames(page, 36); // about 600 ms at 60 Hz
  };
  await page.getByRole("button", { name: /^Structure/ }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(frameTime).toBeGreaterThan(0.2);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await goTo("0.1");
  await page.keyboard.press("s");

  await page.getByRole("button", { name: /^Attacks/ }).click();
  await page.getByRole("heading", { name: "Attack tracks" }).click();
  await page.keyboard.press("1");
  const tracks = page.getByRole("list", { name: "Attack tracks" });
  await expect(tracks.getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
  const marks = page.getByRole("table", { name: /^Marks of / });
  for (const time of ["0.5", "1", "1.5"]) {
    await goTo(time);
    await page.keyboard.press("Enter");
  }
  await expect(marks.getByRole("row")).toHaveCount(4);
  await page.keyboard.press("x");
  await expect(page.getByText(/^End mark at 1\.\d{3} s/)).toBeVisible();
  await page.keyboard.press("Delete");
  await expect(marks.getByRole("row")).toHaveCount(3);
  // Plan V23 Q17 removed the fit and every Accept control.
  await expect(page.getByRole("button", { name: /^Accept/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Attacks/ })).toContainText("2 marks on 1 tracks");
});

test.describe("timeline tagger", () => {
  test("boundaries, marks and a span are recorded by key, and Reconcile copies the monster file", async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("./?tagger=1");
    const dismiss = page.getByRole("button", { name: "Dismiss list" });
    if (await dismiss.isVisible()) await dismiss.click();
    await loadTestClip(page);
    // The tagger opens on the default encounter; this test records the Queen's attacks.
    await page.getByRole("combobox", { name: "Encounter", exact: true }).selectOption("killer-bee-queen");
    const frameTime = async () =>
      Number.parseFloat((await page.getByLabel("Current frame time").textContent()) ?? "0");
    const goTo = async (seconds: string) => {
      await page.getByLabel("Go to time").fill(seconds);
      await page.getByLabel("Go to time").press("Enter");
      await expect
        .poll(frameTime, { timeout: 20_000 })
        .toBeGreaterThan(Number(seconds) - 0.1);
      await waitAnimationFrames(page, 36); // about 600 ms at 60 Hz
    };
    await page.getByRole("button", { name: /^Structure/ }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect.poll(frameTime).toBeGreaterThan(0.2);
    await page.getByRole("button", { name: "Pause", exact: true }).click();

    const structure = page.getByRole("region", { name: "Structure" });
    for (const time of ["0.2", "0.4"]) {
      await goTo(time);
      await page.keyboard.press("s");
    }
    await expect(structure.getByRole("combobox", { name: /^Segment of boundary/ })).toHaveCount(2);

    await page.getByRole("button", { name: /^Attacks/ }).click();
    await page.getByRole("heading", { name: "Attack tracks" }).click();
    await page.keyboard.press("1");
    for (const time of ["0.8", "1.2", "1.6"]) {
      await goTo(time);
      await page.keyboard.press("Enter");
    }
    await expect(page.getByRole("table", { name: /^Marks of / }).getByRole("row")).toHaveCount(4);
    await expect(page.getByRole("button", { name: /^Attacks/ })).toContainText("3 marks on 1 tracks");

    await page.getByRole("button", { name: /^Structure/ }).click();
    await goTo("2");
    await page.keyboard.press("i");
    await goTo("2.4");
    await page.keyboard.press("i");
    await expect(structure.getByText(/long/)).toHaveCount(1);

    await page.getByRole("button", { name: /^Reconcile/ }).click();
    const reconcile = page.getByRole("region", { name: "Reconcile" });
    await expect(
      reconcile.getByRole("list", { name: "Warnings" }).or(reconcile.getByText("No warnings.")),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Reconcile/ })).toContainText(/\d+ warnings?/);
    await reconcile.getByRole("button", { name: "Copy file" }).click();
    await expect(reconcile.getByRole("status")).toHaveText("Copied.");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('"id": "blue-bomb-ring"');
    await expect(reconcile.getByLabel("Monster file text")).toHaveValue(/"id": "blue-bomb-ring"/);
  });
});

test("a legacy study converts with a notice and a reload restores the v6 session", async ({
  page,
}) => {
  await page.goto("./?tagger=1");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  const legacy = {
    schemaVersion: 2,
    encounterId: "killer-bee-queen",
    provenance: { sourceUrl: null, fileName: "legacy.mp4", frameRate: 30, durationSeconds: 60 },
    recordedAt: "2026-11-05T12:00:00.000Z",
    tags: [
      { timeSeconds: 10, phaseIndex: 2, spriteId: "bee-shot", pattern: "fixed-ring", shots: 4 },
    ],
  };
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(legacy)),
  });
  await expect(page.getByRole("status").filter({ hasText: /was converted/ })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  // An edit makes the study dirty, so the autosave writes a current-version
  // draft.
  await page.getByLabel(/presented frame rate/i).fill("60");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(window.localStorage)
          .filter((key) => key.startsWith("dodge-hell-training.tagger-session."))
          .map((key) => JSON.parse(window.localStorage.getItem(key)!).draftVersion),
      ),
    )
    .toEqual([
      await sourceExport(page, "src/research/taggerSessions.ts", "SESSION_DRAFT_VERSION"),
    ]);
  await page.reload();
  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("button", { name: /^Structure/ }).click();
  await expect(page.getByRole("button", { name: /^Structure/ })).toContainText("1 boundary");
  await expect(page.getByRole("button", { name: /^Attacks/ })).toContainText("1 marks on 1 tracks");
});
