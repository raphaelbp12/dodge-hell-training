# Phase 169: Foundry Data

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file. Every number comes from plan V60's "Value Sheet"; read that section before writing data.

### Step 169.1 - Projectiles, Arena And Enemies

Status: complete. Dependencies: 168.1.

**Implementation prompt**

Author the Foundry data from the value sheet. Use `loom-core.json` as the model for an original boss with placed minions and `miasma-yellow-aoe` in `projectiles.json` for a bomb with `rangeTiles` 0. Do not take any value or layout from another encounter, from the `extracted-exalted-sanctum` folder or from another game (DC-V60-1).

- `app/src/game/data/arena.json`: add `foundry-octagon`.
- `app/src/game/data/projectiles.json`: add the four projectiles, each with `source: "trainer-authored, plan V60"`.
- `app/src/game/data/projectile-appearances.json`: add one template and one appearance for each, and raise `expectedAppearanceCount` and `expectedAppearanceTemplateCount` in `app/src/game/config/validate/appearance.ts` by the number added.
- `app/src/game/data/enemies/`: add `foundry-crucible.json` and `foundry-furnace.json` in the canonical `JSON.stringify(value, null, 2)` text that `data.test.ts` requires. Phase 3 carries `exitWhenSpawnsDestroyed: true` and spawns the three furnaces with `offsets-from-owner` and `despawnOnExit: false`.
- `app/src/game/config/data.ts`: add the import and the `AUTHORED_MONSTER_FILES` entry for each enemy file.
- `app/src/game/phaser/fx/decor/looks.ts`: add a `LOOKS` entry for each enemy, as `looks.test.ts` requires, using an existing kind until phase 170.

**Focused checks:** write `app/src/game/config/foundry-data.test.ts` first, modelled on `loom-bullets.test.ts`: a `SHEET` constant with each projectile's values, both healths, the furnace offsets and the phase table, checked against the validated catalogue. Assert that `swing-back` starts at the angle where `swing-out` ends, computed from the rates and durations in the data. Run that file, the data and validation suites, `looks.test.ts` and `npx tsc -b`.

**Acceptance:** the new data validates and matches the value sheet, and no existing data changed.

**Execution and verification**

Added `foundry-octagon` to `arena.json`; `foundry-cog`, `foundry-rivet`, `foundry-ember` and `foundry-slag` to `projectiles.json` with `source: "trainer-authored, plan V60"`; four templates and four appearances (the slag is a bomb frame, `frameOuterPixels` as `bomb-explosion`; cog and ember 4 x 4 pixels, rivet 5 x 3, so each is drawn within 0.1 tile of its body); `foundry-crucible.json` and `foundry-furnace.json`; the two `AUTHORED_MONSTER_FILES` entries; and two `LOOKS` entries (`generic`, accent `brass`). `expectedAppearanceCount` 54 to 58 and `expectedAppearanceTemplateCount` 31 to 35. Every value is the sheet's; `cadence` entries use `shotsPerBurst` 1 and a `shotIntervalSeconds` equal to the cooldown (the field is required and unused with one shot).

`app/src/game/config/foundry-data.test.ts` (29 tests) was seen failing first (`foundry-crucible` undefined). It covers each projectile, the slag bomb, appearances and sizes, the arena, both bodies and healths, both phase tables, the furnace offsets, every attack's pattern and cadence, and that `swing-back` starts where `swing-out` ends (0 + 32 x 4 s = 128 degrees, rate negated, and ends back at 0).

Existing tests that state a catalogue count were updated, because the new data changes the count and not behaviour: `data.test.ts` (58 appearances, 35 templates, `foundry-` excluded from the Queen's list), `validate/appearance.test.ts` (four templates in the fixture) and `probabilistic-bounds.test.ts` (the eight existing encounters' recorded bounds rise, as every earlier catalogue addition did; the comment says so).

Checks: `foundry-data.test.ts`, `src/game/config` (68 files, 1339 tests), `looks.test.ts` and `npx tsc -b` pass. Not run: `npm run verify`, mutation, browser, benchmark.

### Step 169.2 - Encounter Entry And The Fight Test

Status: implemented; the owner's look is pending. Dependencies: 169.1.

**Implementation prompt**

Register the encounter and prove the fight.

- `app/src/game/data/encounter.json`: add `encounters.foundry` from the value sheet with `rulesVersion: "foundry-paladin-v1"` and `displayName: "Foundry"`.
- `app/src/game/data/difficulties.json`: add the `foundry` block (DC-V60-4). `difficultiesVersion` does not change (DC-V59-23).
- Add only Foundry's entries to `rules-fingerprint.json` and `difficulties-fingerprint.json`.
- `app/src/ui/home/bossCards.ts`: add the card to the original bosses, after Orrery, with the accent of the value sheet. The fallback emblem serves until phase 170.
- `app/src/ui/achievements/medals.ts`: rename "Nine Crowns" to "Ten Crowns", keeping the id, and update its comment and tests (DC-V60-14).
- Update existing tests that state the number of encounters. `probabilistic-bounds.test.ts` records new bounds because the bound sums the whole shared catalogue.

