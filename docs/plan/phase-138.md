# Phase 138: Load And Play Back A Run

> Step prompts and execution records for phase 138 of [plan V46](../plan-v46.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 138.` and read that section. When every step here is complete, ship D08: move its entry out of `docs/deferred-work.md` into this plan's execution record.

### Step 138.1 - Replay Player Input Source

Status: pending. Dependencies: 137.1, 137.2.

**Implementation prompt**

Add a replay player to `app/src/game/replay/` that returns the recorded input for a given fixed step, holding each input until the next change (D-46-4). Implement it behind the same input-source seam added in step 137.2, and make `SessionController` start an attempt from a replay file: encounter and seed come from the file, through the existing seed supplier. A replay attempt never writes history or best times (D-46-8). No second simulation clock.

**Focused checks**

Failing-first round-trip: record a scripted live run under a seed, serialise it, play it back, and assert the final simulation state and hit count equal the live run's. A playback attempt leaves attempt history unchanged.

**Acceptance**

Round-trip test and existing session tests pass; `npx tsc -b` is clean.

### Step 138.2 - Load Button, Version Banner And Stop

Status: pending. Dependencies: 138.1.

**Implementation prompt**

Add a "Load replay" file picker to the home screen. On a valid file, start playback through the normal game screen with only a Stop control (D-46-6). On an invalid file, show the validator's readable message and stay on the home screen. When the file's `rulesVersion` differs from the current one, show a banner naming both versions and keep playing (D-46-7). Health bars and damage numbers come from the existing HUD and drawing code, unchanged (D-46-4).

**Focused checks**

Component tests: a valid file starts playback; an invalid file shows its message; a version mismatch shows the banner and still starts; Stop returns to the home screen. A Playwright spec loads a recorded file and asserts health bars and playback ends on its own, with no fixed sleeps.

**Acceptance**

`npm run verify` passes. Delegate the full non-soak browser suite to the `verifier`; new specs run with `--repeat-each=10` and under CPU load.

### Step 138.3 - Close D08 And Update The Index

Status: pending. Dependencies: 138.2.

**Implementation prompt**

Move D08 out of `docs/deferred-work.md` into plan V46's execution record, noting that the seed ships in the replay file and no storage schema changed. Update the Phase Index and the implementation plan's row for V46.

**Focused checks**

None; documentation only.

**Acceptance**

`docs/deferred-work.md` no longer lists D08. `npm run verify` is not needed.
