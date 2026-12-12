# Plan V53: Apply Phase-3 Video Findings To The Killer Bee Queen

Phase 155. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

Plan V52's video tool measured phase 3 of the recorded Queen fight and the user reviewed the result. This plan changes the Queen's phase-3 game data and its study file to match four of those findings. It promotes deferred items D73 and D25 for phase 3 only. It changes no code under `app/` apart from data, and nothing under `tools/`.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [Plan V52](plan-v52.md) and [its phase 153 record](plan-archive/phase-153.md): the measurements and the user's review of them (2026-12-11).
- [Deferred item D73](deferred-work.md) and [D25](deferred-work.md): the findings and the earlier bee-shot question.
- The user's answers to questions 1-10 in this brainstorm (SAFE-75, 2026-12-11).
- [The approved Queen study](killer-bee-queen-study-TFclwuPtC94.json): the study the game data must stay equal to (study-game parity tests).

If this file and a measurement disagree, stop and ask.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V52](plan-v52.md) | 152-154 | The local video extraction tool whose phase-3 measurements this plan applies. |

The Queen's rules identity is `killer-bee-queen-nest-paladin-v20`. Phase 3 is `phase-3-pond-barrage`.

## Confirmed Design

Stated as a delta against the current data:

- `white-bomb-compass-ring` (phase 3) uses a new projectile `white-bomb-v3` that takes 1.6 s and flies 4.5 tiles. Damage, condition, appearance, hit policy and detonation radius are copied from `white-bomb-v1`. `white-bomb-v1` and `white-bomb-v2` do not change, so the bombs of phases 1 and 2 and every other user of them are unchanged.
- `bee-shot-burst-occasional` fires, in each of its 4 arms, a spread of 3 bee shots with 8 degrees between shots, using the existing ring-of-spreads capability. Its rotation (0 deg/s) and cooldown (3.04 s) are unchanged.
- `red-ball-spiral-cw` rotates at 28 deg/s, down from 40.
- `yellow-ball-ring-frequent` has 9 arms, up from 8.
- The Queen study carries the same values, as the study-game parity tests require.
- The rules version becomes `killer-bee-queen-nest-paladin-v21` and the rules fingerprint is updated.
- Nothing else changes: blue spirals stay at 37.5 deg/s, no bullet speed changes, and no other phase changes.

## Recorded User Decisions - 2026-12-11

- **D-53-1. Phase 3 only.** Only findings reviewed with the user in phase 3 are applied. Phases 1, 2 and 4-7 are not touched. (Question 8a.)
- **D-53-2. Bomb timing, new projectile.** `white-bomb-v3`: `travelSeconds: 1.6`, `rangeTiles: 4.5`, the midpoint of the 4-5 tiles seen. Only `white-bomb-compass-ring` uses it. The evidence is one throw checked frame by frame; the other five throws are consistent. (Questions 1b, 2a, 10a.)
- **D-53-3. `white-bomb-v2` unchanged.** Nothing measured it. (Question 3a.)
- **D-53-4. Bee burst shape.** A ring of 4 arms, each a spread of 3 shots, 16 degrees wide, so 8 degrees between shots. This promotes D25 for the shape only. (Question 4a.)
- **D-53-5. Bee burst rotation and cooldown unchanged.** 0 deg/s and 3.04 s; the measured -1.3 deg/s and 3.05 s are within noise. (Question 5a.)
- **D-53-6. Red spiral 28 deg/s.** Rounded from the measured 27.9 and confirmed by the user's own count. (Question 6a.)
- **D-53-7. Blue spirals unchanged.** 37.5 deg/s stays; the measured 37.1 and 37.2 are within 1%. (Question 7a.)
- **D-53-8. Yellow ring 9 arms.** Confirmed by the user on 2026-12-11. (Confirmed in the scope text of round 1.)
- **D-53-9. No speed change.** Every bullet speed measured about 5% under the catalog with an unknown cause (plan V52, phase 152); no speed is changed. (Question 9a.)
- **D-53-10. New rules version.** `killer-bee-queen-nest-paladin-v21`, with the rules fingerprint and the study updated in the same change. This breaks comparison with v20 runs and is recorded as such.

## Architecture

No new module, data shape or capability. All changes are authored data:

- `app/src/game/data/projectiles.json`: one new projectile, `white-bomb-v3`.
- `app/src/game/data/enemies/killer-bee-queen.json`: four attack edits in phase 3.
- `app/src/game/config/rules-fingerprint.json` and the encounter's `rulesVersion` in `app/src/game/data/encounter.json`.
- `docs/killer-bee-queen-study-TFclwuPtC94.json`: the same values.
- Existing tests that assert the old values are updated to the recorded ones.

## Approved Scope And Review Gates

In scope: D-53-1 through D-53-10.

Out of scope: the tool under `tools/video/`; any phase other than phase 3; blue spirals; bullet speeds; the bee burst's rotation; `white-bomb-v1` and `white-bomb-v2`; D13 (cadence retuning); and any new engine capability.

Review gates:

- A focused failing test precedes each value change.
- `app/src/game/config/rules-fingerprint.json` changes in the same change as the data edit and the version bump (plan V22 A12).
- Run `npm run verify` from `app/` once at the end. The hot path is untouched, so no benchmark is needed; no module in the mutation globs changes, so no mutation diff is expected, and the verifier confirms that.
- The pull request changes `app/`, so an independent `/code-review high <number> --comment` runs before merging.
- No commit, push or later work without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 155 | Apply Phase-3 Findings To The Queen | complete | none |

## Phase 155: Apply Phase-3 Findings To The Queen

Status: complete. Phase 155 applied the four phase-3 findings to the Queen (bomb timing, bee burst, red spiral, yellow ring) under rules version `killer-bee-queen-nest-paladin-v21`. Dependencies: none. Applies D-53-2 to D-53-10 in [phase 155 record](plan-archive/phase-155.md).

- 155.1 Phase-3 Bomb Timing - complete. The phase-3 white bomb ring now uses the new `white-bomb-v3` projectile with the measured timing.
- 155.2 Bee Burst, Red Spiral And Yellow Ring - complete. The bee burst is 4 arms of 3 shots, the red spiral turns 28 deg/s and the yellow ring has 9 arms.
- 155.3 Rules Version, Fingerprint And Register - complete. Rules version is `killer-bee-queen-nest-paladin-v21` with the fingerprint, mechanics notes and register updated.
