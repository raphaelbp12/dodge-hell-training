# Phase 143: Permanent Conditions And Bleeding

> Step prompts and execution records for phase 143 of [plan V47](../plan-v47.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 143.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-143.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Patience value sheet](../patience-encounter.md) for condition and damage values. Keep every mechanic generic and independent of encounter id.

### Step 143.1 - Add Permanent Conditions And Drought

Status: complete. Dependencies: 141.3.

**Implementation prompt**

Implement DC-V47-4 without overloading finite condition durations:

- Add optional encounter-authored `permanentConditions` and validated condition keys.
- Add explicit permanent-condition state on the player, checked by `hasCondition` independently of timed seconds. Do not use infinity or a huge duration.
- Include permanent conditions in `visibleConditions`, inspection, HUD chips and Controls descriptions as `Until death`; ticking never expires them.
- Add Drought as an inert condition key with the owned label/description. Silenced remains inert. Permanent Sick must activate the existing regeneration suppression.
- New simulation/reset paths construct permanent state from the encounter; retries and other encounters must not leak it.
- No purification, ability, potion, healing item or phase transition is added.

Do not author Patience data until phase 144; use synthetic configurations for tests.

**Focused checks:** failing-first tests for permanent Sick/Silenced/Drought presence, Sick regeneration suppression, no expiry over long runs, visible `Until death` presentation, Drought's inert behaviour, reset isolation and rejection of unknown/duplicate permanent keys. Existing timed conditions must tick exactly as before.

**Acceptance:** permanent conditions are explicit typed state shared by simulation and HUD; Drought is tracked without speculative potion mechanics; existing condition behaviour is unchanged; focused tests and typecheck pass.

**Execution and verification**

Added `drought` (inert) and `bleeding` (active) condition keys with labels and descriptions, `PlayerState.permanentConditions` (copied from the optional `EncounterConfig.permanentConditions` / authored `permanentConditions`, checked by `hasCondition` beside the untouched timed seconds), `VisibleCondition.permanent` with `UNTIL_DEATH_LABEL` and `conditionChipLabel` used by the HUD chip and `ConditionList`. `validatePermanentConditions` rejects unknown, duplicate and `bleeding` keys (a bare key has no tick damage; smaller option taken) in authored data and `validateEncounterConfig`. The Controls dialog is encounter-independent, so it lists Drought and Bleeding and appends `Duration when permanent: Until death.` to the description of every permanent-capable condition (all but timed-only Bleeding); the live condition list and chips show `Until death` for active permanent conditions. Tests: `ControlsDialog.test.tsx`, `permanent-conditions.test.ts`, `config/validate/conditions.test.ts`, `ConditionList.test.tsx` (all seen failing first). Existing condition fixtures gained the new fields. `npx tsc -b` and `npm run lint` pass.

Acceptance: permanent state is explicit typed state used by simulation and HUD (tests on presence, no expiry over 7200 steps, Sick regeneration suppression, `Until death` list and chip, inert Silenced/Drought, no leak across simulations); Drought is tracked only; existing condition tests pass unchanged apart from the two new zero keys. The phase-level `npm run verify`, benchmark and delegated mutation checks were not run and remain required.

### Step 143.2 - Add Non-Stacking Bleeding Damage Over Time

Status: complete. Dependencies: 143.1.

**Implementation prompt**

Implement DC-V47-14 using the owned three-tick contract:

- Add Bleeding as an active condition with label `Bleeding` and description `Deals its authored damage once per 60 effect updates; does not stack.`
- Author Bleeding as `{ key: "bleeding", seconds: 3, tickDamageHp }`; Bleeding alone requires `tickDamageHp` and every other condition rejects it.
- Keep `conditionSeconds.bleeding` canonical for remaining duration, visibility, `hasCondition` and expiry. Separate typed Bleeding state stores only `updatesProcessed` and `tickDamageHp`, never a duplicate remaining-duration field.
- Direct red-hit damage resolves before Bleeding is applied/refreshed.
- Initialize `updatesProcessed = 0` and increment once per fixed effect update. No immediate tick occurs; tick when the incremented count modulo 60 is 59. An unrefreshed effect ticks at 59/119/179 and expires by remaining duration at update 180.
- Expiry is governed by canonical remaining duration, never an absolute update-count cap. Reapplication while active resets only remaining duration to three seconds; do not stack, reset update phase or replace tick damage. Continue later ticks at updates 239/299/etc. until the refreshed duration expires. After expiry, a new application starts at update zero.
- Factor shared player-damage application so ticks use current defence, Exposed/Cursed, in-combat/regeneration timing and death handling, while only direct hits increment `hitsTaken` or create projectile-hit records.
- Ensure death stops later ticks and attempt results remain elapsed-time-only.

Use the real raw-20 tick damage `tickDamageHp: 20` (owner decision 2026-12-10 replaced the earlier `20 * 775 / 900` scale); do not round it to an integer in data.

**Focused checks:** failing-first tests for direct-hit ordering, no immediate tick, exact 59/119/179 ticks and unrefreshed 180 expiry, three ticks before refresh, duration-only refresh without tick-phase reset, a refresh at update 100 expiring 180 updates later rather than at absolute 180 and continuing through tick 239, no stacking, new application after expiry, current Curse/defence interaction, in-combat timing, no `hitsTaken` increment, regeneration interaction and death before a later tick. Run focused condition/combat tests and `npx tsc -b`.

**Acceptance:** Bleeding exactly implements the unrefreshed three-tick lifecycle and duration-governed refresh/continuing-tick semantics through shared damage rules; no encounter branch or fake projectile damage exists; existing combat/condition tests pass. Phase-level `npm run verify`, benchmark and delegated mutation checks are required before completion.

**Execution and verification**

`PlayerState.bleeding` holds only `updatesProcessed` and `tickDamageHp`; `conditionSeconds.bleeding` stays the sole duration. `applyConditions` creates the state on a fresh application and only refreshes the duration while active; `tickConditions` counts one update per fixed step and returns the raw tick damage at counts 59 mod 60, which `simulation.ts` applies through the new shared `applyPlayerDamage` (also used by `applyAcceptedHit`), so ticks use current defence, Exposed/Cursed, combat timing and death handling but never touch `hitsTaken` or accepted-hit records; god mode takes no tick. Bleeding expiry uses a residue bound of 1e-6 step because 180 subtractions of 1/60 otherwise leave a residue that misses update 180; other conditions keep their exact tolerance. `validateConditions` requires a positive `tickDamageHp` on `bleeding` and rejects it elsewhere. Tests in `bleeding.test.ts` (seen failing first): direct-hit-before-bleeding ordering, no immediate tick, ticks at 59/119/179 and expiry at 180, refresh at 100 giving ticks 119/179/239 and expiry at 280, refresh at 170, new application after expiry, defence/Exposed/Cursed/armor-broken tick amounts (the Paladin's defence 32 makes the base tick 2 HP), in-combat timing, regeneration, lethal tick and no later tick, god mode, and uneven frame lengths matching steady stepping at every frame boundary. `npx tsc -b` and `npm run lint` pass.

Acceptance: all met per the tests above; no encounter branch or fake projectile exists. The phase-level `npm run verify`, benchmark and delegated mutation checks were not run and remain required.
