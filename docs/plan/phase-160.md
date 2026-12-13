# Phase 160: Apply Phase-4 Findings To The Queen

> Step prompts and execution records for phase 160 of [plan V55](../plan-v55.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 160.` and read that section.

### Step 160.1 - Phase-4 Rings, Cadence And Circle

Status: complete. Dependencies: none.

**Implementation prompt**

In `app/src/game/data/enemies/killer-bee-queen.json`, edit only `phase-4-glaive-circle`, tracing to D-55-2 to D-55-7:

- Replace the `marks` of `yellow-glaive-spread-ring`, `red-glaive-spread-ring` and `blue-glaive-spread-ring` with one shared `cadence` of 1.45 s whose first volley is 3.067 s into the phase.
- Give each ring's pattern an `armPattern` of kind `spread`: 5 shots, 24 degrees wide (6 degrees apart). Keep 4 arms and `emitterRadiusTiles: 0`.
- Set `perBurstAdvanceDegrees` to -22.5 for all three (counter-clockwise; the owner corrected the direction from the first clockwise +22.5), and `initialPhaseDegrees` to 0 (blue), -22.5 (red) and 45 (yellow). Keep `clockwiseDegreesPerSecond: 0`.
- Change the phase `movement` to `orbit`, radius 0.58 tile, 121 degrees per second, counter-clockwise; keep the approach speed unless it breaks the orbit.
- Set `tuningSource` to footage-measured and cite recordings `TFclwuPtC94` and `m5gZVbJv8R8`. Rewrite the phase comment to say the 7/11/13 advances and six marks are superseded.
- Do not touch the `hive-spiral` entry or any other phase.

**Focused checks**

Failing-first tests on the real validated encounter: wave times 3.067 s then every 1.45 s over at least two minutes (no wave count); 20 glaives per colour per wave in 4 fans of 5, 6 degrees apart; bearings turn 22.5 degrees counter-clockwise per wave with red and yellow offsets; speeds 2.5, 4 and 6; the Queen's distance from the arena centre is 0.58 tile and she completes a lap in about 3 s counter-clockwise; phases other than 4 are unchanged. Replace the old assertions of mutually-prime advances and six marks.

**Acceptance**

Phase 4 fires the recorded waves for as long as it lasts; every changed value carries the footage-measured source with both recording ids; the cadence first-fire and orbit-centre checks of the plan's Architecture section are confirmed in code; no schema, validator or simulation file changed.

**Execution and verification**

Changed `killer-bee-queen.json` (phase 4 movement, three rings on a 1.45 s cadence with `armPattern`, -22.5 advance (owner correction: counter-clockwise, after first delivery as +22.5 clockwise; the offsets and relation yellow 45 / red 22.5 from blue are unchanged), offsets, comment), added `app/src/game/config/phase-4-findings.test.ts`, replaced the old non-realigning-rings test and orbit assertions in `config.test.ts`, and extended `arm-pattern.test.ts`. The new tests failed first (4 of 7), then passed. `npx tsc -b` is clean. Cadence first volley at 3.067 s and orbit centring on the arena centre at radius 0.58 are confirmed by the simulation test. Choice: the three rings carry `tuningSource: "footage-measured"`, a new validator value (`validate/attack.ts`, test first in `validate/attack.test.ts`; the committed study's three tracks carry it too, so the export stays unchanged). The recordings `TFclwuPtC94` and `m5gZVbJv8R8` stay in the phase comment, because no attack or movement field carries a source id; the movement block has no source field, so it is covered by that comment. Phases other than 4 are checked by hash against base 6e1be48 in `phase-4-findings.test.ts`.

### Step 160.2 - Rules Version, Fingerprint, Study And Register

Status: complete. Dependencies: 160.1.

**Implementation prompt**

Bump the rules version to `killer-bee-queen-nest-paladin-v22` in `app/src/game/data/encounter.json` and update `app/src/game/config/rules-fingerprint.json` in the same change (D-55-8). Make `docs/killer-bee-queen-study-TFclwuPtC94.json` carry the same phase-4 values so the study-game parity tests pass. Update the D73 Status line (phase 4 applied by plan V55) and the mechanics notes that describe phase 4, and mark phase 160 complete in the plan and index.

**Focused checks**

The rules-fingerprint test fails before the update and passes after; the study-game parity tests pass; any test or browser spec reading the old version reads it from source, not a copied literal.

**Acceptance**

`npm run verify` from `app/` passes; the rules version, fingerprint, study and game data agree; D73's Status line and the plan index are current.

**Execution and verification**

Already in the 160.1 commit: rules version `killer-bee-queen-nest-paladin-v22` in `encounter.json`, the matching `rules-fingerprint.json`, and the study's phase-4 values. In this step: the study exporter (`studyExport.ts`) keeps a track with no volley mark as its attack with its cadence when the track carries the new optional `exportsCadence: true` (`study.ts` type and validator); volley marks still win. The three phase-4 glaive tracks in the committed study carry the flag, so the study exports to the shipped Queen file unchanged. `study-game-parity.test.ts` and `study-game-shot-parity.test.ts` also compare the cadence tracks (attack data, volley rhythm from the telegraph, first-wave bearings and speed). The D73 Status line and `docs/mechanics.md` are updated, and the plan index is `complete`. 

Checks: `npx vitest run src/research/` 847 passed (the committed-study test and 2 of 3 new cadence-export tests failed first); `npx vitest run src/game/config` 1105 passed; `npx tsc -b` clean. `npm run verify` passed.

Acceptance: rules version, fingerprint, study and game data agree (committed-study export test, fingerprint test pass); D73 Status and the plan index are current; `npm run verify` passed (lint, typecheck, test, build), so the step, phase and plan are `complete`.

Owner change: D-55-6 was changed by the owner from 8 to 6 degrees between glaives. The three glaive rings use `armPattern` spread, 5 shots, `arcDegrees` 24 (was 32) in the game data and the study; rules version stays v22 (v21 is still the version on main), fingerprint refreshed.

Owner-approved exceptions to the 160.1 acceptance line "no schema, validator or simulation file changed" (the criterion text is unchanged): the owner approved on the issue (1) the validator value `tuningSource: "footage-measured"`, (2) the study field `exportsCadence` with the exporter change, and (3) fans of 6 degrees per gap (`arcDegrees` 24) and waves turning counter-clockwise (-22.5 per wave), which change the originals of D-55-6 and D-55-5.
