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

**Acceptance:** focused tests and `npx tsc -b` pass; the fingerprint test passes with the new Loom entry; the Killer Bee Queen and Crystal Worm entries are unchanged; Loom can be chosen and played in the game.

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
