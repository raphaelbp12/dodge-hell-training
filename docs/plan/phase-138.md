# Phase 138: Load And Play Back A Run

> Step prompts and execution records for phase 138 of [plan V46](../plan-v46.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 138.` and read that section. When every step here is complete, ship D08: move its entry out of `docs/deferred-work.md` into this plan's execution record.

### Step 138.1 - Replay Player Input Source

Status: complete. Dependencies: 137.1, 137.2.

**Implementation prompt**

Add a replay player to `app/src/game/replay/` that returns the recorded input for a given fixed step, holding each input until the next change (D-46-4). Implement it behind the same input-source seam added in step 137.2, and make `SessionController` start an attempt from a replay file: encounter and seed come from the file, through the existing seed supplier. A replay attempt never writes history or best times (D-46-8). No second simulation clock.

**Focused checks**

Failing-first round-trip: record a scripted live run under a seed, serialise it, play it back, and assert the final simulation state and hit count equal the live run's. A playback attempt leaves attempt history unchanged.

**Acceptance**

Round-trip test and existing session tests pass; `npx tsc -b` is clean.

**Execution and verification**

Added `ReplayPlayer.inputAt(step)` (holds each input until the next change; no movement before the first entry) in `app/src/game/replay/replay.ts`. `SessionController` takes an optional fourth constructor argument, a replay file: its seed goes through the existing seed supplier, its encounter replaces the config, its player becomes the `InputSource`, and `isReplay` is set. A replay attempt keeps no recording, ignores `pause()` and `retry()` (no such control, D-46-6), and never reaches history (the history write is in the UI, step 138.2). Choice: the file's input is applied for the chunk an `advance` call starts at, as the recorder observed it, so a replay reproduces a live run exactly when both advance one fixed step at a time (the tests do); frame chunking in the browser can differ. Four new tests were seen failing first; `npx vitest run src/game/replay src/game/session` passes, existing session tests unchanged, `npm run typecheck` and `npm run lint` are clean.

- Round-trip test (final simulation state, result and hit count equal the live run's): `app/src/game/session/session.test.ts`.
- Playback attempt leaves history unchanged: no history code is reachable from `SessionController`; the UI-level check is in step 138.2.

### Step 138.2 - Load Button, Version Banner And Stop

Status: complete. Dependencies: 138.1.

**Implementation prompt**

Add a "Load replay" file picker to the home screen. On a valid file, start playback through the normal game screen with only a Stop control (D-46-6). On an invalid file, show the validator's readable message and stay on the home screen. When the file's `rulesVersion` differs from the current one, show a banner naming both versions and keep playing (D-46-7). Health bars and damage numbers come from the existing HUD and drawing code, unchanged (D-46-4).

**Focused checks**

Component tests: a valid file starts playback; an invalid file shows its message; a version mismatch shows the banner and still starts; Stop returns to the home screen. A Playwright spec loads a recorded file and asserts health bars and playback ends on its own, with no fixed sleeps.

**Acceptance**

`npm run verify` passes. Delegate the full non-soak browser suite to the `verifier`; new specs run with `--repeat-each=10` and under CPU load.

**Execution and verification**

Implemented: a "Load replay" file picker on the home screen (`app/src/App.tsx`, reading through `app/src/ui/readReplayFile.ts`); a valid file starts playback of its encounter with only a Stop button in `SessionRail` and a "Replay ended" panel with Stop; an invalid file shows the validator's message in an alert and stays home; a `rulesVersion` mismatch shows a "Rules version notice" naming both versions and plays on; a replay's result never reaches history. `EncounterOptions.replay` passes the file to `SessionController`. Component tests in `app/src/App.replay.test.tsx` were seen failing first and pass; `npm run typecheck` and `npm run lint` are clean. Playwright spec `app/tests/replay.spec.ts` was written here and ran in the plan-wide checks recorded under 138.3 (`npm run verify`, the full non-soak browser suite, and the new spec with `--repeat-each=10` and under CPU load all passed). A later review fix changed `SessionController` (nothing under `simulation/`): the recorder now notes an input only after an advance that ran at least one step, keyed by the tick the advance started at, so steps strictly increase and sub-step input changes still validate; the countdown rounding tolerance reads the controller's own (replay's) config; and tests cover sub-step input changes, replay against irregular live frame times, and the tolerance.

### Step 138.3 - Close D08 And Update The Index

Status: complete. Dependencies: 138.2.

**Implementation prompt**

Move D08 out of `docs/deferred-work.md` into plan V46's execution record, noting that the seed ships in the replay file and no storage schema changed. Update the Phase Index and the implementation plan's row for V46.

**Focused checks**

None; documentation only.

**Acceptance**

`docs/deferred-work.md` no longer lists D08. `npm run verify` is not needed.

**Execution and verification (checks run for 138.2, plan-wide)**

`npm run verify` from `app/` passes. `tests/replay.spec.ts` passes with `--repeat-each=10` under one busy loop per core. The full non-soak browser suite passes (59 tests). `npm run test:mutation:diff` scores 97.22% (35 killed, 1 survived at `session.ts:250`; every changed line is run by a test). The browser run found the "Replay ended" panel sitting under the canvas, so its Stop button could not be clicked; the panel now uses the results overlay class. `SessionController` advances a replay in exact fixed-step slices, one `advanceSimulation` call per step with that step's recorded input, so playback does not depend on how frames are chunked; nothing under `simulation/` changed and live play is unchanged.

