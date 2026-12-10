# O3: Celestial Encounter Value Sheet

Status: approved implementation source, version 1. This is the sole value authority for plan V51. An implementer needs no other source document.

## 1. Scope And Conventions

`O3: Celestial` is an endless single-player dodge encounter. It ends only on player death and reports elapsed seconds. There is no win state, phase transition, exit, score, camera event, difficulty preset or external progression.

The room has four orbit gunners and one orbiting prism that fire on fixed schedules, plus a passive spawner that places damaging portal hazards in fixed patterns. Emitter bodies are harmless, non-blocking and unkillable.

Raw distances use `64 px = 1 tile`; raw timings use 60 steps per second. Application coordinates are x east, y south, headings clockwise. An application bearing is `(360 - sourceDirection) mod 360`.

Use `tuningSource: "encounter-sheet"` and projectile source `docs/celestial-encounter.md v1`. Authored entity body sizes other than the portal hazard's (section 5) are placeholders, not measured collision geometry; projectile bodies are their sprites' pixels (section 6).

## 2. Arena And Player

The playable floor is an octagon. The measured walkable region spans 37 tiles across its flats and covers 1075.75 tiles squared; its top edge is stepped at cell resolution, with the narrowest top row about 9 tiles wide and the shape widening in 45-degree steps.

The closest single octagon by area is a 13-tile top edge with a 12-tile 45-degree cut along each axis.

| Item | Value |
| --- | --- |
| Arena | `octagon`, `flatHalfWidthTiles: 18.5`, `cornerSumTiles: 25`, `centerTiles: { x: 0, y: 0 }` |
| Player spawn | `{ x: 0, y: 11.3125 }` |
| Coordinate origin | the gunners' and prism's orbit centre; the measured floor centre is about 0.125 tile from it, which this approximation ignores |

`cornerSumTiles: 25` gives an area of 1081 tiles squared, 0.49 percent above the measured value; 24 would be 4.2 percent low.

Every authored portal position satisfies `|x| + |y| <= 24`, and the 16-tile gunner orbit with its body stays inside the diagonal faces.

The 60 x 60 room is not the arena.

Encounter id: `celestial`. Display name: `O3: Celestial`. Rules version: `celestial-paladin-v2`. `maxConcurrentMinions: 36` (4 gunners, the spawner, and at most 31 live portals). Session values are the standard `startCountdownSeconds: 3`, `retryCountdownSeconds: 0`, `historyLimit: 100`.

## 3. Prism

One `celestial-prism` instance is the unkillable primary at `(0, -6.5625)`, on its orbit ring. It has no attack aimed at the player, no contact damage, no health and no player blocking. Its body is an authored 2.5 x 2.5-tile beveled octagon.

Movement, as an existing `orbit`:

| Field | Value |
| --- | --- |
| `radiusTiles` | 6.5625 |
| `degreesPerSecond` | 81.8182 |
| `direction` | `ccw` |
| `initialPhaseDegrees` | 270 |
| `startAfterSeconds` | 91/60 = 1.516667 |
| `approachSpeedTilesPerSecond` | 3 (inert: the spawn is exactly on the ring) |

The prism is stationary through step 90 and begins orbiting on step 91.

### Volleys

Three simultaneous eight-arm rings, one per projectile size, share the same cadence:

| Field | Value |
| --- | --- |
| `initialDelaySeconds` | 193/60 = 3.216667 |
| `cooldownAfterLastShotSeconds` | 24/60 = 0.4 |
| `shotsPerBurst` | 1 |
| `shotIntervalSeconds` | 0.1 (immaterial for a one-volley burst) |
| `arms` | 8 |
| `emitterRadiusTiles` | 0 |
| `initialPhaseDegrees` | 337.5 |
| `perBurstAdvanceDegrees` | -130.909088 |

Each volley therefore fires 24 projectiles: eight directions, each carrying one large, one medium and one small shot. Eleven volleys rotate the arms through a complete cycle (11 x 130.909088 = 4 x 360).

### Volley origins

Each prism attack fires from the next entry of this fixed, cycling arena-relative list, independent of the prism's own position. The first volley uses index 0; index increments after each volley and wraps after 11.

