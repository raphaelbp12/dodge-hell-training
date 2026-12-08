# Plan V41: Splitting The Giant Source Files, With Guards

Phases 126 to 130. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phases 126 to 130 build and why. It is not authorization to implement them by itself.

Plan V40 could not finish its mutation diff: Stryker mutates every changed module whole, and four modules of 900 to 2,400 lines produced more mutants than the 24-minute budget allows. The same modules cause merge conflicts between parallel branches and cost agents extra reads. [The file-split study](file-split-study.md) proposed splitting them by feature. This plan does that for four modules and one browser spec, and adds lint rules and tests so that a file cannot grow that large again, an import cycle cannot appear, and a mutation diff run scales with the change instead of with the file.

Every split is a pure move: no behaviour, value, rule or test assertion changes. The whole plan was rehearsed in a throwaway worktree before it was written; the results are in "Rehearsal Evidence" below and decide several points that the study guessed.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- [The file-split study](file-split-study.md) (pull request 80): the observed costs. Four of its facts are wrong and are corrected here: `geometry.ts` has 902 lines, not 1,329; `encounter.ts` holds no debug configuration; the `data.ts` split needs a module for the shared primitives; the mutation gain needs no split (DC-V41-1). Where the two files disagree, this file wins.
- The rehearsal of 2026-12-08 on commit `17c9da3` (the tree that became `main` at `886f7b2`), on a Windows 11 host: a mechanical split of `data.ts`, `encounter.ts`, `simulation.ts` and `phases.ts`, a replay of plan V40's mutation diff with line ranges, three path-coupling audits and the benchmark gate. Its tools and manifests are in [`docs/plan/v41-tools/`](plan/v41-tools/).
- `app/scripts/mutation-diff.mjs`, `app/stryker.config.mjs`, `app/.oxlintrc.json`, `app/lint/test-presence.test.ts`, `app/vitest.config.ts` and `app/playwright.config.ts`: the gates this plan changes or relies on.
- This file: the decisions for phases 126 to 130. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-12-08 to questions 1 to 5, and the user's instruction of the same day to decide the remaining questions without asking ("you are free to go and decide"). Decisions made on that delegation are marked "(delegated)".

No ROTMG wiki research was done for this plan, because nothing in it touches gameplay.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V22](plan-v22.md) | (see its index) | The quality gates this plan extends: the mutation diff (A17), the test-presence check (A19) and the benchmark gate (A24) |
| [V40](plan-v40.md) | 122-125 | Square arena, the Loom encounter and its tagger support; merged to `main` as `886f7b2`. Its diff is the replay case for DC-V41-1. |

## Confirmed Design

Stated as a delta against the repository at `886f7b2`:

- Today `data.ts` (2,369 lines), `encounter.ts` (1,965), `simulation.ts` (1,349) and `phases.ts` (462) are single modules, and `app/tests/app.spec.ts` (3,593 lines, 43 test declarations) is a single browser spec. This plan splits them into 29 source modules, nine spec files and one helper module. Nothing else moves.
- The old paths `data.ts`, `encounter.ts`, `simulation.ts` and `phases.ts` keep working: each stays as a module that re-exports exactly the names it exports today. No importer outside `app/src/game/simulation/` changes (DC-V41-6).
- Today the mutation diff mutates a changed module whole and refuses more than four modules. After this plan it mutates the changed line ranges, and refuses by lines selected, not by module count (DC-V41-1, DC-V41-11).
- Today nothing limits file size or forbids an import cycle, and one cycle exists (`phases.ts` and `simulation.ts`). After this plan `max-lines` and `import/no-cycle` fail the lint gate, and the repository has no cycle (DC-V41-2 to DC-V41-4, DC-V41-9).
- `geometry.ts`, `TaggerRoute.tsx` and every other file over the cap stay as they are, each under a recorded cap (DC-V41-12).
- No gameplay value, rule, `rulesVersion` or fingerprint changes. No test assertion changes. Test files change only as DC-V41-17 lists.

## Recorded User Decisions - 2026-12-08

