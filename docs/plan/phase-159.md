# Phase 159: Challenge Acceptance And Handoff

> Step prompts and execution records for phase 159 of [plan V54](../plan-v54.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 159.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-159.md` and replace the plan's step lines with one-sentence outcomes.

### Step 159.1 - Browser Acceptance

Status: pending. Dependencies: 158.3.

**Implementation prompt**

Add one Playwright spec for Challenge that drives the real page. A real-time run takes minutes, so advance the simulation with the existing stepping helpers in `tests/helpers.ts` (`stepUntil` and the inspection helpers) instead of waiting. Cover:

- The header switch opens the Challenge screen, which lists Easy, Normal and Hard with six entries each.
- Starting Easy plays the Crystal Worm entry: the HUD line reads "Entry 1 of 6, Easy" and a countdown is shown. Stepping to the entry's survive time ends it as cleared and the results panel offers "Next".
- "Next" starts entry 2 with full health.
- A death ends the run: the panel names the entry, offers "New run" and offers no retry of the entry. "New run" starts at entry 1.
- After a failed run the playlist screen shows the best result, and it survives a reload. A reload during a run returns to Training with no run in progress.
- The phase selector, debug panel and replay controls are absent during a run and present again in Training.
- Training still opens and starts its default encounter.

Read every survive time, entry list and identity from the source data, as `tests/helpers.ts` imports `encounter.json`; copy no literal from the difficulty or playlist files. Follow the anti-flake rule: no `waitForTimeout`, wait on observable state. The spec loops over page round trips, so set `test.setTimeout` for a CPU-starved runner and note the measured budget beside it.

**Focused checks:** run only this spec with `npm run test:e2e -- --grep "<pattern>"`, then with `--repeat-each=10`, then under CPU load as `AGENTS.md` describes with `CI=true npx playwright test --retries=0 --grep "<pattern>"`.

**Acceptance:** the spec passes ten repeats and under CPU load; the `verifier` has run the full non-soak browser suite once (`CI=true npm run test:e2e -- --grep-invert @soak`) with no failure caused by this plan; `npm run verify` passes.

### Step 159.2 - Documentation And Register Handoff

Status: pending. Dependencies: 159.1.

**Implementation prompt**

Bring the documentation in line with what shipped. Grep for the relevant heading in each file and edit that section only.

- `docs/deferred-work.md`: rewrite D52 so that it lists only what is still deferred (a survive goal in Training, further time goals, exits and the camera zoom) and states that plan V54 shipped the Challenge survive goal. Rewrite D53 the same way (difficulty in Training, and the levers recorded in D75) and state that plan V54 shipped three difficulty levels for Challenge. Leave D74 to D77 as written unless implementation changed a fact in them.
- `docs/mechanics.md`: add a Challenge section: playlists, the three difficulty levels and exactly which values each multiplier changes (DC-V54-6 to DC-V54-9), the survive goal, the run rules, and the statement that every multiplier and survive time is a trainer-authored placeholder pending tuning and not a ROTMG value.
- `docs/quality-gates.md`: add the difficulty fingerprint test and the eighteen-combination bounds test, with their commands.
- `README.md` and the in-app changelog: one short entry for Challenge mode, in each file's existing style.
- Plan V54: set each phase and step status, and record any placeholder that step 156.5 lowered.

Do not change code or data in this step.

**Focused checks:** none beyond reading the changed sections against the plan's decisions; documentation-only, so `npm run verify` is skipped unless the changelog is a source file, in which case run it once.

**Acceptance:** the register, mechanics notes, quality-gates reference, README and changelog describe Challenge as built; D52 and D53 list only what remains deferred; no fidelity claim is made for any authored value.
