# Miasma Encounter Value Sheet

Status: approved implementation source, version 2 (rules version `miasma-paladin-v2`). Version 1 was the plan V45 port. Version 2 has these user decisions from 2026-12-09:

- The arena wall moves to where the portal arms end.
- The 9 guns are removed.
- 28 red portals are added along the wall.
- The projectile values come from the RealmEye Chancellor Dammah page.

This sheet is the sole value authority. An implementer needs no other source document.

**Version 2 sources.** The 2B phase text is the RealmEye wiki description of Chancellor Dammah phase 2B: "A miasma of death and disease follows in my wake!". The page was saved by the user on 2026-12-09. Its attack table lists damage, condition, speed and range, but no fire rates, projectile sizes or phase per row; section 8 names the row chosen for each projectile. Projectile body sizes and red-portal spacing are estimates from two ROTMG gameplay screenshots the user supplied on 2026-12-09 (not kept in the repository), measured with the green-arm spacing of 2 tiles (about 72 px per tile). These are estimates, not fidelity claims.

## 1. Scope And Conventions

Miasma is a fight-only, endless dodge encounter. The attempt starts at time zero and ends on player death; elapsed seconds are the result. There is no start trigger, timed clear, exit, survival milestone, score, camera event, difficulty preset, or external progression rule.

Source-unit timings are 60 steps per second. Convert with `seconds = steps / 60`. Source-unit distances are converted with `64 px = 1 tile`; this is an approved spatial assumption, not a measured fidelity claim.

Application coordinates have x east, y south, and headings in degrees clockwise: 0 east, 90 south, 180 west, 270 north. Every application angle below already uses that convention.

All gameplay values authored from this sheet use `tuningSource: "encounter-sheet"`. Projectile `source` is `docs/miasma-encounter.md v2`. Body dimensions and simple appearances marked **authored placeholder** are not extracted collision or art data.

## 2. Arena, Player, And Inventory

| Item | Application value |
| --- | --- |
| Arena | square, 29.8 x 29.8 tiles, centre `(0, 0)`, `halfWidthTiles: 14.9` |
| Cube | at the arena centre (`placement.rule: "arena-center"`) |
| Player | `playerSpawnTiles: { x: -10.5, y: 8.5 }`, v1's offset from the cube |

The arena wall is exactly where the portal arms end (user decision). The far right and left portals trace a slightly tilted square whose corners, such as `(13.5, 14.5)`, reach 14.5 tiles from the cube on each axis. The wall is 14.5 plus the portal's 0.4-tile half-body, so no portal is ever clamped by the arena and the player cannot pass the arms. v1's 60 x 60 room and its cube offset `(-1.5, 0.5)` are superseded.

The encounter id is `miasma`, display name `Miasma`, rules version `miasma-paladin-v2`, and minimum concurrent-minion capacity 52. The primary cube spawns once at time zero and never repeats.

Inventory:

- 1 `miasma-cube`, stationary and unkillable.
- 24 `miasma-portal` instances in four arms of six, all unkillable.
- 28 `miasma-red-portal` instances along the wall, all unkillable.
- No entity has health, contact damage, contact conditions, player blocking, or a weapon-damage reaction.

Spawn green portals in bottom, right, top, left arm order, near to far within each arm, then red portals in the section 4 order. This makes seeded draw order stable.

## 3. Portal Placement And Derived Movement

Portal offsets are from the cube. In each formula, `i` is 0 through 5.

| Arm | Raw room positions (px) | Cube-relative offsets (tiles) |
| --- | --- | --- |
| Bottom | `(1824, 2176 + 128i)` | `(0, 3.5 + 2i)` |
| Right | `(2080 + 128i, 1984)` | `(4 + 2i, 0.5)` |
| Top | `(1824, 1728 - 128i)` | `(0, -3.5 - 2i)` |
| Left | `(1568 - 128i, 1984)` | `(-4 - 2i, 0.5)` |

Resolve these values once when each portal spawns:

- `ownerDistanceTiles = length(portal.position - cube.position)`.
- `headingDegrees = bearingFromPortalToCubeDegrees - 90`, normalized to `[0, 360)`.
- `speedTilesPerSecond = ownerDistanceTiles * 0.6`.

The speed factor has units `1/s`; it is the converted form of raw distance divided by 100 px per step. Never recompute speed from the moving portal's current distance.

| Initial distance (tiles) | Speed (tiles/s) | Portal instances |
| ---: | ---: | --- |
| 3.5, 5.5, 7.5, 9.5, 11.5, 13.5 | 2.1, 3.3, 4.5, 5.7, 6.9, 8.1 | Bottom and top arms, near to far |
| `sqrt((4 + 2i)^2 + 0.5^2)` | `distance * 0.6` | Right and left arms |

Right/left speeds to six decimal places, near to far: 2.418677, 3.612478, 4.809366, 6.007495, 7.206247, 8.405355. The implementation should use the formula, not these rounded display values.

### Square-loop timeline

Each portal uses the generic `square-loop` movement:

