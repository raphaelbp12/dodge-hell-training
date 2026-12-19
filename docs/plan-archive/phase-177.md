# Phase 177: Switchyard Data

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file. Every number comes from plan V61's "Value Sheet"; read that section before writing data.

### Step 177.1 - Projectiles, Arena And Enemies

Status: complete. Dependencies: 172.1, 173.1, 176.1.

**Implementation prompt**

Author the data from the value sheet. Use Foundry's files as the model for an original encounter, `orrery-lamp.json` for a lamp and `orrery-cage-post-inner.json` for a hidden post, for their shape only. Take no value or layout from another encounter, from the `extracted-exalted-sanctum` folder, from the wiki or from another game.

- `app/src/game/data/arena.json`: add `switchyard-octagon`.
- `app/src/game/data/projectiles.json`: add the eleven projectiles.
- `app/src/game/data/projectile-appearances.json`: add an appearance for each, reusing a template where the body size and shape match, with the colours of the "Look" table. Raise `expectedAppearanceCount` and `expectedAppearanceTemplateCount` in `app/src/game/config/validate/appearance.ts` by the number added.
- `app/src/game/data/enemies/`: add `switchyard-shunter.json`, `switchyard-signal.json`, `switchyard-wagon.json` and `switchyard-post.json` in the canonical text that `data.test.ts` requires.
- `app/src/game/config/data.ts`: add the import and the `AUTHORED_MONSTER_FILES` entry for each.
- `app/src/game/phaser/fx/decor/looks.ts`: add a `LOOKS` entry for each enemy that `looks.test.ts` requires, using an existing kind until phase 178.

Update the existing tests that state a catalogue count: `data.test.ts`, `validate/appearance.test.ts`, `probabilistic-bounds.test.ts`, `research/taggingOptions.test.ts`, `research/studyExport.test.ts` and `research/export-contract.test.ts`.

**Focused checks:** write `app/src/game/config/switchyard-data.test.ts` first, modelled on `foundry-data.test.ts`. Check every projectile, body, phase, sub-phase, spawn and attack against a `SHEET` constant. Also compute from the data, rather than copy:

- The turntable's second leg circles at 3 tiles, and the iris goes from radius 8 to between 1.4 and 1.6 without growing.
- Each ring's spacing is below the player's 0.556 tiles where the sheet says it is closed, and each opening is at least 2 tiles wide.
- `freight-spray` starts one crate flight after `freight-blast` and shares its origins.
- The lamp's line in phase 4 is always inside the band.

Run that file, the data and validation suites, `arena-staircase.test.ts`, `looks.test.ts`, the three research files and `npx tsc -b`.

**Acceptance:** the new data validates and matches the value sheet, and no existing data changed.

### Step 177.2 - Encounter Entry And The Fight Test

Status: complete. Dependencies: 177.1.

**Implementation prompt**

Register the encounter and prove the fight.

- `app/src/game/data/encounter.json`: add `encounters.switchyard` from the value sheet.
- `app/src/game/data/difficulties.json`: add its block. `difficultiesVersion` does not change.
- Add only Switchyard's entries to `rules-fingerprint.json` and `difficulties-fingerprint.json`.
- `app/src/ui/home/bossCards.ts` and `bossEmblems.ts`: add the card after Foundry, and the emblem.
- `app/src/ui/achievements/medals.ts`: rename "Ten Crowns" to "Eleven Crowns", keep the id, and update the comment and tests (DC-V61-16).
- Update the tests that state the number of encounters: `config.test.ts`, `patience-data.test.ts`, `difficulties.test.ts`, `probabilistic-bounds.test.ts`, `bossCards.test.ts`, `BossSelect.test.tsx` and `medals.test.ts`.

Do not add Switchyard to any file in `app/src/game/data/playlists/`.

**Focused checks:** write `app/src/game/simulation/switchyard-encounter.test.ts` first, modelled on `foundry-encounter.test.ts`: drive the real simulation through movement and aim, and edit no enemy. Cover:

- A player who does nothing but live passes the four phases at 60, 120 and 180 s and clears at 240 s.
- Constant striking in phase 1 and constant lamp time in phase 2 each end the phase in close to half its time.
- The Shunter stands on each platform in order, and a turntable ring starts at each stop, around that platform.
- Phase changes cause no jump in the Shunter's position.
- The player is Sick in phases 2 and 4 only, and the lit lamp still heals.
- A spur makes the player bleed and the lit lamp ends it.
- The lamp visits its four stops, and shuttles in phase 4.
- Both rails start 3 s into phase 4 wherever phase 3 ended. The test ends phase 3 at two different platforms.
- Every blast in phase 4 lands on the step its four shots appear.
- At no time are more than 3 minions alive.

Then show the fight: capture one screenshot of each phase on the paused clock into `app/switchyard-shots.local`, and record the folder and the `npm run dev` command in this file.

**Acceptance:** Switchyard can be played from start to clear in Training, the tests above pass, every other encounter's fingerprint is unchanged, and the screenshots exist for the owner.

## Execution record

Implemented in one pass for steps 177.1 and 177.2. No status was changed.

