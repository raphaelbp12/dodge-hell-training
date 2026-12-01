# Phase 111: Remove Simulated DPS And Ship The Rules Change

> Step prompts and execution records for phase 111 of [plan v31](../plan-v31.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 111.` for it.

### Step 111.1 - Remove The Progression Kind And The Debug Setting

Status: pending. Dependencies: phase 110.

**Implementation prompt**

Remove the `simulated-dps` progression kind from the data types and loader in `app/src/game/config/data.ts`, `resolveProgression` in `app/src/game/config/encounter.ts` and `applyProgression` in `app/src/game/simulation/phases.ts`. The loader rejects `simulated-dps` strictly (D-31-2, D-31-18). Remove the `pauseProgression` key from `app/src/game/config/debug.ts` and its panel entry (D-31-17). Remove the Queen's `progression` block from `killer-bee-queen.json`. Phase gates still read the enemy's HP.

**Focused checks:** a failing-first test shows the loader rejecting `simulated-dps` with a path-bearing message; the debug settings no longer contain `pauseProgression` and a stored object with it is handled as the file already handles unknown keys.

**Acceptance:** focused tests and `npx tsc -b` pass.

### Step 111.2 - Update Fixtures And Tests, Bump The Rules Identity

Status: pending. Dependencies: 111.1.

**Implementation prompt**

Update every fixture and test that authored `simulated-dps` or `pauseProgression` (`drill.test.ts`, `phases.test.ts`, `data*.test.ts`, `encounter.mutation-kill.test.ts`, `study-game-parity.test.ts`, the pre-v23 fixture and the characterization snapshots). Tests that relied on the drain now damage enemies through the weapon path or set HP directly (D-31-19); add no second damage path. Bump the Queen's `rulesVersion` and update `rules-fingerprint.json` together (D-31-13). Leave the Queen's HP, gates and timers unchanged (D-31-20).

**Focused checks:** the fingerprint test passes; the Queen's phase 1 advances at 375 HP/s when the zone covers her body, in a simulation test.

**Acceptance:** `npm run verify` from `app/` passes; the `verifier` runs the full non-soak browser suite and fixes specs to the recorded behaviour; regenerated snapshots are called out.
