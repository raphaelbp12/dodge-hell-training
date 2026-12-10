# Plan V49: Wider Game Zoom Range

Phase 146. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

The player can already zoom the encounter camera with `O` (out) and `P` (in), between 0.25 and 3. This plan widens that range to 0.05 to 8. It is a data and test change; no code path is added.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- Issue SAFE-66 "increase the zoom range" and the owner's answers to questions 1-6 in this brainstorm.
- Current code: `app/src/game/data/encounter.json` (`camera`), `app/src/game/config/encounter/validate.ts`, `app/src/game/config/validate/encounter-data.ts`, `app/src/storage/zoom.ts`, `app/src/game/phaser/encounter.ts`.

The owner supplied the two new limits; no external fact or fidelity claim is involved. The deferred register and the out-of-scope list were checked; nothing collides.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V48](plan-v48.md) | 145 | Time counter over the player; the last plan before this one. V49 does not depend on it. |

The camera config is `cssPixelsPerTile 32, defaultZoom 1, minZoom 0.25, maxZoom 3, zoomStep 0.125`. The scene clamps each `O`/`P` press to `[minZoom, maxZoom]`. The saved zoom (`dodge-hell-training.zoom`) is accepted only inside the same limits, and the config validator requires `0 < minZoom <= defaultZoom <= maxZoom`.

## Confirmed Design

Stated as a delta against the current game:

- `camera.minZoom` becomes 0.05 and `camera.maxZoom` becomes 8. Nothing else about the camera changes.
- The step stays 0.125, so from the default 1 the player reaches the lower limit in 8 presses of `O` (the last press clamps to 0.05) and the upper limit in 56 presses of `P`.
- A saved zoom between 0.25 and 3 stays valid. No migration.
- Controls stay `O` / `P`. No mouse wheel.
- The tagger's preview zoom (1, 2, 4) and timeline zoom are untouched.

## Recorded User Decisions

- **D-49-1. Keep a min and max, change the two numbers.** No unlimited zoom. (Question 1a.)
- **D-49-2. Fixed 0.125 step stays.** (Question 2a.)
- **D-49-3. No mouse wheel zoom.** (Question 3a.)
- **D-49-4. Tagger zooms untouched.** (Question 4a.)
- **D-49-5. Minimum zoom 0.05.** (Question 5.)
- **D-49-6. Maximum zoom 8.** (Question 6.)

## Approved Scope And Review Gates

In scope: D-49-1 through D-49-6.

Out of scope: a multiplicative step, mouse-wheel zoom, widening the tagger zooms, removing the limits, any change to the default zoom, the saved-zoom format, the simulation, rules or tuning. The drawn scale at extreme zoom (health bar and keyline sizes divide by zoom) is not redesigned; if a visual problem shows at 0.05 or 8 it is reported, not fixed here.

Review gates:

- Failing-first tests: the config tests that pin 0.25 and 3 are changed to 0.05 and 8 first; a test checks `ZoomPreference` accepts 0.05 and 8 and still rejects 0.04 and 8.01.
- `npx tsc -b` green; `npm run verify` from `app/` at the end; the full non-soak browser suite delegated to the `verifier`, with any spec that asserts the old limits read from the source, never a copied literal.
- No simulation change, so no rules version, fingerprint or benchmark gate applies.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 146 | Widen Game Zoom Range | complete | none |

## Phase 146: Widen Game Zoom Range

Status: complete. Dependencies: none. The game zoom limits become 0.05 and 8. [Phase 146 prompt](plan/phase-146.md).
