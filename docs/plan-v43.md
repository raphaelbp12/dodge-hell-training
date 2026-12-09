# Plan V43: Make The Mutation Check Pass On The Simulation Modules

Phase 132. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phase 132 builds and why. It is not authorization to implement it by itself.

The `Mutation Of Changed Files` check failed on pull request 87 (plan V41 phase 129, a pure split of the simulation modules) and the pull request merged with it failing. The check was cut off after 24 minutes with 373 mutants tested, because it starts every run with an empty cache. It reported two changed lines that no test runs (`attacks.ts:115`, `:116`) and 37 undetected mutants in `attacks.ts`, `combat.ts`, `movement.ts` and `spawning.ts`. This plan adds a cache to the check and adds tests for the findings the log lists. Nothing else changes.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- Issue SAFE-53 and the owner's answers to questions 1 to 7, in its comments.
- The CI log of the failed run (`Mutation Of Changed Files`, pull request 87, run 48157320372): the list of findings. It was a partial run, so it is a list of the first findings, not of all of them.
- `app/scripts/mutation-diff.mjs` (`DIFF_BUDGET_MINUTES = 24`), `.github/workflows/mutation-diff.yml`, `.github/workflows/mutation.yml` (its cache steps are the model) and [the quality-gates reference](quality-gates.md), "Mutation tests".
- This file: the decisions for phase 132. Later explicit user decisions override older statements; record changes here.

No ROTMG wiki research was done, because nothing in this plan touches gameplay.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V41](plan-v41.md) | 126-130 | Split the simulation step into `state.ts`, `enemies.ts`, `spawning.ts`, `movement.ts`, `combat.ts` and `attacks.ts`; the pull request that exposed this failure. |
| [V42](plan-v42.md) | 131 | A Discord link; drafted, independent of this plan. |

## Confirmed Design

Stated as a delta against the repository at `6dc6752`:

- Today the pull-request mutation check restores no cache, so a run cut off at its 24-minute budget is partial, and the next run starts from zero again.
- After this plan the check restores and saves Stryker's incremental file per pull request branch, so a re-run continues where the last one stopped.
- Today 2 changed lines in `attacks.ts` are run by no test and 37 more mutants on changed lines in four simulation modules go undetected. After this plan every one of the 39 findings is either killed by a test or, if provably equivalent, carries a reasoned `Stryker disable` comment.
- No gameplay value, rule, `rulesVersion` or fingerprint changes. No source behaviour changes; the only source edits are `Stryker disable` comments.

## Recorded User Decisions - 2026-12-09

- **DC-V43-1. The two uncovered lines get a focused test.** `attacks.ts:115` and `:116` are covered by a unit test, not by a `Stryker disable` comment. (Question 3a.)
- **DC-V43-2. All 39 listed findings are covered, not only the two that block the merge.** The 37 survivors are killed by tests too. (Question 2b.)
- **DC-V43-3. The scope is the 39 findings in the log, not a full re-run.** The run was partial; survivors it never reached are not part of this plan. (Question 6a.)
- **DC-V43-4. A provably equivalent survivor gets a `Stryker disable next-line all: <reason>` comment.** The reason says why no test can tell the mutant from the original. An unproven survivor is not called equivalent: it gets a test. (Question 7a.)
- **DC-V43-5. The pull-request mutation check keeps an incremental cache.** `mutation-diff.yml` restores and saves `app/reports/mutation/stryker-incremental.json`, keyed per pull request branch, the way `mutation.yml` does per shard. The budget, the line limit and the workflow's trigger do not change. (Questions 4b and 5a.)
- **DC-V43-6. A new test that fails on current code is a finding.** Per the project rule (plan V22 A10) it is recorded with seed and path, kept as `test.fails`, and the step stops for a user decision. It never weakens a test or changes simulation behaviour. (Standing project rule, restated.)

## Architecture

No new module. New tests sit beside the existing unit tests of each module. The workflow gains two cache steps; the docs gain one sentence.

## Approved Scope And Review Gates

In scope: DC-V43-1 to DC-V43-6 only.

Out of scope: raising `DIFF_BUDGET_MINUTES` or the job timeout, changing the diff line limit, running the full mutation suite, covering survivors outside the 39 listed, any gameplay or simulation change.

Review gates:

- A failing-first test for each finding where a test can be written; a mutant is shown killed by the module's diff run, which the `verifier` runs by naming the modules (`npm run test:mutation:diff -- src/game/simulation/attacks.ts`), in batches under the 2,000-line limit.
- `npx tsc -b` passes, and `npm run verify` from `app/` passes at the end of the phase and is recorded in the phase file.
- Make no edit under `app/` while the `verifier` runs Stryker.
- The pull request changes `app/` and `.github/workflows/`, so it needs the independent `/code-review high <number> --comment` before merge.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 132 | Mutation Cache And Test Coverage For The Simulation Modules | in progress | none |

## Phase 132: Mutation Cache And Test Coverage For The Simulation Modules

Steps live in [phase 132](plan/phase-132.md).

- Step 132.1 - Cache The Incremental File In The Pull-Request Check: pending. Dependencies: none.
- Step 132.2 - Cover The Two Blocking Lines In `attacks.ts`: complete. Dependencies: none.
- Step 132.3 - Kill The Other `attacks.ts` Survivors: complete. Dependencies: 132.2.
- Step 132.4 - Kill The `combat.ts` And `movement.ts` Survivors: complete. Dependencies: none.
- Step 132.5 - Kill The `spawning.ts` Survivors: complete. Dependencies: none.

Steps 132.3 to 132.5 are complete on the range-limited Stryker run (`--mutate file:first-last` over the finding lines, 0 survivors), not on `npm run test:mutation:diff -- <module>`; the owner approved selecting only the finding lines (issue comment: "can't we run the mutation by selecting only the lines we want to run?"). Step 132.1 stays pending for the pull request's own run.
