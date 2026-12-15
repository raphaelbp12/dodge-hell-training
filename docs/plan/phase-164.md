# Phase 164: Survive Clock And Zone

> Part of [plan V59](../plan-v59.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V59 is the authority for what this phase builds. Decisions cited as `DC-V59-n` are in that file.

### Step 164.1 - Survive Clock And Zone In The Simulation

Status: pending. Dependencies: none.

**Implementation prompt**

Give the simulation a survive clock that is separate from simulation time, and an optional zone that speeds it (DC-V59-13 to DC-V59-15).

- Add `surviveZone` to the authored encounter entry (`app/src/game/config/validate/encounter-data.ts`), to `EncounterConfig` (`app/src/game/config/encounter/types.ts`) and to the authored-to-runtime copy (`app/src/game/config/encounter/authored.ts`), with the shape in plan V59's "Target Data Shapes". Validate: `archetype` names an archetype the encounter can spawn; `radiusTiles` positive; `chargeSeconds` positive; `maxChargeSeconds` at least `chargeSeconds`; `clockMultiplier` an integer of at least 2.
- Add `surviveClockTicks` and `surviveZoneChargeSteps` to `SimulationState` (`app/src/game/simulation/state.ts`), both 0 in `createSimulation`. They are top-level numbers, so `cloneSimulation` copies them without change; add a test that proves it.
- In `advanceSimulation` (`app/src/game/simulation/simulation.ts`), once per fixed step and after movement: the player is inside the zone when the distance from the player's position to the position of the nearest live enemy of the zone's archetype is at most `radiusTiles`. Inside adds one to `surviveZoneChargeSteps`, outside subtracts one, clamped to zero and to `maxChargeSeconds` converted to steps. The zone is lit when the charge is at least `chargeSeconds` converted to steps. Then add `clockMultiplier` to `surviveClockTicks` when lit, and 1 otherwise. An encounter without a zone always adds 1.
- Replace the clear check's `state.elapsedSeconds` with `state.surviveClockTicks * fixedStepSeconds`. Leave `ticksElapsed` and `elapsedSeconds` untouched: every cadence, phase timer and enemy age keeps reading them.

The rules fingerprint already hashes the encounter entry, so a `surviveZone` on a shipped encounter will change that encounter's hash. No shipped encounter gets one in this step.

**Focused checks:** write the failing tests first, beside `app/src/game/simulation/survive-goal.test.ts`. Cover: without a zone, every shipped survive encounter clears on the same step as before this change; with a zone, the charge rises inside and falls outside by one step per step and stays within its clamps; the lit threshold; the clock adding the multiplier only while lit; the exact clearing step for a player who never enters, one who stays inside from the start, and one who leaves after lighting it; the boundary distance counting as inside; no live enemy of the archetype meaning outside; each validation rule; a death on the clearing step still winning; determinism of a re-run with the same seed and inputs. Run those files and `npx tsc -b`.

**Acceptance:** an encounter with a `surviveZone` clears early by exactly the steps the lit zone added; an encounter without one is behaviour-identical and its fingerprint is unchanged; `npm run bench` against `main` passes the benchmark gate.

**Execution and verification**

Added `surviveZone` (type `SurviveZone` in `config/encounter/types.ts`) to `EncounterConfig`, the authored entry (`validate/encounter-data.ts`, with the numeric rules) and `authored.ts`; `validateEncounterConfig` rejects an archetype the encounter does not have. `SimulationState` gained `surviveClockTicks` and `surviveZoneChargeSteps` (0 in `createSimulation`); `advanceSurviveClock` in `simulation.ts` runs once per step after movement, and the clear check reads `surviveClockTicks * fixedStepSeconds`. Tests: `simulation/survive-zone.test.ts` (18 tests, run before the change and seen failing: charge, lit threshold, exact clearing steps 600 / 360 / 599, boundary, no enemy, validation, clone, determinism; the no-zone, death-wins and determinism cases passed at once because they describe unchanged behaviour). Checks run: `npx vitest run` on that file, `survive-goal.test.ts` and `src/game/config` (all pass), `npx tsc -b` clean. Choices: archetype existence is checked in `validateEncounterConfig` (the authored reader has no archetype list); a hand-built config skips the numeric rules, only authored data is checked. No new simulation module, so no Stryker shard change. `rules-fingerprint.json` and shipped data untouched. `npm run bench` not run (out of scope for this run).


### Step 164.2 - Survive Clock In The HUD, Results And History

Status: pending. Dependencies: 164.1.

**Implementation prompt**

Make every place that compares or shows a time against `surviveSeconds` read the survive clock (DC-V59-16).

- Publish `surviveClockSeconds` and the zone's state (charge as a fraction of `chargeSeconds`, clamped to 1, and whether it is lit; `null` without a zone) on the encounter view built in `app/src/game/phaser/encounter.ts`, with matching defaults in `app/src/test/encounter-view.ts` and `app/src/ui/EncounterScreen.tsx`.
- `app/src/ui/challenge/ChallengeHud.tsx`: the remaining time and both bars use the survive clock. While the zone is lit, show `x2` beside the remaining time.
- `AttemptResult` (`app/src/game/session/session.ts`) gains `surviveClockSeconds`. `app/src/ui/ResultsPanel.tsx` and `app/src/ui/SessionRail.tsx` show it against the goal.
- `app/src/storage/attempts.ts`, `app/src/ui/historyModel.ts` and `app/src/ui/achievements/medals.ts`: the stored attempt gains an optional `surviveClockSeconds`; a best survive time or a medal threshold reads it and falls back to `elapsedSeconds` when it is absent.

Elapsed real time stays what replays, the time counter and every other display use. Do not change the replay format.

**Focused checks:** failing tests first for: the HUD's remaining time following the clock and not elapsed time while a zone is lit; `x2` shown only while lit; a cleared zone run reported as reaching the goal although its elapsed time is shorter; an old stored attempt without the field still ranked and medalled by its elapsed time. Run the changed UI and storage test files and `npx tsc -b`.

**Acceptance:** in a zone encounter the HUD, results and history agree with the simulation's clear; nothing changes for a stored attempt or an encounter without a zone.

**Execution and verification**

`AttemptResult.surviveClockSeconds` (optional, see choices), `EncounterView.surviveClockSeconds` and `surviveZone` (`{ chargeFraction, lit } | null`, built by `surviveView` in `phaser/encounter.ts`, defaults in `test/encounter-view.ts` and `EncounterScreen.tsx`). `ChallengeHud` remaining time and both bars read the survive clock; `x2` shows in the rail and the survive bar while lit. `ResultsPanel` shows the survive clock against the goal and compares with it. `storage/attempts.ts` gained an optional validated `surviveClockSeconds`, `surviveSecondsOf` (falls back to elapsed time) used by `retainedBestSeconds`, the history sparkline and medals. Tests added and seen failing first: ChallengeHud clock and x2, ResultsPanel survive-clock display, medals, retained best, session result field. Existing ChallengeHud and ChallengeScreen tests that drove the countdown with `elapsedSeconds` now set `surviveClockSeconds` (deliberate behaviour change); one test title was renamed with `sed -i`. Checks: vitest on `src/ui`, `src/storage`, `src/game/session`, `src/game/replay`, `src/App*.test.tsx` all pass; `npx tsc -b` clean. Choices: `AttemptResult.surviveClockSeconds` is optional so about 30 existing fixtures need no change (consumers fall back to elapsed time); `SessionRail` needed no edit because its goal block is `RailGoal`, and its time counter stays elapsed time; replay format untouched.

Repair (found in phase 165's run): the first version wrote `surviveClockSeconds` into every `AttemptResult`, so the Patience test "the attempt is endless ..." saw an extra key and "every existing encounter is behaviour-identical" (DC-V59-16) did not hold. `SessionController` now adds the key only when its configuration has a `surviveZone`; without one the result object is exactly what it was before phase 164 and every reader keeps falling back to `elapsedSeconds`. Tests, seen failing first in `session.test.ts`: the death-result test now asserts the key is absent for the default encounter, and a new test asserts a zone configuration's result carries it. `patience-encounter.test.ts` was not edited; it and `src/game/session` pass (88 tests).


### Step 164.3 - Draw The Zone

Status: pending. Dependencies: 164.1.

**Implementation prompt**

Draw a `surviveZone` on the floor in `app/src/game/phaser/` beside the existing enemy decoration: a translucent greenish disk of `radiusTiles` centred on each live enemy of the zone's archetype, with a thin edge in the same green (DC-V59-24). Edge and fill grow with the charge fraction and are strongest when lit (fill at most about 0.25 opacity so bullets stay readable). Draw it on the floor under enemies and projectiles. Small "+" and hourglass icons (a pool of at most 10, Graphics shapes, visual randomness only) rise inside it and fade, faster when lit; while lit the player has a soft green glow under its sprite. Under reduced motion: the disk and a steady glow, no icons, no pulsing.

The green is `zoneGreen` in `app/src/game/phaser/fx/decor/palette.ts`.

**Focused checks:** a failing test first that the renderer fills one disk per zone enemy at the authored radius and draws none without a zone, that its opacity grows with the charge and peaks when lit, that the particle pool is bounded and fades, and that the player glow shows only when lit. Run the changed renderer test file and `npx tsc -b`.

**Acceptance:** a zone is visible, follows its enemy, and shows its charge and lit state; an encounter without a zone draws nothing new.

**Execution and verification**

New `phaser/survive-zone-ring.ts` (`drawSurviveZone`), called in `ArenaRenderer.drawWorld` before bodies on the `bodies` layer (depth 1, under projectiles): one stroked ring of `radiusTiles` per live zone enemy, no fill, alpha from 0.2 to 0.8 with the charge fraction, `decorColours.lilac` unlit and `decorColours.gold` lit. It has no animation, so reduced motion needs no branch. Tests in `phaser/survive-zone-ring.test.ts` (ring count, radius and position, no fill, nothing without a zone, alpha and lit colour), run before the module existed and seen failing. Checks: `npx vitest run src/game/phaser` (357 pass), `npx tsc -b` clean. Not run: `npm run verify`, Playwright, mutation, bench.