Do not add Foundry to any file in `app/src/game/data/playlists/`.

**Focused checks:** write `app/src/game/simulation/foundry-encounter.test.ts` first, modelled on `loom-encounter.test.ts`. Cover:

- The four phases are entered in order at 65 and 35 percent.
- The Pendulum wheel reverses, with no jump in angle larger than one volley's turn at either end, over two full cycles.
- `pendulum-slag` keeps its 2.5 s rhythm across a sub-phase change.
- The Crucible takes no damage in phase 3.
- Destroying all three furnaces starts Last Heat at once, and the Crucible can be hurt 2 s later.
- With one furnace left at 36 s, it enters `roaring` on the same step the Crucible enters Last Heat, fires `furnace-roar`, and stops once destroyed.
- The attempt clears when the Crucible reaches zero health, with or without a furnace alive.

Then show the fight to the owner: start `npm run dev`, capture one screenshot of each phase into a folder under `app/` named `foundry-shots.local`, and give the owner the command and the folder.

**Acceptance:** Foundry can be played from start to clear in Training, the tests above pass, every other encounter's fingerprint is unchanged, and the owner has been shown the running fight.

**Execution and verification**

Added `encounters.foundry` (`foundry-paladin-v1`, player spawn (0, 9), cap 3, no `surviveSeconds`), the `foundry` difficulties block (no `surviveSeconds`, so `isDefeatEncounter` is true; `difficultiesVersion` unchanged), one entry each in `rules-fingerprint.json` and `difficulties-fingerprint.json` (the latter equals the Queen's hash, as her block is identical), the Foundry card after Orrery (accent `#E58B4A`) and "Ten Crowns" in `medals.ts`. No playlist file changed.

`app/src/game/simulation/foundry-encounter.test.ts` (9 tests) was seen failing first (`Unknown encounter: foundry`). Every test drives the real simulation: the player walks with `moveVector` and holds the sword with `aimRadians`; no test edits `state.enemies`. They cover the opening, the four phases entered at 65 and 35 percent by sword time and a full fight cleared with a furnace still alive, the Pendulum wheel over 21 s (no turn above 8 degrees, two out-and-back cycles), the slag's 2.5 s rhythm across both sub-phases (8 bombs), no damage to the Crucible in phase 3, the furnace positions and the first furnace put out by the sword in 2 s plus 8 s, Last Heat starting on the step the third furnace goes and the Crucible hurt only after 2 s, one furnace left at 36 s (`roaring` on the same step, a fan of three rivets at 3 s, none after it is destroyed), and a clear with every furnace out. Proof by hand that three of them can fail: `initialPhaseDegrees` 0 on `swing-back`, `periodSeconds` 2.4, and `exitWhenSpawnsDestroyed` removed each failed the matching test and were restored.

Other existing tests updated for the tenth encounter: `config.test.ts`, `patience-data.test.ts`, `difficulties.test.ts` (Foundry is a second defeat encounter), `probabilistic-bounds.test.ts` (Foundry's own bounds, 14,547 and 843,726), `bossCards.test.ts`, `BossSelect.test.tsx`, `medals.test.ts`, and `research/export-contract.test.ts` (Foundry's files load under their own cap), `studyExport.test.ts` (46 files) and `taggingOptions.test.ts` (58 appearances, five bombs). `PixelArt.test.tsx` requires an entry in `BOSS_EMBLEMS` for every Custom card, so the fallback emblem cannot serve: `bossEmblems.ts` already holds the planned emblem (a ring with three filled dots), which leaves only the look work for step 170.1.

Screenshots, taken on the paused clock with a temporary spec (deleted) at zoom 0.625: `app/foundry-shots.local/1-bellows.png`, `2-pendulum.png`, `3-furnaces.png`, `4a-last-heat-alone.png` and `4b-last-heat-furnaces-burning.png` (all three furnaces alive after 43 s of a phase 3 and 4 drill). They show the four-arm clockwise spiral with aimed fans of three rivets, the five-arm swing with a slag bomb in flight, three furnaces each ringing eight embers while the Crucible fans five rivets, and Last Heat with the two opposed wheels, slag, and an aimed fan of three rivets from each burning furnace. They match the plan. The owner has not yet seen them.

Checks: `foundry-encounter.test.ts`, `foundry-data.test.ts`, `src/game/config`, `looks.test.ts`, `src/ui/achievements`, `src/ui/home`, `src/ui/art` and the three research files above: 83 files, 2,000 tests pass; `npx tsc -b` passes. Not run: `npm run verify`, mutation, the benchmark and the browser suite. Open: `src/game/phaser/arena-staircase.test.ts` fails (see below).

Finding: that test ("every shipped octagon ends at its flats") fails on `foundry-octagon`: the staircase rows are centred on whole tiles, so an even `flatHalfWidthTiles` (12) draws its ground to 12.5, half a tile beyond the walkable flat. Resolved in the same run: the arena's flat is 12.5, where the floor was already drawn, and the value sheet says so. The rules version stays `foundry-paladin-v1` because it had not been released.