- **DC-V41-1. The mutation diff mutates changed line ranges.** `mutation-diff.mjs` passes `file:first-last` for each changed range instead of the whole file. A module selected only because its test changed, an untracked module and a module named on the command line stay whole. Stryker drops a mutant that starts inside a range and ends outside it (7 of 582 on plan V40's diff, six of them whole-block mutants); this limit is accepted and documented, because the gate fails only on an untested mutant on a changed line and the statements inside such a block are still mutated. (Question 1a.)
- **DC-V41-2. A line cap: 600 for source, 1,000 for tests.** Every line counts, as `wc -l` counts it. "Tests" are `*.test.ts`, `*.test.tsx`, `*.bench.ts` and everything under `app/tests/`. (Question 2a; the counting rule is delegated.)
- **DC-V41-3. The cap is the built-in oxlint rule `max-lines`.** A file over the cap when phase 126 lands gets a per-file override at its line count on that day, with a comment naming this decision. An override may be lowered or removed, never raised; a split removes or lowers the overrides of the files it touches. (Question 3a.)
- **DC-V41-4. `import/no-cycle` is an error.** It is turned on in phase 126 for all of `src/`, with one exception for `src/game/simulation/**` that phase 129 removes together with the cycle. The two other rules the import plugin enables through the existing categories, `import/no-named-as-default-member` (176 hits) and `import/no-unassigned-import` (5 hits), are switched off explicitly; adopting them is not part of this plan. (Delegated.)
- **DC-V41-5. A split is done by a tool from a manifest, and accepted on five checks.** The tool moves whole top-level statements, text unchanged, and writes the imports and re-exports. A reviewer re-runs it and compares. The checks: (1) every unit test has the same full name and status before and after; (2) the multiset of mutants Stryker's instrumenter generates is identical before and after; (3) `npx tsc -b` and `npm run lint` pass; (4) `import/no-cycle` reports nothing in the split modules; (5) the line comparison shows no added or removed line other than imports, exports and `export` keywords. (Delegated.)
- **DC-V41-6. Old paths re-export; the simulation folder imports the declaring module.** `data.ts`, `encounter.ts`, `simulation.ts` and `phases.ts` re-export by explicit name lists, so a helper that gains `export` for a sibling module does not leak. Non-test modules under `src/game/simulation/` import from the module that declares a name, never from a re-export module, and a restricted-import rule enforces it. The reason is measured: with `projectiles.ts` reading `bulletOf` through the re-export module, `advance-shard-x1000` ran 25.2 percent slower and failed the benchmark gate; with the declaring module it ran 0.1 percent slower. (Delegated; supersedes the first recommendation that no importer changes at all.)
- **DC-V41-7. Tests move with their module only for `data.ts`.** Of the 122 units in `data.test.ts` and `data.mutation-kill.test.ts`, 118 exercise exactly one module: 110 of them one module under `validate/`, and those move into a sibling test of it; 8 exercise only the loading that stays in `data.ts`, and stay. The new `encounter` and `simulation` modules are reachable only through `ENCOUNTER_CONFIG`, `createSimulation` and `advanceSimulation`, so their tests cannot be assigned mechanically: each such module gets an entry in `test-presence-allowlist.json` that names the test files exercising it. This adds entries to a list that plan V22 A19 lets only shrink; the additions are approved here and nowhere else. (Question 4a, narrowed by the test map.)
- **DC-V41-8. A file still over the cap after its split keeps a lower override.** `config.test.ts`, `simulation.test.ts` and `encounter.mutation-kill.test.ts` are not split by this plan. Every source module this plan creates is under the cap; `encounter/validate.ts` is cut in two for that reason. (Delegated.)
- **DC-V41-9. `phases.ts` joins the simulation split.** The cycle is a real call chain (`spawnEnemy` calls `resolveEntrySpawns`, which calls `createEnemy`), so moving shared types does not break it. Five query functions move from `phases.ts` to `phase-queries.ts`, `createEnemy` moves to `enemies.ts`, and the rehearsed result has no cycle. (Delegated; supersedes the first recommendation of a `state.ts` alone.)
- **DC-V41-10. A changed simulation test still mutates the code it covers.** `mutation-diff.mjs` maps `simulation.test.ts` to every module split out of `simulation.ts`, and `phases.test.ts` to `phases.ts` and `phase-queries.ts`. Without the map a weakened assertion in `simulation.test.ts` would re-mutate 234 mutants instead of today's 822. (Delegated.)
- **DC-V41-11. The diff limit counts lines, not modules.** `DIFF_MODULE_LIMIT = 4` becomes `DIFF_LINE_LIMIT = 2000`: the sum of the changed-range lines and of the lines of every module selected whole. The source of the number is the old limit's own basis, "two core modules take about ten to twenty minutes on a hosted runner": `simulation.ts` and `geometry.ts` were about 2,080 lines and 1,273 mutants when it was written. Plan V40's diff selects 1,626 lines and would run. The 24-minute budget and its interrupt stay. Changing the number later is a user decision. (Delegated; supersedes the recommendation to leave the limit alone, because DC-V41-10 would otherwise push every simulation test change over a module limit.)
- **DC-V41-12. What stays large.** `geometry.ts` (902 lines, cohesive, hot path), `TaggerRoute.tsx` (1,731, outside the mutation globs), `phaser/encounter.ts` (957), `tagging.ts` (724), `taggingOptions.ts` (658), `studyMigrate.ts` (623) and the large unit tests are not split. Each keeps its override from DC-V41-3. Splitting one later needs a user decision and uses the same tool and checks. (Question 5a.)
- **DC-V41-13. No per-function cap.** `max-lines-per-function` is not added; a function cannot outgrow its file. (Delegated.)
- **DC-V41-14. No `.git-blame-ignore-revs`.** `git blame -C` already follows moved lines. (Delegated.)
- **DC-V41-15. The load-time check stays where importers find it.** `validateShippedEncounter(ENCOUNTER_CONFIG)`, the last statement of `encounter.ts`, stays in `encounter.ts`, so every importer of the old path still runs it. (Delegated.)
- **DC-V41-16. One split per pull request, in order, with no other feature branch open.** Phases 127, 128 and 129 run in that order and each merges before the next starts. Phase 130 touches no source module and may run at any time after phase 126. (Delegated.)
- **DC-V41-17. The only test files that change.** (a) `data.test.ts` and `data.mutation-kill.test.ts`, whose units move unchanged into sibling tests (DC-V41-7). (b) `app/scripts/mutation-diff.test.mjs` and `app/scripts/mutation-shards.test.mjs`, for the behaviour DC-V41-1, DC-V41-10 and DC-V41-11 change and for the new shard file lists. (c) `app/lint/boundaries.test.ts`, which gains tests for the new lint rules. (d) `app/lint/test-presence-allowlist.json` (DC-V41-7). (e) `app/tests/app.spec.ts`, which is split (phase 130). (f) New tests for the split tool. Any other test that needs an edit means the split is not a pure move: the step stops and reports it. (Delegated.)
- **DC-V41-18. A moved browser test is not a changed browser test.** Phase 130 moves tests without changing a wait, a title or a body, so the `--repeat-each=10` rule for new or changed specs does not apply. It runs the full non-soak suite once on an idle machine and once under CPU load, and the soak tests once with `PLAYWRIGHT_SOAK=1`. (Delegated; a recorded deviation from the anti-flake rule in `AGENTS.md`.)

## Rehearsal Evidence

All figures are from 2026-12-08, Windows 11, commit `17c9da3`. Timings from another machine are not comparable.

**Range mutation, replaying plan V40's diff against `main`.** The diff changes 14 mutated modules, 520 lines of 9,832.

| Run | Mutants | Result |
| --- | ------- | ------ |
| `data.ts`, `encounter.ts`, `simulation.ts`, `geometry.ts`, whole (today) | 4,624 | plan V40 hit the 24-minute budget every time |
| the same four, changed ranges | 441 | finished in 2 minutes 40 seconds, exit 0 |
| all 14 modules, changed ranges (four of them whole, selected by their tests) | 1,499 | instrumented and dry-run only: 47 seconds |

On `health.ts`, a ranged run and a whole run gave the same 23 mutants inside the range, each with the same status. The pull-request workflow keeps no incremental cache for the diff run, so a ranged run there is always cold. On CI plan V40's check printed "14 mutated modules changed, above the diff limit of 4; skipping" and passed without running.

**The mechanical split.** `data.ts`, `encounter.ts`, `simulation.ts` and `phases.ts` became 28 modules (29 with the second cut of `encounter/validate.ts`, checked for cycles only).

| Check | Result |
| ----- | ------ |
| `npx tsc -b`, `oxlint --deny-warnings` | clean, with no importer edited outside the simulation folder |
| Unit tests, by full name and status | 2,747 before and after; one difference, the shard guard `the shards together cover every mutated glob and simulation file exactly once`, which fails until phase 129 assigns the new files |
| Mutants generated by Stryker's instrumenter | 4,154 before and after; multiset difference zero (string-literal mutants included on both sides) |
| Line comparison | no unexplained added line; one loss, a 5-line comment inside the import block of `data.ts`, which the prototype tool drops |
| `import/no-cycle` over `src/` | zero, the existing cycle included |
| Production bundle, `index.js` | 1,934,528 bytes before, 1,934,350 after |
| Five browser tests that load the split modules through the dev server | pass |

**The benchmark gate** (`npm run bench`, three alternating rounds, `scripts/bench-gate.mjs`; base against base differs by at most 1.0 percent):

| Benchmark | Simulation imports the re-export module | Simulation imports the declaring module |
| --------- | --------------------------------------- | --------------------------------------- |
| `advance-shard-x1000` | 25.2% slower, gate fails | 0.1% |
| `queen-densest-phase` | 15.4% slower | 6.8% slower |
| `minion-encounter` | 7.5% slower | 3.0% slower |
| `swept-overlap-x1000` | 1.0% | 1.3% |

The cost exists in Vitest's unbundled module runner, where a re-export adds a lookup to each call. The production bundle joins the modules and is unchanged in size. The remaining 6.8 percent is the cost of calls between the new simulation modules in that runner; it is inside the 20 percent threshold and is expected once, in phase 129.

**Where the tests can go** (`test-map.mjs`): in `data.test.ts` and `data.mutation-kill.test.ts`, 118 of 122 units import names of exactly one new module. In `encounter.mutation-kill.test.ts`, 70 of 72 units touch three or more. No unit in any simulation test reaches `movement.ts`, `combat.ts`, `attacks.ts`, `spawning.ts`, `enemies.ts`, `state.ts` or `phase-queries.ts` except through `simulation.ts` or `phases.ts`.

**Findings outside this plan's scope**, recorded and not acted on: the ranged replay reports 13 untested mutants on plan V40's changed lines (11 in `encounter.ts`, 2 in `simulation.ts`); five unit tests fail on a Windows checkout with `core.autocrlf=true`, before and after the split (line endings in `data.test.ts`, path separators in `test-presence.test.ts`).

## Architecture

No layer boundary changes. The split modules stay in their current layers and the determinism and boundary lint rules cover the new folders by their existing globs (`src/game/config/**`, `src/game/simulation/**`).

Target layout. Line counts are from the rehearsal and include generated imports.

| Today | After | Lines |
| ----- | ----- | ----- |
| `config/data.ts` | `config/data.ts`: the JSON imports, the load-time validation and the re-exports | 182 |
| | `config/validate/primitives.ts`, `outline.ts`, `arena.ts`, `body.ts`, `appearance.ts`, `projectile.ts`, `pattern.ts`, `attack.ts`, `movement.ts`, `monster.ts`, `encounter-data.ts` | 20 to 495 each |
| `config/encounter.ts` | `config/encounter.ts`: the re-exports and the load-time check (DC-V41-15) | 81 |
| | `config/encounter/types.ts`, `build.ts`, `authored.ts`, `bounds.ts`, `lookup.ts`, `validate-attack.ts`, `validate.ts` | 49 to 463 each |
| `simulation/simulation.ts` | `simulation/simulation.ts`: `createSimulation`, `setDebugSettings`, `advanceSimulation` and the re-exports | 372 |
| | `simulation/state.ts`, `enemies.ts`, `spawning.ts`, `movement.ts`, `combat.ts`, `attacks.ts` | 80 to 307 each |
| `simulation/phases.ts` | `simulation/phases.ts`: the transitions, and the re-exports | 388 |
| | `simulation/phase-queries.ts` | 83 |
| `tests/app.spec.ts` | `tests/helpers.ts` and nine spec files (phase 130) | under 700 each |

Import rules after the plan, each enforced by lint:

- No import cycle anywhere in `src/` (DC-V41-4).
- A module inside `config/validate/`, `config/encounter/` or the simulation folder never imports a re-export module of its own split. An import that did would form a cycle, so the cycle rule covers it.
- A non-test module under `src/game/simulation/` never imports `../config/data` or `../config/encounter` (DC-V41-6).

`validate/outline.ts` owns `AUTHORED_SHAPES` and `loadOutline`, and so loads `shapes.json` itself. This is the one place where load-time work leaves `data.ts`: `validateBody` needs `loadOutline`, and leaving it in `data.ts` would form a cycle.

## Approved Scope And Review Gates

In scope: DC-V41-1 to DC-V41-18 only.

Out of scope: any change to behaviour, values, rules, `rulesVersion` or fingerprints; any change to a test assertion; splitting `geometry.ts`, `TaggerRoute.tsx` or any other file DC-V41-12 lists; splitting `config.test.ts`, `simulation.test.ts` or `encounter.mutation-kill.test.ts`; `max-lines-per-function`; the two other import-plugin rules; a new mutation shard; fixing the 13 untested mutants or the Windows-only test failures recorded above.

Review gates:

- Each split is one pull request whose first commit is the tool's output and nothing else. Follow-up commits in the same pull request hold the import re-pointing, the lint and shard configuration, the allowlist and the moved tests.
- The five checks of DC-V41-5 pass for every split and their output is recorded in the phase file.
- `rules-fingerprint.json` and every `rulesVersion` are unchanged in every phase.
- `npm run bench` against `main`, three alternating rounds, passes `scripts/bench-gate.mjs` at the end of phases 127, 128 and 129, and the table is recorded in the phase file. The steps run it on one machine with nothing else running.
- `npx tsc -b` passes, and `npm run verify` from `app/` passes at the end of each phase and is recorded in the phase file.
- The mutation diff of a split pull request selects every new module whole and is expected to exceed the line limit and skip. Check (2) of DC-V41-5 replaces it for these pull requests. `npm run test:mutation:diff` still runs, delegated to the `verifier`, for phase 126, which changes no mutated module but changes the script.
- The scheduled mutation run starts cold for every moved module, because the incremental cache is keyed by path. The first scheduled runs after phases 127 to 129 report partial shard scores; this is expected and is not a regression.
- The full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`, delegated to the `verifier`) passes at the end of phases 128, 129 and 130.
- A step that cannot keep a split a pure move stops and reports; it does not edit a test or a statement to make the move fit.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 126 | Guards And The Split Tool | complete | none |
| 127 | Split The Data Validators | complete | 126 |
| 128 | Split The Encounter Configuration | complete | 127 |
| 129 | Split The Simulation Step And The Phase Queries | complete | 128 |
| 130 | Split The Browser Spec | complete | 126 |

## Phase 126: Guards And The Split Tool

Steps live in [phase 126](plan/phase-126.md).

- Step 126.1 - Mutate Only The Changed Lines: complete. Dependencies: none.
- Step 126.2 - A Line Cap On Every File: complete. Dependencies: none.
- Step 126.3 - No Import Cycles: complete. Dependencies: none.
- Step 126.4 - Mutation And Coverage Globs For The New Folders: complete. Dependencies: none.
- Step 126.5 - The Split Tool And Its Checks: complete. Dependencies: none.

## Phase 127: Split The Data Validators

Steps live in [phase 127](plan/phase-127.md).

- Step 127.1 - Move The Validators: complete. Dependencies: phase 126.
- Step 127.2 - Move The Tests Beside Their Module: complete. Dependencies: 127.1.

## Phase 128: Split The Encounter Configuration

Steps live in [phase 128](plan/phase-128.md).

- Step 128.1 - Move The Encounter Configuration: complete. Dependencies: phase 127.
- Step 128.2 - Point The Simulation At The Declaring Modules: complete. Dependencies: 128.1.

## Phase 129: Split The Simulation Step And The Phase Queries

Steps live in [phase 129](plan/phase-129.md).

- Step 129.1 - Move The Simulation Step: complete. Dependencies: phase 128.
- Step 129.2 - Close The Cycle, Shard And Diff Gaps: complete. Dependencies: 129.1.

## Phase 130: Split The Browser Spec

Steps live in [phase 130](plan/phase-130.md).

- Step 130.1 - Shared Helpers And The Clock Hook: complete. Dependencies: phase 126.
- Step 130.2 - One Spec Per Area: complete. Dependencies: 130.1.
