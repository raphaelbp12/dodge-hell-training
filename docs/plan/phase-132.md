# Phase 132: Mutation Cache And Test Coverage For The Simulation Modules

> Step prompts for phase 132 of [plan v43](../plan-v43.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 132.` for it.

The findings below come from the CI log of pull request 87 and are quoted by file and line. The lines may have moved: before each step, re-read the line and confirm it is the expression named. Every step follows DC-V43-4 for equivalent mutants and DC-V43-6 for a test that fails on current code.

### Step 132.1 - Cache The Incremental File In The Pull-Request Check

Status: pending. Dependencies: none.

**Implementation prompt**

In `.github/workflows/mutation-diff.yml` (DC-V43-5), copy the pattern of the cache steps in `.github/workflows/mutation.yml`: before "Run mutation tests on changed files", add an `actions/cache/restore` step for `app/reports/mutation/stryker-incremental.json`, with key `mutation-diff-incremental-${{ github.head_ref }}-${{ github.run_id }}` and `restore-keys` `mutation-diff-incremental-${{ github.head_ref }}-`; after the run, add an `actions/cache/save` step with the same key and the condition `always() && hashFiles('app/reports/mutation/stryker-incremental.json') != ''`, so the file a cut-off run wrote is kept. Use the same pinned action versions as `mutation.yml`. Both steps carry the same `if` on `steps.changes.outputs.app == 'true'` as their neighbours. Change no budget, limit or trigger. Add one sentence to "Pull-request run" in `docs/quality-gates.md`: a run cut off at its budget saves its progress, and a re-run of the same pull request continues from it.

**Focused checks:** parse the workflow as YAML (for example `node -e` with the repository's YAML dependency, or `actionlint` if installed) and confirm both steps, the keys and the conditions. A workflow cannot be unit-tested; the evidence is the next pull-request run.

**Acceptance:** the workflow is valid; the two steps exist with the keys above; `docs/quality-gates.md` has the sentence; no other line of the workflow changes. On the phase's own pull request, record whether a second run restored the file (log line `Cache restored`) and whether Stryker reported an incremental file found.

### Step 132.2 - Cover The Two Blocking Lines In `attacks.ts`

Status: pending. Dependencies: none.

**Implementation prompt**

Lines `attacks.ts:115` (BlockStatement) and `:116` (ArithmeticOperator) are the branch of `fireVariableCadence` taken when the volley just fired is not the last of its burst: `if (shotIndex < shotsPerBurst - 1) { clock.nextShotSeconds = dueSeconds + shotIntervalSeconds; return; }` (DC-V43-1). No test reaches it, so no test uses a variable cadence (a cooldown list or a ramp) with more than one shot per burst. Add a unit test to the existing attack tests with an attack whose cadence has `cooldownChoicesSeconds` or `cooldownRamp` and `shotsPerBurst` of at least 2. Assert, over the first burst: after the first shot the clock's `nextShotSeconds` equals the first due time plus `shotIntervalSeconds` and no cooldown draw was consumed; the second shot fires exactly at that time and not before; only after the last shot of the burst does the cooldown apply.

**Focused checks:** failing-first (before the test, `npm run test:mutation:diff -- src/game/simulation/attacks.ts` lists the two lines as not covered; after it they are covered and the `+` to `-` mutant on line 116 is killed). Use the project's existing helpers for building a state and stepping the simulation; do not add a framework.

**Acceptance:** the two lines are covered and the mutant on line 116 is killed; `npx tsc -b` passes; the focused test file passes.

### Step 132.3 - Kill The Other `attacks.ts` Survivors

Status: pending. Dependencies: 132.2.

**Implementation prompt**

Cover these undetected mutants, one test or one extra assertion each where behaviour differs, and follow DC-V43-4 where it does not. Lines as of the log:

- `:43` in `fireDueMarkedVolleys`: the `attack?.marks !== undefined && clock.marks && clock.marks.entrySeconds < state.elapsedSeconds` condition. A test with one attack that has marks and one that has not, and a clock entered at exactly `elapsedSeconds`, must show: the unmarked attack does not fire here, the clock entered at this very time is left alone (the `<=` mutant), and a clock with no marks is skipped.
- `:71`: the `ConditionalExpression` set to `true`; read the condition and write the case where it is false.
- `:88`, `:89`: the `max(state.elapsedSeconds, nextShotSeconds)` tolerance and the `elapsedSeconds + tolerance < nextShotSeconds` comparison of the fixed cadence. The tolerance is `Number.EPSILON * 16` of the larger time: test a shot due exactly at `elapsedSeconds`, and one due an epsilon later. If the `min` mutant of `:88` cannot change the outcome at any reachable time, record why and apply DC-V43-4.
- `:107` to `:114`, `:129`: the arithmetic of `fireVariableCadence` (`epochSeconds + initialDelaySeconds`, the tolerance, `volleysFired - volleysAtEpoch`, the group and shot index, `dueSeconds + cooldown - shorten`). Use a clock with a non-zero `epochSeconds`, a non-zero `initialDelaySeconds` and `volleysAtEpoch` greater than 0, so each `+` to `-` and `-` to `+` mutant changes a fired time or index.
- `:187`: `drawCount` comparison; read it and cover the zero-draw case and the one-draw case.

**Focused checks:** each listed mutant is killed or carries a reasoned disable comment.

**Acceptance:** `npm run test:mutation:diff -- src/game/simulation/attacks.ts` lists none of the log's `attacks.ts` lines as undetected; `npx tsc -b` passes.

### Step 132.4 - Kill The `combat.ts` And `movement.ts` Survivors

Status: pending. Dependencies: none.

**Implementation prompt**

`combat.ts`: `:98` (`ConditionalExpression` to `false`), `:113` and `:114` (the block and the call in it removed), `:153` (`aimRadians === null && aimRadians === undefined`, and three `false` conditionals), `:187` (`archetype.health?.respawnOnDeath` without the `?.`). Cases: an aim of `null`, of `undefined` and of a number; an archetype with no `health` object (the `?.` mutant must throw or differ); one that respawns on death and one that does not; the call and block on `:113` to `:114` must have an observable effect, or be proven to have none (DC-V43-4).

`movement.ts`: `:109` and `:110` (`positionTiles + arenaCenterTiles` instead of `-`): use an arena whose centre is not the origin. `:127` (`alongForward > alongBackward` instead of `>=`): the tie case, forward equal to backward.

**Focused checks:** each listed mutant is killed or carries a reasoned disable comment.

**Acceptance:** `npm run test:mutation:diff -- src/game/simulation/combat.ts src/game/simulation/movement.ts` lists none of the log's lines of these two files as undetected; `npx tsc -b` passes.

### Step 132.5 - Kill The `spawning.ts` Survivors

Status: pending. Dependencies: none.

**Implementation prompt**

`spawning.ts`: `:28` (`Math.atan2(offsetY, offsetX) - Math.PI`: a spawn on each side of the arena, so the facing angle differs), `:61` and `:63` (two conditionals set to `true` and `false`: read each and write the case where it is the other value), `:81` (the tolerance `max`/`min` of `nextSpawnSeconds`, as in step 132.3) and `:84` (`elapsedSeconds + tolerance > nextSpawnSeconds`: a spawn due exactly now and one an epsilon later).

**Focused checks:** each listed mutant is killed or carries a reasoned disable comment.

**Acceptance:** `npm run test:mutation:diff -- src/game/simulation/spawning.ts` lists none of the log's lines as undetected. At the end of the phase run the `verifier` once for all four modules in batches under the 2,000-line limit, then `npm run verify` from `app/`, and record both in this file. The phase's pull request is expected to pass `Mutation Of Changed Files`, with its two cache steps visible in the log.
