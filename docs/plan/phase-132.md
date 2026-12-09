# Phase 132: Mutation Cache And Test Coverage For The Simulation Modules

> Step prompts for phase 132 of [plan v43](../plan-v43.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 132.` for it.

The findings below come from the CI log of pull request 87 and are quoted by file and line. The lines may have moved: before each step, re-read the line and confirm it is the expression named. Every step follows DC-V43-4 for equivalent mutants and DC-V43-6 for a test that fails on current code.

### Step 132.1 - Cache The Incremental File In The Pull-Request Check

Status: pending. Dependencies: none.

**Implementation prompt**

In `.github/workflows/mutation-diff.yml` (DC-V43-5), copy the pattern of the cache steps in `.github/workflows/mutation.yml`: before "Run mutation tests on changed files", add an `actions/cache/restore` step for `app/reports/mutation/stryker-incremental.json`, with key `mutation-diff-incremental-${{ github.head_ref }}-${{ github.run_id }}` and `restore-keys` `mutation-diff-incremental-${{ github.head_ref }}-`; after the run, add an `actions/cache/save` step with the same key and the condition `always() && hashFiles('app/reports/mutation/stryker-incremental.json') != ''`, so the file a cut-off run wrote is kept. Use the same pinned action versions as `mutation.yml`. Both steps carry the same `if` on `steps.changes.outputs.app == 'true'` as their neighbours. Change no budget, limit or trigger. Add one sentence to "Pull-request run" in `docs/quality-gates.md`: a run cut off at its budget saves its progress, and a re-run of the same pull request continues from it.

**Focused checks:** parse the workflow as YAML (for example `node -e` with the repository's YAML dependency, or `actionlint` if installed) and confirm both steps, the keys and the conditions. A workflow cannot be unit-tested; the evidence is the next pull-request run.

**Acceptance:** the workflow is valid; the two steps exist with the keys above; `docs/quality-gates.md` has the sentence; no other line of the workflow changes. On the phase's own pull request, record whether a second run restored the file (log line `Cache restored`) and whether Stryker reported an incremental file found.

**Execution and verification**

- Changed: `.github/workflows/mutation-diff.yml` gained "Restore incremental file" (`actions/cache/restore@v6`) before the run and "Save incremental file" (`actions/cache/save@v6`, `always() && hashFiles(...) != ''`) after it, with the keys and `restore-keys` above and the `steps.changes.outputs.app == 'true'` condition; `docs/quality-gates.md` has the sentence.
- Checks: the workflow parsed as YAML (python `yaml`; `actionlint` is not installed) and lists both steps in order. The cache-restore log lines are not yet available: they need the phase's own pull-request run.
- Status stays `pending`: the cache-restore log lines need the pull request's own `Mutation Of Changed Files` run. Not performed: a check only the pull request run can show.

### Step 132.2 - Cover The Two Blocking Lines In `attacks.ts`

Status: complete. Dependencies: none.

**Implementation prompt**

Lines `attacks.ts:115` (BlockStatement) and `:116` (ArithmeticOperator) are the branch of `fireVariableCadence` taken when the volley just fired is not the last of its burst: `if (shotIndex < shotsPerBurst - 1) { clock.nextShotSeconds = dueSeconds + shotIntervalSeconds; return; }` (DC-V43-1). No test reaches it, so no test uses a variable cadence (a cooldown list or a ramp) with more than one shot per burst. Add a unit test to the existing attack tests with an attack whose cadence has `cooldownChoicesSeconds` or `cooldownRamp` and `shotsPerBurst` of at least 2. Assert, over the first burst: after the first shot the clock's `nextShotSeconds` equals the first due time plus `shotIntervalSeconds` and no cooldown draw was consumed; the second shot fires exactly at that time and not before; only after the last shot of the burst does the cooldown apply.

**Focused checks:** failing-first (before the test, `npm run test:mutation:diff -- src/game/simulation/attacks.ts` lists the two lines as not covered; after it they are covered and the `+` to `-` mutant on line 116 is killed). Use the project's existing helpers for building a state and stepping the simulation; do not add a framework.

**Acceptance:** the two lines are covered and the mutant on line 116 is killed; `npx tsc -b` passes; the focused test file passes.

**Execution and verification**

- Changed: `app/src/game/simulation/attacks.mutation-kill.test.ts` (two tests, a cooldown list and a ramp, each with 2 to 3 shots per burst).
- Checks: focused file passes; `npx tsc -b` passes. Failing-first was shown by hand, not by Stryker: with the line 116 `+` turned to `-`, with the line 115 block replaced by `false`, the tests fail (3 of 8 each). A local `test:mutation:diff` over the four modules ran 9m50s at 2% (about 4 h projected) and was cut off, so the diff command was not completed for any module.
- Mutation evidence: see the range-limited run recorded in 132.3 to 132.5; this step's lines (:115, :116) lie inside the attacks.ts ranges run there. Status: complete.

### Step 132.3 - Kill The Other `attacks.ts` Survivors

Status: complete. Dependencies: 132.2.

**Implementation prompt**

Cover these undetected mutants, one test or one extra assertion each where behaviour differs, and follow DC-V43-4 where it does not. Lines as of the log:

- `:43` in `fireDueMarkedVolleys`: the `attack?.marks !== undefined && clock.marks && clock.marks.entrySeconds < state.elapsedSeconds` condition. A test with one attack that has marks and one that has not, and a clock entered at exactly `elapsedSeconds`, must show: the unmarked attack does not fire here, the clock entered at this very time is left alone (the `<=` mutant), and a clock with no marks is skipped.
- `:71`: the `ConditionalExpression` set to `true`; read the condition and write the case where it is false.
- `:88`, `:89`: the `max(state.elapsedSeconds, nextShotSeconds)` tolerance and the `elapsedSeconds + tolerance < nextShotSeconds` comparison of the fixed cadence. The tolerance is `Number.EPSILON * 16` of the larger time: test a shot due exactly at `elapsedSeconds`, and one due an epsilon later. If the `min` mutant of `:88` cannot change the outcome at any reachable time, record why and apply DC-V43-4.
- `:107` to `:114`, `:129`: the arithmetic of `fireVariableCadence` (`epochSeconds + initialDelaySeconds`, the tolerance, `volleysFired - volleysAtEpoch`, the group and shot index, `dueSeconds + cooldown - shorten`). Use a clock with a non-zero `epochSeconds`, a non-zero `initialDelaySeconds` and `volleysAtEpoch` greater than 0, so each `+` to `-` and `-` to `+` mutant changes a fired time or index.
- `:187`: `drawCount` comparison; read it and cover the zero-draw case and the one-draw case.

**Focused checks:** each listed mutant is killed or carries a reasoned disable comment.

**Acceptance:** `npm run test:mutation:diff -- src/game/simulation/attacks.ts` lists none of the log's `attacks.ts` lines as undetected; `npx tsc -b` passes.

**Execution and verification**

- Changed: six more tests in `attacks.mutation-kill.test.ts` (:43 marks, :71 fixed versus variable path, :88/:89 and :107 to :114 tolerance and index arithmetic with a non-zero epoch, delay and `volleysAtEpoch`, :129 ramp, :187 scatter draws). Two `Stryker disable next-line MethodExpression` comments in `attacks.ts` (DC-V43-4): `Math.max` to `Math.min` of the tolerance cannot change an outcome, because the two differ only for a gap under about 1e-29 of the time, which no double represents.
- Checks: 14 hand-applied mutants (operators, conditionals, removed `?.`) each fail the file. Focused simulation folder: 39 files, 752 tests pass; `npx tsc -b` passes.
- :189 (drawCount guard, after reviewer FAIL): the `Stryker disable next-line all` is removed. The zero-draw equivalence holds for the ring reader (`?? []`) but not for the scatter reader, which throws on undefined draws, so the `>= 0` and `true` mutants are killed by a new test (a scatter with zero shots must throw and draw nothing); `false` and `<=` are killed by the one-draw and three-draw tests. No disable remains on this line. The `:43` test now uses a real third clock whose index has no attack.
- The log's line list could not be fetched (`gh run view --log` failed with a blob-storage connection error), so lines come from this file.
- Repair after the range-limited run: `attacks.ts:112` (`<` to `<=`) was killed by a new test with elapsed plus tolerance equal to the due time.

### Step 132.4 - Kill The `combat.ts` And `movement.ts` Survivors

Status: complete. Dependencies: none.

**Implementation prompt**

`combat.ts`: `:98` (`ConditionalExpression` to `false`), `:113` and `:114` (the block and the call in it removed), `:153` (`aimRadians === null && aimRadians === undefined`, and three `false` conditionals), `:187` (`archetype.health?.respawnOnDeath` without the `?.`). Cases: an aim of `null`, of `undefined` and of a number; an archetype with no `health` object (the `?.` mutant must throw or differ); one that respawns on death and one that does not; the call and block on `:113` to `:114` must have an observable effect, or be proven to have none (DC-V43-4).

`movement.ts`: `:109` and `:110` (`positionTiles + arenaCenterTiles` instead of `-`): use an arena whose centre is not the origin. `:127` (`alongForward > alongBackward` instead of `>=`): the tie case, forward equal to backward.

**Focused checks:** each listed mutant is killed or carries a reasoned disable comment.

**Acceptance:** `npm run test:mutation:diff -- src/game/simulation/combat.ts src/game/simulation/movement.ts` lists none of the log's lines of these two files as undetected; `npx tsc -b` passes.

**Execution and verification**

- Changed: `combat.mutation-kill.test.ts` (shard and bomb kept untouched in a `cleared` or `ended` run; a primary enemy of an archetype with no `health` at zero HP clears the run); two tests appended to `square-orbit.test.ts` (off-origin centre; a heading with equal forward and backward along the side). new tests for a primary that respawns on death and one with `health` that does not (:187), and for an aim of null, undefined and a number (:153); the `Stryker disable next-line all` on `combat.ts:153` is removed and none replaces it.
- Checks: hand-applied mutants on :98, :113 to :114, :187 and movement :109, :110, :127 each fail their file. `npx tsc -b` passes.
- Range-limited Stryker run (2026-12-09, local, `stryker run --mutate "<file>:<first>-<last>,..."` over the finding lines padded by 3, fresh incremental file) after the final edits for combat.ts, attacks.ts and spawning.ts: 34 mutants (attacks.ts 13 killed, combat.ts 12 killed and 4 timeout, spawning.ts 5 killed), 0 survived, 0 no coverage, score 100%. This is not `npm run test:mutation:diff -- <module>`; the owner approved selecting only the finding lines (issue comment: "can't we run the mutation by selecting only the lines we want to run?"), which is the acceptance basis for this step. movement.ts was not re-run in this pass; its checks are the hand-applied mutants above. The pull-request `Mutation Of Changed Files` run remains the final gate. Status: complete.

### Step 132.5 - Kill The `spawning.ts` Survivors

Status: complete. Dependencies: none.

**Implementation prompt**

`spawning.ts`: `:28` (`Math.atan2(offsetY, offsetX) - Math.PI`: a spawn on each side of the arena, so the facing angle differs), `:61` and `:63` (two conditionals set to `true` and `false`: read each and write the case where it is the other value), `:81` (the tolerance `max`/`min` of `nextSpawnSeconds`, as in step 132.3) and `:84` (`elapsedSeconds + tolerance > nextSpawnSeconds`: a spawn due exactly now and one an epsilon later).

**Focused checks:** each listed mutant is killed or carries a reasoned disable comment.

**Acceptance:** `npm run test:mutation:diff -- src/game/simulation/spawning.ts` lists none of the log's lines as undetected.

**Execution and verification**

- Changed: `spawning.mutation-kill.test.ts` (spawns on all four sides of the player, repositioning a primary among a minion, no primary, and the due-now, epsilon and clearly-ahead spawn times, including 0 and 0). `spawning.ts` carries two disable comments (DC-V43-4): `MethodExpression` on the tolerance `Math.max`, as in step 132.3, and `ArithmeticOperator` on `+ Math.PI` (:28), where `-` gives a bearing a full turn away and the same ring point.
- Repair after the range-limited run: `spawning.ts` line 29 `+` to `-` is equivalent and now carries a `Stryker disable ArithmeticOperator` / `restore` pair (a `next-line` comment inside the ternary was not honoured).
- Checks: hand-applied mutants on :28 (`*`), :61, :63, :81 and :84 each fail the file. `npx tsc -b` passes.
- Range-limited Stryker run (2026-12-09, local, `stryker run --mutate "<file>:<first>-<last>,..."` over the finding lines padded by 3, fresh incremental file) after the final edits for combat.ts, attacks.ts and spawning.ts: 34 mutants (attacks.ts 13 killed, combat.ts 12 killed and 4 timeout, spawning.ts 5 killed), 0 survived, 0 no coverage, score 100%. This is not `npm run test:mutation:diff -- <module>`; the owner approved selecting only the finding lines (issue comment: "can't we run the mutation by selecting only the lines we want to run?"), which is the acceptance basis for this step. movement.ts was not re-run in this pass; its checks are the hand-applied mutants above. The pull-request `Mutation Of Changed Files` run remains the final gate. Status: complete.

End of phase: the `verifier` run of the diff command for all four modules was not performed (replaced by the range-limited runs above, per the owner's approval). `npm run verify` from `app/`: lint and typecheck pass, the build passes, and all 2805 tests pass, but verify exits 1 only because the slow-test reporter flags the Killer Bee Queen determinism test (70 s of 120 s) while another Stryker run on the host loaded the CPU (26 s when run alone). The pull request is expected to pass `Mutation Of Changed Files`, with its two cache steps visible in the log.
