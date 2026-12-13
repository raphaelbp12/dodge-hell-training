# Plan V55: Apply Phase-4 Findings To The Killer Bee Queen

Phase 160. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

The phase-4 (glaive circle) footage was studied on 2026-12-12 and recorded in deferred item D73. This plan changes the Queen's phase-4 game data and its study file to match those findings. It promotes D73 for phase 4 only. It changes no code under `app/` apart from data and tests, and nothing under `tools/`.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [Deferred item D73](deferred-work.md), its "Phase 4 (glaive circle ...)" paragraph and Status line: the measurements. Do not re-measure the footage.
- [Plan V53](plan-v53.md): applied the phase-3 findings and set the rules version `killer-bee-queen-nest-paladin-v21`.
- The user's answers to questions 1-11 in this brainstorm (SAFE-78, 2026-12-12).
- [The approved Queen study](killer-bee-queen-study-TFclwuPtC94.json): the study the game data must stay equal to (study-game parity tests).

If this file and a measurement disagree, stop and ask.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V53](plan-v53.md) | 155 | Phase-3 findings applied to the Queen. |

The Queen's rules identity is `killer-bee-queen-nest-paladin-v21`. Phase 4 is `phase-4-glaive-circle`.

## Confirmed Design

Stated as a delta against the current data. Everything not listed stays as it is.

- Phase 4's three glaive rings (`yellow-glaive-spread-ring`, `red-glaive-spread-ring`, `blue-glaive-spread-ring`) fire on one shared cadence of 1.45 s, first volley 3.067 s into the phase, repeating until the phase ends. They no longer list six marked bursts.
- Each arm of each ring fires 5 glaives 6 degrees apart (the existing `armPattern`, kind `spread`, 5 shots, 24 degrees wide). There are still 4 arms, 90 degrees apart.
- Every ring turns 22.5 degrees per wave, counter-clockwise (`perBurstAdvanceDegrees: -22.5`; the owner corrected the direction from clockwise to counter-clockwise after the first delivery), replacing 7, 11 and 13.
- Start offsets: blue 0, red -22.5, yellow +45 degrees (`initialPhaseDegrees`), measured against the arena's axes (blue 0 is east).
- Projectile speeds stay 2.5 (yellow), 4 (red) and 6 (blue) tiles per second.
- The Queen's phase-4 `movement` becomes an `orbit` of radius 0.58 tile at 121 degrees per second, counter-clockwise, in place of radius 5 tiles at 15 degrees per second.
- The study carries the same values, as the study-game parity tests require.
- The rules version becomes `killer-bee-queen-nest-paladin-v22` and the rules fingerprint is updated.
- Every new or changed value is marked footage-measured, citing recordings `TFclwuPtC94` and `m5gZVbJv8R8`.

## Recorded User Decisions - 2026-12-12

- **D-55-1. Phase 4 only.** No other phase changes, including phase 3's distances measured at the old scale. (Questions 1, 5a.)
- **D-55-2. Endless repetition.** The plan counts no waves: the cadence and the per-wave turn repeat for as long as the phase lasts. (Questions 1, 4, 6a.)
- **D-55-3. Cadence.** 1.45 s between waves, first wave at 3.067 s, no pause between cycles. (Questions 4, 6a.)
- **D-55-4. Queen's circle reproduced.** Radius 0.58 tile, 121 degrees per second, counter-clockwise. (Question 2b.)
- **D-55-5. Fixed step, fixed offsets.** One steady rotation of 22.5 degrees per wave, counter-clockwise (`perBurstAdvanceDegrees: -22.5`, corrected by the owner from the first clockwise reading), for all three colours, with fixed offsets (red -22.5, yellow +45 from blue). The ring data keeps its structure (no new ring field). Three owner-approved exceptions, approved by the owner on the issue, were added later: the study field `exportsCadence` with the matching exporter change, and the validator value `tuningSource: "footage-measured"`. The footage's uneven turns (45, 22.5, 22.5, 45, 67.5 degrees) and red's +22.5 in waves 4-6 are not reproduced; see deferred item D79. (Questions 3, 7, 8, 9a, 10a, 11a.)
- **D-55-6. Fan shape.** 4 fans per colour, 5 glaives each, 6 degrees apart, the same for every colour. (Issue text and D73; the owner later changed 8 degrees to 6, see the phase-160 execution record.)
- **D-55-7. Speeds unchanged.** 2.5, 4 and 6 tiles per second equal the catalog. (Issue text.)
- **D-55-8. New rules version.** `killer-bee-queen-nest-paladin-v22`, with the rules fingerprint and the study updated in the same change (plan V22 A12). This breaks comparison with v21 runs and is recorded as such.

## Architecture

No new module or capability. The changes are authored data, plus three exceptions the owner approved on the issue: the study field `exportsCadence` (study type, validator and exporter), and the `footage-measured` tuning source in the validator. The authored data:

- `app/src/game/data/enemies/killer-bee-queen.json`: phase 4's movement and its three attacks (cadence in place of marks, `armPattern`, step, offset, source text).
- `app/src/game/data/encounter.json` and `app/src/game/config/rules-fingerprint.json`: the rules version and fingerprint.
- `docs/killer-bee-queen-study-TFclwuPtC94.json`: the same values.
- Existing tests that assert the old phase-4 values (the 7/11/13 mutually-prime advances, six marks, orbit radius 5) are updated to the recorded ones.

Implementation checks, to settle by reading code, not by asking: that `cadence` fires its first volley at the intended 3.067 s after the phase's telegraph, and that `orbit` centres on the arena centre when the radius is below 1 tile. If either does not hold, stop and ask.

## Approved Scope And Review Gates

In scope: D-55-1 through D-55-8.

Out of scope: the tool under `tools/video/`; any phase other than phase 4; the hive-spiral shotgun entry; bullet speeds; phase-3 distances; a per-burst list of start angles (D79); any new engine capability.

Review gates:

- A focused failing test precedes each value change.
- `rules-fingerprint.json` changes in the same change as the data edit and the version bump (plan V22 A12).
- Run `npm run verify` from `app/` once at the end. The hot path is untouched, so no benchmark is needed.
- The pull request changes `app/`, so an independent `/code-review high <number> --comment` runs before merging.
- No commit, push or later work without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 160 | Apply Phase-4 Findings To The Queen | complete | none |

## Phase 160: Apply Phase-4 Findings To The Queen

Status: complete. Dependencies: none. Applies D-55-1 to D-55-8. Steps in [phase 160](plan/phase-160.md).

- 160.1 Phase-4 Rings, Cadence And Circle - complete.
- 160.2 Rules Version, Fingerprint, Study And Register - complete. Depends on 160.1.
