# Phase 129: Split The Simulation Step And The Phase Queries

> Step prompts for phase 129 of [plan v41](../plan-v41.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 129.` for it.

`app/src/game/simulation/simulation.ts` holds the state types, enemy creation, spawning, movement, hit handling, attack firing and the advance loop in 1,349 lines, and it forms an import cycle with `phases.ts`. This phase moves the parts into six sibling modules, moves five query functions out of `phases.ts`, and ends with no import cycle in the repository (DC-V41-9). It is a pure move (DC-V41-5) on the hot path: the benchmark gate decides whether it lands. Start only when phase 128 is merged and no other feature branch is open (DC-V41-16).

### Step 129.1 - Move The Simulation Step

Status: complete. Dependencies: phase 128.

**Implementation prompt**

Save the two baselines first: the Vitest JSON report of the node and dom projects, and the mutant multiset of `src/game/simulation/simulation.ts` and `src/game/simulation/phases.ts`.

Run `app/scripts/split/split-module.mjs` twice, with the `simulation` and `phases` manifests from phase 126. The rehearsed partition of `simulation.ts` is: `state.ts` (`SimulationState`, `DetonationEvent`, `AdvanceResult`, `pushSimulationEvent`, and by name `fullTurnRadians`, `nextUnitRandom` and `currentPhase`), `enemies.ts` (`boundingRadiusTiles`, `CreateEnemyOptions`, `createEnemy`), `spawning.ts` (`resolveSpawnPosition`, `spawnEnemy`, `repositionPrimaryEnemy`, `updateSpawns`), `movement.ts` (`constrainToArena` to `updateMovement`), `combat.ts` (`applyAcceptedHit` to `resolveEnemyContact`) and `attacks.ts` (`updateAttacks` to `fireVolley`). `timeRoundingToleranceSeconds`, `createSimulation`, `setDebugSettings` and `advanceSimulation` stay in `simulation.ts`. Of `phases.ts`, `resolvedMarks`, `createAttackClocks`, `currentPhaseOf`, `activeAttacks` and `activeMovement` move to `phase-queries.ts`. All new modules are siblings in `src/game/simulation/`, not a subfolder: the shard guard reads that folder without descending. Commit the tool's output alone as the first commit.

The tool's output still has the cycle, because the moved modules import `./phases` and `phases.ts` imports `./simulation`. In a follow-up commit re-point the imports inside the folder at the declaring modules with `app/scripts/split/retarget-imports.mjs`: in `simulation.ts`, `enemies.ts`, `spawning.ts`, `movement.ts` and `attacks.ts`, the four exported query names come from `./phase-queries`; in `phases.ts`, `createEnemy` comes from `./enemies`, `fireDueMarkedVolleys` from `./attacks`, and `pushSimulationEvent` and `SimulationState` from `./state`. The resulting order is `state`, `phase-queries`, `enemies`, then `attacks` and `movement`, then `phases`, then `spawning`, `combat`, `simulation`.

**Focused checks:** the five checks of DC-V41-5 against the saved baselines.

**Acceptance:** checks (2) to (5) pass; `import/no-cycle`, run without the simulation override, reports nothing in `src/`; `simulation.ts` and `phases.ts` export exactly the names they exported before; every new module is under 600 lines. For check (1), the only test whose status differs is `the shards together cover every mutated glob and simulation file exactly once`, which step 129.2 resolves.

**Execution and verification**

Commits: `a48937e` is the output of `split-module.mjs` alone (`simulation` manifest, then `phases` manifest, `--write`): `simulation.ts` 367 lines, `state.ts` 92, `enemies.ts` 79, `spawning.ts` 88, `movement.ts` 308, `combat.ts` 242, `attacks.ts` 221, `phases.ts` 385 and `phase-queries.ts` 82. `94f85fc` re-points the imports with `retarget-imports.mjs`: the four query names in `simulation.ts`, `enemies.ts`, `movement.ts` and `attacks.ts` now come from `./phase-queries`; in `phases.ts`, `createEnemy` from `./enemies`, `fireDueMarkedVolleys` from `./attacks`, `pushSimulationEvent` and `SimulationState` from `./state`. `spawning.ts` imports no query name, so it needed no edit. Both files keep their re-export lists, so the exported names are unchanged (`simulation.ts` 14 names, `phases.ts` 11, compared by name from the source of both).
Checks (baselines saved before the move: Vitest JSON report of the node and dom projects, and the mutant multiset of `simulation.ts` and `phases.ts`):
1. `compare-test-reports.mjs` before vs after step 129.1 alone: the only differences are `the shards together cover every mutated glob and simulation file exactly once` and `every runtime module has a test or a reasoned allowlist entry, and the list holds no stale entry` (both `passed` to `failed`, 4 differences counting both sides); step 129.2 fixes both. After step 129.2 the only differences are the two new `mutation-diff.test.mjs` tests (`+ passed`).
2. `mutant-multiset.mjs` before (`simulation.ts` 790 live, `phases.ts` 287 live; 1,077, 0 ignored) vs after (nine modules, 1,077 live, 0 ignored): `cmp` finds the sorted rows identical.
3. `npx tsc -b` and `npm run lint` pass.
4. `import/no-cycle` is an `error` in `npm run lint` with the simulation override removed (step 129.2): exit 0, nothing reported in `src/`.
5. `compare-lines.mjs --before simulation.ts phases.ts (at the base) --after` the nine modules: `0 added, 0 removed`.

### Step 129.2 - Close The Cycle, Shard And Diff Gaps

Status: complete. Dependencies: 129.1.

**Implementation prompt**

- **Cycle rule.** Remove the override that turns `import/no-cycle` off for `src/game/simulation/**` (DC-V41-4).
- **Shards.** In `MUTATION_SHARDS` (`app/stryker.config.mjs`) add `state.ts`, `enemies.ts`, `spawning.ts`, `movement.ts`, `combat.ts` and `attacks.ts` to `simulation-main`, and `phase-queries.ts` to `simulation-rules`. The same mutants stay in the same shards, so the break values do not change. Update the expected file list in `app/scripts/mutation-shards.test.mjs` (DC-V41-17). Add no shard.
- **Diff map.** In `app/scripts/mutation-diff.mjs`, map a changed `simulation.test.ts` to `simulation.ts` and the six modules split out of it, and a changed `phases.test.ts` to `phases.ts` and `phase-queries.ts` (DC-V41-10). Keep the map a small named constant beside `testedModule`, with a comment that it exists because these modules are tested only through the step.
- **Test presence.** Add allowlist entries for `state.ts`, `enemies.ts`, `spawning.ts`, `combat.ts`, `attacks.ts` and `phase-queries.ts`, each naming the tests that exercise it through `advanceSimulation` (DC-V41-7). `movement.ts` has `movement.test.ts` beside it and needs none.
- **Caps.** Remove the `max-lines` override of `simulation.ts`.
- **Instructions.** The hot-path list in `AGENTS.md` (the benchmark rule), in `.github/pull_request_template.md` and in `docs/quality-gates.md` names `simulation.ts`, `projectiles.ts`, `bombs.ts` and `geometry.ts`. Add the six modules split out of `simulation.ts` to each.

Run the benchmark as step 128.2 describes. The rehearsal measured `queen-densest-phase` 6.8 percent and `minion-encounter` 3.0 percent slower: the cost of calls between modules in Vitest's unbundled runner, which the production bundle does not have.

**Focused checks:** failing-first tests in `app/scripts/mutation-diff.test.mjs` that a changed `src/game/simulation/simulation.test.ts` selects the seven modules and a changed `src/game/simulation/phases.test.ts` selects the two; the updated shard test passes; check (1) of DC-V41-5 shows no difference left.

**Acceptance:** `npm run lint` passes with no `import/no-cycle` exception anywhere in the configuration; the benchmark gate passes. A benchmark more than 12 percent slower than `main` stops the step for a user decision; the 12 percent is a tripwire, about twice the 6.8 percent the rehearsal measured and inside the gate's 20 percent, not a gate value. `npm run verify` passes. Delegated to the `verifier`: the full non-soak browser suite passes, and the three soak tests pass with `PLAYWRIGHT_SOAK=1`, their frame-timing JSON kept beside the recorded local baseline. The benchmark table and the outputs of the five checks are recorded in this file.

**Execution and verification**

Code and configuration done. Shards: the six modules join `simulation-main` and `phase-queries.ts` joins `simulation-rules`; `mutation-shards.test.mjs` lists the seven `simulation-main` files. Diff map: `SPLIT_MODULES_TESTED_THROUGH` in `mutation-diff.mjs`; the two new `mutation-diff.test.mjs` tests failed first (`2 failed | 21 passed`) and pass. Test presence: six allowlist entries (none for `movement.ts`). The `import/no-cycle` override and the `simulation.ts` `max-lines` override are removed from `app/.oxlintrc.json`; `npm run lint` passes. Hot-path lists extended in `AGENTS.md`, `.github/pull_request_template.md` and `docs/quality-gates.md`. Check (1) after this step: only the two new tests differ.

Verification (orchestrator): `npm run verify` passes. `npm run bench` against `main`, three alternating rounds, passes `bench-gate.mjs` (threshold 20%; tripwire 12%; the machine was shared, so `queen-densest-phase` has rme 35.1%):

| benchmark | base ms | head ms | change |
| --- | --- | --- | --- |
| advance-shard-x1000 | 11.9998 | 11.3518 | -5.4% |
| minion-encounter | 3.4061 | 3.4873 | 2.4% |
| queen-densest-phase | 16.7509 | 17.4471 | 4.2% (rme 35.1%) |
| swept-overlap-x1000 | 45.6254 | 46.7808 | 2.5% |

Browser suites: the non-soak suite passed with one flaky test, `controls.spec.ts` "WASD uses world speed…", which passed on retry (54 passed, 1 flaky). The same test run alone 15 times with `--retries=0` failed 2 times on this branch and 1 time on current `main`, so the flake predates this phase (it is timing-sensitive: the player must be read between x of 0.3 and 3.5 before the wall at about 3.68). It is not fixed here because the plan forbids changing a test. The three soak tests passed with `PLAYWRIGHT_SOAK=1`.

Soak frame timing (the recorded v4 baseline is median 16 ms, p95 19 ms, max 113 ms; CI and this host are not comparable with it, so `main` was measured on the same host in the same way, `PLAYWRIGHT_SOAK=1`, one worker, 60-second Queen drills). The frame-timing JSON files are not committed:

| drill | build | frames | median ms | p95 ms | max ms | peak shards |
| --- | --- | --- | --- | --- | --- | --- |
| phase 3 | `main` | 3,209 | 17 | 40 | 282 | 108 |
| phase 3 | this branch | 3,248 | 17 | 36 | 64 | 108 |
| phase 6 | `main` | 3,136 | 17 | 43 | 288 | 152 |
| phase 6 | this branch | 3,143 | 18 | 39 | 83 | 172 |

The first branch run, made with two workers at once, read slower (phase 3 median 28 ms) because the host was loaded; with one worker the branch matches `main`.
