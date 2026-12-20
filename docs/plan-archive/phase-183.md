# Phase 183: The Game Tab

> Part of [plan V63](../plan-v63.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V63 is the authority for what this phase builds. Decisions cited as `DC-V63-n` are in that file.

### Step 183.1 - Camera Speed And The Start Countdown

Status: complete. Dependencies: 181.1.

**Implementation prompt**

- Camera speed (DC-V63-13): replace `CAMERA_ROTATION_RADIANS_PER_SECOND` in `camera-rotation.ts` with the three named speeds (slow 1.5, normal 3.0, fast 4.5 radians per second, from D48) and pass the chosen one to `stepCameraRotation`. It applies at once. The camera is view-only, and a recording holds movement directions, so neither records nor replays change.
- Start countdown (DC-V63-14): `SessionController.start` uses 0 seconds when the option is off, the path Retry already takes. It applies to Training, Challenge and replays. Do not change `startCountdownSeconds` in the encounter data: that would change a fingerprint.
- `EncounterScreen` starts with the status "countdown" until the scene publishes its first view. With the countdown off, that overlay must not flash.
- Add the Game tab as the first tab, which is now the one the dialog opens on: Camera rotation (three radio buttons: Slow, Normal, Fast) and the "Start countdown" checkbox. Step 183.3 adds the speed slider above them.

**Focused checks:** failing tests first: one second of turning at each speed; a session started with the countdown off is playing at once with no simulated time passed; a replay started with it off plays to the same verified result; the countdown overlay is never rendered with it off.

**Acceptance:** both options work in all three modes and no rules version changed.

**Execution record:** `CAMERA_ROTATION_RADIANS_PER_SECOND` is now a slow/normal/fast record and `stepCameraRotation` takes the speed name (default normal). `SessionController.setOptions` carries the countdown switch; `EncounterScreen` draws the overlay only when the fight started with it on. The new `GameTab` is the first tab, and the dialog tests and specs that expected Graphics first now expect Game. The speed, countdown-off and overlay tests failed before the change.

### Step 183.2 - Player Speed In The Simulation, The Session And The Replay

Status: complete. Dependencies: 180.3.

**Implementation prompt**

Let an attempt run at another speed stat (DC-V63-8 to DC-V63-11).

- `CreateSimulationOptions` gains `playerSpeedStat?`. `createSimulation` validates it (whole, 0 to 75) and sets the new `PlayerState.speedTilesPerSecond` with the existing `derivePlayerStats`. `playerTravelTiles` in `conditions.ts` reads that field instead of `PALADIN_DERIVED_STATS`. Slowed, Paralyzed and honey keep their rules; at 0 SPD, Slowed changes nothing, because both are 4 tiles per second.
- Add `speedRulesVersion(base, speedStat)` beside `drillRulesVersion`: it returns the base at the Paladin's own speed, and the base plus `-spd<N>` otherwise. `createSimulation` applies it after the drill suffix.
- `SessionController` takes the speed for the next attempt and reads it only in `initialize`, so a change during a fight waits for the next start or retry (DC-V63-10). Applying a drill also starts a new attempt and takes it. A Challenge entry and a replay ignore the option.
- `ReplayFile` gains the optional `playerSpeedStat`, written only when it differs from the Paladin's. `formatVersion` stays 1. `validateReplayFile` accepts a whole number from 0 to 75 and refuses the field together with `challenge`. `ReplayPlayback` passes it to both of its simulations.
- Add the attempt's speed to `EncounterView`. The side menu shows it instead of `PALADIN_STATS.speed`.

Three test fixtures write a `PlayerState` by hand (`conditions.test.ts` twice, `health.test.ts` once) and need the new field.

**Focused checks:** failing tests first: travel in one second at 0, 41 and 75; the suffix at 60 and its absence at 41, with and without a drill; a change during a fight changes nothing until Retry; a Challenge entry stays at 41; a fight recorded at 60 replays to the same state step for step while the option says 20; the validator's refusals. The existing persistence fixtures and `simulation.test.ts` pass unchanged.

**Acceptance:** with no speed given, every state and every replay is the same as before. Then run `npm run bench` against the base commit and the benchmark gate once.

**Execution record:** `createSimulation` validates `playerSpeedStat`, sets `PlayerState.speedTilesPerSecond` and adds `speedRulesVersion` after the drill suffix. The limits and `isPlayerSpeedStat` moved to `stats.ts` (re-exported by `options.ts`) so that the simulation does not import the options. The session, replay file, validator, playback, `EncounterView` and side menu carry the speed. The new tests failed before the change. `session.spec.ts` gained the new player field in its reset snapshot. The benchmark has not been run.

### Step 183.3 - Records Per Speed And The Slider

Status: complete. Dependencies: 183.1, 183.2.

**Implementation prompt**

Keep records apart per speed and show which speed they belong to (DC-V63-11, DC-V63-12, DC-V63-35).

- `selectedRulesVersion` in `historyModel.ts` takes the speed, so the Training history and the results panel compare fights at the chosen speed. `ResultsPanel` uses the finished attempt's speed, not the current option.
- `describeRulesVersion` reads the suffix: "Killer Bee Queen, full fight, 60 SPD", and the same after a phase drill.
- Boss card times and the medals that read rules versions match the exact default version, so fights at another speed are left out already. Add tests that pin it; change no rule. The medal that counts every attempt still counts them, as it counts drills.
- `ReplayLibrary.offerBest` must refuse a fight at another speed: `isBetterRun` replaces the stored best whenever the rules version differs, so a fight at 60 SPD would delete the best run at 41. Saving by hand still works.
- Two checks call a replay outdated when its rules version differs from the current one: the card in `ReplaysScreen.tsx` and the notice in `EncounterScreen.tsx`. Both must compare with the version at the file's own speed. The replay card shows the speed when it is not 41.
- Game tab: a slider from 0 to 75 in whole steps showing "41 SPD (7.1 tiles/s)", the line "Applies from your next start or retry. Training only.", and a mark or text for the Paladin's own 41. `PaladinCard` on the Training page shows the chosen speed.

**Focused checks:** failing tests first for each bullet, above all that a fight at 60 SPD offered to the library leaves the stored best run in place, and that a replay at 60 SPD of the current rules is not called outdated.

**Acceptance:** a player can train at any speed, see those records apart from the others, and lose nothing recorded at 41 SPD.

**Execution record:** history, results, labels, the replay card and the replay notice use the fight's speed; `ReplayLibrary.offerBest` refuses another speed; the Game tab has the slider and `PaladinCard` shows the chosen speed. The new tests failed before the change, except the boss card and medal pins, which passed as the step expected. `PaladinCard` now has a test, so its test-presence allowlist entry was removed. An `App.test.tsx` case that looked for Mute without selecting the Sounds tab now selects it.
