# Phase 128: Split The Encounter Configuration

> Step prompts for phase 128 of [plan v41](../plan-v41.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 128.` for it.

`app/src/game/config/encounter.ts` holds the runtime types, the configuration builders, the converters from authored data, the shard bounds, the lookups and the runtime validators in 1,965 lines. This phase moves them into seven modules under `app/src/game/config/encounter/`. `encounter.ts` keeps the re-exports and the load-time check. It is a pure move (DC-V41-5). This is also the phase where the benchmark gate fails unless the simulation stops importing through the re-export module (DC-V41-6), so step 128.2 is not optional. Start only when phase 127 is merged and no other feature branch is open (DC-V41-16).

### Step 128.1 - Move The Encounter Configuration

Status: pending. Dependencies: phase 127.

**Implementation prompt**

Save the two baselines first: the Vitest JSON report of the node and dom projects, and the mutant multiset of `src/game/config/encounter.ts`.

Run `app/scripts/split/split-module.mjs` on `src/game/config/encounter.ts` with the `encounter` manifest from phase 126. The rehearsed partition is: `encounter/types.ts` (every exported runtime type from `ProjectileMotion` to `EncounterConfig`, and the two `export type { ... }` lists), `encounter/build.ts` (`resolveArena`, `ARENA`, `ARENA_SHAPE` and everything from `RULES_VERSION` to `ENCOUNTER_CONFIG`), `encounter/authored.ts` (`patternFromAuthored` to `encounterConfigOf`), `encounter/bounds.ts` (`lifetimeSecondsOf` to `liveCollisionPartBoundForEncounter`), `encounter/lookup.ts` (`archetypeOf` to `primaryArchetype`), `encounter/validate-attack.ts` (`assertPositive`, `validatePoint`, and `validateProjectileSpec` to `validatePatternShape`) and `encounter/validate.ts` (`validateEncounterConfig`, and `movementSpeedTilesPerSecond` to `validateShippedEncounter`). The final statement, `validateShippedEncounter(ENCOUNTER_CONFIG);`, stays in `encounter.ts` (DC-V41-15). The tool reported no value cycle for this partition; the import order it implies is `types`, `lookup`, `bounds`, `build`, `authored`, `validate-attack`, `validate`. Commit the tool's output alone as the first commit.

Then, in follow-up commits: add an entry to `app/lint/test-presence-allowlist.json` for each of the seven modules (DC-V41-7), `types.ts` as "types only" and the others naming `config.test.ts`, `encounter.mutation-kill.test.ts` and the other configuration tests that exercise them; the existing entry for `encounter.ts` stays. Remove the `max-lines` override of `encounter.ts`.

**Focused checks:** the five checks of DC-V41-5 against the saved baselines.

**Acceptance:** all five checks pass, with no test status changed; `import/no-cycle` reports nothing under `src/game/config/`; every module under `encounter/` is under 600 lines; `encounter.ts` exports exactly the names it exported before; `npx tsc -b` passes with no importer edited.

### Step 128.2 - Point The Simulation At The Declaring Modules

Status: pending. Dependencies: 128.1.

**Implementation prompt**

Re-point every import of `../config/encounter` in the non-test modules under `src/game/simulation/` at the module that declares each name, with `app/scripts/split/retarget-imports.mjs` (DC-V41-6). At `886f7b2` those modules are `bombs.ts`, `marks.ts`, `patterns.ts`, `phases.ts`, `projectiles.ts`, `simulation.ts`, `simulation.bench.ts` and `test-support.ts`; take the list from a search, not from this sentence. Test files keep importing `../config/encounter`. Then forbid `../config/encounter` to non-test modules under `src/game/simulation/` by extending the restricted-import options step 127.1 extended.

Run the benchmark on one machine with nothing else running: `npm run bench` on `main` and on the branch, three alternating rounds, `reports/bench/` copied aside after each run, then `node scripts/bench-gate.mjs --base <dirs> --head <dirs>`. The rehearsal measured `advance-shard-x1000` 25.2 percent slower with the re-export import and 0.1 percent slower with the declaring module.

**Focused checks:** a failing-first test in `app/lint/boundaries.test.ts` that a scratch module at `src/game/simulation/x.ts` importing `../config/encounter` is rejected and a test file doing the same passes.

**Acceptance:** the benchmark gate passes and no benchmark is more than 5 percent slower than `main`. The 5 percent is a tripwire, five times the base-against-base noise the rehearsal measured, not a gate value: a larger difference means an import still goes through a re-export module, and it stops the step for a user decision. `npm run verify` passes. Delegated to the `verifier`: the full non-soak browser suite passes. The benchmark table and the outputs of the five checks are recorded in this file.