- Remain stationary from attempt time 0 through step 99.
- Begin moving at step 100 (`1.666666... s`) at its resolved heading and speed.
- Turn `+90 degrees` at steps 200, 400, 600, and so on. Thus `firstTurnAfterSeconds = 200/60` and `turnIntervalSeconds = 200/60`, both measured from spawn, not from movement start.
- Movement between turns is linear. A turn is instantaneous and updates the heading used by both movement and the blue attack.
- The first movement leg before the first turn lasts 100 steps. Later full legs last 200 steps. A leg's full length is twice the initial owner distance.
- The moving state repeats every 800 steps (`13.333333... s`); the initial side is split across that repeat boundary.
- A fixed step that crosses a turn spends the residual time on the new heading. Do not snap to an axis-aligned or owner-centred square.

## 4. Red Portal Placement

v1's 9 guns and their lasers are removed (user decision): ROTMG's phase 2B has no turrets.

The 28 red portals are stationary, 7 per side, evenly spaced along the wall. Their centres sit 14.5 tiles from the cube, so the body touches the wall. Along each side they are `29/7` tiles apart, at `k * 29/7` tiles for `k = -3 ... 3`. There is one portal on each axis and none in the corners. Offsets from the cube, in spawn order:

| Side | Offsets (tiles) |
| --- | --- |
| Bottom | `(k * 29/7, 14.5)` |
| Right | `(14.5, k * 29/7)` |
| Top | `(k * 29/7, -14.5)` |
| Left | `(-14.5, k * 29/7)` |

The user chose 28 portals. The screenshots show about 3.7 tiles between portals. 29/7, about 4.14 tiles, is what 28 portals give on this wall.

## 5. Cube Attacks

The cube fires two six-arm grey rings. Both have emitter radius 0, no continuous rotation, and `perBurstAdvanceDegrees: -10`.

| Attack | Initial delay | Cooldown | Initial phase |
| --- | ---: | ---: | ---: |
| Grey ring A | 1 step | 130 steps | 0 degrees |
| Grey ring B | 25 steps | 130 steps | -30 degrees |

This produces A at steps 1, 131, 261, ... and B at steps 25, 155, 285, .... The angle base advances only after each attack's own volley. Six pairs cover 780 steps (13 seconds) before the complete firing-angle sequence repeats.

## 6. Portal Attacks

### Green aimed shot

Every portal fires one green shot with initial delay 60 steps. Its pattern is an equal-choice `one-of`:

1. One player-aimed single-shot spread.
2. One owner-aimed single-shot scatter with discrete `offsetChoicesDegrees: [0, -1, -2, -3]`.

The owner is the cube. The four owner offsets are equally likely; this is discrete jitter, not continuous cone jitter.

After each green shot, choose its next cooldown independently and uniformly from that portal's current three values. Initial choices are `[120, 160, 200]` steps.

A stepped ramp begins at step 90 and advances every 60 steps:

- At each ramp event, if the first choice is above 20 steps, subtract 1 step from all three choices.
- Otherwise leave the choices unchanged.
- The final choices are `[20, 60, 100]` steps, reached at step 6030.
- A ramp event changes future rearms only; it never changes an already pending shot.
- The generic data shape is `{ startSeconds: 90/60, everySeconds: 60/60, shortenSeconds: 1/60, maxShortenSeconds: 100/60 }`.

### Blue three-shot ring

Only portals whose **initial** owner distance is strictly greater than `8.75 tiles` enable this attack. With the exact positions above, indices `i = 3, 4, 5` on every arm qualify: 12 portals. Evaluate once at spawn; do not continuously gate on moving distance.

The attack has initial delay 150 steps and cooldown 50 steps. It is a three-arm ring with emitter radius 0 and front aim offset `+90 degrees` from the portal's current movement heading. At the first volley, one shot points toward the cube's original radial direction. Later volleys use the current heading; they are not dynamically owner-aimed.

When a blue volley and a movement turn coincide, use the project's normal movement-then-attack ordering, so the volley uses the post-turn heading. This ordering is an **authored deterministic assumption**.

## 7. Red Portal Attacks

Each red portal has two attacks. The wiki gives no fire rates, so both cooldown lists and the 1 s first delay are **authored placeholders**, to be replaced when the user finds the rates. Random choice from a list desynchronises the 28 portals.

| Attack | Projectile | Pattern | First delay | Cooldown choices |
| --- | --- | --- | ---: | --- |
| Spear | `miasma-orange` | one shot aimed at the owner (the cube): inwards | 1 s | 2, 2.5 or 3 s |
| Blast | `miasma-yellow-aoe` | a bomb with range 0: it detonates on the portal itself | 1 s | 0.75, 1 or 1.25 s |

A bomb's `rangeTiles` may be 0 from version 2 on; it means "detonate on the shooter". The blast's 0.5 s travel time works as its fuse. The existing lob telegraph shows the circle first.

## 8. Projectile Values

