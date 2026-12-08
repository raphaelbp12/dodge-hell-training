# Plan V40: Reusable Emitter Mechanics And The Loom Encounter

Phases 122 to 125. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phases 122 to 125 build and why. It is not authorization to implement them by itself.

The owner asked what the project can learn from Just Dodge, a successful game in the same genre, and whether its encounters can be reproduced here. A study of that game showed a set of mechanics this project lacks: exact-position spawns, emitters that travel a square path, shots aimed at the arena centre, a random choice of pattern per shot, a random wait between shots that shortens over time, rectangle bullet bodies and a square arena. This plan adds those mechanics as generic, reusable parts of the existing schema, and adds one original encounter, Loom, that uses all of them so they can be played and tested end to end.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- `app/src/game/config/data.ts` (authored shapes and validators), `app/src/game/config/encounter.ts` (runtime specs), `app/src/game/simulation/simulation.ts`, `phases.ts`, `patterns.ts` and `geometry.ts` (movement, spawns, aim and the arena constraint), `app/src/game/data/` (authored JSON), `app/src/research/` (the tagger).
- [The Just Dodge extraction guide](just-dodge/extraction.md): study material for mechanics only (DC-V40-1). It is not a source for any value, layout, name or look in this plan.
- This file: the decisions for phases 122 to 125. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-12-07 and 2026-12-08 to the `/brainstorm` questions 1 to 42, recorded below as DC-V40-1 to DC-V40-21.

No ROTMG wiki research was done for this plan, because nothing in it claims ROTMG fidelity (DC-V40-2).

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V38](plan-v38.md) | 119-120 | Simulation damage events and enemy numbers built on them |
| [V39](plan-v39.md) | 121 | Entities do not block each other. Drafted, not yet implemented; this plan does not depend on it. |

## Confirmed Design

Stated as a delta against the current game:

- Today an arena is a circle or an octagon; minions spawn on a ring at a golden-angle bearing; an enemy chases, stands still, moves to the centre, orbits on a circle or wanders; an attack aims at the player, along the enemy's heading or at a fixed bearing; an attack's timing is fixed; a bullet body is an octagon or a hexagon outline; every encounter is won by killing its primary monster.
- This plan adds a square arena, spawns at exact offsets with a facing per instance, a square-path movement, an aim at the arena centre, a pattern that is picked at random per shot, a cooldown picked at random from a list with a linear ramp, a rectangle body outline and a minion cap an encounter can set for itself.
- It adds one encounter, Loom: an unkillable core, twelve unkillable shuttles on two square tracks and eight unkillable wall posts. Nothing in it can be damaged, it has no win state, and the time survived is the result.
- The Killer Bee Queen and the Crystal Worm do not change: their data and behaviour stay as they are. Their `rulesVersion` values and fingerprints change once, as DC-V40-22 records.

## Recorded User Decisions - 2026-12-08

