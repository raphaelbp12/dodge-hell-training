# Plan V50: Hotkey To Hide Overlays

Phase 147. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

The player gets one key, `H`, that hides and shows three on-canvas overlays together: the weapon hit zone, the condition chips under the health bar and the time counter over the player. It is a presentation-only change.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- Issue SAFE-69 "hotkey - toggle visuals from screen" and the owner's answers to questions 1-8 in this brainstorm.
- Current code: `app/src/game/phaser/encounter.ts` (key handling, condition chips), `app/src/game/phaser/hit-zone-drawing.ts`, `app/src/game/phaser/time-counter-text.ts`, `app/src/ui/ControlsDialog.tsx`.

No external fact or fidelity claim is involved. The deferred register and the out-of-scope list were checked; nothing collides (the hit zone itself is plan V31's and is not changed).

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V49](plan-v49.md) | 146 | Wider game zoom range; the last plan before this one. V50 does not depend on it. |

Keys in use today: `W A S D O P Q E Z R Escape`. The scene handles camera keys only while the session phase is `countdown` or `playing`.

## Confirmed Design

Stated as a delta against the current game:

- One key, `H`, toggles a single "overlays visible" flag. It is `true` at page load.
- When the flag is `false`, three things are not drawn: the weapon hit zone, the condition chips drawn under the health bar in the canvas, and the time counter over the player. Nothing else hides (health bar, damage numbers, projectiles and the React HUD list stay).
- The flag lives in memory only. It survives Retry and a Home return within the page session, and resets on reload. No localStorage.
- `H` works in `countdown` and `playing` only, through the same key path as the camera keys.
- Presentation only: the simulation, hit detection and replays are unchanged and the key press is not recorded. The hit zone still damages while hidden.
- The Controls dialog gets one line for `H`.
- No layer registry: the three drawing spots read the one flag.

## Recorded User Decisions

- **D-50-1. The key is `H`.** (Question 1a.)
- **D-50-2. One key toggles all three visuals together.** (Question 2a.)
- **D-50-3. The three visuals are the weapon hit zone, the in-canvas condition chips and the time counter; nothing else hides.** (Question 3a.)
- **D-50-4. The state is kept across Retry until page reload, in memory only.** (Question 4b.)
- **D-50-5. The key works in countdown and playing only.** (Question 5a.)
- **D-50-6. One shared flag, no named-layer registry.** (Question 6a.)
- **D-50-7. Presentation only: not simulated, not recorded in replays.** (Question 7a.)
- **D-50-8. One line for `H` in the Controls dialog.** (Question 8a.)

## Architecture

No new module boundary. The flag is scene/presentation state in `app/src/game/phaser/`, kept outside the simulation and outside React. Where it must outlive the scene across Retry, it is held by the same owner that already carries the zoom across Retry (the implementer finds it; no storage adapter is involved).

## Approved Scope And Review Gates

In scope: D-50-1 through D-50-8.

Out of scope: per-visual keys, hiding the health bar, damage numbers or the React HUD, a layer registry, localStorage persistence, toggling while paused, key rebinding, recording the toggle in replays, any simulation, rules or tuning change.

Review gates:

- Failing-first tests for the flag and the key handling, and for each of the three drawing spots honouring it.
- `npx tsc -b` green; `npm run verify` from `app/` at the end; browser specs delegated to the `verifier`.
- A check that replays and the simulation fingerprint are unchanged, so no rules version applies.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 147 | Overlay Visibility Hotkey | complete | none |

## Phase 147: Overlay Visibility Hotkey

Status: complete. Dependencies: none. One `H` key hides and shows the hit zone, condition chips and time counter. [Phase 147 prompt](plan/phase-147.md).

Outcome: `H` toggles an in-memory overlays flag that hides the hit zone, condition chips and time counter, carried across Retry and Home, with a Controls dialog line.