| Index | Position (tiles) | Index | Position (tiles) |
| ---: | --- | ---: | --- |
| 0 | `(-4.0, 5.25)` | 6 | `(2.375, -6.1875)` |
| 1 | `(-0.375, 6.5)` | 7 | `(-1.4375, -6.25)` |
| 2 | `(3.625, 5.5)` | 8 | `(-5.0, -4.25)` |
| 3 | `(6.0, 2.5)` | 9 | `(-6.5, -0.875)` |
| 4 | `(6.5, -1.375)` | 10 | `(-6.0, 3.0)` |
| 5 | `(4.75, -4.75)` | | |

Each coordinate is jittered independently on x and y by an integer draw in `[-4, 4]` multiplied by `0.0625` tiles, so jitter spans `-0.25 .. 0.25` tiles in 0.0625 steps. Jitter is drawn at volley time, before any projectile is created.

## 4. Orbit Gunners

Four `celestial-gunner` instances, all unkillable, harmless on contact and non-blocking, with an authored 1.4 x 1.4-tile beveled-octagon body. They share one archetype and differ only by spawn position and initial orbit phase.

| Instance | Spawn position (tiles) | `initialPhaseDegrees` |
| --- | --- | ---: |
| South | `(0.16109, 15.99919)` | 89.4231 |
| West | `(-15.99919, 0.16109)` | 179.4231 |
| North | `(-0.16109, -15.99919)` | 269.4231 |
| East | `(15.99919, -0.16109)` | 359.4231 |

Movement is an existing `orbit`: `radiusTiles: 16`, `degreesPerSecond: 34.6154`, `direction: ccw`, no start delay, `approachSpeedTilesPerSecond: 3` (inert: each spawn is exactly on the ring). The per-instance `orbitPhaseDegrees` overrides the archetype default; it is applied again on phase entry so a phase reset cannot lose it.

### Volleys

Each gunner fires two attacks on the same cadence:

| Attack | Pattern | Projectile |
| --- | --- | --- |
| Primary spread, outward | `front`, `offsetDegrees: 90`, `arcDegrees: 48`, `shots: 4` | `celestial-gunner` |
| Opposite shot, inward | `front`, `offsetDegrees: -90`, `arcDegrees: 0`, `shots: 1` | `celestial-gunner` |

This produces bearings `facing + 66`, `+82`, `+98`, `+114` and `facing - 90`. `facing` is the orbit tangent, which the existing `front` aim supplies; on a counter-clockwise orbit `facing - 90` points at the arena centre.

The two offsets were first recorded with their signs swapped, which sent the spread inward. Corrected by owner decision (2026-12-10); the RealmEye page agrees: the portals fire streams inward and dense spreads outward, toward the walls.

Cadence for both attacks:

| Field | Value |
| --- | --- |
| `initialDelaySeconds` | 23/60 = 0.383333 |
| `shotsPerBurst` | 13 |
| `shotIntervalSeconds` | 0.2 |
| `cooldownAfterLastShotSeconds` | 37/60 = 0.616667 |

## 5. Portal Spawner And Hazards

One `celestial-spawner` instance at `(0, 0)`: unkillable, stationary, harmless and non-blocking, with no visible-attack behaviour. Its spawn waves use a generic repeating spawn cadence:

| Field | Value |
| --- | --- |
| `firstSpawnSeconds` | 26/60 = 0.433333 |
| `everySeconds` | 192/60 = 3.2 |
| `patterns` | four patterns below, one chosen by a seeded equal-chance draw per wave |
| `maxConcurrent` | 31 |

Each wave spawns one whole pattern of `celestial-portal` hazards at arena-relative positions. The four patterns contain 25, 29, 31 and 27 positions; duplicate positions within one pattern are intentionally allowed, as the reference patterns contain one.

Pattern 0 (25):

```text
(-8,-3) (0,-4) (0,0) (-3,0) (-5,3) (-15,3) (-16,6) (-11,7) (-12,-6)
(-12,-11) (-8,-13) (7,-13) (6,-8) (11,-11) (11,-6) (6,-1) (2,3)
(-2,6) (11,8) (12,0) (14,0) (-9,12) (5,11) (9,10) (11,13)
```

