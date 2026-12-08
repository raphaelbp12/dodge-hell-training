# Splitting The Giant Source Files: Impact Study

Status: superseded by [plan V41](plan-v41.md) on 2026-12-08. That plan corrects four facts of this study (the size of `geometry.ts`, the contents of `encounter.ts`, the missing primitives module for `data.ts`, and that the mutation gain needs no split) and replaces its suggested shape, safety rules and order. This file is kept as the record of the observed costs.

Written 2026-12-08, after plan V40, whose mutation diff could not finish on a local machine.

## The Problem

| File | Lines | What it holds |
| ---- | ----- | ------------- |
| `app/src/game/config/data.ts` | 2369 | 59 exports and about 31 `validate*` functions: every JSON validator in one module |
| `app/src/game/config/encounter.ts` | 1965 | 62 exports: types, config builders, cadence and caps |
| `app/src/research/TaggerRoute.tsx` | 1731 | One React component |
| `app/src/game/simulation/simulation.ts` | 1349 | The simulation loop and 30 helpers (hot path) |
| `app/src/game/simulation/geometry.ts` | 1329 | 39 functions: collision, arenas, outlines |

The tests mirror them: `app/tests/app.spec.ts` (3593 lines, 42 tests), `config.test.ts` (2503) and `simulation.test.ts` (2446).

Line counts are from `plan-v40` at the time of writing.

## Observed Costs

1. **Mutation testing.** Stryker mutates every changed module whole. A one-line change to `data.ts` mutates 2369 lines. In plan V40, a batch of four changed modules produced 2951 mutants. It hit the 24-minute budget of `npm run test:mutation:diff` every time and left Stryker instrumentation in the sources.
2. **Agent context.** Agents read by line range, but finding the right range in a 2000-line module costs extra calls and larger reads.
3. **Merge conflicts.** Every feature touches the same few modules, so parallel branches collide. Both conflicts when `main` was merged into `plan-v40` were in shared hot files.
4. **Review.** The critic and human reviewers struggle to see what a change touched when everything lives in one module.

## Pros Of One Feature Per File

- Mutation runs scale with the size of the change, not the size of the file. This is the largest gain: it makes the "Mutation Of Changed Files" check runnable locally again.
- Tests move next to their feature. The test-presence lint then means something, because each feature module needs its own test.
- Fewer conflicts between parallel branches.
- Cheaper context for agents: open one feature module instead of searching a large one.
- Plan phases can name the modules they touch.

## Cons And Risks

- **Diff module limit.** `DIFF_MODULE_LIMIT` in `app/scripts/mutation-diff.mjs` is 4. Smaller modules mean one feature touches more of them, so more changes cross the limit and need batches. Batches would be short, so this costs far less than the current timeouts. Raising the limit is a separate user decision.
- **History.** `git blame` breaks at the move unless each split is a pure move commit, listed in `.git-blame-ignore-revs`.
- **Open branches.** A split conflicts heavily with any branch in flight. Split only when no feature branch is open.
- **Hot path.** `simulation.ts` and `geometry.ts` sit in the benchmark gate. Moving code between modules should not change bundled performance, but each split must still pass `npm run bench`.
- **Over-splitting.** Strictly one function per file gives 100-line modules and circular imports, for example between validators and types. Split by feature group, not by function.
- **References.** The graphify graph rebuilds itself. Paths in plan files and in `MUTATE_GLOBS` (`app/stryker.config.mjs`) need updating.

## Suggested Shape

| Today | Split into | Effort |
| ----- | ---------- | ------ |
| `data.ts` | `validate/arena.ts`, `validate/projectile.ts`, `validate/attack.ts` (cadence and patterns), `validate/spawn.ts`, `validate/monster.ts`; `data.ts` keeps the loading and re-exports | about 1-2 hours, mechanical |
| `encounter.ts` | `types.ts`, `buildConfig.ts`, `debugConfig.ts` | about 1 hour |
| `geometry.ts` | `collision.ts`, `arena-shapes.ts`, `outline.ts` | about 1 hour plus the benchmark |
| `simulation.ts` | extract movement, attacks and spawning; keep the loop | about 2 hours plus the benchmark; highest risk |
| `TaggerRoute.tsx` | child components per panel | about 2-3 hours; outside the mutation globs, so the lowest payoff |
| `app.spec.ts` | one spec per area: home, Crystal Worm, Killer Bee Queen, Loom, tagger | about 1 hour; makes targeted browser runs easier |

The effort figures are agent time. Effort is listed per row and is not a commitment.

## Safety Rules For Each Split

- One split per pull request, as a pure move commit.
- Public imports stay valid through a re-export module, so no caller changes in the same commit.
- The full unit suite passes with no test edited. A test that must change means the split is not a pure move.
- `npm run verify` passes, and `npm run bench` against `main` passes for the hot-path modules.
- The rules fingerprints and `rulesVersion` values do not change, because no gameplay data moves.

## Suggested Order

1. Merge the open feature branch (`plan-v40`) first, so no branch is in flight.
2. `data.ts`, then `encounter.ts`. This unblocks most mutation work.
3. `geometry.ts` and `simulation.ts`, each with a benchmark run.
4. `TaggerRoute.tsx` and `app.spec.ts` when they next get in the way.

## Open Decisions For The User

- Whether to do the split at all, and in which order.
- Whether to raise `DIFF_MODULE_LIMIT` after the split.
- Whether to add `.git-blame-ignore-revs` for the move commits.