- **DC-V40-1. Just Dodge is study material only.** Its mechanics, which are common to the genre, may be learned from. No level layout, value, name or art of it is copied, neither one-to-one nor altered to stay recognisable. The first two question rounds proposed an exact transcription; that proposal was withdrawn before any decision was built on it. (Questions 33a, 34a.)
- **DC-V40-2. No fidelity claim.** Loom is an original encounter. It claims fidelity to neither ROTMG nor Just Dodge, and no wiki research is part of this plan. (Question 1a, as revised by DC-V40-1.)
- **DC-V40-3. One original encounter, for weaving.** The plan includes one encounter, named Loom, designed to train weaving through crossing streams from many small moving emitters. (Questions 34a, 35a, 36a.)
- **DC-V40-4. The Loom value sheet is approved as placeholders.** Every Loom value in the table below is `trainer-authored`, proposed by the assistant and approved by the user as a starting point. The user tunes after playing; any change is a new decision and a `rulesVersion` bump. (Question 39a.)
- **DC-V40-5. No difficulty presets.** One set of values. (Question 3a.)
- **DC-V40-6. A square arena kind.** A new arena kind `square`, not an octagon made nearly square. (Question 23b.)
- **DC-V40-7. Spawns at exact offsets.** A new spawn placement lists exact offsets from the owner. It is generic and reusable for later levels. (Question 13a.)
- **DC-V40-8. A facing per placed instance.** Each instance of the offsets placement may carry its own initial heading. One monster file then serves emitters that face different ways. There is no start delay per instance. (Questions 26a, 27 dropped.)
- **DC-V40-9. The minion cap stays, per encounter.** The shared `maxConcurrentMinions` rule is kept, because it stops cycling spawns from growing without limit, and an encounter may set its own value. Loom sets 20. (Questions 21, 37a.)
- **DC-V40-10. A square-path movement.** A new movement kind moves an enemy along a square around the arena centre. The existing `orbit` is not changed. (Question 12a.)
- **DC-V40-11. Travel direction comes from the facing.** An enemy on the square path travels the way it faces when it spawns, so one shuttle file serves both tracks. (Question 40a.)
- **DC-V40-12. An aim at the arena centre.** Spread and scatter patterns gain the aim `arena-center`. (Question 7a.)
- **DC-V40-13. One pattern picked per shot.** A generic pattern wrapper holds a list of existing patterns and picks one for each shot with the seeded generator, each with equal chance. It is not a list of aims on one pattern. (Questions 8b, 24a.)
- **DC-V40-14. A random wait between shots.** A cadence may list several cooldowns; one is picked with the seeded generator after each burst. (Question 10a.)
- **DC-V40-15. A linear ramp on the wait.** A cadence may shorten all its cooldowns linearly over time, from a start time, at a rate, up to a total amount. It is a smooth ramp, not a stepped one. (Questions 11b, 25a.)
- **DC-V40-16. A rectangle body outline.** `shapes.json` gains a `rectangle` outline. Like every body today it turns with the bullet's flight direction. No non-turning body is added. (Questions 30, 38a.)
- **DC-V40-17. Nothing in Loom can be damaged.** The core, the shuttles and the posts have no health, the sword does nothing to them, and none deals contact damage. (Questions 5b, 15a, 20a.)
- **DC-V40-18. Loom is endless.** There is no survive-for-N-seconds goal, no exit and no camera zoom. The attempt ends when the player dies and the time survived is the result, as for the Crystal Worm. (Questions 14a, 16a.)
- **DC-V40-19. The boss health bar is hidden** for an encounter whose primary monster has no health. (Question 42a.)
- **DC-V40-20. Looks.** Enemies keep today's look, the body outline in the entity colour. The three Loom bullets get new pixel templates of our own design. (Questions 31 as revised by DC-V40-1, 41a.)
- **DC-V40-21. The tagger edits the new attack fields.** The aim `arena-center`, the pattern wrapper, the cooldown list and the ramp are editable in the tagger. Editing movement, spawns and arenas stays deferred as D39. (Questions 4b, 29a.)
- **DC-V40-22. The rectangle shape bumps the Queen and Worm versions.** `rules-fingerprint.test.ts` hashes all of `shapes.json` into every encounter, so adding `rectangle` (DC-V40-16) changes the Killer Bee Queen and Crystal Worm hashes. The user approved bumping both `rulesVersion` values (`killer-bee-queen-nest-paladin-v20`, `crystal-worm-child-solo-paladin-v3`) and refreshing their fingerprint entries. Supersedes the "Queen and Worm fingerprints and `rulesVersion` do not change" lines. (Phase 124 blocker, user decision.) Merging main (PR #75, which had already taken Queen `-v19` for its shot-parity fix) moved the Queen to `-v20`.

## Loom Value Sheet (DC-V40-4)

Positions are in tiles from the arena centre, x to the east and y to the south, as in the existing monster files. "Clockwise" is as seen on screen.

Arena: `square`, half-width 12. Player start: (0, 7.5). Minion cap: 20. Session values as the Crystal Worm's: start countdown 3 s, retry countdown 0 s, history limit 100. `rulesVersion`: `loom-paladin-v1`.

| Emitter | Count | Position | Body (tiles) | Movement and facing |
| ------- | ----- | -------- | ------------ | ------------------- |
| Core | 1 | (0, 0) | 2 × 2 | stationary |
| Inner shuttle | 4 | (5, 0), (0, 5), (−5, 0), (0, −5) | 0.8 × 0.8 | square path, 2.5 tiles/s, facing clockwise along its side |
| Outer shuttle | 8 | (10, 0), (10, 10), (0, 10), (−10, 10), (−10, 0), (−10, −10), (0, −10), (10, −10) | 0.8 × 0.8 | square path, 2.5 tiles/s, facing counter-clockwise along the side it is about to travel |
| Post, north wall | 2 | (−4, −11.5), (4, −11.5) | 1 × 1 | stationary, facing south |
| Post, south wall | 2 | (−4, 11.5), (4, 11.5) | 1 × 1 | stationary, facing north |
| Post, west wall | 2 | (−11.5, −4), (−11.5, 4) | 1 × 1 | stationary, facing east |
| Post, east wall | 2 | (11.5, −4), (11.5, 4) | 1 × 1 | stationary, facing west |

| Attack | Pattern | Timing |
| ------ | ------- | ------ |
| Core spiral | ring of 5 arms, emitter radius 1 tile, turning 12° per second clockwise, one orb per arm | one shot every 0.5 s, first at 2 s |
| Shuttle dart | one of, with equal chance: a single dart aimed at the player; a single dart aimed at the arena centre inside a 4° scatter cone | first at 1.5 s; then a cooldown picked from 1.6, 2.2 and 2.8 s; from 5 s every cooldown shortens by 0.02 s per second, up to 1.0 s in total |
| Post bolt | a single bolt along the post's facing | one shot every 2.4 s, first at 2 s, all posts together |

| Bullet | Speed (tiles/s) | Range (tiles) | Body (tiles) | Damage (HP) | Look |
| ------ | --------------- | ------------- | ------------ | ----------- | ---- |
| Orb | 3 | 14 | `beveled-octagon` 0.6 × 0.6 | 70 | violet, round |
| Dart | 4.5 | 20 | `rectangle` 0.7 × 0.2 | 100 | green bar with a bright tip |
| Bolt | 12 | 23 | `rectangle` 1.0 × 0.35 | 150 | amber bar |

All three bullets are `linear`, not armour piercing, carry no condition and hit once. For scale: the Paladin has 675 HP and moves 7.06 tiles per second, and existing bullets run 3.5 to 14 tiles per second for 70 to 200 damage. About 100 bullets are alive at the peak.

## Architecture

No new module and no new layer. Each mechanic extends the place that already owns its kind:

| Mechanic | Authored shape and validator | Runtime |
| -------- | ---------------------------- | ------- |
| Square arena | arena shapes in `config/data.ts` | the arena constraint and inradius in `simulation/geometry.ts`; `ArenaRenderer` in `phaser/`; the arena plate in `ui/` |
| Offsets placement and facing | `AuthoredSpawnPlacement` in `config/data.ts` | `resolveSpawn` in `simulation/phases.ts` |
| Per-encounter minion cap | the encounter entry in `config/data.ts` | `encounterConfigOf` in `config/encounter.ts` |
| Square-path movement | `AuthoredMovement` in `config/data.ts` | `advanceEnemyMovement` in `simulation/simulation.ts` |
| Aim at the arena centre | the aim validator in `config/data.ts` | the aim resolution in `simulation/patterns.ts` |
| Pattern wrapper | `AuthoredAttackPattern` in `config/data.ts` | pattern resolution in `simulation/patterns.ts` |
| Cooldown list and ramp | `AuthoredAttackCadence` in `config/data.ts` | the cadence clock in the simulation |

Models, configuration and simulation stay independent of React, Phaser, the DOM and localStorage. Every new random draw uses the seeded generator of the simulation and is added to the documented per-tick draw order (K11). An encounter that does not use a new mechanic draws no new random number and behaves exactly as before.

## Target Data Shapes

Only new or changed shapes. Names are the intended ones; a step may adjust a name to match its neighbours, never the meaning.

```jsonc
// arena.json: a new arena kind
{ "kind": "square", "centerTiles": { "x": 0, "y": 0 }, "halfWidthTiles": 12, "hazards": [] }

// a phase spawn: a new placement kind; `count` must equal the number of instances
{ "kind": "offsets-from-owner",
  "instances": [ { "offsetTiles": { "x": 5, "y": 0 }, "headingDegrees": 90 } ] }  // headingDegrees is optional

// encounter.json, inside one encounter: an optional override of the shared cap
"maxConcurrentMinions": 20

// a movement kind: half-side is the enemy's own distance from the arena centre, direction is its heading
{ "kind": "square-orbit", "speedTilesPerSecond": 2.5 }

// a new aim on spread and scatter patterns
{ "kind": "scatter", "shots": 1, "coneDegrees": 4, "emitterRadiusTiles": 0, "aim": "arena-center" }

// a pattern wrapper: one entry is picked per shot, with equal chance; it cannot nest
{ "kind": "one-of", "patterns": [ { "kind": "spread" /* ... */ }, { "kind": "scatter" /* ... */ } ] }

// cadence: an optional cooldown list and an optional ramp
{ "shotsPerBurst": 1, "shotIntervalSeconds": 0, "initialDelaySeconds": 1.5,
  "cooldownChoicesSeconds": [1.6, 2.2, 2.8],
  "cooldownRamp": { "startSeconds": 5, "shortenSecondsPerSecond": 0.02, "maxShortenSeconds": 1.0 } }

// shapes.json: a unit rectangle outline
"rectangle": [ { "x": 0.5, "y": 0.5 }, { "x": -0.5, "y": 0.5 }, { "x": -0.5, "y": -0.5 }, { "x": 0.5, "y": -0.5 } ]
```

## Approved Scope And Review Gates

In scope: DC-V40-1 to DC-V40-23 only.

- **DC-V40-23. Review follow-ups (user, 2026-12-08).** Existing tests may change only where approved scope forces it: counts of templates and appearances, rulesVersion literals after DC-V40-22, and type casts for the wider attack-pattern union. The parity "not comparable" check of step 125.2 is dropped, because parity compares marks only and never reads a cooldown. The `studyMigrate.ts` double-cooldown finding is fixed in this plan.

Out of scope: any value, layout, name or art taken from Just Dodge; a survive-for-N-seconds goal, exits and camera zoom (D52); difficulty presets (D53); enemy art (D54); tuning Loom's values (D55); a start delay per placed instance; an attack limited by distance; a body that does not turn with its bullet; nesting pattern wrappers; tagger editing of movement, spawns or arenas (D39); a change to the Killer Bee Queen or the Crystal Worm; a `LICENSE` file.

Review gates:

- A focused failing test first for each new mechanic, then passing.
- The Killer Bee Queen and Crystal Worm data and behaviour do not change in any phase. Their `rulesVersion` values and fingerprints change only as DC-V40-22 records (supersedes the earlier rule that they stay). If a step cannot keep the data, it stops and reports.
- Determinism: the same seed gives the same Loom run; the draw-order comment (K11) lists every new draw.
- `npm run bench` against `main` passes the benchmark gate at the end of every phase that changes `simulation.ts`, `projectiles.ts`, `bombs.ts` or `geometry.ts`.
- `npm run test:mutation:diff`, delegated to the `verifier`, covers every changed module in the Stryker mutate globs, in batches of at most four.
- `npx tsc -b` passes, and `npm run verify` from `app/` passes at the end of each phase and is recorded in the phase file.
- The full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`, delegated to the `verifier`) passes at the end of phases 124 and 125.
- `rules-fingerprint.json` gains the Loom entry in the same change as the Loom data.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 122 | Square Arena And Exact Spawns | pending | none |
| 123 | Square Path, Centre Aim And Random Timing | pending | 122 |
| 124 | The Loom Encounter | pending | 122, 123 |
| 125 | Tagger Support For The New Attack Fields | pending | 123 |

## Phase 122: Square Arena And Exact Spawns

Steps live in [phase 122](plan/phase-122.md).

- Step 122.1 - A Square Arena Kind: pending. Dependencies: none.
- Step 122.2 - Spawns At Exact Offsets With A Facing: pending. Dependencies: none.
- Step 122.3 - A Minion Cap Per Encounter: pending. Dependencies: none.

## Phase 123: Square Path, Centre Aim And Random Timing

Steps live in [phase 123](plan/phase-123.md).

- Step 123.1 - Square-Path Movement: pending. Dependencies: 122.2.
- Step 123.2 - Aim At The Arena Centre: pending. Dependencies: none.
- Step 123.3 - One Pattern Picked Per Shot: pending. Dependencies: 123.2.
- Step 123.4 - Cooldown List And Linear Ramp: pending. Dependencies: 123.3.

## Phase 124: The Loom Encounter

Steps live in [phase 124](plan/phase-124.md).

- Step 124.1 - Loom Bullets, Bodies And Looks: pending. Dependencies: phase 123.
- Step 124.2 - Loom Monsters, Arena And Encounter Entry: pending. Dependencies: 124.1.
- Step 124.3 - A Boss With No Health In The Interface: pending. Dependencies: 124.2.
- Step 124.4 - Documentation And Final Verification: pending. Dependencies: 124.3.

## Phase 125: Tagger Support For The New Attack Fields

Steps live in [phase 125](plan/phase-125.md).

- Step 125.1 - Aim And Pattern Wrapper In The Attack Editor: pending. Dependencies: phase 123.
- Step 125.2 - Cooldown List And Ramp In The Attack Editor: pending. Dependencies: 125.1.
- Step 125.3 - Final Verification: pending. Dependencies: 125.2.