Pattern 1 (29):

```text
(-7,-13) (-5,-15) (0,-15) (-3,-12) (-6,-8) (-10,-9) (-13,-8) (-13,-6)
(-16,3) (-9,-2) (-4,0) (-1,-3) (0,4) (-3,8) (-7,5) (-10,9) (-6,10)
(-6,13) (10,12) (6,10) (9,5) (10,4) (13,7) (5,0) (12,-4) (13,-4)
(5,-9) (8,-10) (5,-13)
```

Pattern 2 (31):

```text
(-9,5) (-13,9) (-6,10) (-3,9) (-3,14) (0,12) (2,8) (0,0) (-4,-1)
(-3,-5) (1,-2) (5,0) (7,4) (2,8) (5,13) (9,13) (8,8) (11,3) (14,8)
(16,-3) (12,-6) (9,-5) (7,-10) (5,-8) (-2,-9) (-5,-11) (-8,-6)
(-10,2) (-13,-2) (-11,-6) (-9,-11)
```

Pattern 3 (27):

```text
(-13,-5) (-14,-10) (1,-15) (8,-15) (-3,-12) (10,-12) (-10,-11) (6,-11)
(9,-6) (-1,-5) (14,-5) (-16,-2) (3,-2) (-4,-1) (1,0) (13,2) (-14,3)
(-2,3) (-1,5) (3,6) (5,6) (-5,7) (-6,9) (-13,11) (5,15) (9,11) (-7,14)
```

### Hazard lifecycle

One `celestial-portal` archetype, unkillable and non-blocking, with a 2.03 x 2.03-tile beveled-octagon body: the octagon with the area of the 2.2-tile circle measured from the video named in section 6 (97 to 100 video pixels at 44.6 per tile). It replaced a 1 x 1 placeholder by owner decision (2026-12-10). Its three phases use existing duration entry:

| Phase | Duration | Contact damage |
| --- | --- | --- |
| `idle` | 1 s | 0 |
| `damaging` | 10/60 = 0.166667 s | 155 HP |
| `fading` | 37/60 = 0.616667 s | 0 |

`despawnAfterSeconds: 107/60 = 1.783333`. Contact cooldown `0.25` s so a hazard can hit at most once. Total damage 4 raw, normalized to 155 HP.

A hazard is drawn as a floor marking under every body, not as an enemy (`drawAs: "ground-hazard"`, presentation only). While `idle` it is a red ring with a translucent red disc that shrinks to nothing as the strike arrives; while `damaging` the whole circle is filled amber; while `fading` only a fading ring is left. The reference game drops a beam of light at the strike; the filled circle stands for it. The spawner is not drawn (`drawAs: "hidden"`).

## 6. Projectile Values

All projectiles use linear motion, `expiration: "lifetime-only"`, no tile collision and the existing `hitPolicy: "once-per-shard"`. A shot remains after its accepted hit and cannot damage again.

Normalize the room's 20-HP damage scale with `damageHp = rawDamage * 775 / 20`.

| Projectile | Raw damage | Authored `damageHp` | Speed | Range | Body (sprite extent, length x width) |
| --- | ---: | ---: | ---: | --- | --- |
| `celestial-prism-large` | 6 | 232.5 | 9 tiles/s | 27 tiles (3 s) | sprite pixels, 1.04 x 1.11 tiles |
| `celestial-prism-medium` | 4 | 155 | 7 tiles/s | 21 tiles (3 s) | sprite pixels, 1.04 x 0.69 tiles |
| `celestial-prism-small` | 2 | 77.5 | 5 tiles/s | 15 tiles (3 s) | sprite pixels, 0.90 x 0.42 tiles |
| `celestial-gunner` | 2 | 77.5 | 4 tiles/s | 20 tiles (5 s) | sprite pixels, 0.97 x 0.97 tiles |

