# Phase 137: Record And Export A Run

> Step prompts and execution records for phase 137 of [plan V46](../plan-v46.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 137.` and read that section.

### Step 137.1 - Replay File Type, Validation And Recorder

Status: pending. Dependencies: none.

**Implementation prompt**

Add a pure module `app/src/game/replay/` with the `ReplayFile` type from the plan's Target Data Shapes, a validator that returns a readable error for a malformed file (D-46-1, D-46-5), and a recorder that stores the input only when it changes from the previous step, keyed by fixed-step number (D-46-3). Reuse the existing `SimulationInput` type; do not copy it. No React, Phaser or DOM imports.

**Focused checks**

Failing-first tests: the recorder stores one entry per input change and none for repeated equal inputs; the validator rejects a non-increasing step list, a missing seed and an unknown encounter id; a valid file round-trips through `JSON.stringify` and `JSON.parse`.

**Acceptance**

All focused tests pass, `npx tsc -b` is clean, boundaries and determinism lint tests pass.

### Step 137.2 - Record The Latest Attempt In The Session

Status: pending. Dependencies: 137.1.

**Implementation prompt**

In `SessionController`, route each attempt's input through one input-source seam (live input for now) and let the recorder observe the value passed to `advanceSimulation`. Keep the last attempt's recording in memory and drop the previous one when a new attempt starts (D-46-2). Fill the header (duration, hits taken) when the attempt ends. Do not touch `simulation/`.

**Focused checks**

A scripted attempt under a pinned seed produces a recording whose entries match the scripted input changes; starting a new attempt replaces the recording.

**Acceptance**

Existing session tests are unchanged and pass. No file under `app/src/game/simulation` changed.

### Step 137.3 - Download Button On The Result Screen

Status: pending. Dependencies: 137.2.

**Implementation prompt**

Add a "Download replay (.json)" button to the result screen that serialises the in-memory recording and downloads it. Put the serialise/download logic in one small helper so the UI stays thin (D-46-9, D-46-2). Persist nothing.

**Focused checks**

A component test asserts the button appears only when a recording exists and that clicking it hands the serialised JSON to the download helper.

**Acceptance**

`npm run verify` from `app/` passes. Document the new control in the controls help text where existing controls are listed.
