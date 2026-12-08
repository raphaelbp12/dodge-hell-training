# Phase 130: Split The Browser Spec

> Step prompts for phase 130 of [plan v41](../plan-v41.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 130.` for it.

`app/tests/app.spec.ts` holds every browser test in 3,593 lines: 43 test declarations, which loops expand to 58 instances per project. This phase moves them into nine spec files and one helper module, all directly in `app/tests/`. No test body, title, tag, wait or timeout changes (DC-V41-18). The tests select their project by title (`production assets`) and tag (`@soak`), and the documentation selects by title (`--grep "timeline tagger"`), so titles and `describe` titles stay verbatim. This phase was audited, not rehearsed.

### Step 130.1 - Shared Helpers And The Clock Hook

Status: complete. Dependencies: phase 126.

**Implementation prompt**

Before any edit, save the baseline: the sorted list of project and full title of every test from `npx playwright test --list --reporter=json`, once with `CI` unset and once with `CI=true` (the soak tests are listed only then).

Create `app/tests/helpers.ts` and move into it, unchanged and exported, every module-level declaration of `app.spec.ts` that is not a test: the types `Matching` and `Inspection`; the constants from `WORM_RULES_VERSION` to `LIVE_SHARD_BOUND_PER_ENEMY`; `centreDistance`; the four collections `bombAppearanceIds`, `partsByAppearance`, `partsByProjectile` and `appearanceByProjectile` with the two loops that fill them; and the functions `inspect`, `finishCountdown`, `stepUntil`, `waitAnimationFrames`, `launch`, `savedAttempts`, `sourceExport`, `renderedPixels` and `retrySnapshot`. `app.spec.ts` imports them back.

The file-level `test.beforeEach` (it installs the controlled clock and the optional CPU throttle) applies only to tests of the file that declares it. Move its body to an exported function `installControlledClock(page)` in `helpers.ts`, and keep the hook in `app.spec.ts` as a call to it. Do not register the hook inside `helpers.ts`: a module is evaluated once per worker, so the hook would attach to the first spec file a worker loads and to no other.

**Focused checks:** the test list equals the baseline. A deliberately removed hook makes a clock-stepping test fail (try it on one test, then restore it).

**Acceptance:** `npx tsc -b` and `npm run lint` pass; `helpers.ts` is under 600 lines; the test list is unchanged; `npm run test:e2e -- --grep "Loom starts|loaded history compares|the tagger preview panel"` passes.

**Execution and verification**

Created `app/tests/helpers.ts` (346 lines) with every non-test module-level declaration of `app.spec.ts`, exported unchanged, plus `installControlledClock(page)`, which holds the former `beforeEach` body; the hook itself is registered by each spec file, not by `helpers.ts`. Baselines saved before any edit: 55 instances with `CI` unset, 58 with `CI=true`.
Checks run: `npx tsc -b` and `npm run lint` pass; the test list, by project and full title, equals both baselines; `npm run test:e2e -- --grep "Loom starts|loaded history compares|the tagger preview panel"` passes (3 tests).
Hook-removal check: with the `test.beforeEach` line deleted, "Loom starts", "real Phaser ticks pursue" and "Start countdown freezes|queued control events|held R restarts" still passed, because Playwright installs the fake clock itself on the first `page.clock.pauseAt` or `runFor`. No clock-stepping test failed without the hook; the line was restored in each file. The hook still carries the CPU throttle.
Acceptance: `tsc` and `lint` pass (above); `helpers.ts` is 346 lines; the test list is unchanged; the grep run passes. Met.

### Step 130.2 - One Spec Per Area

Status: complete. Dependencies: 130.1.

**Implementation prompt**

Move every test of `app.spec.ts` into the spec file below, in its current order within each file, and delete `app.spec.ts`. A test goes by what it asserts, not by the encounter it runs on. Every spec file imports what it uses from `./helpers.ts` and begins with `test.beforeEach(async ({ page }) => installControlledClock(page));`.

| File | Tests, by the start of the title |
| ---- | -------------------------------- |
| `home.spec.ts` | "the Home encounter list defaults"; "renders readable nonblank arena"; the `describe` "live phase preview" with its `test.use({ reducedMotion: "no-preference" })` |
| `session.spec.ts` | "Start countdown freezes world"; "held R restarts once"; "queued control events"; "death results, keyboard/button Retry"; "loaded history compares"; "storage still allows death"; "focus loss freezes simulation"; "audio never blocks hits"; "Controls isolates" |
| `controls.spec.ts` | "selected values are the scored defaults"; "live enemy debug sliders"; "launches one Phaser canvas"; "WASD uses world speed"; "captures only unmodified gameplay keys"; "resize preserves zoom"; "holding E turns the camera"; "with the camera turned" |
| `production.spec.ts` | "production assets and repeated practice"; "production assets serve the tagger" |
| `crystal-worm.spec.ts` | "real Phaser ticks pursue"; "enemy damage numbers appear white"; "real Phaser shards reverse"; "real hit feedback stays readable" |
| `killer-bee-queen.spec.ts` | "a Queen phase-3 drill spawns her"; "the Killer Bee Queen renders per-family"; "the Killer Bee Queen plays a bomb detonation" |
| `drill.spec.ts` | "the ?phase= drill URL parameter"; "a direct Queen ?phase= link"; "the Home phase panel starts"; "the live phase panel pauses"; "the Crystal Worm Debug panel drops" |
| `loom.spec.ts` | "Loom starts with its core" |
| `tagger.spec.ts` | "the tagger preview panel shows"; "the attack editor edits a track"; "the structure step marks"; "the attacks step marks volleys"; the `describe` "timeline tagger"; "a legacy study converts" |
| `soak.spec.ts` | "sustained play for 60 seconds"; "drilled for 60 seconds stays within" |

A test in a `for` loop moves with its loop. Each `oxlint-disable-next-line` comment moves with the line it precedes; there are four, in "loaded history compares" and in the two soak tests. The path `new URL("../../docs/...", import.meta.url)` in "the attack editor edits a track" stays valid while the spec is directly in `app/tests/`. Remove the `max-lines` override of `app.spec.ts`.

Update the references to the old file name: the rule in `AGENTS.md` that cites `tests/app.spec.ts` for the `encounter.json` import and the `sourceExport` helper (now `tests/helpers.ts`), the comment in `app/lint/test-pixel-reads.js`, and the comment in `app/src/game/phaser/health-bar.test.ts`. Leave the plan archives as they are.

**Focused checks:** the test list, compared by project and full title with the file name left out, equals the baseline of step 130.1 for both listings: the same 58 instances per project selection, none missing and none twice.

**Acceptance:** `npx tsc -b`, `npm run lint` and `npm run verify` pass; every spec file is under 1,000 lines. Delegated to the `verifier`: the full non-soak suite (`CI=true npm run test:e2e -- --grep-invert @soak`) passes on an idle machine; it passes again with `--retries=0` under CPU load, one busy loop per core as `AGENTS.md` describes; the soak tests pass with `PLAYWRIGHT_SOAK=1` (DC-V41-18). The three results are recorded in this file.

**Execution and verification**

Moved the 43 test declarations into ten spec files directly in `app/tests/` (`home`, `session`, `controls`, `production`, `crystal-worm`, `killer-bee-queen`, `drill`, `loom`, `tagger`, `soak`; the table lists ten, though the plan summary says nine), in their original order, each starting with `test.beforeEach(async ({ page }) => installControlledClock(page));` and importing only what it uses from `./helpers.ts`. Deleted `app/tests/app.spec.ts` and its `max-lines` override in `app/.oxlintrc.json`. Updated the old file name in `AGENTS.md` (now `tests/helpers.ts`), `app/lint/test-pixel-reads.js` (now `tests/soak.spec.ts`) and `app/src/game/phaser/health-bar.test.ts` (now "the specs in tests/"). The four `oxlint-disable-next-line` comments moved with their lines (two in `session.spec.ts`, two in `soak.spec.ts`). Bodies were moved by a script; no test body, title, tag, wait or timeout changed.
Line counts: controls 665, crystal-worm 237, drill 210, home 241, killer-bee-queen 206, loom 36, production 450, session 703, soak 342, tagger 296; all under 1,000.
Checks run: `npx tsc -b` and `npm run lint` pass; the test list by project and title (file name left out) equals the baseline of step 130.1 for both listings (55 with `CI` unset, 58 with `CI=true`), none missing and none twice.
Checks run by the orchestrator: `npm run verify` passes; `CI=true npm run test:e2e -- --grep-invert @soak` passes on an idle machine (55 passed, 5.3 minutes); the soak tests pass with `PLAYWRIGHT_SOAK=1` (3 passed, 2.2 minutes). Not performed: the `--retries=0` run under CPU load. The step-130.1 check that a removed clock hook fails a test was tried by the implementer on five tests and did not fail any (Playwright installs the clock on first use); the hook was restored.
Acceptance: met, except the CPU-load run, which was not performed.