No projectile authors a `body`: each hits with exactly the opaque pixels of its sprite, the rule the Killer Bee Queen's shots already follow (owner decision, 2026-12-10). The scale is 14.4 sprite pixels per tile, authored per appearance (`pixelsPerTile`) instead of the catalogue's 9. It was measured by hand, to about 5 percent, from two fights in the 720p video youtube.com/watch?v=LJyfdTMf7jA (18:37 and 19:14): the one-tile wall blocks are 44.6 video pixels apart, the medium shots' known 7 tiles/s gives 43.8 to 44.6, and the large shot is 47 to 50 video pixels wide. This replaced placeholder octagons of 0.8, 0.6, 0.45 and 0.5 tiles and moved the rules version from `celestial-paladin-v1` to `celestial-paladin-v2`.

Applied HP loss is calculated afterwards by the current defence, Curse and rounding rules; the table is authored `damageHp`, not final HP loss.

### Projectile appearances

The pixel layouts and colours are transcribed from the projectile table of the RealmEye wiki page "Oryx the Mad God 3" (page saved by the owner on 2026-12-10). No image file is shipped. The wiki images are five times native size on a `#545454` background; the templates are the native pixels with the empty border removed, pointing east.

| Projectile | Wiki sprite | Native pixels | Why this row |
| --- | --- | --- | --- |
| `celestial-prism-large` | O3 Exalted Big Wave | 15 x 16 | The "Celestial" row at speed 9 |
| `celestial-prism-medium` | O3 Exalted Big Bash | 15 x 10 | The "Celestial" row at speed 7 |
| `celestial-prism-small` | O3 Exalted Big Spear | 13 x 6 | The "Celestial" row at speed 5 |
| `celestial-gunner` | O3 Red Big Blast | 14 x 14 | The "Portals of Oryx (Exalted)" straight row at speed 4, range 20; the Celestial phase starts at 40% HP, after Oryx becomes Exalted at 55% |

The appearances, the bodies derived from them and, by owner decision (2026-12-10), the prism shots' ranges come from the wiki; the ranges were 45, 35 and 25 tiles before. Damage, speed and conditions stay as tabled above.

## 7. Seeded Draw Order

All randomness uses the existing seeded generator. Decorative draws do not exist in this fight-only port.

At each prism volley, for each of the three ring attacks in large, medium, small order: draw jitter x, then jitter y. That is six draws per prism volley. Jitter is per attack rather than shared across the three rings, which is an approved simplification; the same seed still reproduces the run exactly.

At each portal wave: one draw selects the pattern. Portal placement and all other attacks draw nothing. Existing encounters' draw order is unchanged.

## 8. Approved Adaptations And Placeholders

- Fog/visibility, tile rendering and the reference room's 0.8 starting camera zoom are omitted.
- Blocker-tile player collision and bullet tile despawn are omitted; the octagon arena contains the player and range expiry removes shots.
- Every projectile uses persistent once-per-shard hits instead of disappearing on impact.
- Prism jitter is drawn per ring attack rather than once per volley.
- The prism's orbit begins at step 91, matching its activation; gunner orbits begin at time zero.
- The orbit-start-angle and per-volley-origin mechanics are generic additions, not encounter-specific branches.
- The prism, gunner and spawner body sizes and colours are authored placeholders; exact sprite origins and masks were not measured. The portal hazard's size is measured (section 5). Projectile appearances are transcribed from the wiki and their bodies are the sprites' pixels (section 6).
- There is no win state and no phase boundary; the attempt is endless.

## 9. Implementation Acceptance Values

A completed encounter must demonstrate:

- One central prism, four gunners, one spawner and 36-minion capacity in the octagonal 18.5/25 arena.
- Prism stationary through step 90, orbiting from step 91 at 81.8182 deg/s from 270 degrees.
- Prism volleys at step 193 then every 24 steps; 24 projectiles each; origin sequence and jitter as tabled; eleven-volley rotation cycle.
- Four gunners at their exact phases and radii, firing 13 volleys of five correct bearings each 0.2 s apart, then a 0.6167 s gap.
- Portal waves at step 26 then every 192 steps, one of four patterns by seeded choice, each hazard harmless for 1 s, damaging for 1/6 s, gone after 1.7833 s.
- All four projectile speeds, ranges and normalized damage values.
- Persistent once-per-shard hits and derived runtime bounds.
- Endless elapsed-time results and unchanged existing encounters.
