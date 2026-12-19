# Phase 174: Striking Speeds The Survive Clock

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 174.1 - The `strikeClockMultiplier` Field

Status: complete. Dependencies: none.

**Implementation prompt**

Add the optional phase field `strikeClockMultiplier` (DC-V61-6 to DC-V61-8). Follow `exitAfterClockSeconds` through the code: it touches the same places.

- `config/validate/monster.ts`, `config/encounter/types.ts` and `authored.ts`: add the field to `AuthoredPhase` and `PhaseSpec` and carry it in `phaseSpecFromAuthored`, leaving the key out when it is not authored. It must be an integer of at least 2, the rule `surviveZone.clockMultiplier` has. Use one shared check for both fields.
- `config/encounter/validate.ts`: enforce the same rule on a hand-built configuration.
- `simulation/combat.ts`: move the hit-zone overlap test out of `applyWeaponDamage` into one exported function that says whether the sword touches a given enemy for a given aim. It returns false for an absent or non-finite aim and for an invulnerable enemy. `applyWeaponDamage` uses it, and its behaviour does not change.
- `simulation/survive-zone.ts`: `surviveClockStepTicks` also takes the strike multiplier in force, 1 when there is none, and returns the larger of it and the zone's. Without `surviveSeconds` it still returns 1.
- `simulation/state.ts` and `simulation.ts`: keep the strike multiplier of the last step in the state, starting at 1. `advanceSurviveClock` receives the step's aim and sets it from the primary enemy's current phase. It runs after movement, so it sees the same positions as the weapon damage of that step. An encounter without a zone must also use the multiplier; today it returns early.
- `phaser/view.ts`: pass the stored multiplier, so the HUD's existing "x2" shows for strikes too.

**Focused checks:** extend `survive-zone.test.ts` and `clock-phase.test.ts` first. Cover:

- On a boss without health, one second of contact with the field at 2 adds two seconds to the clock, and one second without contact adds one.
- A phase with `exitAfterClockSeconds` ends in half the time under constant contact.
- No effect in a phase without the field, with no aim, out of reach, while the boss is invulnerable, or without a survive goal.
- With the zone lit and a strike on the same step, the larger multiplier applies. Test both orders, 2 with 3 and 3 with 2.
- Touching a minion does not count.
- Weapon damage on an enemy with health is the same as before.
- The HUD view reports the multiplier.
- Rejected in both validators: 1, 1.5 and text. Accepted: 2 and 3, and a phase that has the field without a zone in the encounter.

Run those files, the combat tests, `view.test.ts` and `npx tsc -b`.

**Acceptance:** striking speeds the clock exactly as DC-V61-6 to DC-V61-8 say, weapon damage is unchanged, and no existing encounter's rules version or fingerprint changes.

**Execution record (step 174.1, implementer)**

- Changed: `config/validate/primitives.ts` (shared `clockMultiplier` check, now used by `surviveZone.clockMultiplier` and the phase field), `config/validate/monster.ts`, `config/encounter/types.ts`, `authored.ts`, `validate.ts`, `simulation/combat.ts` (exported `weaponTouchesEnemy`, used by `applyWeaponDamage`), `survive-zone.ts` (third parameter, larger of the two multipliers, 1 without `surviveSeconds`), `state.ts` and `simulation.ts` (`strikeClockMultiplier`, set before the zone early return from the primary's phase), `phaser/view.ts`.
- Tests: `clock-phase.test.ts` (strike clock, half-time exit, no-effect cases, both orders, minion, view, authored and runtime validators), `survive-zone.test.ts` (`surviveClockStepTicks`), `weapon-damage.test.ts` (`weaponTouchesEnemy`, damage unchanged). Each behavioural test was seen failing first; the negative and regression cases (no effect, unchanged damage) pass by design.
- Checks run: the files above, `src/game/config`, `src/game/bot`, orrery, kitsune and view tests (1575 passed), `npx tsc -b` clean. No data, `rulesVersion` or fingerprint changed.
- Choices: `applyWeaponDamage` keeps its own aim early return (it also skips the post-loop cleanup); the strike multiplier is a required third argument; the runtime validator reuses the authored `clockMultiplier` check, so its message starts "Authored data strikeClockMultiplier".
- Status unchanged: step 174.1 stays pending.
