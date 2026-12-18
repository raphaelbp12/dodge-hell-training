# Phase 176: Conditions For One Phase

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 176.1 - The `playerConditions` Field

Status: pending. Dependencies: 175.1.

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

### Step 176.2 - Benchmark

Status: pending. Dependencies: 172.1, 173.1, 174.1, 175.1, 176.1.

**Implementation prompt**

Run `npm run bench` from `app/` on this branch and on the commit the branch started from, then the benchmark gate, as [the quality-gates reference](../quality-gates.md) describes. Run nothing else on the machine meanwhile. If the gate fails, find the cause in phases 172 to 176 and fix it; never change the threshold.

**Focused checks:** the benchmark gate.

**Acceptance:** the gate passes and the figures are recorded in this file.
