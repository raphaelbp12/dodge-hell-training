# Phase 160: Apply Phase-4 Findings To The Queen

> Step prompts and execution records for phase 160 of [plan V55](../plan-v55.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 160.` and read that section.

### Step 160.1 - Phase-4 Rings, Cadence And Circle

Status: complete. Dependencies: none.

**Implementation prompt**

In `app/src/game/data/enemies/killer-bee-queen.json`, edit only `phase-4-glaive-circle`, tracing to D-55-2 to D-55-7:

- Replace the `marks` of `yellow-glaive-spread-ring`, `red-glaive-spread-ring` and `blue-glaive-spread-ring` with one shared `cadence` of 1.45 s whose first volley is 3.067 s into the phase.
- Give each ring's pattern an `armPattern` of kind `spread`: 5 shots, 32 degrees wide (8 degrees apart). Keep 4 arms and `emitterRadiusTiles: 0`.
- Set `perBurstAdvanceDegrees` to 22.5 for all three, and `initialPhaseDegrees` to 0 (blue), -22.5 (red) and 45 (yellow). Keep `clockwiseDegreesPerSecond: 0`.
- Change the phase `movement` to `orbit`, radius 0.58 tile, 121 degrees per second, counter-clockwise; keep the approach speed unless it breaks the orbit.
- Set `tuningSource` to footage-measured and cite recordings `TFclwuPtC94` and `m5gZVbJv8R8`. Rewrite the phase comment to say the 7/11/13 advances and six marks are superseded.
- Do not touch the `hive-spiral` entry or any other phase.

**Focused checks**

Failing-first tests on the real validated encounter: wave times 3.067 s then every 1.45 s over at least two minutes (no wave count); 20 glaives per colour per wave in 4 fans of 5, 8 degrees apart; bearings advance 22.5 degrees per wave with red and yellow offsets; speeds 2.5, 4 and 6; the Queen's distance from the arena centre is 0.58 tile and she completes a lap in about 3 s counter-clockwise; phases other than 4 are unchanged. Replace the old assertions of mutually-prime advances and six marks.

**Acceptance**

Phase 4 fires the recorded waves for as long as it lasts; every changed value carries the footage-measured source with both recording ids; the cadence first-fire and orbit-centre checks of the plan's Architecture section are confirmed in code; no schema, validator or simulation file changed.

**Execution and verification**

Changed `killer-bee-queen.json` (phase 4 movement, three rings on a 1.45 s cadence with `armPattern`, +22.5 advance, offsets, comment), added `app/src/game/config/phase-4-findings.test.ts`, replaced the old non-realigning-rings test and orbit assertions in `config.test.ts`, and extended `arm-pattern.test.ts`. The new tests failed first (4 of 7), then passed. `npx tsc -b` is clean. Cadence first volley at 3.067 s and orbit centring on the arena centre at radius 0.58 are confirmed by the simulation test. Choice: `tuningSource` is `video-observation`, because no `footage-measured` value exists and adding one would change the validator; the recordings `TFclwuPtC94` and `m5gZVbJv8R8` are cited in the phase comment.

### Step 160.2 - Rules Version, Fingerprint, Study And Register

Status: pending. Dependencies: 160.1.

**Implementation prompt**

Bump the rules version to `killer-bee-queen-nest-paladin-v22` in `app/src/game/data/encounter.json` and update `app/src/game/config/rules-fingerprint.json` in the same change (D-55-8). Make `docs/killer-bee-queen-study-TFclwuPtC94.json` carry the same phase-4 values so the study-game parity tests pass. Update the D73 Status line (phase 4 applied by plan V55) and the mechanics notes that describe phase 4, and mark phase 160 complete in the plan and index.

**Focused checks**

The rules-fingerprint test fails before the update and passes after; the study-game parity tests pass; any test or browser spec reading the old version reads it from source, not a copied literal.

**Acceptance**

`npm run verify` from `app/` passes; the rules version, fingerprint, study and game data agree; D73's Status line and the plan index are current.
