# Drummer Kaguya: Phase Sheet

Unit A2 of [the plan](../moonlight-village-plan.md). Every number was read from the extract's script (the Moonlight Village dance and festival classes), its object XML and its client path formula. Values only: no script code is copied. The document of the extract, the porting guide and our source record were treated as claims to check; [Rules That Are Wrong Or Imprecise](#rules-that-are-wrong-or-imprecise) lists those that failed. Nothing here is decided: a proposal is called a proposal.

## How To Read This Sheet

**Units.** Time is seconds from the start of the phase. Places are tiles from the fight centre, x east and y south. Angles: 0 east, 90 south, positive clockwise on screen; the script and the engine agree (read in both). `T` is the phase's time.

**Shooters and shots.** `K` is Kaguya, `H1` to `H4` and `HA` to `HD` are the script's invisible pattern helpers. `HA-12` is shot 12 of helper A's own table. [Shots](#shots) converts each once, as `kaguya-ha-12`.

**A script volley** `n x gap from a` is `n` shots at `a`, `a + gap`, ... It is not centred.

**C** is one hidden enemy at the centre, proposed as `kaguya-centre`: `drawAs "hidden"`, body 0.1 tiles, `movement stationary`, one phase for each of her phases, spawned by her phase with `count 1`, `despawnOnExit true`, `startPhaseIndex` and `placement {kind "arena-ring", ringRadiusFraction 0.001}` (it stands 0.0075 tiles off the centre; `AT(0,0)` removes even that). It exists because an attack on a boss that has sub-phases loses its turn and its place in a list at every sub-phase (rule 6 below).

**Shorthand for engine fields.** All exist today. The ones marked * were run in a throwaway simulation and did what is written.

| Shorthand | Fields |
| --------- | ------ |
| `EVERY(p, f)` | `cadence {shotsPerBurst 1, shotIntervalSeconds 0.1, cooldownAfterLastShotSeconds p, initialDelaySeconds f}` |
| `TIMES(a, b, ...)` * | `marks {bursts [[a, b, ...]], periodSeconds 1000}`. Equal times are allowed: they are volleys in the same step. The long period stops a repeat |
| `UNTIL(f, p, s)` | `marks {bursts [[f]], periodSeconds p, stopAfterSeconds s}` |
| `RING(n, r, a, spin, turn)` | `ring {arms n, emitterRadiusTiles r, initialPhaseDegrees a, clockwiseDegreesPerSecond spin, shotHeadingOffsetDegrees turn}`: shots leave radius `r` at bearing `b = a + spin x T` and fly toward `b + turn` |
| `PIN(r)`, `PINBACK(r)` * | the script's pinwheel: `RING(4, r, 90, 0, -90)` and `RING(4, r, -90, 0, 90)` |
| `FAN(n, g)` | `armPattern {kind "spread", shots n, arcDegrees g x (n - 1)}`, centred on the arm. **Only right with `emitterRadiusTiles 0`** (rule 3) |
| `FRONT(d)` * | `aim "front", offsetDegrees d` on a ring: the base bearing is the shooter's heading plus `d` |
| `RANDOM(n, k)` * | a full circle from a random angle: `one-of` with `k` entries `ring {arms n, FRONT(i x 360 / n / k)}`, `i` = 0 to k - 1 |
| `AT(x, y)` | `volleyOrigins {positionsTiles [{x, y}], jitterTiles 0, jitterSteps 1}` |
| `LIST(...)` * | the same with many positions: volley `v` uses position `v` modulo the count |
| `ALL(...)` * | the same plus `randomSets [{weight 1, indices [all]}]`: one volley leaves from every position at once |
| `LEAD(s, next)` * | `motion {kind "staged", firstStageSeconds s, nextProjectileId next}`: harmless and drawn for `s`, then it becomes `next` on the spot |

**Order**: 1 Rhythm of an Empty Heart (lantern), 2 Thunder Dome (damage), 3 Chorus of Thundering Drums (lantern), 4 Lightning Rod (damage), 5 Sonic Projection (damage), 6 Unfaltering Drums (damage), 7 Light within the Storm (finale, lantern).

**Every lantern phase**: `exitAfterClockSeconds 60`. The bar has 30 steps of 180,000 and gains, every 0.2 s, 18,000 alone (10 ticks a step, 60 s), 20,000 within 3.5 tiles (9 ticks, 54 s) or 30,000 within 1.75 tiles (6 ticks, 36 s). **The finale uses the same bar: 60 s.**

**Every damage phase**: `strikeClockMultiplier 2` and `exitAfterClockSeconds` **46.4, not 43.5** (rule 1).

**Conditions of the phase.** Each lantern phase of Kaguya renews Pet Stasis and In Combat every 0.5 s. Neither has an effect here, so `playerConditions` is left out. Damage phases have none. The finale is in its section.

### Rules That Are Wrong Or Imprecise

Each was checked against the script, the client formula or our engine's code.

| # | Rule, and where it stands | What is true |
| - | ------------------------- | ------------ |
| 1 | "A damage phase lasts 43.5 s" (plan, porting guide, source record, the other sheets) | **46.4 s.** The first of 30 steps is free. Each other step needs 1/30 of her health, and she loses 1/225 every 0.2 s, which is 7.5 ticks; the script waits for the 8th and throws the surplus away. 29 x 1.6 s = 46.4 s. 43.5 is 2.9 s short |
| 2 | "`Random()` on a full circle is a `ring` inside a `one-of` with several phases" (porting guide; the other sheets use it) | **It is not random at all.** The engine takes a `one-of` entry's ring phase from the attack, not from the entry, so every `initialPhaseDegrees` and `clockwiseDegreesPerSecond` of an entry is ignored. In a test of 39 volleys every one left at 0. Use `RANDOM(n, k)`, or `spread` entries with `aim "fixed"` |
| 3 | A fan from a helper on a circle is a ring with `armPattern` | Each shot of the fan then leaves the circle at its own bearing. A 3-shot fan of 32 degrees on radius 7.5 starts 2.1 tiles apart instead of at one point. Use one attack for each heading, or `LIST` with radius 0 |
| 4 | "The script ticks every 0.2 s" (earlier draft of this sheet) | Only the bars, the aura of 0.5 s and some other dungeons count in 0.2 s. The dance runs on every server tick, whose length is not in the extract. An event runs on the first tick at or after its time, and a repeated event keeps its average period |
| 5 | A warning is a shot with `damageHp 0` | Ours then counts as a hit (`hitsTaken` rose for each of 7 shots in a test). `LEAD` is harmless and flies straight at any speed, also 0, so it is the right form |
| 6 | Attacks of a phase carry on through its sub-phases | Only `marks` keep their times. The ring's turn, `perVolleyAdvanceDegrees` and the place in `LIST` start again at each sub-phase. A `cadence` also restarts its clock |
| 7 | `orbit` at any radius | If the wall stops the body before the circle, the enemy stops for good: at radius 7 with a 1.4-tile body it stood at (-6.8, -1.66) from 5 s on. Her body must be at most 1.0 wide in Rhythm of an Empty Heart, and no helper can circle at 7.5 or more |
| 8 | A `bomb` of radius `r` hits within `r` | Ours hits when the player's **body** touches the circle: radius 0.8 reaches 1.07 sideways and 1.03 up or down. The script's area is measured to the player's position (the routine itself is not in the extract), so a faithful 0.8 needs 0.54, and 0.9 needs 0.64 |
| 9 | A shot body of 0.45 gives "the same distance from the side" | The script's area is a square of 0.5 each way around the player's point. Ours reaches 0.50 for a shot flying north or south, 0.45 for one flying east or west, and 0.52 for one on a diagonal, where the square reaches 0.71. **A diagonal shot misses us by up to 0.19 tiles more than it should** |
| 10 | The circle of a lightning strike has radius 0.8 | The two values of the circle effect are **seconds and size**: 0.8 s and size 0.4 (Rhythm), 0.8 s and size 0.55 (Sonic). What one unit of size is in tiles is not in the extract |
| 11 | Sizes: 1057 / `Size` and 2079 / `Size` | Settled: the recreation's client gives 1000 and 2000 (exactly double), and the data uses them. The pixelsPerTile columns below were first worked out with 1057 and 2079 and are 5.7% and 3.9% too high |
| 12 | "`Loop` is `waypoint-loop`" (porting guide) | It counts from the enemy's spawn, not from the phase. Right for a helper, wrong for a boss in a later phase. Use `move-to-point` sub-phases |
| 13 | "The lantern moves at 3 tiles/s at most and chases its path from the centre" (source record) | Not in Rhythm of an Empty Heart: there it is put on its circle every tick, at 3 tiles from the centre from the first tick |
| 14 | The arena | The script uses two areas. The fog that hurts covers all but 15 x 18 tiles, from 9.5 north to 8.5 south of the fight centre. The check every 3 s (60 damage, Sick, Silenced) uses a larger one of 27 x 31. Ours is 9 each way: the north wall is 0.5 tiles nearer and the south wall 0.5 tiles farther |
| 15 | The converter reads a missing `Speed` as 100 (10 tiles/s) | The client's reader does, the server's object reader gives 0. The recreation's client (GameData.cs) settles it: a missing `Speed` is 100. The only shot concerned is K-29, which flies north at 10 tiles/s for its 1.2 s |
| 16 | `TurnRate` is a swing of the bearing seen from the launch point over the whole life | **Confirmed** in the client formula. `TurnClamp` alone changes nothing |

### Differences In Every Phase

These are not repeated below.

| What | Size |
| ---- | ---- |
| Our volleys leave on a 1/60 s step | at most 0.017 s late; the script is late by up to one server tick |
| A fire at 0 leaves after the first step | 0.017 s |
| Hit area of a shot (rule 9) | 0 to 0.05 tiles smaller on the axes, up to 0.19 smaller on a diagonal |
| Lantern bonus: ours is `clockMultiplier 2` inside 1.75 tiles after 1 s of charge | best case 30.5 s instead of 36 s; the zone from 1.75 to 3.5 tiles gives nothing here and 1/9 more there |
| Damage bonus: ours is twice as fast while the sword touches her | the script counts damage dealt against 2,520,000 health |
| Healing near the lantern (within 3.5 tiles, outside the finale) | missing here; curing Bleeding exists |
| `Stasis` on pets, `In Combat` from a shot | dropped, no effect here |
| A spin on a shot that curves | built: `Static Ball` (Rotation 360) turns 159 degrees a second, a property of its drawing (`spinDegreesPerSecond` on the appearance), whatever the motion |
| The pause between phases | the script removes its helpers and waits (5.4 s after a lantern phase, 5.2 s after a damage phase, 7.3 s before the finale), and gives Healing and Energized for 3 s after a lantern phase; ours starts the next phase at once |
| The other two dancers | one circles and shoots in the damage phases of the second and third dancer; left out by MV-4 |

## Phase 1: Rhythm Of An Empty Heart (lantern)

| Item | Value |
| ---- | ----- |
| Clock | 60 s |
| Conditions kept | none that exist here |
| MV-5 variant | none drawn for the phase. Her first station, the walls and their sides are random |
| Lantern | on a circle of radius 3 from 180 degrees, clockwise 360 / 21 = 17.1429 degrees/s, placed there from the first tick |
| Lantern, ours | `orbit {radiusTiles 3, degreesPerSecond 17.1429, direction "cw", approachSpeedTilesPerSecond 3, initialPhaseDegrees 180}`, spawned at (-3, 0) with `offsets-from-owner`: offset (-0.4, -1.5) if she starts the encounter at her rest place (-2.6, 1.5) |
| Boss | walks at 6 tiles/s to radius 7 at her station `s`. She holds until 10.9 s. Then, in windows of 5.83 s, she slides 86.3 degrees counter-clockwise along the circle in 2.83 s (30.495 degrees/s, 3.73 tiles/s) and holds 3.0 s |
| Boss, ours * | 18 sub-phases (at most 0.1 tiles from the script in a 60 s run): `move-to-point {7 cos s, 7 sin s}` at 6 tiles/s for 10.9 s; then nine times `orbit {radiusTiles 7, degreesPerSecond 30.495, direction "ccw", approachSpeedTilesPerSecond 6}` for 2.83 s, with `stationary` for 3.0 s between them. Proposed `s` = 270 (north). Her body must be at most 1.0 wide (rule 7) |
| Helpers | C; a wall helper (below); the lantern: `maxConcurrentMinions` at least 4 |

| # | Shooter | Shot | Shots | Period | First | Angle and place | Stops | Engine |
| - | ------- | ---- | ----- | -----: | ----: | --------------- | ----- | ------ |
| 1.1 | H4 | H4-0 | 4 | 0.2 | 0 | pinwheel, radius 11: from (0, 11) east, (-11, 0) south, (0, -11) west, (11, 0) north | end | C: `PIN(11)`, `EVERY(0.2, 0)` |
| 1.2 | H2 | H2-13 | 4 | 0.2 | 2.2 | the same at radius 9. The helper comes at 2.0 and skips that tick | end | C: `PIN(9)`, `EVERY(0.2, 2.2)` |
| 1.3 | H3 row | H3-20 (warning) | 9 | 2.82 | 0.18 | from `(ax + 2.8 i, ay + 10 sy)`, `i` = -4 to 4; heading 90 if `sy` is -1, else 270 | end | wall helper, `TIMES(0.18)` |
| 1.4 | H3 row | H3-19 | 9 | 2.82 | 0.18, 0.38, 0.58, 0.80, 1.00 of each wall | as 1.3 | end | wall helper, `TIMES(0.18, 0.38, 0.58, 0.8, 1)` |
| 1.5 | H3 column | H3-20 | 9 | 2.82 | 0.18 | from `(ax + 10 sx, ay + 2.8 i)`; heading 0 if `sx` is -1, else 180 | end | as 1.3 |
| 1.6 | H3 column | H3-19 | 9 | 2.82 | as 1.4 | as 1.5 | end | as 1.4 |
| 1.7 | K | K-20 | 20 | 5.83 | 8.4, 8.81, 10.82 | two rings of 10 x 36 from 183 and 177, from her place | end | on her: `RING(10, 0, 180, 0, 0)` with `FAN(2, 6)`, `TIMES` of 8.4 + 5.83 k plus 0, 0.41, 2.42 for k = 0 to 8 |
| 1.8 | K | K-21 | 20 | 5.83 | 9.61, 10.02 | two rings of 10 x 36 from 201 and 195 | end | on her: the same with 198 and plus 1.21, 1.62 |
| 1.9 | HD | HD-2, invisible | 60 | 13.7 | 0.2 | full circle, random, from the centre | end | leave out: no damage, no picture, only Pet Stasis |
| 1.10 | arena | strike R | 39 in the arena (52 at 0) | 3.6 | 0 | lines, below | end | C, below |
| 1.11 | arena | strike R | 46 in the arena | 3.6 | 1.0 | crosses, below | end | C, below |

**Walls.** 22 walls, at 0, 2.82, ... 59.22. The anchor `(ax, ay)` is on a circle of radius 3 at angle `A`: random for the first wall, then 23 degrees on, forward or back with equal chance. `sx` and `sy` are each -1 or 1 with equal chance for every wall. The row and the column start 7 to 13 tiles from the centre, so **some appear inside the arena**: a row up to 2 tiles inside the north or south wall, a column up to 0.5 tiles inside a side wall.

Data-only way *: C spawns a hidden wall helper **at the anchor**, and each shot is a ring of one arm that reaches from the anchor to its place: distance `r = |(dx, dy)|`, bearing `b = atan2(dy, dx)`, fields `RING(1, r, b, 0, heading - b)`. Four archetypes, one for each pair of sides, each with 18 places x 2 shots = 36 attacks and `despawnAfterSeconds 1.1`. Four `spawnWaves` on C: `everySeconds 11.28`, `firstSpawnSeconds` 0.0167, 2.82, 5.64, 8.46, `maxConcurrent 1`. With `patternSelection "cycle"` the anchors follow one written walk of 23 degree steps; with `"random"` over 24 angles they are unpredictable but jump. Proposed: `"cycle"`, sides in the order (-1, -1), (1, 1), (1, -1), (-1, 1), steps of 23 degrees at 0, 1, 2, 1, 2, 3, 4, 3, 2, 3, 4, 3, 4, 5, 4, 3, 2, 3, 2, 3, 4, 5.

**Lightning.** A strike at time `t`: an invisible marker; a circle (0.8 s, size 0.4) from `t + 0.2`; at `t + 1.2` an area of radius 0.8 with 90 damage that ignores defence and Slowed 2 s; the lightning picture until `t + 3.2`. Strikes run along a line 1.5 tiles apart, one every 0.2 s (7.5 tiles/s).

- **Vertical line** at `x`, side `s`: 13 strikes at `y = s (9 - 1.5 k)`, time + 0.2 k, k = 0 to 12.
- **Horizontal line** at `y`, side `s`: 10 strikes at `x = s (7 - 1.5 k)`, k = 0 to 9.
- Every line also sends strikes outward, from 2 tiles beyond its start. They are outside the arena and reach nobody: left out.
- **Line beat** at 0: `x` = -8 and 8, both sides. Later: at `d` both sides, at `-d` side -1 only.
- **Cross beat**: vertical at `x` and horizontal at `y`, both sides.

`d`, `x` and `y` are read from two points that bounce from 1.0 s on and start at 0: `x` at 2.8 tiles/s between -6.4 and 7.0, west first; `y` at 3.8 tiles/s between -3.3 and 10.0, north first. Rounded to 0.1.

| Beat | Values |
| ---- | ------ |
| Line, 3.6 k for k = 1 to 16: `d` | -5.5, 4.6, -0.6, -2.1, 6.0, -4.1, 1.4, 2.6, -5.3, 4.8, -0.9, -1.8, 5.8, -4.3, 1.6, 2.3 |
| Cross, 1.0 + 3.6 k for k = 0 to 16: `(x, y)` | (0, 0), (-2.7, 7.1), (6.6, -0.8), (-3.4, 7.8), (0.7, -1.5), (3.2, 8.6), (-5.9, -2.3), (4.2, 9.4), (-0.2, -3.0), (-2.5, 9.9), (6.4, -2.8), (-3.7, 9.1), (1.0, -2.0), (3.0, 8.4), (-5.7, -1.3), (4.4, 7.6), (-0.5, -0.5) |

Data-only way *: **one attack on C for all 1,458 strikes**: `RING(1, 0, 0, 0, 0)`, `TIMES` of every strike time + 0.2 in order, `LIST` of their places in the same order, and the shot `kaguya-strike-r`, a marker that stands 1.0 s and then becomes the hit (see [Shots](#shots)). The list is long but is made by a small script from the two rules above. No engine change is needed for the lines.

### Check Values

| # | First three volleys |
| - | ------------------- |
| 1.1 | 0, 0.2, 0.4: (0, 11) 0, (-11, 0) 90, (0, -11) 180, (11, 0) 270 |
| 1.2 | 2.2, 2.4, 2.6: (0, 9) 0, (-9, 0) 90, (0, -9) 180, (9, 0) 270 |
| 1.3 to 1.6 | walls with the proposed lists: 0: anchor (3, 0), row y -10, x from -8.2 to 14.2, heading 90; column x -7, y from -11.2 to 11.2, heading 0. 2.82: anchor (2.76, 1.17), row y 11.17 heading 270, column x 12.76 heading 180. 5.64: anchor (2.08, 2.16), row y -7.84 heading 90, column x 12.08 heading 180 |
| 1.7 | 8.4, 8.81, 10.82: from (0, -7) with `s` 270: 177, 183, 213, 219, ... |
| 1.8 | 9.61, 10.02 from (0, -7); 15.44 from (-6.99, -0.45): 195, 201, 231, 237, ... |
| 1.10 | 0: (±8, 9) and (±8, -9); 0.2: (±8, ±7.5); 0.4: (±8, ±6). Each hits 1.2 s later |
| 1.11 | 1.0: (0, ±9), (±7, 0); 1.2: (0, ±7.5), (±5.5, 0); 1.4: (0, ±6), (±4, 0) |

### Differences That Remain

| What | Size |
| ---- | ---- |
| Her first station is fixed, not random | up to 180 degrees on the circle; the steps after it are exact |
| Walls: one written walk and a fixed order of sides | the choice between attempts is lost; every place, gap and time is exact. First wall 0.017 s late |
| Strike hit area, with the proposed body of 1.04 x 1.13 | reaches 0.80 sideways, 0.79 up or down, 0.91 on a diagonal; the script 0.8 all round |
| Strike circle | drawn from `t + 0.2` to the hit (1.0 s) instead of 0.8 s; its size in tiles is unknown (rule 10) |
| Lightning picture after the hit (2.0 s) | kept by a second attack on C: the same `LIST`, every time + 1.2, a still `LEAD(2, "kaguya-spent")` drawn as the lightning. One still frame instead of nine (G11) |
| Strikes outside the arena (left out) | their pictures, up to 15.5 tiles from the centre |
| Scenery: helpers at (±8, ±10), (±8, ±3.3) and on the edges at the bouncing points | invisible in the script too, as no picture style is set: no loss |
| 1.1: 3.917 s of life instead of 3.927; 1.2: 3.133 instead of 3.140 | the last 0.04 and 0.03 tiles of flight |

## Phase 2: Thunder Dome (damage)

| Item | Value |
| ---- | ----- |
| Clock | 46.4 s |
| Conditions kept | none |
| MV-5 variant | none drawn for the phase. Each dome's opening and shot are random |
| Boss | on a circle of radius 1.15, from 0 degrees, 35.8 degrees/s counter-clockwise. She follows the point at up to 8 tiles/s |
| Boss, ours | `JOIN`: sub-phase 1 `move-to-point` to her place at 1.1 s, (0.89, -0.73), at 8 tiles/s for 1.1 s; sub-phase 2 `orbit {radiusTiles 1.15, degreesPerSecond 35.8, direction "ccw", approachSpeedTilesPerSecond 8}` **without** `initialPhaseDegrees`, for 100 s: it goes on from the bearing she has. A plain `orbit` would walk to the nearest point of the circle and stay up to 180 degrees (2.3 tiles) away from the script for the whole phase |
| Lantern | none |
| Helpers | C, and one dome helper at a time: `maxConcurrentMinions` at least 3 |

`JOIN` is used the same way in phases 3, 5 and 6. Because her place is known at every time, a fire that needs a counter is put on C with a `LIST` of her places.

| # | Shooter | Shot | Shots | Period | First | Angle and place | Stops | Engine |
| - | ------- | ---- | ----- | -----: | ----: | --------------- | ----- | ------ |
| 2.1 | K | K-4 | 3 x 120 | 0.8 | 0 | from 270, then +60 and -30 by turns: 270, 330, 300, 360, 330, 390, ... From her place | end | two attacks on C, `EVERY(1.6, 0)` from 270 and `EVERY(1.6, 0.8)` from 330: `RING(3, 0, 270 or 330, 0, 0)`, `perVolleyAdvanceDegrees 30`, `LIST` of `1.15` at `-35.8 T` (29 places each) |
| 2.2 | K | K-2 **or** K-3, equal chance | 18 | 1.8; 2.8 after every 7th | 2.6 | slots `k` = 0 to 23 at `a = 15 k` on a circle of radius 12 around her place. Heading `a + 135` (K-2) or `a + 225` (K-3). Two openings of 3 slots, opposite each other, at an even slot: 6 different openings | end | dome helper, below, at 0.0167 |
| 2.3 | K | the same shot | 18 | as 2.2 | 2.8 | `a = 15 k + 7.5`, the same openings and shot, around the place of 2.2 | end | dome helper at 0.2167 |
| 2.4 | HA | HA-12 | 10 | 2.81 | 9.83 | five pairs of 2 x 15 from `-15 + 72 p`, at mark `j` = 0, 1, ...: radius 6, `30 + 100 j` | end | C: `RING(5, 0, -7.5, 0, 0)` with `FAN(2, 15)`, `EVERY(2.81, 9.83)`, `LIST` of 18 places |
| 2.5 | HA | HA-13 | 12 x 30 | 2.81 | 10.03 | from 180, at the same mark | end | C: `RING(12, 0, 180, 0, 0)`, `EVERY(2.81, 10.03)`, the same `LIST` |

**Domes.** 23 fit: 2.6, 4.4, 6.2, 8.0, 9.8, 11.6, 13.4, then the same plus 13.6 and plus 27.2, then 43.4 and 45.2. Slot `g` is the first slot of an opening (`g` = 0, 2, ... 10, and `g + 12`): the shots that remain are two arcs of 9, centred at `15 g + 105` and `15 g + 285`.

Data-only way *: a hidden dome helper is spawned at her place one step before each dome by seven `spawnWaves` on C (`firstSpawnSeconds` 2.5833 + 1.8 i, `everySeconds 13.6`, `patternSelection "cycle"`, four places each). Its movement is `drift-rest-orbit-cycle` with `driftSpeedTilesPerSecond 0.0001`, which draws one random heading, and both rings read it: `ring {arms 2, emitterRadiusTiles 12, FRONT(105) and FRONT(112.5), shotHeadingOffsetDegrees 135 or 225}` with `FAN(9, 15)`, `TIMES(0.016)` and `TIMES(0.216)`, `despawnAfterSeconds 0.4`. (The fan stays on the circle here, which is what the script does.) K-2 and K-3 need an archetype each, so the kind is fixed for each wave: proposed K-3, K-2, K-2, K-3, K-2, K-3, K-3.

**Marks.** A helper is shown at `8.45 + 2.81 j` for 1.8 s with the picture "KaguyaHelper" (four 16x16 cells). It fires 1.38 and 1.58 s later. The mark stands on the circle of radius 6, **not where the boss is**, as the plan's table of suspected gaps says.

The picture is a warning the player needs, and it can be kept in data: fire 2.4 at 8.45 instead of 9.83 with the shot `kaguya-mark`, a `LEAD(1.3833, "kaguya-ha-12")` at speed 0 drawn as the helper's picture with `rotatesWithHeading false`. Ten copies lie on one another and turn into the ten shots.

### Check Values

| # | First three volleys |
| - | ------------------- |
| 2.1 | 0 from (1.15, 0): 270, 30, 150. 0.8 from (1.01, -0.55): 330, 90, 210. 1.6 from (0.62, -0.97): 300, 60, 180 |
| 2.2 | 2.6 around (-0.06, -1.15), 4.4 around (-1.06, -0.44), 6.2 around (-0.86, 0.77). With `g` = 0: slots 3 to 11 and 15 to 23; slot 3 starts at centre + (8.49, 8.49) and flies at 270 (K-3) or 180 (K-2) |
| 2.3 | 2.8, 4.6, 6.4 around the same three places, 7.5 degrees on |
| 2.4 | 9.83 at (5.2, 3.0), 12.64 at (-3.86, 4.6), 15.45 at (-3.86, -4.6): -15, 0, 57, 72, 129, 144, 201, 216, 273, 288 |
| 2.5 | 10.03, 12.84, 15.65 at the same places: 180, 210, ... |

### Differences That Remain

| What | Size |
| ---- | ---- |
| The opening of a dome | any angle instead of one of 6 (30 degrees apart); the slots turn with it. The width is exact |
| K-2 or K-3 | a fixed order instead of a draw |
| Her first 1.1 s | she walks straight to her place at 1.1 s instead of chasing: at most about 1 tile |
| The picture of a mark | shown for 1.383 s, up to the pairs, instead of 1.8 s |
| K-2, K-3 path | 4 legs, at most 0.05 tiles from the curve |

## Phase 3: Chorus Of Thundering Drums (lantern)

| Item | Value |
| ---- | ----- |
| Clock | 60 s |
| Conditions kept | none that exist here |
| MV-5 variant | none drawn for the phase. Drum angles, ring starts and the second ring of a beat are random |
| Boss | on a circle of radius 0.49, from 0 degrees, 45.9 degrees/s counter-clockwise |
| Boss, ours | `JOIN` at 0.5 s: (0.45, -0.19), then `orbit {radiusTiles 0.49, degreesPerSecond 45.9, direction "ccw"}` |
| Lantern | chases, at 3 tiles/s from the centre, a point on a circle of radius 3.6 from -74 degrees, 29.1 degrees/s clockwise. It is on the circle from 1.54 s |
| Lantern, ours | spawned like C (`arena-ring`, fraction 0.001), with two sub-phases: `move-to-point (2.79, -2.27)` at 3 tiles/s for 1.2 s, then `orbit {radiusTiles 3.6, degreesPerSecond 29.1, direction "cw"}` without `initialPhaseDegrees` for 100 s. The point is radius 3.6 at -74 + 29.1 x 1.2 = -39.08 degrees. One `orbit` with `initialPhaseDegrees` is not safe: the engine ignores the angle unless the lantern is born exactly on the centre |
| Helpers | C, the lantern, one drum helper at a time (two in the step of a change): `maxConcurrentMinions` at least 4 |

Drum sets come at 0.06, 15.16, 30.26 and 45.36; a new set removes the old one. Three drums stand on radius 10 at `b = angle + 120 i`. The angle is 20 x (0 to 5) at random, except that the second set is the first plus 60. Times in rows 3.3 to 3.12 are from the set. All their shots start on the line of the drum, at radius `10 + 1.5 k`, outside the arena.

| # | Shooter | Shot | Shots | Period | First | Angle and place | Stops | Engine |
| - | ------- | ---- | ----- | -----: | ----: | --------------- | ----- | ------ |
| 3.1 | K | K-30 | 4 x 90 twice | 2.0 | 1.6 | a random full circle and the same 10 degrees back, from her | end | on her: `one-of` of 6 `ring {arms 4, emitterRadiusTiles 0, FRONT(15 i - 5)}` with `FAN(2, 10)`, `marks {bursts [[1.6]], periodSeconds 2}` |
| 3.2 | HD | HD-2, invisible | 60 | 13.7 | 0.2 | random circle, centre | end | leave out |
| 3.3 | HA | HA-31 (warning) | 3 x 2 | - | 0.06, 1.64 | `k` 1 and 7 (radius 11.5, 20.5), heading `b - 150` | once per set | drum helper: two attacks `ring {arms 3, emitterRadiusTiles 11.5 or 20.5, FRONT(180), shotHeadingOffsetDegrees -150}`, `AT(0, 0)`, `TIMES(0.06, 1.64)` |
| 3.4 | HA | HA-31 | 3 x 2 | - | 0.83, 2.44 | `k` 4 and 10 (16, 25) | once per set | the same, `TIMES(0.83, 2.44)` |
| 3.5 | HA | HA-28 | 3 | 0.6 | 3.0 | `k` 1 (11.5), `b - 150` | the set's end | the same with `EVERY(0.6, 3)` |
| 3.6 | HA | HA-29 | 3 | 0.6 | 3.2 | `k` 2 (13) | the set's end | `EVERY(0.6, 3.2)` |
| 3.7 | HA | HA-30 | 3 x 4 | 0.8 | 3.0 | `k` 3, 5, 7, 9 (14.5, 17.5, 20.5, 23.5) | the set's end | four attacks, `EVERY(0.8, 3)` |
| 3.8 | HA | HA-30 | 3 x 4 | 0.8 | 3.4 | `k` 4, 6, 8, 10 (16, 19, 22, 25) | the set's end | four attacks, `EVERY(0.8, 3.4)` |
| 3.9 | HA | HA-37, single | 3 x 1 | 4.0 | 0.2 | from the drum (radius 10), `b + 180` plus a random -30 to 30, drawn for each drum | the set's end | three attacks, one for each drum: `one-of` of 7 `ring {arms 1, emitterRadiusTiles 10, FRONT(180 + 120 i), shotHeadingOffsetDegrees 150, 160, ... 210}`, `AT(0, 0)`, `EVERY(4, 0.2)` |
| 3.10 | HA | HA-37, pair | 3 x 2 | 4.0 | 2.2 | `b + 165` and `b + 195`, both plus one random -8 to 8 | the set's end | two attacks `ring {arms 3, emitterRadiusTiles 10, FRONT(180), shotHeadingOffsetDegrees 165 or 195}`, `EVERY(4, 2.2)`, without the random part |
| 3.11 | HB | HB-10 | 18 x 20 | 1.6 | 9.3 (phase time) | from helper `v mod 3` on a circle of radius 8 that starts at 7.45 at the first set's angle and turns 19.3 degrees/s clockwise. First angle: the helper's bearing plus a random 6 to 11 | end | C: `one-of` of 6 `ring {arms 18, emitterRadiusTiles 0, FRONT(35.71 + 6 to 11), perVolleyAdvanceDegrees 150.88}`, `LIST` of the 32 places, `EVERY(1.6, 9.3)`, for a first angle of 0 |
| 3.12 | HB | HB-10, second ring | 18 x 20 | 1.6 | 9.3 | with chance 1/3 (a half, and not the same helper) from one of the other two, with its own random 6 to 11 | end | C: a written choice of 11 of the 32 beats, `TIMES` and `LIST`, each an entry of one attack for "next helper" and one for "helper after next" |

**The drum helper** *: C spawns it by a `spawnWaves` entry (`firstSpawnSeconds 0.0433`, `everySeconds 15.1`, `patternSelection "random"`, six patterns, each one point 0.05 tiles from the centre at 0, 20, ... 100 degrees) with `move-to-point "arena-center"` at 0.003 tiles/s and `despawnAfterSeconds 15.1`. It walks toward the centre for its whole life, so its heading is one of six angles and every attack with `FRONT(180)` agrees on it. `AT(0, 0)` puts the rings on the centre.

`HB` helpers must not be real enemies: at radius 8 the wall would stop them (rule 7).

### Check Values

| # | First three volleys |
| - | ------------------- |
| 3.1 | 1.6 from (0.14, -0.47), 3.6 from (-0.47, -0.12), 5.6 from (-0.11, 0.48): `a`, `a - 10`, every 90 |
| 3.3, 3.4 | angle 0: 0.12 from (11.5, 0) and (20.5, 0) at 210, and the same at 120 and 240 degrees; 0.89 from (16, 0) and (25, 0); 1.70 from (11.5, 0) and (20.5, 0) |
| 3.5 to 3.8 | phase times 3.06, 3.66, 4.26 from (11.5, 0); 3.26, 3.86, 4.46 from (13, 0); 3.06, 3.86, 4.66 from (14.5, 0) to (23.5, 0); 3.46, 4.26, 5.06 from (16, 0) to (25, 0); all at 210 for the drum at 0 |
| 3.9, 3.10 | 0.26, 4.26, 8.26 from (10, 0): 180 ± 30; 2.26, 6.26, 10.26: 165 and 195 |
| 3.11 | first angle 0: 9.3 from (6.5, 4.67) first shot at 41.7 to 46.7; 10.9 from (-7.95, -0.92) 192.6 to 197.6; 12.5 from (7.39, -3.07) 343.5 to 348.5 |

### Differences That Remain

| What | Size |
| ---- | ---- |
| The second set's angle | drawn like the others instead of the first plus 60 |
| The helpers' circle | starts at a fixed angle instead of the first set's |
| Pair of 3.10 | without its random ±8 degrees: up to 1.4 tiles at the centre (G1) |
| Single of 3.9 | 7 angles 10 degrees apart: up to 5 degrees, 0.9 tiles at the centre |
| Start of 3.1 | 6 angles 15 degrees apart: up to 7.5 degrees |
| Offset of 3.11 | whole degrees: up to 0.5 degrees |
| Second ring of 3.12 | written instead of drawn |
| Lantern | up to 0.80 tiles from the script's chase at 0.8 s, equal from 1.54 s |
| Her first 0.5 s | under 1 tile |

## Phase 4: Lightning Rod (damage)

| Item | Value |
| ---- | ----- |
| Clock | 46.4 s |
| Conditions kept | none |
| MV-5 variant | one of three sets of extra attacks, drawn per run: "own" (the rods), "orbit" and "marks". **Proposed: orbit.** It is exact in data; "own" is random in three ways, and Thunder Dome already shows the marks |
| Boss | at the centre; she walks there at 8 tiles/s. Ours: `move-to-point "arena-center"`, 8 tiles/s: exact |
| Lantern | none |
| Helpers | C: `maxConcurrentMinions` at least 2 |

### Fires Of Every Variant

| # | Shooter | Shot | Shots | Period | First | Angle and place | Stops | Engine |
| - | ------- | ---- | ----- | -----: | ----: | --------------- | ----- | ------ |
| 4.1 | H4 | H4-0 | 4 | 0.2 | 0.03 | pinwheel, radius 11 | end | C: `PIN(11)`, `EVERY(0.2, 0.03)` |
| 4.2 | H3 | H3-4 | 4 | 0.2 | 1.03 | pinwheel backward, radius 10: from (0, -10) east, (10, 0) south, (0, 10) west, (-10, 0) north | end | C: `PINBACK(10)`, `EVERY(0.2, 1.03)` |
| 4.3 | H2 | H2-13 | 4 | 0.2 | 2.04 | pinwheel, radius 9 | end | C: `PIN(9)`, `EVERY(0.2, 2.04)` |
| 4.4 | K | K-8 | 4 | 0.2 | 3.25 | pinwheel backward, radius 8 | end | C: `PINBACK(8)`, `EVERY(0.2, 3.25)` |
| 4.5 | K | K-4 | 3 x 120 | 1.81 and 1.41 by turns | 3.25 | from 270, then +60 and -30 by turns, from the centre | end | C, two attacks: `RING(3, 0, 270, 0, 0)` with `EVERY(3.22, 3.25)` and from 330 with `EVERY(3.22, 5.06)`, both `perVolleyAdvanceDegrees 30` |
| 4.6 | H1 x 3 | H1-13 | 3 | 1.81 | 4.86 | helpers on radius 7.4 at `b = 120 i - 27.6 (T - 4)`, still until 4; heading `b + 180` | end | C: `RING(3, 7.4, 110.4, -27.6, 180)`, `EVERY(1.81, 4.86)` |
| 4.7 | H1 x 3 | H1-6 | 3 x 3 x 2 | 3.6 | 6.67 | at `b = -80 + 120 i + 27.6 (T - 6)`, still until 6; from radius 7.5, 8.5 and 9.5; headings `b + 145` and `b + 215` | end | C, six attacks: `RING(3, 7.5 or 8.5 or 9.5, -245.6, 27.6, 145 or 215)`, `EVERY(3.6, 6.67)` |

### Variant "Orbit" (Proposed)

Three HA helpers appear at 6.65 on radius 12 at `b = 120 i + 28.65 (T - 6.65)`.

| # | Shot | Shots | Period | First | Angle | Engine |
| - | ---- | ----- | -----: | ----: | ----- | ------ |
| 4.8 | HA-4, HA-5, HA-6, HA-7 | 3 each | 2.017 | 6.65 plus one tick | `b + 155`; each stands 0.2 s, then bends by about 43 degrees | C, four attacks: `RING(3, 12, -190.52, 28.65, 155)`, `EVERY(2.017, 6.65)` |
| 4.9 | HA-20 (warning) | 3 | 2.017 | 6.65 plus one tick | `b + 155`, bends by 51.8 after 6.0 tiles | below |
| 4.10 | HA-8, HA-9, HA-10, HA-11 | 3 each | 2.017 | as 4.8 | `b + 205`, bends the other way | C, four attacks, the same with 205 |
| 4.11 | HA-17 (warning) | 3 | 2.017 | as 4.8 | `b + 205` | below |

A `LEAD` cannot bend, so each warning is two straight ones at 17 tiles/s. The first is `LEAD(0.35, "kaguya-spent")` with the fields of 4.8 or 4.10. The second leaves the bend 0.35 s later, `EVERY(2.017, 7.0)`: `RING(3, 7.04, -179.42, 28.65, 185.71)` for 4.9 and `RING(3, 7.04, -221.68, 28.65, 174.29)` for 4.11 (the 10.03 degrees the ring turns in 0.35 s are taken off). Both parts end inside the arena, which costs G2.

### Variant "Own"

| # | Shooter | Shot | Shots | When | Angle and place | Engine |
| - | ------- | ---- | ----- | ---- | --------------- | ------ |
| 4.12 | HB rod | HB-3 | 1 | rod + 0.2 | from radius 12 at `b`, heading `h = b + 180 + 10 n`, `n` a whole number from -3 to 3 | gap G3 |
| 4.13 | HB rod | HB-4, stands 2 s | 16 | rod + 0.2 + 0.4 (k - 1) | at `1.49 k` along `h` from the rod, k = 1 to 16 | gap G3; the shot is `linear` at 0.01 tiles/s |

Three rods at 6.87 at 0, 120 and 240 degrees; then, after a random 0.2 to 3.0 s each time, one rod, or two with chance 1/4, at a random angle. The balls run along the line at 3.7 tiles/s behind the HB-3 ball at 4.1.

### Variant "Marks"

| # | Shooter | Shot | Shots | Period | First | Angle and place | Engine |
| - | ------- | ---- | ----- | -----: | ----: | --------------- | ------ |
| 4.14 | HA | HA-12 | 10 | 2.825 | 10.90 | pairs as 2.4, at radius 6, `270 + 100 j`, shown from 9.48 | as 2.4: `EVERY(2.825, 9.48)` with `LEAD(1.4167, "kaguya-ha-12")` |
| 4.15 | HA | HA-13 | 12 x 30 | 2.825 | 11.10 | from 180, same places | as 2.5: `EVERY(2.825, 11.1)` |

### Check Values

| # | First three volleys |
| - | ------------------- |
| 4.1 | 0.03, 0.23, 0.43: as 1.1 |
| 4.2 | 1.03, 1.23, 1.43: (0, -10) 0, (10, 0) 90, (0, 10) 180, (-10, 0) 270 |
| 4.3 | 2.04, 2.24, 2.44: as 1.2 |
| 4.4 | 3.25, 3.45, 3.65: (0, -8) 0, (8, 0) 90, (0, 8) 180, (-8, 0) 270 |
| 4.5 | 3.25: 270, 30, 150. 5.06: 330, 90, 210. 6.47: 300, 60, 180 |
| 4.6 | 4.86: (6.77, -2.98) 156.3, (-0.81, 7.36) 276.3, (-5.97, -4.38) 36.3. 6.67: (2.08, -7.10) 106.3 and 120 on. 8.48: (-4.10, -6.16) 56.3 and 120 on |
| 4.7 | 6.67: `b` = 298.5, 58.5, 178.5; the first from (3.58, -6.59), (4.05, -7.47), (4.53, -8.35) at 83.5 and 153.5. 10.27: `b` = 37.9 and 120 on. 13.87: `b` = 137.2 and 120 on |
| 4.8, 4.10 | 6.65: (12, 0) at 155 and 205, (-6, 10.39) at 275 and 325, (-6, -10.39) at 35 and 85. 8.667: `b` = 57.8, from (6.40, 10.15). 10.684: `b` = 115.6, from (-5.18, 10.82) |
| 4.9, 4.11 | for `b` = 0: first part from (12, 0) at 155 or 205 to (6.6, 2.5) or (6.6, -2.5) |
| 4.12, 4.13 | 6.87 + 0.2: HB-3 from (12, 0) and the two others; with `n` = 0 the balls at (10.51, 0) 7.07, (9.02, 0) 7.47, (7.53, 0) 7.87 |
| 4.14, 4.15 | 10.90, 13.725, 16.55 and 11.10, 13.925, 16.75 at (0, -6), (5.91, 1.04), (-2.05, 5.64) |

### Differences That Remain

| What | Size |
| ---- | ---- |
| The extra set is always "orbit" | two of three sets are never seen |
| HA-4 to HA-11 | five clean legs stay within 0.04 tiles of the curve |
| 4.9 and 4.11 | within 0.05 tiles; may count as a hit at their ends (G2) |
| First volley of 4.8 to 4.11 | one server tick early |
| K-8, H3-4, H2-13, H4-0 | lives of 2.733, 3.533, 3.133, 3.917 s: 0.015, 0.001, 0.007, 0.010 s short |

## Phase 5: Sonic Projection (damage)

| Item | Value |
| ---- | ----- |
| Clock | 46.4 s |
| Conditions kept | none. **Stunned 1 s** of the lightning does not exist in this game: left out by the plan, a difference |
| MV-5 variant | the same three sets as Lightning Rod, drawn again. **Proposed: own**, the lightning lines. They are not random at all, they are what the phase is known for, and "orbit" is then seen in Lightning Rod and "marks" in Thunder Dome |
| Boss | on a circle of radius 2.4, from 0 degrees, 31 degrees/s counter-clockwise |
| Boss, ours | `JOIN` at 0.5 s: (2.31, -0.64), then `orbit {radiusTiles 2.4, degreesPerSecond 31, direction "ccw"}` |
| Lantern | none |
| Helpers | C, and one hex helper at a time: `maxConcurrentMinions` at least 3 |

### Fires Of Every Variant

| # | Shooter | Shot | Shots | Period | First | Angle and place | Stops | Engine |
| - | ------- | ---- | ----- | -----: | ----: | --------------- | ----- | ------ |
| 5.1 | H2 | H2-12 | 4 | 0.4 | 0.4 | east, from (-8, -10), (-8, -8), (-8, 7), (-8, 9) at once | end | C: `RING(1, 0, 0, 0, 0)`, `ALL` of the four, `EVERY(0.4, 0.4)` |
| 5.2 | H3 | H3-3 | 4 | 0.4 | 0.4 | west, from (8, -9), (8, -7), (8, 8), (8, 10) at once | end | C: `RING(1, 0, 180, 0, 0)`, `ALL`, `EVERY(0.4, 0.4)` |
| 5.3 | K | K-6, K-7 **or** K-5, equal chance | 10 x 36, 9 x 40 or 12 x 30 | 1.41 | 1.22 | a random full circle, from her; 33 volleys | end | on her, three attacks: `RANDOM(10, 3)`, `RANDOM(9, 4)`, `RANDOM(12, 3)`, each with the `TIMES` of its own share of a written order |
| 5.4 | H1 x 6 | H1-10 | 6 | 3.42 | 2.37 | six helpers on radius 12 at `b = turn + 60 i`, `turn` 0, 20 or 40 at random; heading `b + 180`; 13 volleys | end | hex helper: `ring {arms 6, emitterRadiusTiles 12, FRONT(180), shotHeadingOffsetDegrees 180}` |
| 5.5 | H1 x 6 | H1-11 | 6 x 2 | 3.42 | 2.37 | the same, 0.6 tiles to each side of the line | end | hex helper, two attacks: radius 12.015, `FRONT(180 ± 2.862)`, offset `180 ∓ 2.862` |
| 5.6 | H1 x 6 | H1-12 | 6 x 2 | 3.42 | 2.37 | the same, 1.2 tiles to each side | end | hex helper, two attacks: radius 12.06, `FRONT(180 ± 5.711)`, offset `180 ∓ 5.711` |

**The hex helper** is the drum helper of phase 3 with three patterns (0.05 tiles from the centre at 0, 20 and 40 degrees): `firstSpawnSeconds 2.17`, `everySeconds 3.42`, `patternSelection "random"`, `despawnAfterSeconds 0.5`; its attacks use `AT(0, 0)` and `TIMES(0.2)`. All five attacks agree on the turn. The shots of one hex leave as a wedge: the middle one is the fastest to speed up.

### Variant "Own" (Proposed)

| # | Shooter | Shot | Shots | Period | First | Place | Engine |
| - | ------- | ---- | ----- | -----: | ----: | ----- | ------ |
| 5.7 | arena | strike S | 2 sides x 10 | 1.8 | 8.0 | vertical lines at `x`: strikes at `y = s (9 - 2 k)`, time + 0.2 k, k = 0 to 9 | one attack on C with 5.8 |
| 5.8 | arena | strike S | 2 sides x 8 | 2.0 | 8.0 | horizontal lines at `y`: strikes at `x = s (7 - 2 k)`, k = 0 to 7 | as 5.7 |

A strike at `t`: an invisible marker, a circle (0.8 s, size 0.55) from `t + 0.2`, and at `t + 1.0` an area of radius 0.9 with 80 damage that ignores defence, and Stunned 1 s. The strikes run at 10 tiles/s. Outward strikes outside the arena are left out.

| Lines | Values |
| ----- | ------ |
| `x`, 8.0 + 1.8 n, 22 lines | 0, -5.4, -4.8, 0.6, 6.0, 4.2, -1.2, -6.6, -3.6, 1.8, 7.2, 3.0, -2.4, -7.8, -2.4, 3.0, 7.2, 1.8, -3.6, -6.6, -1.2, 4.2 |
| `y`, 8.0 + 2.0 n, 20 lines | 0, -1.4, -9.4, -2.6, 1.2, -6.8, -5.2, 2.8, -4.2, -7.8, 0.2, -1.6, -9.6, -2.4, 1.0, -7.0, -5.0, 3.0, -4.4, -7.6 |

`x` bounces at 3 tiles/s between -7.8 and 7.8, west first; `y` at 4 tiles/s between -10 and 3.3, **south first**. Data-only way: as in phase 1, one attack on C with `TIMES` of every strike + 0.2 and the `LIST` of places: 760 strikes, less those that would hit after 46.4. The shot is `kaguya-strike-s`.

### Variants "Orbit" And "Marks"

The same class runs them, with the same numbers: rows 4.8 to 4.11 and 4.14 to 4.15, unchanged.

### Check Values

| # | First three volleys |
| - | ------------------- |
| 5.1, 5.2 | 0.4, 0.8, 1.2: the four places at 0; the four places at 180 |
| 5.3 | 1.22 from (1.90, -1.47), 2.63 from (0.35, -2.37), 4.04 from (-1.38, -1.96) |
| 5.4 | 2.37, 5.79, 9.21; `turn` 0: (12, 0) at 180, (6, 10.39) at 240, (-6, 10.39) at 300, ... |
| 5.5, 5.6 | `turn` 0: (12, ±0.6) and (12, ±1.2) at 180 |
| 5.7 | 8.0: (0, ±9); 8.2: (0, ±7); 8.4: (0, ±5). Second line 9.8 at x -5.4 |
| 5.8 | 8.0: (±7, 0); 8.2: (±5, 0); 8.4: (±3, 0). Second line 10.0 at y -1.4 |

### Differences That Remain

| What | Size |
| ---- | ---- |
| The extra set is always "own" | two of three sets are never seen here |
| Stunned 1 s | missing |
| Order of the three rings of 5.3 | written instead of drawn (G4); the start angle is random in steps of 12, 10 and 10 degrees from her own heading |
| Strike hit area, with a body of 1.24 x 1.33 | 0.90 sideways, 0.89 up or down, 1.03 on a diagonal; the script 0.9 all round |
| Strike circle | drawn as a still shot; its size in tiles is unknown |
| Lightning picture after the hit (2.2 s) | kept as in phase 1, with `LEAD(2.2, "kaguya-spent")` at every time + 1.0; one still frame (G11) |
| Hexes | the helper steps 0.002 tiles; no visible difference |
| Her first 0.5 s | under 1 tile |

## Phase 6: Unfaltering Drums (damage)

| Item | Value |
| ---- | ----- |
| Clock | 46.4 s |
| Conditions kept | none |
| MV-5 variant | none drawn for the phase. The drums' places and her ring's start are random |
| Boss | on a circle of radius 0.78, from 0 degrees, 71.5 degrees/s counter-clockwise |
| Boss, ours | `JOIN` at 0.5 s: (0.63, -0.46), then `orbit {radiusTiles 0.78, degreesPerSecond 71.5, direction "ccw"}` |
| Lantern | none |
| Helpers | C: `maxConcurrentMinions` at least 2 |

Three H1 helpers circle at radius 7.5, at `b = 30 + 120 i + 45.8 T` (clockwise). Every heading below is measured from `b`, so 180 is "toward the centre".

| # | Shooter | Shot | Shots for each helper | Period | First | Headings from `b` | Stops | Engine |
| - | ------- | ---- | --------------------- | -----: | ----: | ----------------- | ----- | ------ |
| 6.1 | H1 x 3 | H1-38 (warning) | 2 x 30 | - | 0, 1.0, 1.6, 2.0 | ±15 | after 2.0 | C, two attacks `RING(3, 7.5, 30, 45.8, ±15)`, `TIMES(0, 1, 1.6, 2)`, `LEAD(2, "kaguya-spent")` |
| 6.2 | H1 x 3 | H1-7 | 2 x 16 | - | 1.0 | ±8 | once | see below |
| 6.3 | H1 x 3 | H1-7 | 4 x 16 | - | 1.6 | ±8, ±24 | once | see below |
| 6.4 | H1 x 3 | H1-7 | 6 x 16 | - | 2.2 | ±8, ±24, ±40 | once | see below |
| 6.5 | H1 x 3 | H1-7 | 8 x 16 | 0.6 | 2.8 | ±8, ±24, ±40, ±56 | end | 6.2 to 6.5 are eight attacks `RING(3, 7.5, 30, 45.8, turn)`: `EVERY(0.6, 1)` for ±8, `EVERY(0.6, 1.6)` for ±24, `EVERY(0.6, 2.2)` for ±40, `EVERY(0.6, 2.8)` for ±56 |
| 6.6 | H1 x 3 | H1-6 | 1 | - | 1.6 | 180 | once | `RING(3, 7.5, 30, 45.8, 180)`, `TIMES(1.6)` |
| 6.7 | H1 x 3 | H1-6 | 2 x 20 | - | 3.2 | 170, 190 | once | two attacks, `TIMES(3.2)` |
| 6.8 | H1 x 3 | H1-6 | 9 x 15 | 3.2 | 3.8 | -123 to -3 | end | with 6.9, one attack for each helper *: `RING(1, 0, 201.04 + 120 i, 0, 0)` with `FAN(17, 15)`, `perVolleyAdvanceDegrees 146.56`, `EVERY(3.2, 3.8)`, `LIST` of the helper's 14 places |
| 6.9 | H1 x 3 | H1-6 | 9 x 15 | 3.2 | 3.8 | -3 to 117 | end | **-3 is fired twice**, by 6.8 and 6.9. The second one: `RING(3, 7.5, 30, 45.8, -3)`, `EVERY(3.2, 3.8)` |
| 6.10 | H1 x 3 | H1-6 | 2 x 20 | 3.2 | 3.8 | 167, 187 | end | two attacks `RING(3, 7.5, 30, 45.8, turn)` |
| 6.11 | H1 x 3 | H1-6 | 9 x 15 | 3.2 | 5.4 | -116 to 4 | end | as 6.8 from 281.32 + 120 i, `EVERY(3.2, 5.4)` |
| 6.12 | H1 x 3 | H1-6 | 9 x 15 | 3.2 | 5.4 | 4 to 124 | end | 4 is fired twice: as 6.9 with 4 |
| 6.13 | H1 x 3 | H1-6 | 2 x 20 | 3.2 | 5.4 | 174, 194 | end | as 6.10 |
| 6.14 | K | K-0 | 4 x 90 twice | 1.62 | 0.37 | a random full circle and the same 20 degrees back, from her | end | on her: `one-of` of 6 `ring {arms 4, emitterRadiusTiles 0, FRONT(15 i - 10)}` with `FAN(2, 20)`, `marks {bursts [[0.37]], periodSeconds 1.62}` |
| 6.15 | HA x 2 | HA-40 (warning) | 4 | 2.65 | 8.2 plus one tick | standing, 1.2 tiles from each drum at 0, 90, 180, 270 | end | shown by 6.16 |
| 6.16 | HB x 8 | HB-2 | 4 x 90 from 180 | 2.65 | 9.92 plus one tick, and 10.12 | from the four corners (±0.3, ±0.3) of each drum | end | C: `RING(4, 0, 0, 0, 0)`, `cadence {shotsPerBurst 2, shotIntervalSeconds 0.2, cooldownAfterLastShotSeconds 2.45, initialDelaySeconds 8.2}`, 48 places with `randomSets` of 6 sets of 8, shot `LEAD(1.72, "kaguya-hb-2")` |

**Drums.** Every 2.65 s from 8.0 (15 times) two drums come at radius 6.5, at `b` and `b + 180`, `b = 15 + 30 n` at random: 6 different pairs. An invisible marker stands there for 1.85 s.

6.15 and 6.16 must agree on the place, and two attacks cannot share a draw. So the warning and the shots are one attack *: the shot stands as the warning picture for 1.72 s and then flies. Both volleys of a burst use the same set (tested).

### Check Values

| # | First three volleys |
| - | ------------------- |
| 6.1 | 0: (6.5, 3.75) 15 and 45, (-6.5, 3.75) 135 and 165, (0, -7.5) 255 and 285. 1.0: (1.84, 7.27) 60.8 and 90.8. 1.6: (-1.72, 7.30) 88.3 and 118.3 |
| 6.2 to 6.5 | 1.0: (1.84, 7.27) 67.8, 83.8. 1.6: (-1.72, 7.30) 79.3, 95.3, 111.3, 127.3. 2.2: (-4.90, 5.68) 90.8 to 170.8 |
| 6.6, 6.7 | 1.6: (-1.72, 7.30) 283.3. 3.2: (-7.49, 0.45) 346.6 and 6.6 |
| 6.8 to 6.10 | 3.8: (-6.85, -3.06) 81.0 to 321.0, and 11.0, 31.0. 7.0: (7.40, -1.22) 227.6 on. 10.2: 14.2 on |
| 6.11 to 6.13 | 5.4: (0.96, -7.44) 161.3 to 41.3, and 91.3, 111.3. 8.6: (3.30, 6.73) 307.9 on |
| 6.14 | 0.37 from (0.70, -0.35), 1.99 from (-0.62, -0.48), 3.61 from (-0.16, 0.76) |
| 6.16 | `b` 15: drums at (6.28, 1.68) and (-6.28, -1.68); warning 8.2, shots 9.92 and 10.12, then + 2.65 |

### Differences That Remain

| What | Size |
| ---- | ---- |
| Drum warning | at the four corners instead of 1.2 tiles around; 1.72 s up to the shot instead of 1.0 s that ends 0.7 s before it; the second volley's marker stays 0.2 s more |
| Start of 6.14 | 6 angles 15 degrees apart from her own heading, which itself turns |
| 6.1 ends partly inside the arena | one-step hit of 0 damage possible at the end (G2) |
| Drum shots | one server tick early |
| Her first 0.5 s | under 1.5 tiles |

## Phase 7: Light Within The Storm (finale, lantern)

| Item | Value |
| ---- | ----- |
| Clock | **60 s.** It starts 7.3 s after phase 6. Notices at 0, 12.1, 27.3 and 39.4 |
| Conditions kept | all auras: `playerConditions ["sick", "drought", "silenced"]`. Silenced has no effect here. Pet Stasis and In Combat do not exist |
| MV-5 variant | none drawn for the phase. The bolts' kind and place, the ring starts and the fans' tilt are random |
| Boss | walks the triangle (-2.2, -1.2), (2.2, -1.2), (0, 2.5) at 2.2 tiles/s: 2.0, 1.957 and 1.957 s |
| Boss, ours * | three sub-phases that repeat: `move-to-point` at 2.2 tiles/s to (2.2, -1.2) for 1.995 s, (0, 2.5) for 1.945 s, (-2.2, -1.2) for 1.962 s. The engine rounds a duration up to a whole step, so 2.0, 1.95 and 1.9667 drift 0.66 tiles in the phase and these 0.07 |
| Lantern | chases, at 3 tiles/s from the centre, a point on a circle of radius 5.3 from 90 degrees, 5.4 degrees/s counter-clockwise. On it from 1.79 s |
| Lantern, ours | two sub-phases as in phase 3: `move-to-point (0.88, 5.23)` at 3 tiles/s for 1.767 s, then `orbit {radiusTiles 5.3, degreesPerSecond 5.4, direction "ccw"}` |
| Helpers | C, the lantern, one bolt helper at a time: `maxConcurrentMinions` at least 4 |

| # | Shooter | Shot | Shots | Period | First | Angle and place | Stops | Engine |
| - | ------- | ---- | ----- | -----: | ----: | --------------- | ----- | ------ |
| 7.1 | H4 x 4 | H4-8 | 4 x 2 | 3.2 | 0 | helpers on radius 12 at `b = 90 + 90 i + 28.8 T`; headings `b + 155`, `b + 205`, both plus one random -20 to 20 for each helper | after 9.6 | see below |
| 7.2 | H4 x 4 | H4-8 | 4 x 3 | list | 12.6 | the same helpers; `b + 130`, `b + 180`, `b + 230`, plus the random tilt | end | see below |
| 7.3 | HD | HD-9 | 4 | 0.2 | 0 | pinwheel, radius 9 | end | C: `PIN(9)`, `EVERY(0.2, 0)`, shot `kaguya-h2-13` |
| 7.4 | HD | HD-10 | 4 | 0.2 | 0 | pinwheel backward, radius 10 | end | C: `PINBACK(10)`, `EVERY(0.2, 0)`, shot `kaguya-h3-4` |
| 7.5 | HD | HD-11 | 4 | 0.2 | 0 | pinwheel, radius 11 | end | C: `PIN(11)`, `EVERY(0.2, 0)`, shot `kaguya-h4-0` |
| 7.6 | HD | HD-2, invisible | 60 | 13.7 | 0.2 | random circle | end | leave out |
| 7.7 | K | K-29 (warning) | 1 | 4.0 | 2.2 | flies north from her place at 10 tiles/s for 1.2 s (no `Speed` in the XML; the client reads 100) | end | C: `LEAD(1.2, "kaguya-spent")` at speed 10, `RING(1, 0, 270, 0, 0)`, `EVERY(4, 2.2)`, `LIST` of 15 places |
| 7.8 | HB | HB-11 | 12 x 30 | 12.0 | 15.3, 16.1 | random circle from (-2.2, -1.2) | after 16.1 | C: `RANDOM(12, 3)`, `AT(-2.2, -1.2)`, `TIMES(15.3, 16.1, 27.3, 28.1, 28.9, 39.3, 40.1, 40.9, 51.3, 52.1, 52.9)` |
| 7.9 | HB | HB-11 | 12 x 30 | 12.0 | 27.3, 28.1, 28.9 | as 7.8 | end | in 7.8 |
| 7.10 | HC | HC-2 | 12 x 30 | 12.0 | 19.3, 20.1 | random circle from (2.2, -1.2) | after 20.1 | C: `RANDOM(12, 3)`, `AT(2.2, -1.2)`, `TIMES(19.3, 20.1, 31.3, 32.1, 32.9, 43.3, 44.1, 44.9, 55.3, 56.1, 56.9)` |
| 7.11 | HC | HC-2 | 12 x 30 | 12.0 | 31.3, 32.1, 32.9 | as 7.10 | end | in 7.10 |
| 7.12 | HA | HA-39 | 14 x 30 | list | 13.0, 23.3, 35.3, 36.9 | random circle from (0, 2.5). 14 shots 30 degrees apart are 420 degrees: **two directions are fired twice** | once each | C: `RANDOM(12, 3)`, `AT(0, 2.5)`, `TIMES(13, 14, 23.3, 24.3, 35.3, 36.1, 36.9)` |
| 7.13 | HA | HA-39 | 12 x 30 | list | 14.0, 24.3, 36.1 | random circle from (0, 2.5) | once each | in 7.12 |
| 7.14 | H2 | H2-32 (warning) and H2-31 | 4 and 4 x 4 at each strike | 4.0 | 2.2 (bolt) | "plus" bolt, below | end | bolt helper |
| 7.15 | H3 | H3-20 (warning) and H3-41 | 4 and 4 x 4 at each strike | 4.0 | 2.2 (bolt) | "cross" bolt, below | end | bolt helper |

**Times of 7.2**: 12.6, 15.4, 18.2, 21.0, 23.6, 26.0, 28.4, 30.8, 33.2, 35.4, 37.4, 39.4, then the same eleven pauses again: 42.2, 45.0, 47.8, 50.4, 52.8, 55.2, 57.6, 60.0 (the last one does not count).

**7.1 and 7.2 in data.** The smaller way: one `RING(4, 12, 90, 28.8, turn)` for each heading, with `TIMES`: 5 attacks, everything exact but the tilt. The full way: one attack for each helper and volley (4 x 4 + 19 x 4 = 92), a `one-of` of five `spread {shots 2 or 3, arcDegrees 50 or 100, aim "fixed", fixedBearingDegrees b + 180 + tilt, emitterRadiusTiles 0}` with tilts -20, -10, 0, 10, 20, at the helper's place. A tilt of 20 degrees moves a shot 4.4 tiles at the centre, so the player does notice it. Proposed: the full way, written by a small script.

**Bolts.** 15, every 4.0 s from 2.2. Each is a "cross" or a "plus", drawn from a bag of ten that holds three crosses. Its centre is random within ±0.4 of the fight centre (4 in 5) or 4.7 tiles from it at a random angle (1 in 5). It closes in from outside, a ring of four strikes every 0.4 s, and ends with one strike at its centre.

| Kind | Rings of four strikes | Directions of the arms | Each strike fires |
| ---- | --------------------- | ---------------------- | ----------------- |
| plus | radius 12.9, 8.6, 4.3 at +0.8, +1.2, +1.6; the centre at +2.0 | 0, 90, 180, 270 | at 45, 135, 225, 315 |
| cross | radius 17.2, 12.9, 8.6, 4.3 at +0.4, +0.8, +1.2, +1.6; the centre at +2.0 | 45, 135, 225, 315 | at 0, 90, 180, 270 |

A strike fires the warning at once and the real shots 0.6, 0.8, 1.0 and 1.2 s later.

Data-only way *: two hidden archetypes of one phase, `movement stationary`, `despawnAfterSeconds 3.4`, spawned by C **at the bolt's centre**. For each ring and each `m` = 0 to 3 one attack `RING(4, r, 0 or 45, 0, 45 + 90 m or 90 m - 45)`, and for the centre one `RING(4, 0, 45 or 0, 0, 0)`; each twice, once for the warning (`LEAD(7, "kaguya-spent")`) and once for the lightning: 26 attacks for a plus, 34 for a cross. Ten `spawnWaves` on C, one for each place in the bag: `firstSpawnSeconds` 2.1833 + 4 n, `everySeconds 40`, `maxConcurrent 1`, `patternSelection "random"` over 20 places (16 near the centre, 4 at 4.7 tiles). The place stays random; only the order of kinds is written. Proposed crosses: bolts 3, 6 and 10.

### Check Values

| # | First three volleys |
| - | ------------------- |
| 7.1 | 0: (0, 12) 245 and 295, (-12, 0) 335 and 25, (0, -12) 65 and 115, (12, 0) 155 and 205, each ± 20. 3.2: (-11.99, -0.45) 337.2 and 27.2. 6.4: (0.90, -11.97) 69.3 and 119.3 |
| 7.2 | 12.6: (-0.60, 11.98) 222.9, 272.9, 322.9. 15.4: (-11.92, 1.35) 303.5, 353.5, 43.5. 18.2: (-3.28, -11.54) 24.2, 74.2, 124.2 |
| 7.3 to 7.5 | 0, 0.2, 0.4: as 1.2, as 4.2, as 1.1 |
| 7.7 | 2.2 (1.98, -0.82), 6.2 (-1.57, -1.2), 10.2 (-0.37, 1.88), all at 270 |
| 7.8 to 7.13 | the times and places of the table |
| 7.14 | bolt 2.2 at (0, 0): warnings 3.0 from (±12.9, 0), (0, ±12.9); 3.4 from 8.6; 3.8 from 4.3; 4.2 from (0, 0). Lightning 3.6, 3.8, 4.0, 4.2 from 12.9 |
| 7.15 | warnings 2.6 from (±12.16, ±12.16); 3.0 from (±9.12, ±9.12); 3.4 from (±6.08, ±6.08) |

### Differences That Remain

| What | Size |
| ---- | ---- |
| Order of cross and plus | written instead of drawn |
| Centre of a bolt | 20 places instead of any |
| Tilt of 7.1 and 7.2 | steps of 10 degrees: up to 5 degrees, 1 tile at the centre. With the smaller way up to 20 degrees |
| 7.12 | 12 shots instead of 14: two directions lose a second, identical shot |
| Starts of 7.8 to 7.13 | 3 angles 10 degrees apart: up to 5 degrees |
| 7.7 | may count as a hit of 0 when it ends (G2) |
| Her first 2.0 s | she walks straight to (2.2, -1.2) and waits: up to 2.3 tiles from the script |
| Lantern | up to 0.32 tiles in the first 1.8 s |

## Encounter

| Item | Value |
| ---- | ----- |
| Object | `MV Drummer Kaguya`, 16x16 character sheet, cell 0x65, opaque 9 x 16 cells, `Size` 140: 7.27 cells per tile, 1.24 wide and 2.2 tall. Her idle frames are 0x8A to 0x8C |
| Health and defence | 2,520,000 health; no `Defense` in the object. Immune to Paralyzed, Petrify, Slowed, Stunned, Dazed and Stasis |
| Rest place | (-2.6, 1.5); the players gather at (0, 4) |
| Body | at most 1.0 wide, or she stops in phase 1 (rule 7). A hit area wider than that needs its own field, apart from the body that the wall stops |
| Primary enemy | her archetype, because the strike clock and `playerConditions` read it |
| `surviveSeconds` | 3 lantern phases x 60 + 4 damage phases x 46.4 = **365.6 s** (354 with the wrong 43.5) |
| `maxConcurrentMinions` | at least 4 |
| `surviveZone` | one radius (1.75) with `clockMultiplier 2`; the 3.5-tile zone is lost (G13) |

A new encounter `drummer-kaguya` needs the eight steps of "Adding A New Encounter" in the porting guide. Archetypes: Kaguya, her lantern (one for each path: phases 1, 3, 7), `kaguya-centre`, four wall helpers, two dome helpers, the drum helper, the hex helper and two bolt helpers.

## Shots

52 distinct shots. Every shot passes through players (`MultiHit`). The body is 0.45 tiles for all (rule 9). **Width** is the drawn width in tiles; **ratio** is width / 0.556, our player. "B fills in" the wiki image of every row: no document names one.

### Drawings

| Drawing | Sheet and cell | Opaque | Turn |
| ------- | -------------- | ------ | ---- |
| Static Ball | objects 8x8, 0xE4 | 8 x 8 | spins 159 degrees/s (Rotation 360) |
| Small Static Ball | objects 8x8, 0xE9 | 6 x 6 | spins 239 degrees/s (Rotation 240) |
| Long Lightning | objects 8x8, 0xE5 or 0xEB at random | 8 x 8 | `AngleCorrection` 1 (45 degrees) |
| Lightning Spike | objects 8x8, 0xE6 | 7 x 7 | 1 |
| Electric Spike | objects 8x8, 0xE7 | 6 x 6 | 1 |
| Short Lightning | objects 8x8, 0xE8 | 6 x 6 | 1 |
| White Sonic Boom | objects 16x16, 0x7E | 11 x 11 | 1; partly transparent (alpha 203) |
| Gold Sonic Boom | objects 16x16, 0x7F | 11 x 11 | 1; alpha 129 and 168 |
| Warning | objects 16x16, 0x72, 0x73, 0x74, 0.25 s each | 14 x 14 triangle pointing north | 2 (90 degrees); alpha 179; colours `#ffaf00`, `#fbe256`, `#ffecae` |
| Warning Variant | objects 16x16, 0x81, 0x82, 0x83 | 16 x 12 arrow pointing east | none; alpha 158; colours `#ff2c00`, `#ff6f00`, `#ffb200` |
| Lightning (strike) | objects 16x16, nine frames of 0.075 s from cell 439 | B measures | none |

"Objects" is the dungeon's own object sheet of that cell size.

### Shots She Fires

AP means the shot ignores defence. `accelerating` fields are delay, acceleration, final speed.

| Id | Script | Damage | Conditions (s) | Speed | Range | Motion | Drawing | Size | px/tile | Width | Ratio |
| -- | ------ | -----: | -------------- | ----: | ----: | ------ | ------- | ---: | ------: | ----: | ----: |
| `kaguya-k-0` | K-0 | 150 | - | 3 | 15 | linear | White Sonic Boom | 180 | 11.55 | 0.952 | 1.71 |
| `kaguya-k-2` | K-2 | 100 | Exposed 3 | 3 | 4 s | path, 4 legs, curves clockwise | Static Ball | 100 | 10.57 | 0.757 | 1.36 |
| `kaguya-k-3` | K-3 | 100 | Exposed 3 | 3 | 4 s | the mirror of K-2 | Static Ball | 100 | 10.57 | 0.757 | 1.36 |
| `kaguya-k-4` | K-4 | 80 | Armor Broken 3 | 4 | 20 | linear | Lightning Spike | 120 | 8.81 | 0.795 | 1.43 |
| `kaguya-k-5` | K-5 | 150 | Exposed 4 | 3 | 7 s | path, 5 legs (swing 40) | Gold Sonic Boom | 120 | 17.32 | 0.635 | 1.14 |
| `kaguya-k-6` | K-6 | 150 | Exposed 4 | 3 | 7 s | path, 6 legs (60) | Gold Sonic Boom | 120 | 17.32 | 0.635 | 1.14 |
| `kaguya-k-7` | K-7 | 150 | Exposed 4 | 3 | 7 s | path, 8 legs (80) | Gold Sonic Boom | 120 | 17.32 | 0.635 | 1.14 |
| `kaguya-k-8` | K-8 | 50 AP | - | 4 | 2.748 s | path, 6 legs, below | Static Ball | 120 | 8.81 | 0.908 | 1.63 |
| `kaguya-k-20` | K-20 | 70 AP | Exposed 5 | 2 | 10 s | path, 9 legs (100) | Electric Spike | 90 | 11.74 | 0.511 | 0.92 |
| `kaguya-k-21` | K-21 | 70 AP | Exposed 5 | 2 | 10 s | the mirror of K-20 | Electric Spike | 90 | 11.74 | 0.511 | 0.92 |
| `kaguya-k-29` | K-29 | 0 | - | 10 (no `Speed`: the client reads 100) | 1.2 s | `LEAD` | Warning | 200 | 10.39 | 1.347 | 2.42 |
| `kaguya-k-30` | K-30 | 150 | - | 2 | 10 | linear | White Sonic Boom | 150 | 13.86 | 0.794 | 1.43 |
| `kaguya-h1-6` | H1-6 | 70 AP | - | 4 | 20 | linear | Electric Spike | 120 | 8.81 | 0.681 | 1.23 |
| `kaguya-h1-7` | H1-7 | 120 | - | 6 | 3 | linear | Gold Sonic Boom | 140 | 14.85 | 0.741 | 1.33 |
| `kaguya-h1-10` | H1-10 | 80 AP | - | 3 | 21.625 | accelerating 0.8, 5, 3.5 | Lightning Spike | 100 | 10.57 | 0.662 | 1.19 |
| `kaguya-h1-11` | H1-11 | 80 AP | - | 2.5 | 24.27 | accelerating 0.83, 5, 3.5 | Lightning Spike | 90 | 11.74 | 0.596 | 1.07 |
| `kaguya-h1-12` | H1-12 | 80 AP | - | 2 | 13.605 | accelerating 0.86, 5, 3.5 | Lightning Spike | 80 | 13.21 | 0.530 | 0.95 |
| `kaguya-h1-13` | H1-13 | 120 | - | 5 | 5.6 s | boomerang, turns back at 2.8 s | Long Lightning | 110 | 9.61 | 0.833 | 1.50 |
| `kaguya-h1-38` | H1-38 | 0 | - | 1.5 | 3 | `LEAD` 2 s | Warning | 160 | 12.99 | 1.077 | 1.94 |
| `kaguya-h2-12` | H2-12 | 80 AP | - | 3.5 | 21 | linear | Static Ball | 100 | 10.57 | 0.757 | 1.36 |
| `kaguya-h2-13` | H2-13, HD-9 | 70 AP | - | 4 | 3.14 s | path, 4 legs | Static Ball | 110 | 9.61 | 0.833 | 1.50 |
| `kaguya-h2-31` | H2-31, H3-41 | 40 AP | - | 4 | 28 | linear | Long Lightning | 90 | 11.74 | 0.681 | 1.23 |
| `kaguya-h3-20` | H3-20, H2-32 | 0 | - | 4.7 | 32.9 | `LEAD` 7 s | Warning Variant | 120 | 17.32 | 0.924 x 0.693 | 1.66 |
| `kaguya-h3-3` | H3-3 | 80 AP | - | 3.5 | 21 | linear | Static Ball | 110 | 9.61 | 0.833 | 1.50 |
| `kaguya-h3-4` | H3-4, HD-10 | 90 AP | - | 4 | 3.534 s | path, 4 legs | Static Ball | 110 | 9.61 | 0.833 | 1.50 |
| `kaguya-h3-19` | H3-19 | 60 AP | Silenced 2 | 4 | 28 | linear | Long Lightning | 100 | 10.57 | 0.757 | 1.36 |
| `kaguya-h4-0` | H4-0, HD-11 | 90 AP | - | 4 | 3.927 s | path, 7 legs, below | Static Ball | 110 | 9.61 | 0.833 | 1.50 |
| `kaguya-h4-8` | H4-8 | 30 AP | - | 2.5 | 24 | linear | Static Ball | 85 | 12.44 | 0.643 | 1.16 |
| `kaguya-ha-4` to `-7` | HA-4 to HA-7 | 60 AP | - | 0, then 8, 7.5, 7, 6.5 | 11.3 | path, 5 legs, below | Long Lightning | 100 | 10.57 | 0.757 | 1.36 |
| `kaguya-ha-8` to `-11` | HA-8 to HA-11 | 60 AP | - | the same | 11.3 | the mirrors | Long Lightning | 100 | 10.57 | 0.757 | 1.36 |
| `kaguya-ha-12` | HA-12 | 90 | Armor Broken 3 | 4 | 20 | linear | Gold Sonic Boom | 110 | 18.90 | 0.582 | 1.05 |
| `kaguya-ha-13` | HA-13 | 80 | - | 3.5 | 20 | linear | Short Lightning | 100 | 10.57 | 0.568 | 1.02 |
| `kaguya-ha-17`, `-20` | HA-17, HA-20 | 0 | - | 17 | 12 | two `LEAD` parts | Warning | 150 | 13.86 | 1.010 | 1.82 |
| `kaguya-ha-28` | HA-28 | 70 AP | Exposed 4 | 2.5 | 20 | linear | Small Static Ball | 100 | 10.57 | 0.568 | 1.02 |
| `kaguya-ha-29` | HA-29 | 80 AP | Exposed 4 | 3.5 | 21 | linear | Static Ball | 90 | 11.74 | 0.681 | 1.23 |
| `kaguya-ha-30` | HA-30 | 90 AP | Exposed 4 | 4.5 | 22.5 | linear | Static Ball | 90 | 11.74 | 0.681 | 1.23 |
| `kaguya-ha-31` | HA-31 | 0 | - | 4.5 | 22.5 | `LEAD` 5 s | Warning | 180 | 11.55 | 1.212 | 2.18 |
| `kaguya-ha-37` | HA-37 | 75 AP | Exposed 4 | 1.8 | 21.6 | linear | Short Lightning | 100 | 10.57 | 0.568 | 1.02 |
| `kaguya-ha-39` | HA-39, HB-11, HC-2 | 40 AP | Exposed 3 | 3.2 | 16 | linear | White Sonic Boom | 140 | 14.85 | 0.741 | 1.33 |
| `kaguya-ha-40` | HA-40 | 0 | - | 0 | 1.0 s | first stage of row 6.16 | Warning | 150 | 13.86 | 1.010 | 1.82 |
| `kaguya-hb-2` | HB-2 | 40 AP | In Combat, dropped | 4.5 | 18 | linear | White Sonic Boom | 120 | 17.32 | 0.635 | 1.14 |
| `kaguya-hb-3` | HB-3 ("own" rods only) | 80 AP | Paralyzed 0.4 | 4.1 | 24.19 | linear | Static Ball | 140 | 7.55 | 1.060 | 1.91 |
| `kaguya-hb-4` | HB-4 ("own" rods only) | 60 AP | - | 0 | 2.0 s | linear, 0.01 tiles/s, range 0.02 | Small Static Ball | 100 | 10.57 | 0.568 | 1.02 |
| `kaguya-hb-10` | HB-10 | 40 AP | Silenced 3 | 0.8 | 18.2667 | accelerating 0, 1.5, 2.8 | Gold Sonic Boom | 115 | 18.08 | 0.608 | 1.09 |
| none | HD-2 | 0 | Stasis, pets only | 10 | - | wavy | Invisible, `Size` 0 | 0 | - | - | - |

HD-2 exists to hold pets still. It is never shown and needs no shot here. K-25 to K-28 are fired only when she supports another dancer (left out by MV-4).

### Shots Of Our Own

| Id | What it is |
| -- | ---------- |
| `kaguya-strike-r` | `LEAD(1.0)` at speed 0, drawn as a circle, then a hit that lives one step: 90 AP, Slowed 2, `linear` at 0.6 tiles/s with range 0.01, body `beveled-octagon` 1.04 x 1.13. Tested: it hits 1.217 s after the strike's time |
| `kaguya-strike-s` | the same with `LEAD(0.8)`, 80 AP, no condition, body 1.24 x 1.33. Tested: it hits 1.017 s after the strike's time |
| `kaguya-mark` | `LEAD(1.3833, "kaguya-ha-12")`, drawn as the mark helper |
| `kaguya-spent` | the end of every harmless shot: 0 damage, `linear` at 1 tile/s, range 0.01 (G2) |

### Paths Written By Hand

The converter's legs are right for K-2, K-3, K-5 to K-7, K-20, K-21, H2-13 and H3-4 (at most 0.05 tiles off). It writes legs of one or two steps for K-8 and H4-0, and refuses or splits HA-4 to HA-11, HA-17, HA-20, HA-40 and HB-4. Use these instead.

- **K-8** (seconds, turn in degrees/s, end speed): 0.45, 32.662, 4.033; 0.4667, 32.13, 4.135; 0.45, 31.164, 4.294; 0.45, 29.938, 4.507; 0.4667, 28.566, 4.776; 0.45, 27.196, 5.076. Off by at most 0.015 tiles.
- **H4-0**: 0.5667, -22.87, 4.026; 0.55, -22.593, 4.099; 0.5667, -22.078, 4.221; 0.55, -21.39, 4.381; 0.5667, -20.6, 4.584; 0.55, -19.774, 4.815; 0.5667, -18.96, 5.081. Off by at most 0.017 tiles.
- **HA-4, 5, 6, 7** (in steps of 1/60 s): stand for 12; speed up for 5, 4, 4, 4 to 8, 7.5, 7, 6.5 tiles/s; straight to step 58, 62, 65, 69; `turnDegrees` 42.45, 43.00, 43.50, 43.99; straight to step 105, 112, 119, 127. Off by at most 0.043 tiles. HA-8 to HA-11 turn the other way.

## Gaps

None is decided here. "Table" says whether the plan's "Suspected Gaps" lists it.

| # | Gap | Where | Data-only way, and what is lost | Smallest engine change | Table |
| - | --- | ----- | ------------------------------- | ---------------------- | ----- |
| G1 | One random draw shared by several attacks | 2.2 and 2.3, 3.3 to 3.10, 5.4 to 5.6, 6.15 and 6.16 | a short-lived helper whose random heading all its attacks read with `FRONT`. Lost: only the ±8 degrees of 3.10 | a named draw that attacks of one phase can share | no |
| G2 | A harmless shot counts as a hit | 1.3, 1.5, 3.3, 3.4, 4.9, 4.11, 6.1, 7.7, 7.14, 7.15 | `LEAD` that ends as `kaguya-spent`. Lost: one hit of 0 if the player stands on the place where it ends. Tested way round it: give `kaguya-spent` an outline in `shapes.json` that lies far from its position, so it touches nobody. It is a trick and needs a comment | let `nextProjectileId` be left out | no |
| G3 | Rods at random angles and times | 4.12, 4.13 | not needed with "orbit". Else: a helper with a random heading for each rod, seven archetypes for `n`. Lost: the random pauses of 0.2 to 3.0 s | a random pause between volleys | yes, under lines |
| G4 | A volley that draws its shot, each with its own count | 5.3 | three attacks with a written order. Lost: the draw | let a `one-of` entry name its projectile | no |
| G5 | `ring` in a `one-of` ignores its own phase and turn | 3.1, 3.9, 3.11, 5.3, 6.14, 7.8 to 7.13 | `RANDOM` with `FRONT`. Lost: angles between the steps (5 to 7.5 degrees) | read the entry's phase; or a random start on a ring | no |
| G6 | A fan from a helper away from the centre | 4.7, 6.1 to 6.13, 7.1, 7.2 | one attack for each heading, or `LIST` with radius 0. Nothing lost | `armPattern` that starts at the arm's point | no |
| G7 | Walls with a random anchor and sides | 1.3 to 1.6 | wall helpers with a written walk and order of sides. Lost: chance between attempts | a wall pattern with a random anchor | only for Genji |
| G8 | Lightning along lines | 1.10, 1.11, 5.7, 5.8 | one attack with a long `LIST`. Nothing lost but size: 1,458 and 760 places | a line of strikes as a pattern | yes |
| G9 | Bolts at random places | 7.14, 7.15 | bolt helpers. Lost: the order of kinds and places between the 20 | none worth it | yes |
| G10 | A random tilt for each helper's fan | 7.1, 7.2 | 92 written attacks, or 5 without the tilt (up to 4.4 tiles at the centre) | a random heading offset on a ring | no |
| G11 | Animated and half-transparent pictures, random picture | warnings, strikes, Long Lightning | one still frame in full colour, or `tintCycle`. Lost: the flicker. Warnings look heavier than in the game | frames and alpha in an appearance | no |
| G12 | Hit areas: the 0.5 square and round areas | every shot and strike | body 0.45 and the octagon. Lost: up to 0.19 tiles on a diagonal | a point test against a square of 0.5 (closed by E18 (`hitSquareHalfTiles`)) | no |
| G13 | Clock bonus: 60, 54 and 36 s, two zones | lantern phases | multiplier 2 in one zone. Lost: the outer zone; the best case is 5.5 s shorter | a multiplier of 5/3 and a second radius | no |
| G14 | Spin on a curved shot | K-2, K-3, K-8 | built: the spin is the drawing's (`spinDegreesPerSecond` on the appearance), whatever the motion | - | yes |
| G15 | An orbit stops for good at a wall | 1.7, 1.8 | body of at most 1.0 | move on along the circle when the wall stops the body | no |

**Recommended for an engine change**: G5 first, because it makes a wrong fight without any error, then G2. Both are small, but neither is in the plan's table, so MV-10 does not allow them in this run.

<!-- END -->
