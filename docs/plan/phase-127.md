# Phase 127: Split The Data Validators

> Step prompts for phase 127 of [plan v41](../plan-v41.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 127.` for it.

`app/src/game/config/data.ts` holds every JSON validator of the game in 2,369 lines. This phase moves them into eleven modules under `app/src/game/config/validate/` and moves their tests beside them. `data.ts` keeps the JSON imports, the load-time validation and the re-exports. It is a pure move (DC-V41-5): no validator, message, type or authored value changes, and `rules-fingerprint.json` stays as it is. Start only when no other feature branch is open (DC-V41-16).

### Step 127.1 - Move The Validators

Status: complete. Dependencies: phase 126.

**Implementation prompt**

Before the move, save the two baselines the checks need: the Vitest JSON report of `npx vitest run --project node --project dom --reporter=json`, and the mutant multiset of `src/game/config/data.ts` from `app/scripts/split/mutant-multiset.mjs`.

Run `app/scripts/split/split-module.mjs` on `src/game/config/data.ts` with the `data` manifest from phase 126. The rehearsed partition is: `validate/primitives.ts` (`reject`, `isRecord`, `finiteNumber`, `readPoint`, `positiveNumber` to `record`), `validate/outline.ts` (the outline limits, `outlineSpan`, `validateOutline`, `validateShapes`, `AUTHORED_SHAPES`, `loadOutline`), `validate/arena.ts`, `validate/body.ts`, `validate/appearance.ts`, `validate/projectile.ts`, `validate/pattern.ts` (the pattern types and their validators), `validate/attack.ts` (cadence, marks and `validateAttack`), `validate/movement.ts`, `validate/monster.ts` (progression, health, sub-phases, spawns, phases, archetypes) and `validate/encounter-data.ts` (spawn rules, the weapon, the encounter entries). `AUTHORED_ARENAS` and the statements from `AUTHORED_ENCOUNTER_DATA` to the end of the module stay in `data.ts`. `AUTHORED_SHAPES` and `loadOutline` must move to `outline.ts`: `validateBody` calls `loadOutline`, and leaving it in `data.ts` forms a cycle. Commit the tool's output alone as the first commit.

Then, in follow-up commits: point the `WEAPON_HIT_ZONE_WIDTH_TILES` import of `src/game/simulation/simulation.ts` at `../config/validate/encounter-data`, and forbid `../config/data` to non-test modules under `src/game/simulation/` (DC-V41-6). That scope already carries restricted-import options for the layer boundaries in `app/.oxlintrc.json`: extend those options, because a second entry for the same rule would replace them. Remove the `max-lines` override of `data.ts`.

**Focused checks:** a failing-first test in `app/lint/boundaries.test.ts` that a scratch module at `src/game/simulation/x.ts` importing `../config/data` is rejected and a test file doing the same passes. The five checks of DC-V41-5 against the saved baselines, with the tool and check scripts of step 126.5.

**Acceptance:** checks (2) to (5) pass; `import/no-cycle` reports nothing under `src/game/config/`; every module under `validate/` is under 600 lines; the re-export module exports exactly the names `data.ts` exported before. For check (1), the only test whose status differs is the test-presence repository check, which step 127.2 resolves. `npm run bench` against `main` passes the gate; record the table.

**Execution and verification**

Commits: `c425fad` is the output of `split-module.mjs` alone (`data` manifest, `--write`): `data.ts` 186 lines and eleven modules under `app/src/game/config/validate/`. `a21fe47` points `simulation.ts` at `../config/validate/encounter-data`, adds the pattern `**/config/data` to the existing `no-restricted-imports` options of the core scope in `app/.oxlintrc.json` (message DC-V41-6) and removes the `data.ts` `max-lines` override. The scope also covers `config/**`, `session/**` and `models.ts`; nothing there imports `config/data`.
Failing first: the new test in `app/lint/boundaries.test.ts` (a simulation module importing `../config/data` is rejected) failed before the rule and passes; its counterpart (a simulation test file doing the same) passes. The existing test "allows core-to-core imports" imported `../config/data`; it now imports `../config/validate/arena`, because that import is now rejected by design.
Checks (baselines saved before the move: Vitest JSON report, and the mutant multiset of `data.ts`):
1. `compare-test-reports.mjs` before vs after the step: the only differences are the failing-to-passing test-presence check and the two new boundary tests (one `-`, one `+` for the presence check, two added `+`). The presence check failed here and passes after 127.2.
2. `mutant-multiset.mjs` on `data.ts` before (1,153 live, 0 ignored) vs `data.ts` and the eleven modules after (1,153 live, 0 ignored): sorted rows identical.
3. `npx tsc -b` and `npm run lint` pass.
4. `import/no-cycle` is an `error` in `npm run lint`, which passes; nothing under `src/game/config/`.
5. `compare-lines.mjs --before data.ts@before --after data.ts validate/*.ts`: `0 added, 0 removed`.
The re-export module exports the same 59 names as before (compared by name). Every module under `validate/` is under 600 lines (largest `monster.ts` 494, `pattern.ts` 436).
`npm run verify` passes. `npm run bench` against `main`, three alternating rounds, passes the gate (threshold 20%; the machine was shared, so three rme values are above 5%):

| benchmark | base ms | head ms | change |
| --- | --- | --- | --- |
| advance-shard-x1000 | 12.0855 | 12.3912 | 2.5% |
| minion-encounter | 3.4874 | 3.3154 | -4.9% |
| queen-densest-phase | 17.0235 | 16.5540 | -2.8% |
| swept-overlap-x1000 | 46.0769 | 45.0120 | -2.3% |

### Step 127.2 - Move The Tests Beside Their Module

Status: complete. Dependencies: 127.1.

**Implementation prompt**

Run `app/scripts/split/test-map.mjs` on `data.test.ts` and `data.mutation-kill.test.ts`. Move every unit that exercises exactly one `validate/` module into `validate/<module>.test.ts`, with its enclosing `describe` titles kept so its full name does not change (DC-V41-7). The rehearsal counted 110 such units of 122: `monster` 27, `projectile` 23, `attack` 17, `appearance` 17, `encounter-data` 10, `arena` 6, `outline` 5, `movement` 3 and `body` 2. The other 12 stay where they are: 8 exercise only the loading in `data.ts`, and 4 exercise two or more modules. Move no unit of any other test file.

A unit's body does not change. Its relative paths do: an `import.meta.glob("../data/enemies/*.json")` or a `vi.doMock("../data/...")` string gains one `../`. Fixtures and helpers that several new test files share go to `validate/test-support.ts`, which `MUTATE_GLOBS` already excludes by name; add it to `app/lint/test-presence-allowlist.json` as test support.

Add allowlist entries for the modules no unit exercises alone, each naming the tests that reach it: `validate/primitives.ts` (through every validator test) and `validate/pattern.ts` (through `validateAttack` in `validate/attack.test.ts` and `arm-pattern.test.ts`). Lower or remove the `max-lines` override of `data.test.ts`.

**Focused checks:** check (1) of DC-V41-5 against the baseline of step 127.1: the same full names and statuses, with no difference left. Each new test file fails when its module's validator is made to accept bad input (try one validator, then restore it).

**Acceptance:** `npm run verify` passes, the test-presence check included; `npx tsc -b` passes; the mutant multiset still equals the baseline; the outputs of the five checks and the final file sizes are recorded in this file.

**Execution and verification**

Commit `273b1d6`. `app/scripts/split/test-map.mjs` assigned the units: 110 of 122 move (`monster` 27, `projectile` 23, `attack` 17, `appearance` 17, `encounter-data` 10, `arena` 6, `outline` 5, `movement` 3, `body` 2); 12 stay in `data.test.ts` (417 lines) and `data.mutation-kill.test.ts` (20 lines). The move was done by a throwaway script outside the repository that copies each unit's source text with its enclosing `describe` heads and tails, and adds one `../` to relative string paths inside moved code (none changed in the end: the one glob stays with the unit that reads it in `data.test.ts`).
Choices: units of `data.test.ts` go to `validate/<module>.test.ts` and units of `data.mutation-kill.test.ts` to `validate/<module>.mutation-kill.test.ts`, because the two files define different helpers with the same names (`clone`); `body` has only mutation-kill units, so its file is `body.test.ts`, which the presence check accepts as a sibling. Helpers used by one new file moved with it; helpers used by several (`CATALOG_IDS`, `VALID_ATTACK`, `rejection`, `clone`, `messageOf`, `expectRejectedAt`, `Json`) are exported from `validate/test-support.ts`; a helper declared inside a `describe` is copied into each copy of that `describe` that uses it. Allowlist entries added for `validate/primitives.ts`, `validate/pattern.ts` and `validate/test-support.ts`. The `data.test.ts` `max-lines` override is removed.
Checks (against the baseline of step 127.1):
1. `compare-test-reports.mjs` before vs after: the only differences are the two new `boundaries.test.ts` tests (added by 127.1); no test lost its full name or status, and the presence check passes.
2. Mutant multiset still equal (see 127.1): `data.ts` is unchanged by this step.
3. `npx tsc -b` and `npm run lint` pass; `lint/test-presence.test.ts` passes (7 tests).
4. `import/no-cycle` clean (inside `npm run lint`).
5. Line comparison unchanged by this step (0 added, 0 removed for the sources).
Mutation check of the new tests: with `loadOutline(shape)` removed from `validateBody`, `body.test.ts` fails "rejects an undefined outline and a blank shape name at the shape"; restored.
Final sizes (lines): `data.ts` 186; `validate/`: `appearance.ts` 215, `arena.ts` 155, `attack.ts` 219, `body.ts` 19, `encounter-data.ts` 279, `monster.ts` 494, `movement.ts` 110, `outline.ts` 68, `pattern.ts` 436, `primitives.ts` 63, `projectile.ts` 299, `test-support.ts` 45; tests: `appearance.test.ts` 106 and `.mutation-kill` 226, `arena` 129 and 39, `attack` 194 and 99, `body.test.ts` 23, `encounter-data` 132 and 50, `monster` 250 and 166, `movement` 25 and 35, `outline` 48 and 46, `projectile` 213 and 157; `data.test.ts` 417, `data.mutation-kill.test.ts` 20.
`npm run verify` passes (see step 127.1 for the benchmark table).
