# Phase 161: Apply Phase-1 Corrections To The Queen

> Step prompts and execution records for phase 161 of [plan V56](../plan-v56.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 161.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-161.md` and replace the plan's step lines with one-sentence outcomes.

Outcome: the Queen's phase 1 now uses a player-aimed ring, 1.6 s blue bombs with 4 arms, the `white-bomb-v3` targeted bomb, corrected stinger shapes and no duplicate marks, under rules version `killer-bee-queen-nest-paladin-v23`.

### Step 161.1 - Ring Aimed At The Player

Status: complete. Dependencies: none.

**Implementation prompt**

Let a `ring` pattern be authored with `aim: "player"` (DC-V56-7). In `app/src/game/config/encounter/types.ts` widen `RingPattern.aim` to `"front" | "player"`. In `app/src/game/config/validate/pattern.ts` accept `"player"` on a ring (today it rejects any ring aim other than `"front"`) and reject `offsetDegrees` with it; update the cross-checks in `validate-attack.ts` and `validate.ts` that read a ring's `aim`. In `app/src/game/simulation/patterns.ts`, `resolveBearings` starts a player-aimed ring from the bearing from the enemy to `context.playerPositionTiles`, computed as `resolveAimBearingRadians` computes it for a player-aimed spread (including its fallback when the two positions coincide), in the place where a front-aimed ring uses the heading plus offset. Arms, `armPattern`, `perBurstAdvanceDegrees` and arm spread then apply as they do to a front-aimed ring. On the research side, make `studyMigrate.ts`, `tagging.ts` and `monsterDraft.ts` accept and carry the value wherever they read a ring's `aim`; add no editor control (DC-V56-13). No data changes in this step.

**Focused checks:** failing-first tests that a 3-arm player-aimed ring with a 2-shot, 11-degree arm spread resolves 6 bearings: a pair centred on the bearing to the player and pairs at +120 and -120 degrees; that the bearing follows the player's position; that the validator accepts `aim: "player"` on a ring and rejects it with `offsetDegrees`; and that a study track with such a ring loads and previews with the same bearings as the game.

**Acceptance:** the focused tests pass; existing front-aimed and plain ring tests pass unchanged; no game data changed.

**Execution and verification**

Added `aim: "player"` to `RingPattern` (types, validator, `validate-attack.ts`) and made `resolveBearings` start such a ring from the bearing to the player through `resolveAimBearingRadians`. No research-side code needed a change: `draftPreview.ts` calls `resolveBearings` and `withTagGeometry` keeps the ring's `aim`. New tests `simulation/pattern-player-ring.test.ts` (seen failing first) and a `draftPreview.test.ts` case (passed on first run, written after the simulation change). Ran the focused files, `npx tsc -b` and `npm run lint`: pass. Acceptance: focused tests pass; existing tests pass except `front-aim.test.ts`, whose case 'a player aim on a ring is rejected' contradicted DC-V56-7 and now rejects an owner aim; no game data changed in this step.


### Step 161.2 - Phase-1 Bombs

Status: complete. Dependencies: none.

**Implementation prompt**

In `app/src/game/data/projectiles.json` set `blue-bomb`'s `travelSeconds` to 1.6 and update its `source` to cite plan V56 DC-V56-4 and the user's timings in D73 (1.63, 1.60 s in `m5gZVbJv8R8`); keep `rangeTiles` 1.8 and every other field. In `app/src/game/data/enemies/killer-bee-queen.json`, phase `phase-1-honey-pond`: set `blue-bomb-ring`'s `arms` to 4 (DC-V56-5), leaving its start angle and rotation at 0 and its `tuningSource` as is; switch `white-bomb-targeted`'s projectile to `white-bomb-v3` (DC-V56-6). Do not touch `white-bomb-v1`. Make the same changes in `docs/killer-bee-queen-study-TFclwuPtC94.json`'s phase-1 tracks. Phase 2's `blue-bomb-ring` changes only through the shared projectile (DC-V56-4); edit no phase-2 attack.

**Focused checks:** failing-first tests that `blue-bomb` takes 1.6 s and 1.8 tiles; that phase 1's blue ring has 4 arms; that phase 1's targeted white bomb uses `white-bomb-v3`; and that phase 2's white bombs still use `white-bomb-v1` with 0.6 s.

**Acceptance:** the focused tests and the study-game parity tests pass; no phase other than phases 1 and 2 changed, and phase 2 only through `blue-bomb`.

**Execution and verification**

`blue-bomb` takes 1.6 s (source cites DC-V56-4 and D73); phase 1's `blue-bomb-ring` has 4 arms; `white-bomb-targeted` uses `white-bomb-v3`; the same in the study's phase-1 tracks. Tests in `config/phase-1-corrections.test.ts` seen failing first. Updated `config.test.ts` and `phase-3-findings.test.ts` (phase 1 now uses `white-bomb-v3`). Focused tests and `study-game-parity` / `study-game-shot-parity` pass. Phase 2 changed only through `blue-bomb`.


### Step 161.3 - Phase-1 Stingers And Duplicate Marks

Status: complete. Dependencies: 161.1.

**Implementation prompt**

In phase `phase-1-honey-pond`, author `red-stinger-spread` and `yellow-stinger-spread` as in plan V56's Target Data Shapes: a 3-arm ring with `aim: "player"`, each arm a 2-shot spread with an 11-degree arc, `tuningSource` `video-observation` (DC-V56-8). Keep their projectiles and marks except as below. Set `blue-stinger-spread`'s `arcDegrees` to 18 (DC-V56-9). Remove one of the two `red-stinger-spread` bursts at +8.1 s and one of the two `blue-stinger-spread` bursts at +0.033 s (DC-V56-10). Add no burst near +2.067 s (DC-V56-11). Make the same changes in the study's phase-1 tracks (the duplicate marks are at 309.233 s and 301.167 s there).

**Focused checks:** failing-first tests that one red and one yellow stinger volley each fire 6 bullets in 3 pairs 120 degrees apart, with a pair centred on the player and 11 degrees inside a pair; that one blue stinger volley fires 3 bullets 9 degrees apart centred on the player; and that the red and blue stinger mark lists have no repeated time.

**Acceptance:** the focused tests and the study-game and study-game-shot parity tests pass; no stinger speed or other phase changed.

**Execution and verification**

Red and yellow stingers are 3-arm player-aimed rings with 2-shot 11-degree arms (`video-observation`); blue stinger `arcDegrees` 18; the duplicate red (+8.1 s) and blue (+0.033 s) marks removed, in game data and study. Tests in `phase-1-corrections.test.ts` seen failing first. Updated `arm-pattern.test.ts` and the phase-1 hash in `phase-4-findings.test.ts`. Parity tests pass; no speed or other phase changed.


### Step 161.4 - Rules Version, Fingerprint And Register

Status: complete. Dependencies: 161.2, 161.3.

**Implementation prompt**

Change the Queen's `rulesVersion` in `app/src/game/data/encounter.json` and `app/src/game/config/rules-fingerprint.json` to the next unused version: `killer-bee-queen-nest-paladin-v23` if plan V55 (phase 4, which claims v22) is already implemented, otherwise v22 (DC-V56-12). Update the fingerprint's hash as the fingerprint test directs, and update any test or playlist reference that the tests show reads the version. Record the version change and the comparison break in `docs/mechanics.md` beside the previous Queen version entry. In `docs/deferred-work.md`, update D73's **Status** to say plan V56 applied the phase-1 corrections (blue bomb timing and 4 arms, targeted white bomb timing, stinger shapes, duplicate marks), and that the volley near 303.2 s, the blue ring's range and angle, the phase-1 re-tag and the 5% speed gap remain; do not delete the entry. Update the V56 row in `implementation-plan.md`.

**Focused checks:** the fingerprint test names which of data, hash and version is missing; it must pass.

**Acceptance:** `npm run verify` from `app/` passes; the `verifier` reports `npm run test:mutation:diff` for the changed pattern and validator modules; the plan index and register are consistent with the data.

**Execution and verification**

Version `killer-bee-queen-nest-paladin-v23` (plan V55's v22 was already in place) in `encounter.json` and `rules-fingerprint.json`, with the new hash; `docs/mechanics.md`, `docs/deferred-work.md` D73 status and the `implementation-plan.md` V56 row updated. The fingerprint test passes.

Verify run update: `npm run verify` failed in `test`. Updated to the plan's recorded behaviour with new values: `celestial-encounter.test.ts` Queen golden hash (now 71c94635...), `patience-encounter.test.ts` Queen shard count 151 to 117 (seed 7 unchanged), and `pattern-front-discrete.test.ts` (player-aimed ring now accepted per DC-V56-7; owner aim and player aim with `offsetDegrees` still rejected). Then `bombs.test.ts` targeted white bomb tests (2) now look for `white-bomb-v3` and run for the bomb's own travel time (1.6 s) read from the bomb. `bomb-split-characterization.test.ts` (3 snapshots) now freezes the blue bomb at its pre-V56 0.6 s travel in the test config, as it already does for the Queen and spawn; recorded values untouched. Both files, `tsc -b` and lint pass.

Final verification: `npm run verify` passed (lint, typecheck, test, build). `npm run test:mutation:diff` exit 0, score 88.5% (231/261), every changed line covered; `patterns.ts`, `validate/pattern.ts`, `validate-attack.ts` and `bombs.ts` at 100%, survivors only on unchanged lines of `src/research/draftPreview.ts`. Full non-soak e2e suite: 80 passed; `tests/tagger.spec.ts` "the attack editor edits a track whose attack id repeats in another phase" failed until it read phase 1's `blue-bomb-ring` arm count (4, DC-V56-5) from the study file instead of a hard-coded 8; it now passes, and phase 2's ring (8 arms) is checked to differ.
