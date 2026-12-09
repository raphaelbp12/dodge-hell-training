# Miasma Encounter Value Sheet

Status: approved implementation source, version 1. This is the sole value authority for plan V45. An implementer needs no other source document.

## 1. Scope And Conventions

Miasma is a fight-only, endless dodge encounter. The attempt starts at time zero and ends on player death; elapsed seconds are the result. There is no start trigger, timed clear, exit, survival milestone, score, camera event, difficulty preset, or external progression rule.

Source-unit timings are 60 steps per second. Convert with `seconds = steps / 60`. Source-unit distances are converted with `64 px = 1 tile`; this is an approved spatial assumption, not a measured fidelity claim.

Application coordinates have x east, y south, and headings in degrees clockwise: 0 east, 90 south, 180 west, 270 north. Every application angle below already uses that convention.

All gameplay values authored from this sheet use `tuningSource: "encounter-sheet"`. Projectile `source` is `docs/miasma-encounter.md v1`. Body dimensions and simple appearances marked **authored placeholder** are not extracted collision or art data.

## 2. Arena, Player, And Inventory

| Item | Raw position (px) | Application value |
| --- | --- | --- |
| Arena | 3840 x 3840 | square, 60 x 60 tiles, centre `(0, 0)`, `halfWidthTiles: 30` |
| Player | `(1152, 2496)` | `playerSpawnTiles: { x: -12, y: 9 }` |
| Cube | `(1824, 1952)` | primary opening offset from arena centre `(-1.5, 0.5)` |

The encounter id is `miasma`, display name `Miasma`, rules version `miasma-paladin-v1`, and minimum concurrent-minion capacity 33. The primary cube spawns once at time zero and never repeats.

Inventory:

- 1 `miasma-cube`, stationary and unkillable.
- 24 `miasma-portal` instances in four arms of six, all unkillable.
- 9 `miasma-gun` instances, all unkillable.
- No entity has health, contact damage, contact conditions, player blocking, or a weapon-damage reaction.

Spawn portals in bottom, right, top, left arm order, near to far within each arm. Spawn guns in the table order below. This makes seeded draw order stable.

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

## 4. Gun Placement

Gun offsets are from the cube. All guns are stationary. The facing values below are application headings.

| Raw position (px) | Offset (tiles) | Heading | First delay |
| --- | --- | ---: | ---: |
| `(928, 959)` | `(-14, -15.515625)` | 90 | 5 steps |
| `(800, 2784)` | `(-16, 13)` | 0 | 1 step |
| `(864, 2848)` | `(-15, 14)` | 0 | 1 step |
| `(928, 2912)` | `(-14, 15)` | 0 | 1 step |
| `(992, 2976)` | `(-13, 16)` | 0 | 1 step |
| `(2656, 928)` | `(13, -16)` | 180 | 1 step |
| `(2720, 992)` | `(14, -15)` | 180 | 1 step |
| `(2784, 1056)` | `(15, -14)` | 180 | 1 step |
| `(2848, 1120)` | `(16, -13)` | 180 | 1 step |

One shared gun archetype is mandatory. The delayed instance overrides its initial attack delay to `5/60 s`; all others use `1/60 s`.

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

## 7. Gun Attack

Every gun fires two lasers every 40 steps. Use one front spread with:

- `shots: 2`
- `arcDegrees: 90`
- `offsetDegrees: -45`
- emitter radius 0

The resulting bearings are `heading - 90` and `heading`. The initial delay is 1 step except for the single 5-step override above.

## 8. Projectile Values

All projectiles have no conditions, are not armour-piercing, use `expiration: "lifetime-only"`, and use the existing `hitPolicy: "once-per-shard"`. A projectile remains after its accepted hit and cannot damage the player again. No destroy-on-hit rule is added.

Damage is normalized to the existing Paladin maximum health of 775 HP: `damageHp = rawDamage * 775 / 20`. Defence, regeneration, movement, and all other player rules remain unchanged.

| Projectile | Raw damage | Damage HP | Speed | Motion and expiration | Body dimensions |
| --- | ---: | ---: | ---: | --- | --- |
| `miasma-grey` | 2 | 77.5 | 3 tiles/s | linear, range 15 tiles (5 s) | beveled octagon, 0.6 x 0.6; **authored placeholder** |
| `miasma-green` | 4 | 155 | 3 tiles/s | linear, range 15 tiles (5 s) | beveled octagon, 0.6 x 0.6; **authored placeholder** |
| `miasma-blue` | 2 | 77.5 | 2 tiles/s | boomerang, reverse at 0.75 s, expire at 1.5 s | beveled octagon, 0.6 x 0.6; **authored placeholder** |
| `miasma-laser` | 6 | 232.5 | 15 tiles/s | linear, range 75 tiles (5 s) | rectangle, 1.0 x 0.35; **authored placeholder** |

Blue travels 1.5 tiles outbound, reverses once by 180 degrees, and returns toward its origin before expiry. Every projectile obeys the existing once-only hit rule and every motion kind expires as configured. No tile- or wall-collision despawn is authored.

Use simple project-owned appearances and entity colours. Do not add image assets or a new art system.

## 9. Enemy Body Placeholders

| Entity | Body |
| --- | --- |
| Cube | beveled octagon, 2 x 2 tiles; **authored placeholder** |
| Portal | beveled octagon, 0.8 x 0.8 tiles; **authored placeholder** |
| Gun | beveled octagon, 1 x 1 tile; **authored placeholder** |

Exact sprite origins and collision masks were not extracted. These dimensions reuse the project's existing visual/body language and must be listed as authored values, never as extracted geometry.

## 10. Seeded Draw Order

All randomness uses the existing seeded generator. Decorative random draws do not exist in this fight-only port. For each green shot, preserve this order:

1. `one-of` chooses player aim or owner aim.
2. The owner-aimed branch, when selected, consumes one draw for its four discrete offsets.
3. After the burst, one draw chooses the next cooldown from the current three values.

Movement, owner derivation, gun fire, cube rings, and blue rings draw nothing. The same seed and input sequence must reproduce the same Miasma run. Existing encounters' random draw order must not change.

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

- 1 cube, 24 portals, 9 guns, and 33 live minions after opening spawn.
- Stationary portals before step 100, exact speed/heading derivation, and turns at 200-step boundaries.
- Cube ring events at steps 1, 25, 131, and 155 with the authored phase progression.
- Twelve blue-enabled portals and six portals per arm total.
- Green final cooldown choices `[20, 60, 100]` steps after the capped ramp.
- One delayed gun beginning at step 5 and eight beginning at step 1.
- Four projectile motion/damage profiles exactly as tabled.
- Elapsed-time-only endless results and unchanged Paladin behaviour.
- Identical seeds reproduce identical shots; Loom and the other existing encounters remain unchanged.
