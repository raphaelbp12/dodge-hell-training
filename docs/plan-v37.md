# Plan V37: A Deterministic Health-Bar Pixel Test And A Guard Against Racy Browser Specs

Phase 118. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phase 118 builds and why. It is not authorization to implement it by itself.

Multica issue SAFE-44. The browser spec "live enemy debug sliders, god mode and safe Retry work at 1440px" (`app/tests/app.spec.ts`) failed once in CI (pull request 63) with `expect(matchingBodies.barGap).toBeGreaterThanOrEqual(5)` receiving -9, and passed on retry. This plan makes that measurement deterministic, adds a unit-level check of the same gap, and adds a lint that stops the pattern from coming back.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- [Quality gates](quality-gates.md) and the `app/lint` folder: where an enforced guard lives.
- `app/tests/app.spec.ts` (the `barGap` measurement near the "Load selected values" step; two other `getImageData` scans; seven `waitForTimeout` calls), `app/src/game/phaser/health-bar.ts` (`healthBarLayout`, `enemyHealthBarLayout`) and `app/src/game/phaser/health-bar.test.ts`.
- This file: the decisions for phase 118. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-12-05 to the `/brainstorm` questions 1-10, recorded below as D-37-1 to D-37-10.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V36](plan-v36.md) | 117 | Damage numbers anchored on the entity that takes the damage |

## Confirmed Design

Stated as a delta against the current game:

- The game, the simulation, `rulesVersion`, `rules-fingerprint.json` and all data files stay unchanged. Only tests, a lint and documentation change.
- Root cause (a hypothesis from reading the code; the CI trace was not examined): `barGap` is `barTop - player.bottom - 1`, where `barTop` is the topmost pixel of the whole canvas that matches the bar green `(85,214,160)`. Enemies use the same bar layout and colour, and the test runs with "Chase arena center" on and live enemies, so an enemy's bar above the player can set `barTop` and make the gap negative. Which pixels exist at the read depends on frame timing, hence the flake. Step 118.1 must confirm or correct this before fixing.
- Confirmed in step 118.1 (3 failures in 40 and 3 in 60 local runs before the fix): `barTop` matched an enemy's bar (x outside the player's columns), and the gap was a small positive number (2), not negative. The same test also failed once on the later exact enemy position `{x: 0, y: 0}` assertion because the chase was still arriving; a poll now waits for it.

## Recorded User Decisions - 2026-12-05

- **D-37-1. Test fix plus a unit assertion.** Fix the spec and also add a unit-level assertion on the player's bar gap in `health-bar.test.ts`. (Question 1b.)
- **D-37-2. Scope the pixel scan.** The scan reads only a region around the player's body and the expected bar band, so enemy bars and bodies elsewhere cannot match. (Question 2a.)
- **D-37-3. Fix inside the test.** If the cause is not the enemy bar (for example the player moved between `inspect` and the pixel read), stay within the test: wait for stable frames or compute the expected gap from `inspect`. No gameplay change. (Question 3a.)
- **D-37-4. Prove it by repetition.** Acceptance includes running this test repeatedly locally (`--repeat-each`) and recording the result. (Question 4b.)
- **D-37-5. Audit the other scans.** The other whole-canvas colour scans in `app.spec.ts` are fixed the same way. (Question 5b.)
- **D-37-6. One plan, one phase.** (Question 6a.)
- **D-37-7. Enforced guard.** A custom lint script in `app/lint`, following its existing script-plus-test pattern, so it runs with the test gate inside `npm run verify`. (Question 7a.)
- **D-37-8. One shared helper.** Specs read canvas pixels only through one shared helper in `app/tests/` (a region-scoped read). A raw `getImageData` in a spec fails the lint. No escape comment. (Question 8a.)
- **D-37-9. Write-up in two places.** The root cause and the guard are recorded in this plan file and in a new section of `docs/quality-gates.md`. (Question 9b.)
- **D-37-10. Also forbid fixed waits.** The lint also fails on `waitForTimeout` in specs. The existing uses are replaced with condition-based waits (polling `inspect`, animation-frame waits) in the same phase. (Question 10b.)

## Architecture

- `app/tests/` gains one canvas-reading helper that takes a rectangle and returns pixels or measurements for that rectangle only.
- `app/lint/` gains one script, with its own test, that scans `app/tests/*.spec.ts` for raw `getImageData` and `waitForTimeout`. The helper file is the only place allowed to call `getImageData`.

## Target Data Shapes

No game data shapes change. The helper's input is a pixel rectangle `{ left, top, width, height }` in canvas pixels.

## Approved Scope And Review Gates

In scope: D-37-1 to D-37-10 only.

Out of scope: any gameplay or rendering change, any change to health-bar visuals or layout, auditing other flake patterns beyond `getImageData` and `waitForTimeout`, a tuning UI.

Review gates:

- The lint script's own test fails first against a sample containing each banned call, then passes.
- `npx tsc -b` and `npm run verify` from `app/` pass.
- The flaky spec passes `--repeat-each` runs (the count is set in step 118.1) at both widths, and the `verifier` runs the full non-soak browser suite before the pull request.
- A spec fixed by this plan keeps asserting the recorded bar-gap behaviour; no bound is loosened to pass.
- No `rulesVersion` bump and no fingerprint change.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 118 | Deterministic Pixel Reads And A Flake Guard | complete | none |

## Phase 118: Deterministic Pixel Reads And A Flake Guard

[Phase 118](plan-archive/phase-118.md) is complete: browser specs read canvas pixels only through a region-scoped helper, the player's bar-gap flake (an enemy's bar matched by a whole-canvas scan) is fixed and unit-pinned, and lint rejects raw `getImageData` and fixed `waitForTimeout` in `app/tests`, with two owner-approved exemptions in the `@soak` tests.
