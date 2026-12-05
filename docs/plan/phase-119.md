# Phase 119: Simulation Damage Events

> Step prompts for phase 119 of [plan v38](../plan-v38.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 119.` for it.

### Step 119.1 - Event Output And Weapon Damage Events

Status: pending. Dependencies: none.

**Implementation prompt**

Add the `SimulationEvent` union (D-38-1) with the `enemy-damaged` event (D-38-3) to `app/src/game/models.ts`, and an `events` array to the update's step result in `app/src/game/simulation/simulation.ts`, next to `acceptedHits` and `detonations`, which stay unchanged. Do not add it to `SimulationState` (D-38-2). In the weapon-zone loop (where `enemy.healthHp` is lowered), push an `enemy-damaged` event with `source: "weapon"`, `amountHp` the HP actually lost (D-38-4), `positionTiles` copied at that moment, `killed` true when health reaches 0, and the step's `elapsedSeconds`. Push it before the enemy is removed or replaced (the respawn-on-death `splice` and the `cleared` phase), so a killing blow always emits. Use one small helper to push events so later kinds reuse it.

**Focused checks:** failing-first tests that a hit emits the event with every field; a one-hit kill emits `amountHp` equal to the remaining health and `killed: true`; a kill after earlier damage emits only the last hit's loss; overkill is clamped; the respawn-on-death kill emits its event and the replacement enemy does not; an invulnerable or out-of-zone enemy emits nothing; the state, fingerprint and existing determinism tests are unchanged.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; no `rulesVersion` or fingerprint change.

### Step 119.2 - Phase-Entry Damage And Heal Events

Status: pending. Dependencies: 119.1.

**Implementation prompt**

Where a phase entry sets `enemy.healthHp` (`phases.ts`, the `enterAtHpFraction` set), emit through the same helper: an `enemy-damaged` event with `source: "other"` and `killed: false` when the reset lowers health (`amountHp` the HP lost), an `enemy-healed` event with a positive `amountHp` when it raises health, and nothing when health is unchanged (D-38-5, D-38-6). Pass the events list and `elapsedSeconds` through the existing call path without changing any rule. Draw nothing for a heal.

**Focused checks:** failing-first tests for a lowering reset, a raising reset and an unchanged one; `amountHp` is never negative; no gameplay value or phase behaviour changes.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; the existing determinism and fingerprint tests pass unchanged.
