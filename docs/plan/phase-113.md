# Phase 113: Re-Runnable And Manual Pages Deploy

> Step prompts and execution records for phase 113 of [plan v33](../plan-v33.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 113.` for it.

### Step 113.1 - Manual Trigger And Per-Attempt Artifact

Status: pending. Dependencies: none.

**Implementation prompt**

In `.github/workflows/pages.yml` (D-33-1, D-33-2): add `workflow_dispatch:` to the `on` block; change the `deploy` job's `if` so it runs for a `push` or a `workflow_dispatch` on `refs/heads/main` and never for a pull request; set `name: github-pages-${{ github.run_attempt }}` on the `actions/upload-pages-artifact` step and `artifact_name: github-pages-${{ github.run_attempt }}` on the `actions/deploy-pages` step. Change nothing else: no retry or wait (D-33-3), no other job, no check name. Update the header comment so it says a deploy can also be started by hand.

**Focused checks:** parse the YAML locally and confirm `on` has `workflow_dispatch`, the `deploy` `if` is false for `pull_request` and true for `push` and `workflow_dispatch` on `main`, and the upload and deploy steps carry the same per-attempt name; confirm the job and matrix names and the `bench` job are unchanged in the diff.

**Acceptance:** the YAML parses; the checks above hold; only `pages.yml` changes in this step. After the change is merged: the run it starts publishes the site, and a manual run on `main` and a re-run of a failed or cancelled deploy are recorded as performed or blocked (D-33-4).

### Step 113.2 - Document The Deploy Options

Status: pending. Dependencies: 113.1.

**Implementation prompt**

Add one sentence to `docs/quality-gates.md`, next to the Pages checks, saying that a deploy can be started by hand from the Actions page on `main`, and that a failed deploy can be re-run because each attempt uploads its own Pages artifact (D-33-1, D-33-2).

**Focused checks:** none beyond reading the diff.

**Acceptance:** one added sentence, no other change.
