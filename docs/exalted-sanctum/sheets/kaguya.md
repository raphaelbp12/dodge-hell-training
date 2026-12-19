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
| 5 | A warning is a shot with `damageHp 0` | Ours then counts as a hit (`hitsTaken` rises; 7 of 8 in a test). `LEAD` is harmless and flies straight at any speed, also 0, so it is the right form |
| 6 | Attacks of a phase carry on through its sub-phases | Only `marks` keep their times. The ring's turn, `perVolleyAdvanceDegrees` and the place in `LIST` start again at each sub-phase. A `cadence` also restarts its clock |
| 7 | `orbit` at any radius | If the wall stops the body before the circle, the enemy stops for good: at radius 7 with a 1.4-tile body it stood at (-6.8, -1.66) from 5 s on. Her body must be at most 1.0 wide in Rhythm of an Empty Heart, and no helper can circle at 7.5 or more |
| 8 | A `bomb` of radius `r` hits within `r` | Ours hits when the player's **body** touches the circle: radius 0.8 reaches 1.07 sideways and 1.03 up or down. The script's area is measured to the player's position (the routine itself is not in the extract), so a faithful 0.8 needs 0.54, and 0.9 needs 0.64 |
| 9 | A shot body of 0.45 gives "the same distance from the side" | The script's area is a square of 0.5 each way around the player's point. Ours reaches 0.50 for a shot flying north or south, 0.45 for one flying east or west, and 0.52 for one on a diagonal, where the square reaches 0.71. **A diagonal shot misses us by up to 0.19 tiles more than it should** |
| 10 | The circle of a lightning strike has radius 0.8 | The two values of the circle effect are **seconds and size**: 0.8 s and size 0.4 (Rhythm), 0.8 s and size 0.55 (Sonic). What one unit of size is in tiles is not in the extract |
| 11 | Sizes: 1057 / `Size` and 2079 / `Size` | The second should be exactly double the first if one cell is half as large; it is 1.7% less. Both come from one screenshot. The table uses the two rules as written |
| 12 | "`Loop` is `waypoint-loop`" (porting guide) | It counts from the enemy's spawn, not from the phase. Right for a helper, wrong for a boss in a later phase. Use `move-to-point` sub-phases |
| 13 | "The lantern moves at 3 tiles/s at most and chases its path from the centre" (source record) | Not in Rhythm of an Empty Heart: there it is put on its circle every tick, at 3 tiles from the centre from the first tick |
| 14 | The arena | The script uses two areas. The fog that hurts covers all but 15 x 18 tiles, from 9.5 north to 8.5 south of the fight centre. The check every 3 s (60 damage, Sick, Silenced) uses a larger one of 27 x 31. Ours is 9 each way: the north wall is 0.5 tiles nearer and the south wall 0.5 tiles farther |
| 15 | The converter reads a missing `Speed` as 100 (10 tiles/s) | The client's reader does, the server's object reader gives 0. The only shot concerned is K-29, whose 1.2 s of life and Size 200 fit a standing marker |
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
| A spin on a shot that curves | missing: `Static Ball` turns 360 degrees a second, and only `linear` can spin. `path` shots keep their heading |
| The pause between phases | the script removes its helpers and waits (7.3 s before the finale), and gives Healing and Energized for 3 s after a lantern phase; ours starts the next phase at once |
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
| Boss, ours * | 18 sub-phases: `move-to-point {7 cos s, 7 sin s}` at 6 tiles/s for 10.9 s; then nine times `orbit {radiusTiles 7, degreesPerSecond 30.495, direction "ccw", approachSpeedTilesPerSecond 6}` for 2.83 s, with `stationary` for 3.0 s between them. Proposed `s` = 270 (north). Her body must be at most 1.0 wide (rule 7) |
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
| Lightning picture after the hit (2.0 s) | missing, see G2 |
| Strikes outside the arena (left out) | their pictures, up to 15.5 tiles from the centre |
| Scenery: helpers at (±8, ±10), (±8, ±3.3) and on the edges at the bouncing points | invisible in the script too, as no picture style is set: no loss |
| 1.1: 3.917 s of life instead of 3.927; 1.2: 3.133 instead of 3.140 | the last 0.04 and 0.03 tiles of flight |

<!-- END -->
