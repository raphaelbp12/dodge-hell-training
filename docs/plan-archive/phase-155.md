# Phase 155: Apply Phase-3 Findings To The Queen

> Step prompts and execution records for phase 155 of [plan V53](../plan-v53.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 155.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-155.md` and replace the plan's step lines with one-sentence outcomes.

### Step 155.1 - Phase-3 Bomb Timing

Status: complete. Dependencies: none.

**Implementation prompt**

Add `white-bomb-v3` to `projectiles.json`, copying `white-bomb-v1` (`damageHp` 100, dazed 2 s, appearance `white-bomb`, `lifetime-only`, `once-per-shard`, `detonationRadiusTiles` 2) with `travelSeconds: 1.6` and `rangeTiles: 4.5` (D-53-2). Point only `white-bomb-compass-ring` in `phase-3-pond-barrage` at it. Do not edit `white-bomb-v1` or `white-bomb-v2` (D-53-3). Give the projectile a `source` string that names plan V53, D73 and the one frame-checked throw, so the evidence is visible in the data. Add the new id to the appearance-mapping test in `data.test.ts` and update any existing test that reads the compass ring's projectile. Update the study's matching track so the study-game parity test stays equal.

**Focused checks:** a failing-first test that the compass ring uses `white-bomb-v3` with 1.6 s and 4.5 tiles; that `white-bomb-targeted`, `white-bomb-ring` and `target-white-bomb` still use `white-bomb-v1` with 0.6 s and 1.8 tiles; and that `white-bomb-v2` is unchanged.

**Acceptance:** the focused tests and the study-game parity tests pass; no phase 1 or 2 bomb value changed.

**Execution and verification**

- Changed: `white-bomb-v3` added to `projectiles.json` (source names plan V53, D73 and the one frame-checked throw); `white-bomb-compass-ring` points at it in the Queen file and the study; `white-bomb-v3` added to the appearance map in `data.test.ts`, its projectile count raised to 45, and the phase-3 test in `config.test.ts` now finds the compass ring by `white-bomb-v3`. New `phase-3-findings.test.ts` was seen failing first.
- Checks: `npx vitest run src/game/config src/research src/game/simulation` and `npx tsc -b` pass.
- Acceptance: focused tests and both study-game parity tests pass; `white-bomb-v1` and `white-bomb-v2` are asserted unchanged.


### Step 155.2 - Bee Burst, Red Spiral And Yellow Ring

Status: complete. Dependencies: none.

**Implementation prompt**

In `killer-bee-queen.json`, phase 3:

- `bee-shot-burst-occasional` becomes a ring of 4 arms whose inner pattern is a spread of 3 shots over a 16 degree arc (D-53-4), authored as plan V15's ring-of-spreads. Keep rotation 0 and the 3.04 s cooldown and the five marked burst times (D-53-5). First confirm in a test how the spread's `arcDegrees` maps to the gap between shots, so the gap is 8 degrees.
- `red-ball-spiral-cw` `clockwiseDegreesPerSecond` becomes 28 (D-53-6).
- `yellow-ball-ring-frequent` `arms` becomes 9 (D-53-8).

Leave the blue spirals unchanged (D-53-7). Update the study's matching tracks to the same values, and every test that asserts the old arm counts or the 40 deg/s value.

**Focused checks:** failing-first tests for the 12 shots per burst with 8 degree gaps inside an arm and arms 90 degrees apart, 28 deg/s, 9 arms, and that the blue spirals stay at 37.5 deg/s.

**Acceptance:** the focused tests and the study-game and study-game-shot parity tests pass; no other phase's attack changed.

**Execution and verification**

- Changed: bee burst is a ring of 4 arms of a 3-shot, 16 degree spread (`armPattern`), red spiral 28 deg/s, yellow ring 9 arms, in the Queen file and the study; `config.test.ts` and `arm-pattern.test.ts` updated to the new values. The new tests were seen failing first, including the 12 shots, 8 degree gaps inside an arm and 74 degree gaps between arms (arms 90 degrees apart); blue spirals asserted at 37.5 deg/s.
- Checks: same as step 155.1, passing.
- Acceptance: focused and parity tests pass; no other attack changed.


### Step 155.3 - Rules Version, Fingerprint And Register

Status: complete. Dependencies: 155.1, 155.2.

**Implementation prompt**

Change the Queen's `rulesVersion` to `killer-bee-queen-nest-paladin-v21` in `encounter.json` and `rules-fingerprint.json`, and update the fingerprint's hash as the fingerprint test directs (D-53-10). Record the version change and the comparison break in `docs/mechanics.md` beside the v20 entry. In `docs/deferred-work.md`, mark D73 as applied by plan V53 for the four phase-3 findings (and note what remains: other phases, the 5% speed gap) and mark D25's shape question as applied; do not delete either entry. Update the plan index row in `implementation-plan.md` for V53.

**Focused checks:** the fingerprint test names which of data, hash and version is missing; it must pass.

**Acceptance:** `npm run verify` from `app/` passes; the verifier reports that no mutation-glob module changed; the plan index and register are consistent with the data.

**Execution and verification**

- Changed: `rulesVersion` is `killer-bee-queen-nest-paladin-v21` in `encounter.json` and `rules-fingerprint.json` (hash updated as the test directed); the version and hash pins in `config.test.ts`, `miasma-data.test.ts` and `celestial-encounter.test.ts` follow. `docs/mechanics.md` records v21 and the comparison break beside v20; D73 and D25 carry a status note in `docs/deferred-work.md` and stay; the V53 row in `implementation-plan.md` is `complete`.
- Checks: the fingerprint test passes; `npm run verify` from `app/` (lint, typecheck, test, build) exits 0. The diff changes no module in the Stryker `MUTATE_GLOBS` (only JSON data, tests and docs), so no mutation diff is expected.
- Acceptance: met. Version `killer-bee-queen-nest-paladin-v21`, fingerprint, study, plan index and register match the data.
