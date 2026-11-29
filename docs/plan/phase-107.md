# Phase 107: Audit The Browser Spec And Record The Rule

> Step prompts and execution records for phase 107 of [plan v29](../plan-v29.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 107.` for it.

### Step 107.1 - Static Audit Of The Spec

Status: pending. Dependencies: phase 106.

**Implementation prompt**

Read every test in `app/tests/app.spec.ts` for flake patterns (D-29-2, D-29-7): `waitForTimeout` or other fixed sleeps, assertions on real elapsed time outside the `@soak` tests, `stepUntil` loops whose frame budget is near what a run needs, test timeouts near the measured duration, and shared state between tests. Record each finding with its line, the pattern and the fix. Fix each in the spec or a test helper, without loosening an assertion and without a Playwright configuration change.

**Focused checks:** every changed test is run with `--repeat-each=10` and passes with no retry; a finding that cannot be fixed without a product change is recorded and left for a user decision.

**Acceptance:** the findings list is in the execution record, including "none found" per pattern; every changed test passes ten of ten; `npx tsc -b` passes; the `verifier` runs the full non-soak browser suite once at the end; no file outside `app/tests/` changes.

### Step 107.2 - Record The Anti-Flake Rule

Status: pending. Dependencies: 107.1.

**Implementation prompt**

Add a short rule to `AGENTS.md` (Verification section) and to the "Flaky tests" paragraph of `docs/quality-gates.md` (D-29-4): no fixed sleeps; wait on observable state; a frame budget is measured and noted beside the call; run a new or changed Playwright spec with `--repeat-each=10` before the pull request. Keep `AGENTS.md` the single source of the rule and have `docs/quality-gates.md` link to it. Add no CI workflow, gate or Playwright configuration change, and leave the retry policy unchanged (D-29-5).

**Focused checks:** none (documentation only); `npm run verify` is skipped as `AGENTS.md` allows for documentation changes.

**Acceptance:** the rule appears once in `AGENTS.md` and is linked from `docs/quality-gates.md`; no other instruction file repeats it.
