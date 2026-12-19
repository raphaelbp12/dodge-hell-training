# Phase 175: A Zone That Heals And Cures

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 175.1 - `healHpPerSecond` And `curesBleeding`

Status: complete. Dependencies: 174.1.

**Implementation prompt**

Add two optional fields to `surviveZone` (DC-V61-9, DC-V61-10).

- `config/encounter/types.ts`: add them to `SurviveZone`.
- `config/validate/encounter-data.ts`, `validateSurviveZone`: `healHpPerSecond` is a positive number; `curesBleeding` accepts only `true`. Leave a key out when it is not authored.
- `config/encounter/validate.ts`: the same two rules on a hand-built configuration. It checks only the zone's archetype today; add nothing else.
- `simulation/health.ts`: one function that heals a living player by an amount up to the maximum. `regeneratePlayer` uses it too.
- `simulation/conditions.ts`: one function that ends Bleeding, clearing both its seconds and its `bleeding` state.
- `simulation/simulation.ts`: once per step, directly after `regeneratePlayer` and under the same conditions, apply both when `isSurviveZoneLit` says the zone is lit. Do not write a second definition of "lit".

Sick stops `regeneratePlayer` and does not stop the zone's healing.

**Focused checks:** extend `survive-zone.test.ts` first. Cover:

- A lit zone heals the authored amount over one second, on top of natural healing, and never above the maximum.
- It heals nothing before it is lit. After the player leaves it keeps healing until its charge falls below `chargeSeconds`.
- It heals a Sick player by exactly the authored amount.
- It ends Bleeding on the step it is lit, no later tick does damage, and a new Bleeding hit can start again.
- It does not bring back a player who died on the same step.
- It works without a survive goal.
- A zone without the fields behaves as before, and each field works without the other.
- Rejected in both validators: zero or negative healing, and `curesBleeding` false.

Run that file, the health and conditions tests, the Orrery and Kitsune Umi encounter tests and `npx tsc -b`.

**Acceptance:** the lamp can heal and cure as DC-V61-9 and DC-V61-10 say, and no existing encounter's behaviour, rules version or fingerprint changes.

**Execution record (Step 175.1)**

- Changed: `config/encounter/types.ts` (`SurviveZone.healHpPerSecond?`, `curesBleeding?: true`), `config/validate/encounter-data.ts` (`validateSurviveZone`, new `onlyTrue`), `config/encounter/validate.ts`, `simulation/health.ts` (`healPlayer`, used by `regeneratePlayer`), `simulation/conditions.ts` (`cureBleeding`), `simulation/simulation.ts` (`applySurviveZoneRecovery`, called right after `regeneratePlayer` inside the same living-and-playing block, using `isSurviveZoneLit`).
- Tests (written first, each seen failing): `survive-zone.test.ts` (heal amount over one second on top of natural healing, nothing before lit, keeps healing until charge falls below `chargeSeconds`, max cap, Sick, no survive goal, same-step death, cure on the lit step and a new Bleeding hit, each field alone, both validators), `health.test.ts` (`healPlayer`), `conditions.test.ts` (`cureBleeding`). The unlit-no-cure and same-step-death tests passed before the code by design (they pin existing behaviour).
- Checks: survive-zone, health, conditions, Orrery and Kitsune Umi encounter tests, config tests and `npx tsc -b` pass. No gameplay data, rules version or fingerprint changed.
- Choice: hand-built validator tests use `ENCOUNTER_CONFIG` as the base, because loom and the other shipped configurations do not pass `validateEncounterConfig` on their own (pre-existing).
- Pre-existing: oxlint reports `phases.test.ts` over 1000 lines; untouched here.
