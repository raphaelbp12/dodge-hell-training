# Phase 109: Ship The Rules Change And Guard Phase 1

> Step prompts and execution records for phase 109 of [plan v30](../plan-v30.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 109.` for it.

### Step 109.1 - Bump The Rules Identity

Status: complete. Dependencies: phase 108.

**Implementation prompt**

The Queen's phases now repeat their marks (D-30-3). Bump the Queen's `rulesVersion` in `app/src/game/data/encounter.json` (currently `killer-bee-queen-nest-paladin-v14`) and update `app/src/game/config/rules-fingerprint.json` in the same change; the Crystal Worm's identity stays. Regenerate any characterization snapshot that legitimately changes, with its own script, and record which. Add one paragraph to `docs/mechanics.md` stating that marked attacks repeat on a derived period until the segment ends, and that older attempts stay stored and are excluded from the new best.

**Focused checks:** `rules-fingerprint.test.ts` passes with both files changed; the existing data and parity tests pass or are recorded per the project's `test.fails` rule.

**Acceptance:** version and fingerprint changed together; no other data value changed; `npm run verify` passes.

**Execution and verification**

The Queen's `rulesVersion` is now `killer-bee-queen-nest-paladin-v15` in `encounter.json`, with `rules-fingerprint.json` updated to the new hash in the same change; the two version assertions in `config.test.ts` follow. The Crystal Worm entry is untouched, and no other data value changed. `docs/mechanics.md` gains a "Repeating Marks (Plan V30)" paragraph. No characterization snapshot changed, so none was regenerated. Checks: `npx vitest run src/game/config src/research src/game/data src/storage` passed; `npx tsc -b` clean. Acceptance: version and fingerprint changed together (met); no other data value changed (met); `npm run verify` is run by the orchestrator, not in this step.

### Step 109.2 - Phase 1 Full-Length Regression Test

Status: gates pending re-run. Dependencies: 109.1.

**Implementation prompt**

Add one focused simulation test (D-30-10) that runs the Queen's `phase-1-honey-pond` for its full drain (about 30 s from 100% to 90%) with the deterministic step and asserts that attack volleys are still produced in the last seconds before the 90% boundary, for example the interval after 96% HP, and that the count of volleys in each later cycle matches the first. Read phase and HP values from the data, never copied literals.

**Focused checks:** the test fails on the code before phase 108 and passes after it.

**Acceptance:** the test passes; `npx tsc -b`; `npm run verify`; the `verifier` runs the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`) before the pull request.

**Execution and verification**

One test in `app/src/game/simulation/marked-attack.test.ts` drains the Queen's `phase-1-honey-pond` from the shipped config with the fixed step (about 38 s including the entry telegraph) and asserts volleys after 96% HP and within the last derived period before the boundary, and that every full derived-period window holds the same volley count as the first. The period comes from `derivedMarkPeriod` and the phase from the data. Seen failing against the pre-phase-108 `simulation.ts`, `phases.ts` and `models.ts` (copied from `f3087c2~1`, then restored exactly): "expected 0 to be greater than 0"; it passes now. Checks: `npx vitest run src/game/simulation/marked-attack.test.ts` passed; `npx tsc -b` clean. Acceptance: the test passes and `npx tsc -b` is clean (met); `npm run verify` and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`) are run by the orchestrator, not in this step.

Review fix (2026-12-01). The test now counts volleys by shards minted (`nextShardId`) instead of summing `volleysFired`, which resets when clocks are rebuilt on sub-phase entry. Confirmed failing against `models.ts`, `simulation.ts`, `phases.ts` and `marks.ts` from `f3087c2~1` (with a stub `derivedMarkPeriod`, restored exactly) with "expected 0 to be greater than 0". Evidence before this fix: `npm run verify` and e2e passed. After it only focused tests and `npx tsc -b` ran; the orchestrator must re-run verify, e2e, bench and mutation, so the status reads "gates pending re-run".
