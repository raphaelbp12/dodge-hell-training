# Phase 124: The Loom Encounter

> Step prompts for phase 124 of [plan v40](../plan-v40.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 124.` for it.

Loom is an original encounter (DC-V40-1 to DC-V40-3). Every value comes from the Loom Value Sheet in plan V40 (DC-V40-4) and is authored with `tuningSource: "trainer-authored"`. Do not open the Just Dodge extraction guide or any decompiled file for this phase: nothing here is taken from that game. Do not change a value on the sheet; a value that cannot be authored as written is reported, not adjusted.

### Step 124.1 - Loom Bullets, Bodies And Looks

Status: pending. Dependencies: phase 123.

**Implementation prompt**

Author Loom's three bullets (DC-V40-4, DC-V40-16, DC-V40-20). Add the unit outline `rectangle` to `app/src/game/data/shapes.json`, as shown in plan V40's Target Data Shapes. Add three projectiles to `projectiles.json`, `loom-orb`, `loom-dart` and `loom-bolt`, with the speed, range, body, damage and motion from the value sheet's bullet table: all `linear`, not armour piercing, no condition, hitting once. Add three pixel templates of our own design to `projectile-appearances.json` and one appearance for each bullet: a round violet orb, a green bar with a bright tip, and an amber bar. Draw each template from scratch for this project; each appearance's `source` reads "trainer-authored, plan V40 DC-V40-20". Size each template so its drawn size matches its body at the file's `pixelsPerTile`.

**Focused checks:** a failing-first data test that the three projectiles load with the sheet's values and resolve their body outlines; the rectangle outline validates; each appearance resolves its template and palette; a dart's body turns with its flight direction in a hit test (a hit along its length, a miss beside it).

**Acceptance:** focused tests and `npx tsc -b` pass; no existing projectile, shape or appearance changes.

### Step 124.2 - Loom Monsters, Arena And Encounter Entry

Status: pending. Dependencies: 124.1.

**Implementation prompt**

Author the encounter from the value sheet (DC-V40-3, DC-V40-4, DC-V40-9, DC-V40-11, DC-V40-17, DC-V40-18). Add three monster files under `app/src/game/data/enemies/` and register them in `AUTHORED_MONSTER_FILES`: `loom-core` (2 × 2 body, stationary, the spiral ring attack), `loom-shuttle` (0.8 × 0.8 body, `square-orbit` at 2.5 tiles/s, the dart attack with the `one-of` pattern, the cooldown list and the ramp) and `loom-post` (1 × 1 body, stationary, the bolt attack with `aim: "front"`). None has a `health` block or contact damage. The core's single phase spawns the shuttles and the posts on entry with the `offsets-from-owner` placement, at the sheet's positions, each with the heading the sheet's facing column describes: check the repository's bearing convention in the existing data before writing a heading, and derive each shuttle's heading from its side and its travel direction. Use one shuttle file for both tracks and one post file for all four walls. Add the arena `loom-square` to `arena.json` (kind `square`, half-width 12, no hazards) and the encounter entry `loom` to `encounter.json`: display name "Loom", `rulesVersion` `loom-paladin-v1`, primary archetype `loom-core` spawned once at the arena centre, player start (0, 7.5), minion cap 20, session values as the Crystal Worm's. Add the Loom entry to `rules-fingerprint.json` with the project's own script. Update only the tests that enumerate encounters or monsters.

**Focused checks:** a failing-first test that a Loom simulation holds 1 core, 12 shuttles and 8 posts at the sheet's positions after the first step; after 2 seconds every inner shuttle has moved clockwise and every outer shuttle counter-clockwise, each still on its own square; each post's first bolt flies toward the opposite wall; a shuttle's darts fly either toward the player or toward the centre; the sword removes no health from any Loom enemy and the encounter never reaches `cleared`; the same seed gives the same run for 60 simulated seconds; the live bullet count stays under 200 over 120 simulated seconds.

**Acceptance:** focused tests and `npx tsc -b` pass; the fingerprint test passes with the new Loom entry; the Killer Bee Queen and Crystal Worm entries are refreshed with bumped `rulesVersion` values (`killer-bee-queen-nest-paladin-v20`, `crystal-worm-child-solo-paladin-v3`) per DC-V40-22, amended by the user on 2026-12-08; Loom can be chosen and played in the game.

### Step 124.3 - A Boss With No Health In The Interface

Status: pending. Dependencies: 124.2.

**Implementation prompt**

Make the interface correct for an encounter whose primary monster has no health (DC-V40-18, DC-V40-19). Query the graphify graph for where the boss health bar, the phase dossier, the results panel and the history read the primary's health. Hide the boss health bar when the primary has no health; change nothing for an encounter whose primary has health. Check that a Loom attempt ends on the player's death, that the results and the history show the time survived, and that the phase selector and dossier render for Loom's single phase; fix only what is wrong, with a failing test first for each fix. Check how much of the 24-tile arena the canvas shows at the default zoom and record it; change no camera value. If the arena cannot be played at the default zoom, stop and report rather than choosing a new value.

**Focused checks:** a component or scene test that no boss health bar is drawn for Loom and one is still drawn for the Crystal Worm; a results test that a Loom attempt records its survival time.

**Acceptance:** focused tests and `npx tsc -b` pass; the camera finding is in the execution record.

### Step 124.4 - Documentation And Final Verification

Status: pending. Dependencies: 124.3.

**Implementation prompt**

Add the new mechanics and the Loom encounter to `docs/mechanics.md`: grep for the rows on arenas, spawns, movement, aim and attack timing and extend those rows; add no fidelity claim (DC-V40-2). Add one browser spec that starts Loom and waits on observable state for the core, twelve shuttles and eight posts, reading names and counts from source, never from copied literals; follow the anti-flake rules, set `test.setTimeout` for a CPU-starved runner, and run it with `--repeat-each=10` and under CPU load. Then run `npm run bench` against `main`, `npm run verify` from `app/`, the mutation diff for the changed mutated modules and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`), the last three delegated to the `verifier`, and record every result in this phase's Execution and verification.

