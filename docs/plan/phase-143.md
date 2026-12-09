# Phase 143: Permanent Conditions And Bleeding

> Step prompts and execution records for phase 143 of [plan V47](../plan-v47.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 143.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-143.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Patience value sheet](../patience-encounter.md) for condition and damage values. Keep every mechanic generic and independent of encounter id.

### Step 143.1 - Add Permanent Conditions And Drought

Status: pending. Dependencies: 141.3.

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

### Step 143.2 - Add Non-Stacking Bleeding Damage Over Time

Status: pending. Dependencies: 143.1.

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

Use normalized raw-20 tick damage `20 * 775 / 900 = 17.222222...`; do not round it to an integer in data.

**Focused checks:** failing-first tests for direct-hit ordering, no immediate tick, exact 59/119/179 ticks and unrefreshed 180 expiry, three ticks before refresh, duration-only refresh without tick-phase reset, a refresh at update 100 expiring 180 updates later rather than at absolute 180 and continuing through tick 239, no stacking, new application after expiry, current Curse/defence interaction, in-combat timing, no `hitsTaken` increment, regeneration interaction and death before a later tick. Run focused condition/combat tests and `npx tsc -b`.

**Acceptance:** Bleeding exactly implements the unrefreshed three-tick lifecycle and duration-governed refresh/continuing-tick semantics through shared damage rules; no encounter branch or fake projectile damage exists; existing combat/condition tests pass. Phase-level `npm run verify`, benchmark and delegated mutation checks are required before completion.
