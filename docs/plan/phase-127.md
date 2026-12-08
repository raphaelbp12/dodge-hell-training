# Phase 127: Split The Data Validators

> Step prompts for phase 127 of [plan v41](../plan-v41.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 127.` for it.

`app/src/game/config/data.ts` holds every JSON validator of the game in 2,369 lines. This phase moves them into eleven modules under `app/src/game/config/validate/` and moves their tests beside them. `data.ts` keeps the JSON imports, the load-time validation and the re-exports. It is a pure move (DC-V41-5): no validator, message, type or authored value changes, and `rules-fingerprint.json` stays as it is. Start only when no other feature branch is open (DC-V41-16).

### Step 127.1 - Move The Validators

Status: pending. Dependencies: phase 126.

**Implementation prompt**

Before the move, save the two baselines the checks need: the Vitest JSON report of `npx vitest run --project node --project dom --reporter=json`, and the mutant multiset of `src/game/config/data.ts` from `app/scripts/split/mutant-multiset.mjs`.

Run `app/scripts/split/split-module.mjs` on `src/game/config/data.ts` with the `data` manifest from phase 126. The rehearsed partition is: `validate/primitives.ts` (`reject`, `isRecord`, `finiteNumber`, `readPoint`, `positiveNumber` to `record`), `validate/outline.ts` (the outline limits, `outlineSpan`, `validateOutline`, `validateShapes`, `AUTHORED_SHAPES`, `loadOutline`), `validate/arena.ts`, `validate/body.ts`, `validate/appearance.ts`, `validate/projectile.ts`, `validate/pattern.ts` (the pattern types and their validators), `validate/attack.ts` (cadence, marks and `validateAttack`), `validate/movement.ts`, `validate/monster.ts` (progression, health, sub-phases, spawns, phases, archetypes) and `validate/encounter-data.ts` (spawn rules, the weapon, the encounter entries). `AUTHORED_ARENAS` and the statements from `AUTHORED_ENCOUNTER_DATA` to the end of the module stay in `data.ts`. `AUTHORED_SHAPES` and `loadOutline` must move to `outline.ts`: `validateBody` calls `loadOutline`, and leaving it in `data.ts` forms a cycle. Commit the tool's output alone as the first commit.

Then, in follow-up commits: point the `WEAPON_HIT_ZONE_WIDTH_TILES` import of `src/game/simulation/simulation.ts` at `../config/validate/encounter-data`, and forbid `../config/data` to non-test modules under `src/game/simulation/` (DC-V41-6). That scope already carries restricted-import options for the layer boundaries in `app/.oxlintrc.json`: extend those options, because a second entry for the same rule would replace them. Remove the `max-lines` override of `data.ts`.

**Focused checks:** a failing-first test in `app/lint/boundaries.test.ts` that a scratch module at `src/game/simulation/x.ts` importing `../config/data` is rejected and a test file doing the same passes. The five checks of DC-V41-5 against the saved baselines, with the tool and check scripts of step 126.5.

**Acceptance:** checks (2) to (5) pass; `import/no-cycle` reports nothing under `src/game/config/`; every module under `validate/` is under 600 lines; the re-export module exports exactly the names `data.ts` exported before. For check (1), the only test whose status differs is the test-presence repository check, which step 127.2 resolves. `npm run bench` against `main` passes the gate; record the table.

### Step 127.2 - Move The Tests Beside Their Module

Status: pending. Dependencies: 127.1.

**Implementation prompt**

Run `app/scripts/split/test-map.mjs` on `data.test.ts` and `data.mutation-kill.test.ts`. Move every unit that exercises exactly one `validate/` module into `validate/<module>.test.ts`, with its enclosing `describe` titles kept so its full name does not change (DC-V41-7). The rehearsal counted 110 such units of 122: `monster` 27, `projectile` 23, `attack` 17, `appearance` 17, `encounter-data` 10, `arena` 6, `outline` 5, `movement` 3 and `body` 2. The other 12 stay where they are: 8 exercise only the loading in `data.ts`, and 4 exercise two or more modules. Move no unit of any other test file.

A unit's body does not change. Its relative paths do: an `import.meta.glob("../data/enemies/*.json")` or a `vi.doMock("../data/...")` string gains one `../`. Fixtures and helpers that several new test files share go to `validate/test-support.ts`, which `MUTATE_GLOBS` already excludes by name; add it to `app/lint/test-presence-allowlist.json` as test support.

Add allowlist entries for the modules no unit exercises alone, each naming the tests that reach it: `validate/primitives.ts` (through every validator test) and `validate/pattern.ts` (through `validateAttack` in `validate/attack.test.ts` and `arm-pattern.test.ts`). Lower or remove the `max-lines` override of `data.test.ts`.

**Focused checks:** check (1) of DC-V41-5 against the baseline of step 127.1: the same full names and statuses, with no difference left. Each new test file fails when its module's validator is made to accept bad input (try one validator, then restore it).

**Acceptance:** `npm run verify` passes, the test-presence check included; `npx tsc -b` passes; the mutant multiset still equals the baseline; the outputs of the five checks and the final file sizes are recorded in this file.