**Focused checks:** the new spec passes ten times in a row and under CPU load; a spec failing on deliberately changed behaviour is fixed to the recorded behaviour, never loosened.

**Acceptance:** the benchmark gate, `npm run verify`, the mutation diff and the full non-soak browser suite pass after the last change and are recorded; the mechanics rows are updated; no value on the Loom Value Sheet was changed.

## Execution and verification

- 124.1: `rectangle` outline; projectiles `loom-orb`, `loom-dart`, `loom-bolt` with the sheet's values; templates `loom-orb` 5x5, `loom-dart` 6x2, `loom-bolt` 9x3 (the nearest whole pixels at 9 px/tile to 0.6, 0.7 x 0.2 and 1.0 x 0.35) and three appearances sourced "trainer-authored, plan V40 DC-V40-20". Choice: `validateProjectile` previously demanded exactly one of body or appearance, and an appearance-only projectile collides with its pixel parts, so the sheet's body outlines could not be authored. It now accepts a body together with an appearance: the body collides, the appearance only draws (`projectileFromAuthored` uses the body when present). Appearance counts 19 to 22 and template counts 7 to 10 in the validator and four tests. Tests: `loom-bullets.test.ts` (seen failing first).
- 124.2: monsters `loom-core`, `loom-shuttle`, `loom-post` (generated with a throwaway script from `JSON.stringify` for canonical text), registered in `AUTHORED_MONSTER_FILES`; arena `loom-square`; encounter `loom`; fingerprint entry for `loom`. Headings (0 east, 90 south): inner shuttles clockwise 90, 180, -90, 0; outer counter-clockwise by the side about to be travelled, a corner taking the side it leaves along (10,10) -90, (-10,10) 0, (-10,-10) 90, (10,-10) 180; posts face away from their wall. Tests: `simulation/loom-encounter.test.ts` (seen failing first on "Unknown encounter: loom"; the enumerating tests in `config.test.ts` and `studyExport.test.ts` were updated).
- 124.3: no code fix needed. `phaseViewOf` already gives `bossHealthFraction` null for a primary without health, and `SessionRail` and `ResultsPanel` already hide the bar and the percentage; results show `elapsedSeconds`. Tests added that pass at once: Loom view has no boss bar and the Crystal Worm has one (`view.test.ts`); the Loom dossier lists its three bullets and 12 shuttles and 8 posts (`phaseDossier.test.ts`). Camera finding: the arena is 24 tiles wide, which is 768 CSS pixels at the default zoom 1 (32 px per tile); a smaller canvas shows part of it. No camera value changed.
- RESOLVED blocker, user decision DC-V40-22: `rectangle` changes the Crystal Worm and Killer Bee Queen hashes; the user approved bumping both versions and refreshing the entries. `rulesVersion` is now `crystal-worm-child-solo-paladin-v3` (hash e004394e...) and `killer-bee-queen-nest-paladin-v20` (hash 28a827bd...), entries copied from the fingerprint test's output; the version literals in `config.test.ts`, `simulation.test.ts`, `crystal-worm-respawn.test.ts`, `crystal-worm-solo.test.ts` and `zoom.test.ts` follow. Root cause of the `appearance-only` test failure: the stale stored hashes, not an appearance leak; it passes once refreshed.
- 124.4 (documentation part): `docs/mechanics.md` gains the section "Square Arena And The Loom Encounter (Plan V40)" covering the square arena, offsets spawns and minion cap, square-path movement, centre aim, one-of and cooldown-list timing, the three bullets, no boss or win state and the rules identities, with values taken from `arena.json`, `encounter.json`, `projectiles.json` and the `loom-*.json` monsters; no fidelity claim. The Loom browser spec ("Loom starts with its core...") already exists in `app/tests/app.spec.ts` and passes 10/10 with `--repeat-each=10`.
- Not done: step 124.4 bench, `npm run verify`, mutation diff, full non-soak browser suite, and the CPU-load run of the Loom spec.
- Checks run: focused vitest over `src/game/config`, `src/research`, `src/ui`, `src/game/phaser` and the new files (only the known CRLF failure and the two fingerprint failures), `npx oxlint` on changed files, `npx tsc -b` clean.
