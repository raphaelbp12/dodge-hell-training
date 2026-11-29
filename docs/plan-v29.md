# Plan V29: Stop Flaky Browser Tests

Phases 106 and 107. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phases 106 and 107 build and why. It is not authorization to implement them by itself.

Multica issue SAFE-22: recent pull requests show failing browser jobs that were called flaky. This plan finds the real cause of each failure, fixes it, audits the whole browser spec for the same risks and records a rule that keeps new specs from becoming flaky.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- [The quality-gates reference](quality-gates.md), the "Flaky tests" paragraph, and `app/playwright.config.ts` (CI `retries: 2`, `failOnFlakyTests`).
- The failing logs the owner pasted on SAFE-22 on 2026-11-29: runs 46023771627 (PR #36) and 46259179991 (SAFE-11 PR), job `Browser Tests (main 2/3)`; run 46263181913 (Crystal Worm PR), job `Browser Tests (soak 1/1)`.
- This file: the decisions for phases 106 and 107. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-11-29 to the `/brainstorm` questions 1-8, recorded below as D-29-1 to D-29-8.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V28](plan-v28.md) | 105 | Camera-relative movement and upright sprites |

## Confirmed Design

Evidence from the pasted logs, stated as a delta against the existing suite (no gameplay, simulation, data or `rulesVersion` change):

- `app/tests/app.spec.ts:2064`, `muted audio never blocks hits, results or retry` and `unavailable audio never blocks hits, results or retry`, failed all 3 attempts in both main-shard logs: each hit the 30 s test timeout inside `stepUntil(..., 250)` waiting for the "Attempt complete" region (line 2106).
- `app.spec.ts:1544`, the `@soak` test `sustained play for 60 seconds and 25 retries retain bounded runtime resources`, failed all 3 attempts at line 1665: `reset.nextSpawnSeconds` was 0, expected 10.
- These failures are consistent, not intermittent, so the cause is unknown until diagnosed. CI retries and `failOnFlakyTests` stay as they are.

## Recorded User Decisions - 2026-11-29

- **D-29-1. Evidence comes from the pasted logs.** The failing tests are those named above. (Question 1a.)
- **D-29-2. Scope is every spec.** Besides the failing tests, the whole of `app/tests/app.spec.ts` is audited for flake patterns and what is found is fixed. (Question 2b.)
- **D-29-3. Soak tests are in scope.** The failing soak test is fixed like the others. (Question 3a.)
- **D-29-4. Prevention is a written rule only.** A short rule in `AGENTS.md` and `docs/quality-gates.md`: no fixed sleeps, wait on observable state, run a new or changed spec with `--repeat-each=10` before the pull request. No new CI gate or workflow. (Question 4a.)
- **D-29-5. Retry policy unchanged.** CI keeps `retries: 2` and `failOnFlakyTests`. (Question 5a.)
- **D-29-6. Diagnose before fixing.** Each failing test is reproduced locally, at the failing commit and on `main`, and its real cause is found before a fix is chosen. (Question 6a.)
- **D-29-7. The audit is static.** Read each spec for fixed sleeps, real-time waits, unbounded `stepUntil` loops and timeouts near their limit. No repeated full-suite run. (Question 7a.)
- **D-29-8. The soak assertion follows recorded behaviour.** If diagnosis shows the `nextSpawnSeconds === 10` assertion was invalidated by a deliberate behaviour change, the spec is updated to the recorded behaviour read from the game's data or source, never a copied literal. (Question 8a.)

## Approved Scope And Review Gates

In scope: D-29-1 to D-29-8 only.

Out of scope: any simulation, data, `rulesVersion` or fingerprint change; a new CI workflow or gate; changing the retry policy; loosening an assertion to make it pass; Playwright configuration changes unless diagnosis shows one is the cause, in which case the step stops for a user decision.

Review gates:

- Only `app/tests/`, a test helper if one is needed, `AGENTS.md`, `docs/quality-gates.md` and plan files change.
- A fix to a failing spec is shown failing first and then passing, and is run with `--repeat-each=10` for the changed tests.
- If diagnosis shows a real product bug, the step records it and stops for a user decision.
- `npm run verify` from `app/` passes; the full non-soak browser suite is run by the `verifier`, and the soak tests with `PLAYWRIGHT_SOAK=1`.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 106 | Diagnose And Fix The Failing Browser Tests | complete | none |
| 107 | Audit The Browser Spec And Record The Rule | complete | Phase 106 |

## Phase 106: Diagnose And Fix The Failing Browser Tests

[Step prompts](plan/phase-106.md).

Outcome: the two audio tests were CPU-bound at 28-29 s of the 30 s default timeout and now set a 90 s timeout; the soak assertion reads the encounter's `firstSpawnSeconds` from data instead of a literal 10.

- 106.1 - Reproduce And Diagnose The Audio Tests: complete. Dependencies: none.
- 106.2 - Fix The Audio Tests: complete. Dependencies: 106.1.
- 106.3 - Reproduce, Diagnose And Fix The Soak Spawn Assertion: complete. Dependencies: none.

## Phase 107: Audit The Browser Spec And Record The Rule

[Step prompts](plan/phase-107.md).

- 107.1 - Static Audit Of The Spec: complete. Dependencies: phase 106.
- 107.2 - Record The Anti-Flake Rule: complete. Dependencies: 107.1.
