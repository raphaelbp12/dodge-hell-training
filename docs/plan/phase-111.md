# Phase 111: Remove Simulated DPS And Ship The Rules Change

> Step prompts and execution records for phase 111 of [plan v31](../plan-v31.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 111.` for it.

### Step 111.1 - Remove The Progression Kind And The Debug Setting

Status: complete. Dependencies: phase 110.

**Implementation prompt**

Remove the `simulated-dps` progression kind from the data types and loader in `app/src/game/config/data.ts`, `resolveProgression` in `app/src/game/config/encounter.ts` and `applyProgression` in `app/src/game/simulation/phases.ts`. The loader rejects `simulated-dps` strictly (D-31-2, D-31-18). Remove the `pauseProgression` key from `app/src/game/config/debug.ts` and its panel entry (D-31-17). Remove the Queen's `progression` block from `killer-bee-queen.json`. Phase gates still read the enemy's HP.

**Focused checks:** a failing-first test shows the loader rejecting `simulated-dps` with a path-bearing message; the debug settings no longer contain `pauseProgression` and a stored object with it is handled as the file already handles unknown keys.

**Acceptance:** focused tests and `npx tsc -b` pass.

**Execution and verification**

`Progression` and `AuthoredProgression` are now only `{ kind: "none" }`; `validateProgression` rejects any other kind with the path-bearing message `<path>.kind: must be "none" ("simulated-dps" was removed)`; a health block without `progression` loads as none (smaller than removing the field, which would touch every phase in every monster file). `applyProgression` and `resolveProgression` are deleted, with the call in `simulation.ts`. `pauseProgression` is gone from `debug.ts` (toggle, default, default check, validation); a stored object that still carries it validates, as unknown keys already do. The Queen's `health.progression` block and her phase 7 override (195 HP/s) are removed from `killer-bee-queen.json`. Failing-first tests (seen failing, then passing): `data.test.ts` (rejects `simulated-dps` with path; absent progression is none), `debug.test.ts`, `config.test.ts` (toggle list). `npx tsc -b` passes. Evidence: those tests and the whole-src run recorded under step 111.2.

### Step 111.2 - Update Fixtures And Tests, Bump The Rules Identity

Status: complete. Dependencies: 111.1.

**Implementation prompt**

Update every fixture and test that authored `simulated-dps` or `pauseProgression` (`drill.test.ts`, `phases.test.ts`, `data*.test.ts`, `encounter.mutation-kill.test.ts`, `study-game-parity.test.ts`, the pre-v23 fixture and the characterization snapshots). Tests that relied on the drain now damage enemies through the weapon path or set HP directly (D-31-19); add no second damage path. Bump the Queen's `rulesVersion` and update `rules-fingerprint.json` together (D-31-13). Leave the Queen's HP, gates and timers unchanged (D-31-20).

**Focused checks:** the fingerprint test passes; the Queen's phase 1 advances at 375 HP/s when the zone covers her body, in a simulation test.

**Acceptance:** `npm run verify` from `app/` passes; the `verifier` runs the full non-soak browser suite and fixes specs to the recorded behaviour; regenerated snapshots are called out.

**Execution and verification**

Done: fixtures and tests updated. `phases.test.ts` and `drill.test.ts` drain through the weapon path (player placed in reach, aim set, weapon DPS 10 in the fixtures); `drill.test.ts` kills the minion with the weapon. `config.test.ts` full-fight tests set the primary's HP directly (the weapon would also hit the Queen's minions and clear the run early); the full-fight determinism test drains the Queen through the real weapon path (player placed on her recorded position and aim turned as functions of simulation time, same at every frame rate) for four fights to `cleared`, restoring minion HP only so the weapon does not end the run early; the per-phase determinism test runs each of the eight phases unaimed for 30 s at four frame rates. Removed the obsolete phase-override and `resolveProgression` tests, `pauseProgression` uses, and the `simulated-dps` fixtures, including `killer-bee-queen.pre-v23.json`. New test: the Queen's phase 1 loses 375 HP in one second while the zone covers her body (`weapon-damage.test.ts`). Rules identity: Queen `killer-bee-queen-nest-paladin-v16`, and Crystal Worm `crystal-worm-child-swarm-paladin-v8`, because the shared `encounter.json` weapon block changed its hash in phase 110; `rules-fingerprint.json` updated for both and the fingerprint test passes. No characterization snapshot changed. Measured consequences of removing phase 7's 195 HP/s override: phase 8 entry moves from 409.98 s to 358.92 s and a full Queen fight from 449.55 s to 398.47 s; the timeline and length tests record the new values.

Checks run: focused tests, `npx tsc -b`, and `npx vitest run src` once (127 files, 2314 tests pass). `npm run verify` passes; the non-soak browser suite passed per the developer run (52 specs; one spec in `app/tests/app.spec.ts` adapted because the player's bar is hidden in god mode, D-31-16). The owner ran the mutation diff (reported in the issue comment 01a23afa on SAFE-29: batch1 95.4%, batch2 96.2%); tests were added for the guards it reported as survivors. Reported by the developer run, log not in the branch: the non-soak browser suite result above.

Decisions taken: the Crystal Worm `rulesVersion` bump v7 to v8 goes beyond D-31-13 but is required: the fingerprint test hashes the shared encounter data that the weapon block changed, so the Worm's fingerprint changes too.
