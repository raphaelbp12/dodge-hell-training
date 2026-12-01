# Plan V30: Attacks Keep Firing For The Whole Phase

Phases 108 and 109. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phases 108 and 109 build and why. It is not authorization to implement them by itself.

Multica issue SAFE-25, GitHub issue #29: the Killer Bee Queen stops attacking in phase 1 at about 96% HP and only follows the player until 90%. This plan makes the engine repeat a phase's marked attacks until the phase ends, so the same attack pattern lasts the whole phase.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- GitHub issue #29 (`BUG: Boss stops attacking way before phase ends`).
- [Plan V23](plan-v23.md), decisions Q05-Q09: attack `marks` fire once, counted from the segment's entry, with an optional per-attack `periodSeconds` and `stopAfterSeconds` (`app/src/game/simulation/marks.ts`).
- `app/src/game/data/enemies/killer-bee-queen.json`, phase `phase-1-honey-pond`.
- This file: the decisions for phases 108 and 109. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-11-30 to the `/brainstorm` questions 1-12, recorded below as D-30-1 to D-30-10.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V29](plan-v29.md) | 106-107 | Stop flaky browser tests |

## Confirmed Design

Evidence, stated as a delta against V23 (no new enemy, projectile or pattern kind):

- Phase 1 drains 10% of 112,500 HP at 375 HP/s, so it lasts about 30 s. Every attack in it uses `marks.bursts` with no `periodSeconds`, so each mark fires once. The last mark is at about 13.07 s. 96% HP is 12 s of drain, which matches the report.
- Only `killer-bee-queen.json` authors `marks` today; no enemy file authors `periodSeconds` or `stopAfterSeconds`.
- The fix is in the engine, not a one-phase data edit: an attack whose marks end before its segment ends repeats.

## Recorded User Decisions - 2026-11-30

- **D-30-1. The fix is general, in the engine.** It applies to every phase and boss, not only phase 1. (Question 1b.)
- **D-30-2. The whole mark sequence loops.** No new steady-state cadence is authored; the video-marked timing repeats. (Question 2a.)
- **D-30-3. The rules identity changes.** The Queen's `rulesVersion` and `rules-fingerprint.json` change together, since replays and comparisons break. (Question 3a.)
- **D-30-4. Looping is automatic for every `marks` attack.** There is no per-phase loop flag. (Questions 4 and 6a.)
- **D-30-5. The cycle length is derived.** For an attack with two or more marks, its cycle is its last mark time plus the average spacing between its own marks: `(lastMark - firstMark) / (markCount - 1)`, counted over the flattened mark list. (Questions 7a and 10a.)
- **D-30-6. A phase restarts together.** The phase-wide period is the largest cycle among the segment's attacks that have no authored `periodSeconds`. When it elapses, every such attack restarts from the segment's entry offset, so relative timing between attacks is kept. (Question 8b.)
- **D-30-7. Everything repeats,** including opening volleys such as those at 0.033 s. (Question 9a.)
- **D-30-8. A single-mark attack follows the phase restart.** It fires once per cycle and adds nothing to the period. (Question 11a.)
- **D-30-9. Authored values win.** An attack with its own `periodSeconds` keeps it, is left out of the derived period, and `stopAfterSeconds` still stops an attack. V23's schema and tagger output are unchanged. (Question 12a.)
- **D-30-10. A regression test covers the bug.** One focused simulation test runs phase 1 for its full length and requires the Queen to still fire near the 90% boundary. (Question 5a.)

## Recorded User Decision - 2026-12-01

- **D-30-11. The derived period is computed once and stored.** The owner asked, in the issue comments, to compute the period once before the fight and reuse it, which keeps the bench gate. The effective period is resolved at segment entry and stored on the marks clock (`clock.marks.resolved`); the per-tick path derives nothing. This overrides step 108.2's original "no stored state" wording. Rule for sub-phases: a phase attack that continues into a later sub-phase keeps the clock, and the period, it was given at phase entry (never re-resolved, so its `throughOffsetSeconds` and period stay consistent); only the entered sub-phase's own attacks are resolved, over the phase's attacks plus that sub-phase's (D-30-6).

## Approved Scope And Review Gates

In scope: D-30-1 to D-30-11 only.

Out of scope: new authored timing values, a per-phase loop flag, changes to the `periodSeconds` / `stopAfterSeconds` schema or the tagger, changes to any other enemy's data, new patterns, and any gameplay tuning.

Open edge, stop for a user decision if met: a segment whose attacks are all single-mark and have no authored period has no derived period (D-30-5, D-30-8).

Review gates:

- Failing test first for each behaviour; `npx tsc -b` passes.
- `npm run verify` from `app/` passes; the `verifier` runs the full non-soak browser suite before the pull request.
- Changing `marks.ts` requires `npm run test:mutation:diff` through the `verifier`.
- `simulation.ts` is a hot-path module: run `npm run bench` against `main` and the benchmark gate.
- Only the Queen's `rulesVersion` and `rules-fingerprint.json` change in data; existing characterization snapshots for phases that already end before their last mark are unchanged, and any snapshot that must change is regenerated by its script and called out.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 108 | Derived Repeating Marks In The Engine | gates pending re-run | none |
| 109 | Ship The Rules Change And Guard Phase 1 | gates pending re-run | Phase 108 |

## Phase 108: Derived Repeating Marks In The Engine

[Step prompts](plan/phase-108.md).

Outcome: the engine derives each segment's repeat period once at segment entry and repeats all its marks together from it, with the benchmark, mutation and browser checks passing.

- 108.1 - Derive The Cycle Length And Phase Period: complete. Dependencies: none.
- 108.2 - Repeat Marks From The Derived Period In The Simulation: gates pending re-run. Dependencies: 108.1.

## Phase 109: Ship The Rules Change And Guard Phase 1

[Step prompts](plan/phase-109.md).

Outcome: the Queen ships as `killer-bee-queen-nest-paladin-v15` and a full-length phase 1 simulation test guards that she keeps firing to the 90% boundary.

- 109.1 - Bump The Rules Identity: complete. Dependencies: phase 108.
- 109.2 - Phase 1 Full-Length Regression Test: gates pending re-run. Dependencies: 109.1.
