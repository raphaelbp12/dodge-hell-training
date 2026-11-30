# Phase 109: Ship The Rules Change And Guard Phase 1

> Step prompts and execution records for phase 109 of [plan v30](../plan-v30.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 109.` for it.

### Step 109.1 - Bump The Rules Identity

Status: pending. Dependencies: phase 108.

**Implementation prompt**

The Queen's phases now repeat their marks (D-30-3). Bump the Queen's `rulesVersion` in `app/src/game/data/encounter.json` (currently `killer-bee-queen-nest-paladin-v14`) and update `app/src/game/config/rules-fingerprint.json` in the same change; the Crystal Worm's identity stays. Regenerate any characterization snapshot that legitimately changes, with its own script, and record which. Add one paragraph to `docs/mechanics.md` stating that marked attacks repeat on a derived period until the segment ends, and that older attempts stay stored and are excluded from the new best.

**Focused checks:** `rules-fingerprint.test.ts` passes with both files changed; the existing data and parity tests pass or are recorded per the project's `test.fails` rule.

**Acceptance:** version and fingerprint changed together; no other data value changed; `npm run verify` passes.

### Step 109.2 - Phase 1 Full-Length Regression Test

Status: pending. Dependencies: 109.1.

**Implementation prompt**

Add one focused simulation test (D-30-10) that runs the Queen's `phase-1-honey-pond` for its full drain (about 30 s from 100% to 90%) with the deterministic step and asserts that attack volleys are still produced in the last seconds before the 90% boundary, for example the interval after 96% HP, and that the count of volleys in each later cycle matches the first. Read phase and HP values from the data, never copied literals.

**Focused checks:** the test fails on the code before phase 108 and passes after it.

**Acceptance:** the test passes; `npx tsc -b`; `npm run verify`; the `verifier` runs the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`) before the pull request.
