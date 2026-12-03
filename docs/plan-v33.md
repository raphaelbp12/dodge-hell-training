# Plan V33: A Failed Pages Deploy Can Be Re-Run Or Started By Hand

Phase 113. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phase 113 builds and why. It is not authorization to implement the phase by itself.

The deploy of the push to `main` after pull request #45 failed (run 47180688298, SAFE-35). `actions/upload-pages-artifact@v5` uploaded `github-pages` (artifact 15764841491), and about a second later `actions/deploy-pages@v5` listed five artifacts and found none by that name. Re-running the failed job then failed with `Multiple artifacts named "github-pages" were unexpectedly found for this workflow run. Artifact count is 3.`, because each attempt of the `deploy` job uploads another `github-pages` artifact into the same run and the earlier ones stay for the one-day retention. A re-run of a failed deploy therefore cannot succeed, and the workflow has no other way to start a deploy. The cause of the first failure (a listing delay on GitHub's side) is the likeliest reading of the log, not a proven fact.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- This file: the decisions and approved approach for phase 113. Later explicit user decisions override older statements; record changes here.
- The user's issue text (SAFE-35, 2026-12-03): "please, check the following failure" with the link to run 47180688298, and the comment "the fix 1 is not working. we need to fix it".
- The user's answers of 2026-12-03 to the `/brainstorm` questions 4-6, recorded below as D-33-1 to D-33-4. Questions 1-3 were superseded by question 4 and are not decisions.
- The logs of runs 47180688298 (first attempt and re-run), read on 2026-12-03.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V26](plan-v26.md) | 103 | Doc-only pull requests skip the Pages checks |

## Confirmed Design

Carried forward unchanged: every gameplay rule, the simulation and every `rulesVersion`; every job of `.github/workflows/pages.yml` other than `deploy` and the trigger block; the `push` trigger with its `paths-ignore`; the `pull_request` trigger; job and check names; the doc-only skip of plan V26; the `deploy` job's needs (`checks`, `browser`) and its `main`-only rule.

This plan adds, as a delta: a manual trigger for the workflow, and a Pages artifact name that differs between attempts of a run.

## Recorded User Decisions - 2026-12-03

- **D-33-1. Manual trigger.** `pages.yml` gains `workflow_dispatch`, so a deploy can be started from the Actions page. The `deploy` job runs for a push or a manual run on `main` and never for a pull request. A manual run runs every check, because the doc-only detection only skips on a pull request. (Question 4b.)
- **D-33-2. Re-run of a failed deploy works.** The Pages artifact is uploaded with a name that includes `github.run_attempt`, and `actions/deploy-pages` is given the same name through its `artifact_name` input, so a second attempt never meets the first attempt's artifact. (Question 5a.)
- **D-33-3. No retry for the listing delay.** No wait, no retry step and no other handling of the first failure. A re-run recovers from it once D-33-2 holds. (Question 6a.)
- **D-33-4. Verification.** The YAML is parsed locally. The merge of the pull request that carries the change is itself a push to `main` that changes a non-Markdown file, so it starts a run whose `deploy` job publishes the site; record the outcome. A manual run is the check of D-33-1, and a re-run of a failed or cancelled deploy is the check of D-33-2: record each as performed or blocked. No new tooling.

## Architecture

- `.github/workflows/pages.yml`: add `workflow_dispatch:` to `on`; change the `deploy` job's `if` to run for `push` and `workflow_dispatch` on `refs/heads/main`; give `actions/upload-pages-artifact` a `name` of `github-pages-${{ github.run_attempt }}` and `actions/deploy-pages` an `artifact_name` of the same value. `actions/configure-pages` and the `github-pages` environment are not changed. Both action inputs (`name`, `artifact_name`) appear in the logs of run 47180688298.
- `docs/quality-gates.md`: one sentence saying a deploy can be started by hand and that a failed deploy can be re-run.

## Target Data Shapes

None. No data file, `rulesVersion`, fingerprint or application code changes.

## Approved Scope And Review Gates

In scope: D-33-1 to D-33-4 only.

Out of scope: a retry or wait for the artifact listing delay; alerts on a failed deploy; the other workflows; the checks, the `bench` job and the doc-only skip; the ruleset and its required check names; deleting old artifacts; any application code.

Review gates:

- Only `.github/workflows/pages.yml`, `docs/quality-gates.md` and plan files change; no `rulesVersion`, fingerprint or simulation snapshot changes.
- The pull request that carries the change changes a workflow file, so it is not doc-only and runs every job; the `Benchmark Gate` also runs because `pages.yml` is in its diff list. They must pass.
- Job and matrix names are unchanged.
- No commit, push, deployment or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 113 | Re-Runnable And Manual Pages Deploy | complete | None |

## Phase 113: Re-Runnable And Manual Pages Deploy

[Step prompts](plan/phase-113.md).

- 113.1 - Manual Trigger And Per-Attempt Artifact: complete. Dependencies: none.
- 113.2 - Document The Deploy Options: complete. Dependencies: 113.1.

Outcome: `pages.yml` can be started by hand on `main` and uploads a per-attempt Pages artifact so a failed deploy can be re-run; `docs/quality-gates.md` says so. The post-merge checks (publish, manual run, re-run) are not performed yet.
