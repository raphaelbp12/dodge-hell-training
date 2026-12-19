# Phase 176: Conditions For One Phase

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 176.1 - The `playerConditions` Field

Status: complete. Dependencies: 175.1.

**Implementation prompt**

Add the optional phase field `playerConditions` (DC-V61-11).

- `config/validate/monster.ts`, `config/encounter/types.ts` and `authored.ts`: add the field to `AuthoredPhase` and `PhaseSpec` and carry it in `phaseSpecFromAuthored`, leaving the key out when it is not authored. Validate it with the existing `validatePermanentConditions`, which already refuses what cannot last without a timer.
- `config/encounter/validate.ts`: the same check on a hand-built configuration.
- `models.ts`: give `PlayerState` a `phaseConditions` list beside `permanentConditions`, empty at the start.
- `simulation/simulation.ts`: set the list in one place, directly after `applyPhaseTransitions`, from the primary enemy's current phase, or to one shared empty list. That one place covers the first spawn, phase changes, drills and respawns. The first step after the spawn may come one step late.
- `simulation/conditions.ts`: `hasCondition` also looks at the new list. `visibleConditions` marks such a condition so that its label is "This phase"; one that is also permanent keeps "Until death".
- `ui/ConditionList.tsx` and `conditionChipLabel`: show that label from one constant beside `UNTIL_DEATH_LABEL`.

**Focused checks:** extend the conditions and phase tests and the `ConditionList` test first. Cover:

- The player has the condition during the phase, and loses it on the step the next phase begins.
- Sick from a phase stops natural healing, and healing starts again afterwards.
- A timed condition of the same kind keeps counting underneath and outlasts the phase if it is longer.
- A drill that starts in the phase has the condition, and a minion's phase never gives one.
- The HUD shows "This phase", "Until death" or the seconds as the rule says.
- Both validators reject the same lists `permanentConditions` rejects and accept one and two conditions.

Run those files and `npx tsc -b`.

**Acceptance:** a condition can belong to one phase, the HUD says so, and no existing encounter's rules version or fingerprint changes.

**Execution record (Step 176.1)**

- Changed: `config/encounter/types.ts` (`PhaseSpec.playerConditions?`), `config/validate/monster.ts` (`AuthoredPhase.playerConditions?`, read with `validatePermanentConditions`), `config/encounter/authored.ts` (key carried only when authored), `config/encounter/validate.ts`, `models.ts` (`PlayerState.phaseConditions`), `simulation/simulation.ts` (`phaseConditionsOf`, one assignment directly after `applyPhaseTransitions`, shared empty list `NO_PHASE_CONDITIONS`), `simulation/conditions.ts` (`hasCondition`, `VisibleCondition.phase`, `THIS_PHASE_LABEL`), `ui/ConditionList.tsx`. Fixtures that build a `PlayerState` gained `phaseConditions: []`.
- Tests (written first, each seen failing; the two "accepts" validator tests and the "starts with none" assertions pass by design only where they pin existing behaviour): new `simulation/phase-conditions.test.ts` (starts empty, held during the phase and lost on the step the next phase begins, Sick stops and then resumes healing, timed same-kind condition keeps counting and outlasts the phase, chip label and Until death precedence, drill, minion and absent primary), new `config/validate/phase-conditions.test.ts` (both validators reject the `permanentConditions` lists and accept one and two keys, key left out when not authored), `ui/ConditionList.test.tsx` (This phase, Until death, seconds).
- Choices: a phase condition that is also timed keeps its timed `remainingSeconds` in `VisibleCondition` and only adds `phase: true`; a permanent one stays `permanent: true` without `phase`.
- Preliminary: `phases.test.ts` was over the 1000-line limit; its two walk-between-points tests moved unchanged to `simulation/walk-to-point.test.ts`, and the helpers they share (`ownerConfig`, `withWeaponDps`, `TEST_CONFIG`, `PRIMARY_ATTACK`, `STATIONARY_MOVEMENT`) moved to `simulation/test-support.ts`.
- Checks: focused simulation, config and `ConditionList` tests, `npx tsc -b` and `npx oxlint` on the changed files pass. No gameplay data, rules version or fingerprint changed.

### Step 176.2 - Benchmark

Status: complete. Dependencies: 172.1, 173.1, 174.1, 175.1, 176.1.

**Implementation prompt**

Run `npm run bench` from `app/` on this branch and on the commit the branch started from, then the benchmark gate, as [the quality-gates reference](../quality-gates.md) describes. Run nothing else on the machine meanwhile. If the gate fails, find the cause in phases 172 to 176 and fix it; never change the threshold.

**Focused checks:** the benchmark gate.

**Acceptance:** the gate passes and the figures are recorded in this file.

**Execution record (Step 176.2)**

Run on 2026-12-19 on the Windows host: base `d3cf229` in its own worktree against `33e2c46`, five alternating runs each, nothing else running. The gate passed (exit 0, threshold 20 percent).

| Benchmark | Base ms | Head ms | Change | rme |
| --- | --- | --- | --- | --- |
| `advance-shard-x1000` | 14.7892 | 15.1328 | 2.3% | 6.4% |
| `minion-encounter` | 4.7819 | 5.5844 | 16.8% | 3.3% |
| `queen-densest-phase` | 18.8074 | 18.0522 | -4.0% | 4.8% |
| `swept-overlap-x1000` | 60.7181 | 58.0270 | -4.4% | 4.3% |

- The gate compares each side's best run, and one fast base run produces the 16.8 percent. The `minion-encounter` medians were 6.10, 4.78, 5.99, 6.01 and 6.10 ms on the base and 6.22, 6.15, 5.58, 6.11 and 6.11 ms on the branch: the middle run is about 2 percent slower.
- The gate warned that `advance-shard-x1000` has an rme above 5 percent.
