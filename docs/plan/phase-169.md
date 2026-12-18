# Phase 169: Foundry Data

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file. Every number comes from plan V60's "Value Sheet"; read that section before writing data.

### Step 169.1 - Projectiles, Arena And Enemies

Status: pending. Dependencies: 168.1.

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

### Step 169.2 - Encounter Entry And The Fight Test

Status: pending. Dependencies: 169.1.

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
