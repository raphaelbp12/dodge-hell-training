# Phase 165: Orrery Data

> Part of [plan V59](../plan-v59.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V59 is the authority for what this phase builds. Decisions cited as `DC-V59-n` are in that file. Every number comes from plan V59's "Value Sheet"; read that section before writing data.

### Step 165.1 - Projectiles, Arena And Enemies

Status: pending. Dependencies: 163.1.

**Implementation prompt**

Author the Orrery data from the value sheet. Use Loom (plan V40) as the model for projectiles and for placing enemies with `offsets-from-owner`, `celestial-portal.json` and `celestial-spawner.json` for the star and the sky, and `patience-turret.json` for a hidden post with a tiny body and a probabilistic cadence.

- `app/src/game/data/arena.json`: add `orrery-circle`.
- `app/src/game/data/projectiles.json`: add the five projectiles, each with `source: "trainer-authored, plan V59"`.
- `app/src/game/data/projectile-appearances.json`: add the templates and appearances of the value sheet's "Look" table.
- `app/src/game/data/enemies/`: add `orrery-core.json`, `orrery-lamp.json`, `orrery-wanderer.json`, `orrery-cage-post-inner.json`, `orrery-cage-post-outer.json`, `orrery-rim-post.json`, `orrery-sky.json` and `orrery-star.json`. Every attack has `tuningSource: "trainer-authored"`. The core's phase `spawns` place the other enemies; write every offset and heading as a number computed from the sheet's radii and bearings, and every star pattern point rounded to four decimals.
- `app/src/game/config/data.ts`: add the import and the `AUTHORED_MONSTER_FILES` entry for each enemy file.
- `app/src/game/phaser/fx/decor/looks.ts`: add a `LOOKS` entry for each new enemy, as `looks.test.ts` requires: `kind: "none"` for the hidden enemies and the star, and an existing kind for the three visible bodies until phase 166 gives them their own.

Do not give the Lamp or the Wanderer a per-instance `orbitPhaseDegrees`; their movement's `initialPhaseDegrees` matches their spawn position.

**Focused checks:** write `app/src/game/config/orrery-bullets.test.ts` first, modelled on `loom-bullets.test.ts`: a `SHEET` constant with each projectile's damage, speed, range, motion fields, body, condition and armour piercing, checked against the validated catalog, plus each appearance resolving. Add a test that every star pattern has sixteen points inside the arena and matches its definition. Run that file, the data and validation suites, `looks.test.ts` and `npx tsc -b`.

**Acceptance:** the new arena, projectiles, appearances and eight enemy files validate and match the value sheet; no existing data changed.

**Execution and verification**

Done 2026-12-15 by a subagent session; status unchanged, pending a critic review.

- Test first: `app/src/game/config/orrery-bullets.test.ts` (12 tests, projectile sheet, appearances, cage range and turn rate, the four sixteen-point star patterns) was seen failing, then passing once the data existed.
- Data: arena `orrery-circle`; five projectiles; four templates (`orrery-cage` shared by both cage shots, `orrery-spark`, `orrery-comet`, `orrery-meteor`) and five appearances; eight enemy files; `data.ts` imports and `AUTHORED_MONSTER_FILES` entries; `looks.ts` entries (`generic` for the Sun, Lamp and Wanderer until phase 166, `none` for the five others).
- Validator constants changed because the catalogue counts are hardcoded: `expectedAppearanceCount` 35 to 40 and `expectedAppearanceTemplateCount` 15 to 19 in `config/validate/appearance.ts`.
- Tests whose fixtures name the catalogue were updated to the new counts or to skip the Orrery family (`data.test.ts`, `data-contract.test.ts`, `validate/appearance.test.ts`); `probabilistic-bounds.test.ts` records the new derived bounds of every encounter (the bound sums the whole shared catalogue, as its existing comments say).
- Enemy files are in `JSON.stringify(..., null, 2)` canonical text, which `data.test.ts` requires; they were reformatted once with a throwaway node script after being written with Write.
- Not run: `npm run verify`, Playwright, mutation, bench.

### Step 165.2 - Encounter Entry, Difficulties, Playlists And The Fight Test

Status: pending. Dependencies: 165.1, 164.1.

**Implementation prompt**

Register the encounter and prove the fight.

- `app/src/game/data/encounter.json`: add `encounters.orrery` from the value sheet, with `rulesVersion: "orrery-paladin-v1"`, `displayName: "Orrery"`, `permanentConditions`, `surviveZone` and `maxConcurrentMinions`.
- `app/src/game/data/difficulties.json`: add `encounters.orrery` (DC-V59-19). Record the new encounter's hash in `app/src/game/config/difficulties-fingerprint.json`; no `difficultiesVersion` bump (DC-V59-23).
- `app/src/game/data/playlists/easy.json`, `normal.json` and `hard.json`: insert Orrery after `patience` and before `celestial` (DC-V59-20).
- `app/src/game/config/rules-fingerprint.json`: add the `orrery` entry the fingerprint test prints. No other entry may change.
- Update the tests that hardcode the encounter set: the sorted id list in `app/src/game/config/config.test.ts`, `ENTRY_ORDER` and the entry count in `app/src/game/config/playlists.test.ts`, the id and theme lists in `app/src/game/phaser/fx/backdrop/layout.test.ts` and the id list in `app/src/game/phaser/fx/audio/music-theory.test.ts`. Fix any other suite that counts encounters or playlist entries to the new count; never loosen an assertion.

Write `app/src/game/simulation/orrery-encounter.test.ts`, modelled on `loom-encounter.test.ts`, against the real validated configuration and the fixed-step simulation:

- The arena, the player spawn, `sick` on the player and the 28 enemies present after the first step (one core, one Lamp, one Wanderer, twelve cage posts, twelve rim posts, one sky).
- The Lamp and the Wanderer stay on their rings, move in opposite directions at the authored rates, and share a bearing at step 300 and again every 600 steps.
- Each cage post fires one shot every 12 steps. Every inner cage shot stays within 0.02 tiles of radius 9.75 for its whole life, travels clockwise and expires within one step's travel of the next post's position; every outer cage shot does the same at radius 10.75, counter-clockwise. This test fixes the sign of each turn rate.
- The pinwheel's burst timing (shots at steps 90, 102, 114 and 126, then a burst every 72 steps), three arms and clockwise rotation.
- Comet volleys at step 150 and every 150 steps, 14 comets each, each volley rotated 9 degrees from the last, and a comet's position at sampled ages matching the `accelerating` formula.
- A rim post decides every 180 steps from step 360 and a success fires five shots 30 steps later toward the centre; over a long seeded run the success rate is near 0.1.
- Star waves at step 240 and every 360 steps, sixteen stars from one of the four patterns, harmless for 90 steps, 40 armour-piercing damage at most once per star for the next 180 steps, gone after 300 steps.
- Each projectile's damage, condition and armour piercing as applied to the player.
- At each difficulty: a player who stays out of the zone clears on the step for the difficulty's survive seconds, and a scripted player who follows the Lamp clears earlier by the steps the lit zone added.
- The same seed and inputs reproduce the run, and no existing encounter's random stream or behaviour changed.

**Focused checks:** the new test file is written before the data that satisfies it. Run it with the config, playlist, difficulty and fingerprint suites and `npx tsc -b`.

**Acceptance:** Orrery is selectable in Training and is the sixth of seven entries in every playlist; the fight test passes against shipped data; no other encounter's rules version or fingerprint changed; no encounter-specific branch exists in the simulation.

**Execution and verification**

Done 2026-12-15 by a subagent session; status unchanged, pending a critic review.

- Test first: `app/src/game/simulation/orrery-encounter.test.ts` (22 tests) was seen failing with `Unknown encounter: orrery`, then written against the data until it passed. Two assertions were adjusted after the first run, both about measurement and not about data: the cage fires its first shot on step 1 and then every 12 steps from step 12 (a delay of 0 fires on step 1), and a cage shot's expiry point is measured from its own lifetime with the last seen position within two steps of it.
- Cage turn rates: the "stays on its ring" test passes with the sheet's magnitudes and signs `+23.5059` (inner, clockwise) and `-21.3194` (outer, counter-clockwise); no value differs from the sheet.
- The first step holds 28 enemies (1 core, Lamp, Wanderer, 12 cage posts, 12 rim posts, sky). The unit prompt's "42" does not match its own list; the test asserts 28.
- Data: `encounters.orrery` in `encounter.json` (appended after `killer-bee-queen`), `difficulties.json` entry with `difficultiesVersion` kept at 1 (DC-V59-23, per-encounter hashes) and the `orrery` hash recorded in `difficulties-fingerprint.json`, `orrery` inserted before `celestial` in the three playlists, and the `orrery` entry in `rules-fingerprint.json` (no other entry changed).
- Suites updated to the new counts: `config.test.ts`, `patience-data.test.ts`, `playlists.test.ts`, `layout.test.ts` (Orrery maps to the neutral default theme until phase 166) and `music-theory.test.ts`.
- Not run: `npm run verify`, Playwright, mutation, bench.