All projectiles use `expiration: "lifetime-only"` and the existing `hitPolicy: "once-per-shard"`. A projectile remains after its accepted hit and cannot damage the player again. No destroy-on-hit rule is added.

Version 2 replaces v1's normalized damage (`rawDamage * 775 / 20`) with the RealmEye damage in HP. Damage, condition, speed and range are the RealmEye rows named below. Where the table lists several rows for one projectile, the user chose the 2B row. Defence, regeneration, movement, and all other player rules are unchanged. Pet Stasis has no effect in this trainer, which has no pets; it is kept for fidelity.

| Projectile | 2B role | RealmEye row | Damage HP | Condition | Speed | Motion and expiration | Body (screenshot estimate) |
| --- | --- | --- | ---: | --- | ---: | --- | --- |
| `miasma-grey` | Dammah's black spinner rings | O3 Black Big Star | 120 | Silenced 5 s | 3 tiles/s | linear, range 21 tiles (7 s) | beveled octagon, 1 x 1 |
| `miasma-green` | green portal Sick spear | O3 Green Spear (the 3 tiles/s row; user choice) | 180 | Sick 4 s | 3 tiles/s | linear, range 45 tiles (15 s) | rectangle, 0.8 x 0.35 |
| `miasma-blue` | outer-portal boomerang fireball | O3 Blue Magic (range 3, boomerang) | 150 | Pet Stasis 5 s | 2 tiles/s | boomerang, reverse at 0.75 s, expire at 1.5 s | beveled octagon, 0.7 x 0.7 |
| `miasma-orange` | red portal Armor Breaking spear | O3 Red Spear (the range-7 row; user choice) | 100 | Armor Broken 3 s | 2 tiles/s | linear, range 7 tiles (3.5 s) | rectangle, 0.75 x 0.35 |
| `miasma-yellow-aoe` | red portal self-blast | Yellow AoE, from Inferno Portal | 120, ignores defence | none | - | bomb, range 0, 0.5 s fuse, radius 2 tiles | - |

Only the yellow blast is armour-piercing. Blue's range of 3 tiles at 2 tiles/s equals v1's 1.5 s boomerang lifetime, so its motion is unchanged. Appearances reuse the project's own pixel templates, recoloured: a glaive for the spinner, stingers for both spears, a ball for the fireball and the bomb burst for the blast.

Blue travels 1.5 tiles outbound, reverses once by 180 degrees, and returns toward its origin before expiry. Every projectile obeys the existing once-only hit rule and every motion kind expires as configured. No tile- or wall-collision despawn is authored.

Use simple project-owned appearances and entity colours. Do not add image assets or a new art system.

## 9. Enemy Body Placeholders

| Entity | Body |
| --- | --- |
| Cube | beveled octagon, 2 x 2 tiles; **authored placeholder** |
| Portal | beveled octagon, 0.8 x 0.8 tiles; **authored placeholder** |
| Red portal | beveled octagon, 0.8 x 0.8 tiles; **authored placeholder** |

Exact sprite origins and collision masks were not extracted. These dimensions reuse the project's existing visual/body language and must be listed as authored values, never as extracted geometry.

## 10. Seeded Draw Order

All randomness uses the existing seeded generator. Decorative random draws do not exist in this fight-only port. For each green shot, preserve this order:

1. `one-of` chooses player aim or owner aim.
2. The owner-aimed branch, when selected, consumes one draw for its four discrete offsets.
3. After the burst, one draw chooses the next cooldown from the current three values.

Each red-portal attack draws one value after its shot: the next cooldown from its list. Movement, owner derivation, cube rings, and blue rings draw nothing. The same seed and input sequence must reproduce the same Miasma run. Existing encounters' random draw order must not change.

## 11. Independent Extraction Check Results

The value sheet was checked against room and object data with these outcomes:

- 24 portals and 9 guns are present; simplified radius estimates are not used.
- Exact offsets make 12 portals eligible for blue fire.
- The first portal turn is 100 steps after movement starts, not 200.
- Angle signs are converted into the application's clockwise convention.
- No relevant room tile enables bullet tile-collision despawn.
- Fight-external room behaviour and decorative effects are intentionally absent from this sheet.

## 12. Implementation Acceptance Values

A completed data/integration phase must demonstrate at least:

- 1 cube, 24 green portals, 28 red portals, and 52 live minions after opening spawn (v2).
- Far portals reach 14.5 tiles on each axis and return to their start after 800 steps, unclamped (v2).
- At step 60 each red portal fires one spear at the cube and one blast on itself (v2).
- Stationary portals before step 100, exact speed/heading derivation, and turns at 200-step boundaries.
- Cube ring events at steps 1, 25, 131, and 155 with the authored phase progression.
- Twelve blue-enabled portals and six portals per arm total.
- Green final cooldown choices `[20, 60, 100]` steps after the capped ramp.
- Five projectile profiles exactly as tabled in section 8.
- Elapsed-time-only endless results and unchanged Paladin behaviour.
- Identical seeds reproduce identical shots; Loom and the other existing encounters remain unchanged.
