# Phase 177: Switchyard Data

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file. Every number comes from plan V61's "Value Sheet"; read that section before writing data.

### Step 177.1 - Projectiles, Arena And Enemies

Status: pending. Dependencies: 172.1, 173.1, 176.1.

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

Status: pending. Dependencies: 177.1.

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