**Tests written first and seen failing.** `app/src/game/config/switchyard-data.test.ts` (74 tests, failed at import because the four archetypes did not exist) and `app/src/game/simulation/switchyard-encounter.test.ts` (16 tests, failed because `encounterConfigOf("switchyard")` threw; four of them then failed for mistakes of the test itself, which were fixed in the test and not in the data). The existing count tests were updated to the new numbers and each was seen failing before: `data.test.ts`, `probabilistic-bounds.test.ts`, `config.test.ts`, `patience-data.test.ts`, `taggingOptions.test.ts`, `studyExport.test.ts`, `export-contract.test.ts`, `bossCards.test.ts`, `BossSelect.test.tsx`, `medals.test.ts` and `survive-zone.test.ts` (it states which encounters ship a zone and a survive goal). `difficulties.test.ts` needed no change: Switchyard is a survive encounter and the test lists defeat encounters only. `validate/appearance.test.ts` needed none either (see "Choices").

**Data.** `arena.json` (`switchyard-octagon`), `projectiles.json` (eleven), `projectile-appearances.json` (eleven), `enemies/switchyard-{shunter,signal,wagon,post}.json` (canonical text), `encounter.json` and `difficulties.json` (`switchyard`), both fingerprint files (Switchyard's entry only), `config/data.ts`, `validate/appearance.ts` (`expectedAppearanceCount` 58 to 69), `phaser/fx/decor/looks.ts`, `ui/home/bossCards.ts`, `bossEmblems.ts` and `ui/achievements/medals.ts` ("Eleven Crowns", id unchanged, DC-V61-16). Switchyard is in no playlist.

**Choices.**
- No new appearance template: the eleven appearances reuse `foundry-rivet` (bolt, points, rail), `foundry-cog` (turntable, iris, spur, flare, peg), `loom-orb` (wagon shot) and `foundry-slag` (crate), so `expectedAppearanceTemplateCount` stays 35 and `validate/appearance.test.ts` is unchanged.
- The Shunter's phases 1 and 3 have `stationary` as their own movement, with the platforms in the sub-phases; the post's two `rail` attacks share one id because attack ids are unique per phase only.
- The crates' sixteen origins are listed x outer, y inner; the wall's thirty origins are written out.
- Switchyard's recorded shard bounds are 14,888 and 863,504; every other encounter's bounds rose with the shared catalogue, as in plan V60, and its own data and fingerprint are unchanged.
- The fight test parks the player at (7, 7) in the whole-fight run so that neither the lamp nor the sword touches it; the lamp-heal and Bleeding tests place the player on the lamp. No test edits an enemy.
- The Bleeding test applies the spur's own condition at charge step 60 to prove the lit lamp ends it; a separate part proves a real spur hit makes the player bleed.

**Deviations from the Value Sheet.** None in the data. The sheet's gap widths (turntable 3.48, iris 5.78 and 3.17) are not copied: the test computes them as chord minus body width (3.2, 5.5 and 3.0), and all are at least 2 tiles. The iris spacing at radius 6 is 0.5457 tiles, below 0.556 by 0.01.

**Findings.** The iris ends at radius between 1.4 and 1.6, never grows, and the turntable circles at 3.000. Both rails start exactly 180 steps into phase 4, and every blast lands on the step its four shots appear, in all runs.

**Review fixes.** An acceptance review found that every `edge-burst` fired from (7, 7): `enterSubPhase` rebuilt the cadence clocks at each stop, so `volleysFired` went back to 0. Decision: the Value Sheet and the Switchyard data do not change. A phase that continues into its next sub-phase now carries the `volleysFired` of a phase-level cadence attack with ordered `volleyOrigins` (no `selection`, no `randomSets`) and sets `volleysAtEpoch` to the same number, so its timing restarts at each stop as before while its place in the list continues (`simulation/phases.ts`). No other enemy data has a phase with sub-phases and such an attack; Queen, Foundry and the other Switchyard enemies are unchanged. Tests: a fight test in `switchyard-encounter.test.ts` (corners (7, 7), (-7, 7), (-7, -7), (7, -7), (7, 7) at 4, 10, 16, 22 and 28 s, each warning at the place it fires from) and four tests in `volley-origins.test.ts` (carry, restart without order or with random selection, marked attack, fresh entry), each seen failing first where it asserts the new behaviour. Two assertions that could not fail were removed or made real: the pure call compared with itself in `layout.test.ts`, and the lamp's rest times in `switchyard-data.test.ts`, now computed from the authored stops and speeds.

**Screenshots.** `app/switchyard-shots.local/` holds `1-marshalling.png`, `2-signals.png`, `3-points.png` and `4-night-freight.png`, one per phase on the paused clock (phase drills, 11 to 14 s in, player in god mode), plus the throwaway spec and config that made them. Play it with `npm run dev` from `app/`, then open the printed address with `?encounter=switchyard` appended after the base path `/dodge-hell-training/` (or pick Switchyard on the Training page). The enemies still use the shadow-only `generic` look until phase 178.

**Checks run.** `npx vitest run` on `src/game/config`, `src/research`, `src/ui`, `src/game/phaser` and the two simulation files (3,766 tests passed), `npx tsc -b` and `npx oxlint` on the changed folders: clean. `npm run verify`, the mutation diff, the full browser suite and the benchmark were not run.
