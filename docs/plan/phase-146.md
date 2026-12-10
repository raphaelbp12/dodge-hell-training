# Phase 146: Widen Game Zoom Range

> Step prompts and execution records for phase 146 of [plan V49](../plan-v49.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 146.` and read that section.

### Step 146.1 - New Zoom Limits

Status: complete. Dependencies: none.

**Implementation prompt**

In `app/src/game/data/encounter.json` set `camera.minZoom` to 0.05 and `camera.maxZoom` to 8 (D-49-1, D-49-5, D-49-6). Leave `defaultZoom` 1 and `zoomStep` 0.125 (D-49-2). Add a `comment` or equivalent note only if the file's existing style does so for the camera block, stating the limits are owner-approved (plan V49). Update every test fixture or assertion that pins the old 0.25 and 3 limits (for example `config.test.ts`, `encounter-data.test.ts`, `owner-derived.test.ts`) to the new values, reading them from the config where the test is not about the literal. Add a short entry to the changelog in `app/src/ui/Changelog.tsx` only if recent plans add one for player-visible changes. Do not touch the tagger zooms (D-49-4), add wheel input (D-49-3) or change `encounter.ts`'s step logic.

**Focused checks**

Failing-first: a `ZoomPreference` test accepts 0.05 and 8, and rejects 0.04 and 8.01; the config validation tests still reject `minZoom <= 0`, `minZoom > maxZoom` and a default outside the limits. A scene-level check that repeated `O` stops at 0.05 and repeated `P` stops at 8 (a clamp, not an overshoot past the limit with the 0.125 step).

**Acceptance**

`npx tsc -b` clean; `npm run verify` passes; the full non-soak browser suite, delegated to the `verifier`, passes with no spec asserting the old limits. In the running game, `O` held down reaches 0.05 and `P` held down reaches 8, and a reload keeps the zoom.

**Execution and verification**

Changed `camera.minZoom` 0.05 and `camera.maxZoom` 8 in `encounter.json`; updated the pinned limits in `zoom.test.ts`, `config.test.ts`, `encounter-data.test.ts`, `encounter-data.mutation-kill.test.ts` and `owner-derived.test.ts`; `zoom.test.ts` now accepts 0.05 and 8 and rejects 0.04, 0.049, 8.001 and 8.01; `tests/controls.spec.ts` reads the limits from the source and presses enough to clamp. No changelog entry (recent plans add none).

- `npx vitest run src/storage/zoom.test.ts src/game/config/config.test.ts`: failed first (4 failures), then `zoom.test.ts` passes (26/26); `npx tsc -b` clean.
- `npm run verify`: lint, typecheck, test (3029 tests) and build pass. `tests/controls.spec.ts` passes (9/9) in Playwright. The critic reported PASS 4/4.
- Review repair: `home.spec.ts` now visits zoom 0.5 (on the 0.125 grid) instead of `minZoom`; the `controls.spec.ts` clamp test now asserts the clamp. The full non-soak browser suite passes (59/59).
- Not performed: the manual check of `O`/`P` held down and reload (owner check).
