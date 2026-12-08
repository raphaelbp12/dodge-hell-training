# Phase 129: Split The Simulation Step And The Phase Queries

> Step prompts for phase 129 of [plan v41](../plan-v41.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 129.` for it.

`app/src/game/simulation/simulation.ts` holds the state types, enemy creation, spawning, movement, hit handling, attack firing and the advance loop in 1,349 lines, and it forms an import cycle with `phases.ts`. This phase moves the parts into six sibling modules, moves five query functions out of `phases.ts`, and ends with no import cycle in the repository (DC-V41-9). It is a pure move (DC-V41-5) on the hot path: the benchmark gate decides whether it lands. Start only when phase 128 is merged and no other feature branch is open (DC-V41-16).

### Step 129.1 - Move The Simulation Step

Status: pending. Dependencies: phase 128.

**Implementation prompt**

Save the two baselines first: the Vitest JSON report of the node and dom projects, and the mutant multiset of `src/game/simulation/simulation.ts` and `src/game/simulation/phases.ts`.

Run `app/scripts/split/split-module.mjs` twice, with the `simulation` and `phases` manifests from phase 126. The rehearsed partition of `simulation.ts` is: `state.ts` (`SimulationState`, `DetonationEvent`, `AdvanceResult`, `pushSimulationEvent`, and by name `fullTurnRadians`, `nextUnitRandom` and `currentPhase`), `enemies.ts` (`boundingRadiusTiles`, `CreateEnemyOptions`, `createEnemy`), `spawning.ts` (`resolveSpawnPosition`, `spawnEnemy`, `repositionPrimaryEnemy`, `updateSpawns`), `movement.ts` (`constrainToArena` to `updateMovement`), `combat.ts` (`applyAcceptedHit` to `resolveEnemyContact`) and `attacks.ts` (`updateAttacks` to `fireVolley`). `timeRoundingToleranceSeconds`, `createSimulation`, `setDebugSettings` and `advanceSimulation` stay in `simulation.ts`. Of `phases.ts`, `resolvedMarks`, `createAttackClocks`, `currentPhaseOf`, `activeAttacks` and `activeMovement` move to `phase-queries.ts`. All new modules are siblings in `src/game/simulation/`, not a subfolder: the shard guard reads that folder without descending. Commit the tool's output alone as the first commit.

The tool's output still has the cycle, because the moved modules import `./phases` and `phases.ts` imports `./simulation`. In a follow-up commit re-point the imports inside the folder at the declaring modules with `app/scripts/split/retarget-imports.mjs`: in `simulation.ts`, `enemies.ts`, `spawning.ts`, `movement.ts` and `attacks.ts`, the four exported query names come from `./phase-queries`; in `phases.ts`, `createEnemy` comes from `./enemies`, `fireDueMarkedVolleys` from `./attacks`, and `pushSimulationEvent` and `SimulationState` from `./state`. The resulting order is `state`, `phase-queries`, `enemies`, then `attacks` and `movement`, then `phases`, then `spawning`, `combat`, `simulation`.

**Focused checks:** the five checks of DC-V41-5 against the saved baselines.

**Acceptance:** checks (2) to (5) pass; `import/no-cycle`, run without the simulation override, reports nothing in `src/`; `simulation.ts` and `phases.ts` export exactly the names they exported before; every new module is under 600 lines. For check (1), the only test whose status differs is `the shards together cover every mutated glob and simulation file exactly once`, which step 129.2 resolves.

### Step 129.2 - Close The Cycle, Shard And Diff Gaps

Status: pending. Dependencies: 129.1.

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
