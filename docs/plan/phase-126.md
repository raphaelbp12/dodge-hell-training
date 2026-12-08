# Phase 126: Guards And The Split Tool

> Step prompts for phase 126 of [plan v41](../plan-v41.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 126.` for it.

This phase moves no code. It adds the guards that keep a file from growing and a cycle from appearing, makes the mutation diff scale with the change, and turns the rehearsal's prototype tools in [`v41-tools/`](v41-tools/) into tested scripts under `app/scripts/`. No step changes a file under `app/src/` except lint comments, and no gameplay data changes. After this phase update `docs/quality-gates.md` wherever it describes a gate a step changed.

### Step 126.1 - Mutate Only The Changed Lines

Status: complete. Dependencies: none.

**Implementation prompt**

Change `app/scripts/mutation-diff.mjs` so the diff run mutates changed line ranges (DC-V41-1) and limits by lines (DC-V41-11). The script already computes the ranges: `changedLinesAgainst(base, files)` returns `{ "src/x.ts": [[first, last], ...] }` and today only writes them for the summary. Stryker 10.1.1 accepts `path:first-last` in `--mutate` and unions several ranges of one file. [`v41-tools/mutation-diff-ranges.patch`](v41-tools/mutation-diff-ranges.patch) is the experiment's patch, which put the behaviour behind environment variables; use it as a reference for the range list only, write the tests first, and add no environment variable.

Add an exported pure function that builds the `--mutate` list from the selected files and the ranges: one `file:first-last` entry per range; the whole file when it has no recorded range (selected by its test, or named on the command line), or when a range ends at `Number.MAX_SAFE_INTEGER` (untracked). Replace `DIFF_MODULE_LIMIT` with `DIFF_LINE_LIMIT = 2000` and make `diffPlan` take the lines selected: changed-range lines plus the line count of each whole module. Keep the comment's source for the number as DC-V41-11 states it. Keep the 24-minute budget, the SIGINT handling, `baseRef`, `requestedFiles` and the changed-lines file unchanged. A named file list on the command line still replaces the selection and is still subject to the limit.

Document the accepted limit in a comment beside the new function: a mutant that starts inside a range and ends outside it is not generated, so `mutation-summary.mjs`, which marks a mutant as on a changed line by its start line, can list fewer mutants than a whole-file run would.

Update `AGENTS.md` (the rule that names the diff limit of 4 and batches of four files) and `docs/quality-gates.md` to the line limit.

**Focused checks:** failing-first tests in `app/scripts/mutation-diff.test.mjs`: a module with two ranges yields two `file:first-last` entries; a module selected by its test yields the bare path; an untracked module yields the bare path; `diffPlan` runs at 2,000 selected lines and skips at 2,001, and its skip message names the lines and the limit; the existing selection tests pass with only the limit's unit changed.

**Acceptance:** the focused tests and `npx tsc -b` pass. Delegated to the `verifier`: on a scratch branch with a two-line change to `src/game/simulation/health.ts`, `npm run test:mutation:diff` prints the range form, finishes, and leaves `git status` clean. Record its mutant count and duration in this file.

**Execution and verification**

Changed `app/scripts/mutation-diff.mjs`: new exported `mutateList` (one `file:first-last` per range, bare path for a module without a range or with a range ending at `Number.MAX_SAFE_INTEGER`) and `selectedLines`; `DIFF_LINE_LIMIT = 2000` replaces `DIFF_MODULE_LIMIT`; `diffPlan(files, lines, limit)` skips above the limit and its message names the lines and the limit; named files are mutated whole. The accepted mutant-boundary limit is documented beside `mutateList`. `AGENTS.md` and `docs/quality-gates.md` now state the line limit. No environment variable was added.
Checks run: the new tests in `app/scripts/mutation-diff.test.mjs` were seen failing first (7 failures) and pass now; `npx vitest run scripts/mutation-diff.test.mjs scripts/mutation-shards.test.mjs` passes (27 tests).
Mutation acceptance (run by a subagent in a scratch copy, two-line change to `health.ts`): `npm run test:mutation:diff` mutated 2 changed lines, 2 mutants, 100% killed, about 60 seconds, exit 0, `git status` clean. The script prints the line count, not the `file:first-last` list; the mutant count shows ranges are used.

### Step 126.2 - A Line Cap On Every File

Status: complete. Dependencies: none.

**Implementation prompt**

Turn on oxlint's `max-lines` in `app/.oxlintrc.json` (DC-V41-2, DC-V41-3): 600 lines for source and 1,000 for `*.test.ts`, `*.test.tsx`, `*.bench.ts` and `tests/**`, counting every line (no `skipBlankLines`, no `skipComments`). For each file over its cap today, add one override with that file's exact path and its current `wc -l` count as `max`, and a comment citing DC-V41-3 and stating that the value may only go down. Expected at `886f7b2`, to be confirmed by running the rule: `data.ts` 2369, `encounter.ts` 1965, `TaggerRoute.tsx` 1731, `simulation.ts` 1349, `phaser/encounter.ts` 957, `geometry.ts` 902, `tagging.ts` 724, `taggingOptions.ts` 658, `studyMigrate.ts` 623; tests `app.spec.ts` 3593, `config.test.ts` 2503, `simulation.test.ts` 2446, `data.test.ts` 1532, `geometry.mutation-kill.test.ts` 1394, `geometry.test.ts` 1229, `encounter.mutation-kill.test.ts` 1053. Do not add `max-lines-per-function` (DC-V41-13).

Add the gate to `docs/quality-gates.md` in the form of its neighbours (what it catches, how to run it, how to fix a failure: split the file, never raise an override).

**Focused checks:** failing-first tests in `app/lint/boundaries.test.ts`, which lints a scratch file under the real configuration: a 601-line file at `src/game/config/x.ts` is rejected and a 600-line one passes; a 1,001-line `src/game/config/x.test.ts` is rejected and a 1,000-line one passes.

**Acceptance:** `npm run lint` passes with the overrides; lowering any one override by one line makes it fail (try one, then restore it); the list of overrides is recorded in this file.

**Execution and verification**

Changed `app/.oxlintrc.json`: `max-lines` 600 (no `skipBlankLines`, no `skipComments`), 1,000 for `**/*.test.ts`, `**/*.test.tsx`, `**/*.bench.ts` and `tests/**`, and one override per file over its cap, each citing DC-V41-3. Added the "File line cap" section to `docs/quality-gates.md`.
Overrides (file, max): `src/game/config/data.ts` 2369; `src/game/config/encounter.ts` 1965; `src/research/TaggerRoute.tsx` 1731; `src/game/simulation/simulation.ts` 1349; `src/game/phaser/encounter.ts` 957; `src/game/simulation/geometry.ts` 902; `src/research/tagging.ts` 724; `src/research/taggingOptions.ts` 658; `src/research/studyMigrate.ts` 623; `tests/app.spec.ts` 3593; `src/game/config/config.test.ts` 2503; `src/game/simulation/simulation.test.ts` 2446; `src/game/config/data.test.ts` 1532; `src/game/simulation/geometry.mutation-kill.test.ts` 1394; `src/game/simulation/geometry.test.ts` 1229; `src/game/config/encounter.mutation-kill.test.ts` 1053; `src/App.test.tsx` 1069. The last one is not in the plan's expected list; the rule found it.
Checks run: the two new cap tests in `app/lint/boundaries.test.ts` were seen failing first and pass; `npm run lint` passes; with the `data.ts` override lowered to 2368, lint reported one `max-lines` error, then the value was restored.
Acceptance: met (lint passes; lowering one override fails it; list above).

### Step 126.3 - No Import Cycles

Status: complete. Dependencies: none.

**Implementation prompt**

Add the `import` plugin to `app/.oxlintrc.json` and set `import/no-cycle` to `error` (DC-V41-4). Switch off `import/no-named-as-default-member` and `import/no-unassigned-import`, each with a comment that it arrived with the plugin and is not adopted by plan V41. Add one override that turns `import/no-cycle` off for `src/game/simulation/**`, with a comment naming the `phases.ts` and `simulation.ts` cycle and stating that phase 129 removes the override. Run `npm run lint` and confirm no other rule of the plugin reports; if one does, switch it off the same way and record it.

**Focused checks:** failing-first tests in `app/lint/boundaries.test.ts`: two scratch modules under `src/game/config/` that import a value from each other are rejected; the same pair without the back import passes.

**Acceptance:** `npm run lint` passes; removing the simulation override locally reports the existing cycle (then restore it); the lint gate's duration before and after is recorded in this file.

**Execution and verification**

Changed `app/.oxlintrc.json`: `import` plugin, `import/no-cycle` as `error`, `import/no-named-as-default-member` and `import/no-unassigned-import` off with comments, one override turning `import/no-cycle` off for `src/game/simulation/**`. No other rule of the plugin reported. Added the "Import cycles" section to `docs/quality-gates.md`.
Checks run: the cycle test in `app/lint/boundaries.test.ts` was seen failing first and passes, with its no-back-import counterpart; `npm run lint` passes. With the simulation override removed, lint reported the `simulation.ts` and `phases.ts` cycle; the override was restored.
Lint duration, three runs each by `oxlint --deny-warnings`: before 0.53 to 0.57 s, after 0.52 to 0.60 s.
Acceptance: met.

### Step 126.4 - Mutation And Coverage Globs For The New Folders

Status: complete. Dependencies: none.

**Implementation prompt**

In `MUTATE_GLOBS` (`app/stryker.config.mjs`) add `src/game/config/validate/**/*.ts` and `src/game/config/encounter/**/*.ts` beside the exact entries for `data.ts` and `encounter.ts`, which stay. A module the later phases create is then mutated without anyone remembering to list it, and `app/vitest.config.ts`, which builds its coverage `include` from the same list, keeps the moved code under the `src/game/config/**` coverage floor. Do not widen the entry to all of `src/game/config/`: `debug.ts`, `palette.ts` and the other unlisted modules stay outside mutation testing. The `config` shard selects by the directory prefix `src/game/config/` and needs no change.

**Focused checks:** a failing-first test in `app/scripts/mutation-diff.test.mjs` that `selectMutatedFiles` selects `src/game/config/validate/arena.ts` and `src/game/config/encounter/bounds.ts` and still drops `src/game/config/debug.ts`; the shard tests in `app/scripts/mutation-shards.test.mjs` pass unchanged.

**Acceptance:** the focused tests and `npm run verify` pass.

**Execution and verification**

Changed `MUTATE_GLOBS` in `app/stryker.config.mjs`: added `src/game/config/validate/**/*.ts` and `src/game/config/encounter/**/*.ts` after the exact `data.ts` and `encounter.ts` entries. `docs/quality-gates.md` lists the folders.
Checks run: the new `selectMutatedFiles` test in `app/scripts/mutation-diff.test.mjs` was seen failing first and passes; `scripts/mutation-shards.test.mjs` passes unchanged.
`npm run verify` passes (lint, typecheck, test, build).

### Step 126.5 - The Split Tool And Its Checks

Status: complete. Dependencies: none.

**Implementation prompt**

Promote the prototype tools in `docs/plan/v41-tools/` to `app/scripts/split/`, with tests, and delete the prototypes when the scripts replace them (DC-V41-5). The prototypes ran the rehearsal recorded in plan V41 and their output there is the reference behaviour.

- `split-module.mjs`: reads a module and a manifest, assigns every top-level statement to a target module, reports the cross-module edges (eager, lazy, type-only), refuses to write when the value edges form a cycle, and with `--write` produces the target modules and the re-export module. Statement text is copied unchanged, leading comments included; a declaration another module needs gains `export`; the re-export lists are explicit.
- `retarget-imports.mjs`: re-points named imports of one module at the modules that declare the names.
- `mutant-multiset.mjs`: writes the sorted multiset of mutants Stryker's instrumenter generates for a list of files, without running a test.
- `test-map.mjs`: reports which split module each test unit exercises.

Fix these known limits of the prototypes while promoting them: (1) a manifest addresses a range by the name of its first declaration, not by a line number, because imports change between phases and shift every line; a statement without a name is addressed by its first line of source text; convert the four `*.manifest.json` files, whose line numbers refer to commit `886f7b2`; (2) comments inside the original import block are kept (the prototype drops a 5-line comment of `data.ts`); (3) generated lines use the line ending of the source file; (4) `mutant-multiset.mjs` takes the excluded mutators from `app/stryker.config.mjs` instead of listing them.

Add two small check scripts: one compares two Vitest JSON reports by full test name and status and prints every difference; one compares the lines of a set of files before and after a split as multisets and prints every added or removed line that is not an import, an export list or an added `export` keyword.

Use `@babel/parser`, `@babel/traverse` and `@babel/types`, which are installed already; TypeScript 7 has no JavaScript compiler API. Add no dependency.

**Focused checks:** failing-first tests on small fixture modules: a statement moves with its leading comment and its text is unchanged; a cross-module reference gains exactly one `export` and one import, type-only when every use is in type position; a partition with a value cycle is refused with the cycle named; the rebuilt slices of a module equal its source text; the re-export module exports exactly the original names; a comment inside the import block survives; a manifest keyed by declaration names gives the same partition after an import line is added. For the two check scripts: an added statement line and a changed test status are each reported.

**Acceptance:** the focused tests, `npx tsc -b` and `npm run verify` pass. Running the tool with the converted `data` manifest in a scratch worktree reproduces the rehearsal: 12 modules, no value cycle, `npx tsc -b` clean. Nothing from that scratch run is committed.

**Execution and verification**

Added `app/scripts/split/`: `split-lib.mjs` (analysis and rendering, no file access), `split-module.mjs`, `retarget-imports.mjs`, `mutant-multiset.mjs`, `test-map.mjs`, `compare-test-reports.mjs`, `compare-lines.mjs`, tests `split-module.test.mjs` and `checks.test.mjs`, and `manifests/` with the four manifests converted from line numbers to declaration names (each conversion checked to give the same partition as the old line rule). The four prototype scripts and old manifests were deleted from `docs/plan/v41-tools/`; `mutation-diff-ranges.patch` stays because step 126.1 cites it. Known limits fixed: names instead of lines, import-block comments kept, source line endings, excluded mutators read from `stryker.config.mjs`; the write now refuses on a value cycle. `app/vitest.config.ts` includes `scripts/split/*.test.mjs`.
Choices: `test-map.mjs` takes `--barrel` and `--modules` arguments instead of the rehearsal's hard-coded folder names; `compare-lines.mjs` ignores blank lines and only forgives an added `export`, not a removed one; `mutant-multiset.mjs` drops excluded mutators itself because the instrumenter still reports them.
Checks run: `npx vitest run scripts/split` passes (20 tests). These tests were written after the library, which was adapted from the prototype, so they were not seen failing first. `npx tsc -b` and `npm run lint` pass. In a scratch copy outside the repository, the converted `data` manifest gave 12 modules, no value cycle, and `npx tsc -b` clean; nothing from it is kept.
`npm run verify` passes (lint, typecheck, test, build).

