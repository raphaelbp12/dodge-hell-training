# Dancer Miko, Phases 2 To 7: Sheet

Unit A2 of [the plan](../moonlight-village-plan.md). Every number below was derived again from the extract's script (`MoonlightVillage.cs`, `MoonlightVillage.Festival.cs`), its object XML, its sprite sheets and its client path formulas. Values only, no script text. Where a document of ours differs, **the script wins** and the row says so. "Measured" means a throwaway run of our simulation on 2026-12-19.

| # | Phase | Kind | Clock alone | Ring variant (MV-5) | Phase id |
| - | ----- | ---- | ----------: | ------------------- | -------- |
| 2 | Nature's Cycle | damage | 46.4 s | 1 | `phase-2-natures-cycle` |
| 3 | Vestiges of Bygone Seasons | lantern | 60 s | none | `phase-3-vestiges-of-bygone-seasons` |
| 4 | Falling Petals | damage | 46.4 s | 2 | `phase-4-falling-petals` |
| 5 | Life's Everlasting Bloom | lantern | 60 s | none | `phase-5-lifes-everlasting-bloom` |
| 6 | Floral Burst | damage | 46.4 s | 4 | `phase-6-floral-burst` |
| 7 | Youthful Spring | damage | 46.4 s | none | `phase-7-youthful-spring` |

With phase 1 (60 s) the clock total is **365.6 s**; with the plan's 43.5 s it would be 354 s. MV-17's finale (a copy of phase 1, 60 s) makes the built fight **425.6 s**.

## Rules Of Our Documents That Are Wrong Or Imprecise

| Rule | Where | What the source or the engine does |
| ---- | ----- | ---------------------------------- |
| A damage phase lasts 43.5 s alone | plan, porting guide, source record | **46.4 s.** The charge is counted in ticks of 0.2 s, each worth 1/225 of her health; a step costs 1/30, which is 7.5 ticks, so it is paid on the 8th tick and the rest is thrown away. The first step is free: 29 x 1.6 s. Replaying the rule with server ticks of 25 to 200 ms gives 46.4 to 46.6 s |
| A random circle is "a `ring` inside a `one-of` with several phases" | porting guide | **It always fires at phase 0.** A ring that is an entry of a `one-of` ignores `initialPhaseDegrees` (measured: entries of 12 and 24 degrees both fired at 0, 36, 72 ...). Use `RANDOM-RING` below |
| The free floor is 15 x 18 tiles, from 9.5 north to 8.5 south, without two northern corners | source record, `moonlight-courtyard` | **15 x 19, centred exactly on the fight centre**, from 9.5 north to 9.5 south, without all **four** corner tiles. The map's row 122 is free for x 116 to 128, as row 104 is |
| The lantern agrees with the source "from 1.6 s on" | source record, `miko-lantern.json` | From **1.95 s**. At 1.6 s they are 0.51 tiles apart, at 1.0 s 0.98 (measured) |
| A hit is "a shot's centre within 0.5 tiles" | source record | It is a **square**: 0.5 on each axis, so 0.71 on the diagonal. Ours reaches 0.503 sideways, 0.459 up and down, 0.547 on the diagonal: 85% of the source's area |
| A moving boss needs a hidden enemy at the centre for her rings | porting guide | Not needed: `volleyOrigins` with the single point (0, 0) makes any pattern leave from the centre (measured) |
| `.Till(ms)` needs a sub-phase or a helper | porting guide | `marks` with `periodSeconds` and `stopAfterSeconds`. The source still fires at exactly the end time |
| `orbit` starts at `initialPhaseDegrees` | porting guide, by omission | Only from distance 0. From anywhere else she walks straight out along the bearing she is on. The source's walker chases a point that is already circling, so the start angle must include the walk (worked out in each phase) |
| A shot that slows to a stop converts to `accelerating` | `convert_shot.py` | `accelerating` ends when the shot stops. Helper 1:16 would live 0.98 s instead of 4 (measured). Use `path` |
| Wave with a speed change: "none yet" | porting guide | A `path` of 30 legs follows it within 0.05 tiles (see [Waving Shots](#waving-shots)) |
| `AngleCorrection` 1 is 45 degrees | porting guide | Right, and 2 (the warning triangle) is 90: it is drawn pointing up |
| Sizes are calculated | plan | The ratios between drawings are exact. That our tile is 45 screenshot pixels comes from one screenshot; the client's drawing code is not in the extract, so it cannot be confirmed there |

Confirmed in the source: angle signs, fans not centred, a helper's shot comes from the helper's own table, lantern phases of 60 / 54 / 36 s, `TurnRate` as the whole swing over a shot's life, `CircleTurnAngle` as degrees per second after a 1 s flight, Curse as +25%.

## Conventions

Angles: 0 east, 90 south, positive clockwise. Places: tiles from the fight centre, x east, y south. `t` is seconds since the phase began, `v` the volley's number from 0. **Order** of rows is the script's.

| Shorthand | Expands to |
| --------- | ---------- |
| `CAD(p, f)` | `cadence {shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: p, initialDelaySeconds: f}` |
| `MARKS(list, p, stop)` | `marks {bursts: list, periodSeconds: p, stopAfterSeconds: stop}`. Write each time as its own burst so that every volley draws anew. Marks keep counting through sub-phases; a cadence restarts in each |
| `RING(n, r, a, spin)` | `pattern {kind: "ring", arms: n, emitterRadiusTiles: r, initialPhaseDegrees: a, clockwiseDegreesPerSecond: spin}`; `turn` is `perVolleyAdvanceDegrees`, `off` is `shotHeadingOffsetDegrees` |
| `FAN(n, g, c)` | `pattern {kind: "spread", shots: n, arcDegrees: g * (n - 1), aim: "fixed", fixedBearingDegrees: c, emitterRadiusTiles: 0}`; `c` is the **middle** |
| `ARM(n, g)` | `armPattern {kind: "spread", shots: n, arcDegrees: g * (n - 1)}` on a ring of radius 0 |
| `RANDOM-RING(n)` | `one-of` of 12 entries `{kind: "ring", arms: 1, emitterRadiusTiles: 0, initialPhaseDegrees: 0, clockwiseDegreesPerSecond: 0, armPattern: {kind: "ring", arms: n, phaseOffsetDegrees: p}}`, `p` = 0, 1/12, 2/12 ... of `360 / n`. Measured: the inner offset works |
| `FROM(x, y)` | `volleyOrigins {positionsTiles: [{x, y}], jitterTiles: 0, jitterSteps: 1}`. Points outside the arena are allowed. A ring's radius is then counted from that point |
| `FROM-LIST(...)` | the same with many points, taken in order, one for each volley |
| `FROM-ALL(...)` | the same with `randomSets: [{weight: 1, indices: [0, 1, ...]}]`: every point fires in every volley |

**A circling boss's "bearing + x"** is written as a ring of one arm that turns as fast as she does: `RING(1, 0, start + x, spin)` with `ARM`. This does not read her heading, which is wrong until she has taken her first step on the circle.

**Rules of every damage phase**: `exitAfterClockSeconds: 46.4`, `strikeClockMultiplier: 2`, no `playerConditions`, no lantern. **Every lantern phase**: `exitAfterClockSeconds: 60`, `playerConditions: ["sick", "drought"]`, the lantern spawned with `despawnOnExit`.

**Differences that every phase keeps**, beyond its own list:

1. The source waits 5.4 s after a lantern phase and 5.2 s after a damage phase with no attacks, and 7.3 s after Youthful Spring before the finale; we wait the same (the rests are built).
2. Any volley due at 0 s fires one step (0.017 s) later.
3. Hit area: see the table above (gap G9).
4. The clock's speed inside the lantern's zones (gap G8). In a damage phase her health also follows the player's damage, which we replace by the factor 2.
5. Warning triangles are 30% see-through in the source and solid here; every drawing with a `Rotation` spins, whatever its shot's motion (the spin is the drawing's, `spinDegreesPerSecond` on the appearance); Autumn Leaves draws one of its six pictures (gap G7).
6. When Miko is not the first dancer, the previous dancer circles and shoots in her damage phases. The plan leaves that out (MV-4).

### The Eight Leaf Fires

Used by phases 1, 4, 6 and 7 without change. Shot `miko-leaf` (exists). All are 3 shots, gap 15, to the end of the phase; the whole fan swings by a new random angle within +-17.5 at each volley.

| Row | Shooter, place | Every, first | First shot's angle | Middle | Existing attack to copy |
| --- | -------------- | ------------ | -----------------: | -----: | ----------------------- |
| L1 | Helper 2:16, (4.8, -10) | 0.8, 0 | 30 | 45 | `leaves-north-east-top` |
| L2 | Helper 2:16, (-4.8, -10) | 0.8, 0 | 120 | 135 | `leaves-north-west-top` |
| L3 | Helper 2:16, (-4.8, 10) | 0.8, 0 | 210 | 225 | `leaves-south-west-bottom` |
| L4 | Helper 2:16, (4.8, 10) | 0.8, 0 | 300 | 315 | `leaves-south-east-bottom` |
| L5 | Helper 3:5, (8, -6.8) | 1.0, 1.0 | 210 | 225 | `leaves-north-east-side` |
| L6 | Helper 3:5, (-8, -6.8) | 1.0, 1.0 | 300 | 315 | `leaves-north-west-side` |
| L7 | Helper 3:5, (-8, 6.8) | 1.0, 1.0 | 30 | 45 | `leaves-south-west-side` |
| L8 | Helper 3:5, (8, 6.8) | 1.0, 1.0 | 120 | 135 | `leaves-south-east-side` |

Better than today: 15 fans 2.5 degrees apart instead of five 8.75 apart, the same `one-of` with more entries. **Check**: L1 to L4 at 0, 0.8, 1.6; L5 to L8 at 1.0, 2.0, 3.0; the middle shot within 17.5 of the middle, the others exactly 15 from it.

### The Corner Attack

Used by phases 5 and 7. Every 2.4 s one of four corners is drawn, never the same twice in a row. It fires one harmless warning at the centre, and 1.2 s later the triples: 3 shots, gap 30, the middle one at the centre plus a random angle within +-45 that is new for each triple.

| Corner | Place | Toward the centre | Warning | Triple |
| ------ | ----- | ----------------: | ------- | ------ |
| A | (-8, 10) | 308.66 | Helper A:41 | Helper A:21 (Sick 3 s) |
| B | (8, 10) | 231.34 | Helper B:14 | Helper B:5 (Sick 1 s) |
| C | (-8, -10) | 51.34 | Helper C:4 | Helper C:1 (Sick 1 s) |
| D | (8, -10) | 128.66 | Helper D:4 | Helper D:1 (Sick 1 s) |

Engine, data only (gap G1): a drawn order written out, `A D B C A B D C B A C D`, which lasts 12 beats (28.8 s) and repeats without a double. For each corner two boss attacks with `FROM(corner)`:

- warning `FAN(1, 0, toward)`, `MARKS([[f + 2.4 k] for its beats k], 28.8)`;
- triple: `one-of` of 19 `FAN(3, 30, toward + j)`, j = -45, -40 ... 45, at each warning's time + 1.2 and the later triples.

Beats `k`: A 0, 4, 9; B 2, 5, 8; C 3, 7, 10; D 1, 6, 11.

## 2. Nature's Cycle (damage, 46.4 s)

**Boss.** She follows, at 8 tiles/s, a point on a circle of 6.1 tiles that starts at her own bearing (0 when she comes from the centre, as after phase 1) and turns 360/13 = 27.6923 degrees/s clockwise. She catches it after 0.83 s. `movement {kind: "orbit", radiusTiles: 6.1, degreesPerSecond: 27.6923, direction: "cw", approachSpeedTilesPerSecond: 8, initialPhaseDegrees: 21.231}`: ours walks straight out for 0.767 s, and 21.231 is where the source's point is then. Measured: the same place from 1 s on. **Lantern:** none. **Helpers:** none needed.

| # | Shooter, shot | Count x gap | Every | First | Angle | Place | Engine |
| - | ------------- | ----------- | ----: | ----: | ----- | ----- | ------ |
| N1 | Miko:22 | 2 x 20 | 0.6 | 0 | first 190 - 16.7 v | Miko | `RING(1, 0, 200, 0)`, turn -16.7, `ARM(2, 20)`, `CAD(0.6, 0)`, `miko-mine-sick` |
| N2 | Miko:23 | 10 x 36 | 1.4 | 1.8 | random start | Miko | `RANDOM-RING(10)`, `CAD(1.4, 1.8)`, `miko-star-clockwise` |
| N3 | Miko:24 | 10 x 36 | 1.4 | 1.8 | its own random start | Miko | the same with `miko-star-counter-clockwise` |
| N4 | Helper 1:16 | 3 x 120 | 0.2 | 0 | first 359 + 10 v | centre | `RING(3, 0, 359, 0)`, turn 10, `FROM(0, 0)`, `CAD(0.2, 0)`, `miko-scythe-stop` |
| N5 | Helper 1:17 | 5 single | 0.2 | 0 | outward, at 5 + 5 v + 72 k | 5 points at radius 7, the same angles | `RING(5, 7, 5, 0)`, turn 5, `FROM(0, 0)`, `CAD(0.2, 0)`, `miko-scythe-wait` |
| N6 | Helper A:38 (variant 1) | 2 x 20 | 2.0 | 7.0 | the helper's bearing - 154, and - 134 | 4 helpers at radius 10, 45 + 90 i - 18.7 t | **two** attacks `RING(4, 10, 45, -18.7)`, off -154 and -134, `FROM(0, 0)`, `CAD(2.0, 7.0)`, `miko-ring-star` |

All run to the end of the phase. Six fires, seven attacks. What the shots do: Miko:22 lies still for **8 s** where it was dropped and then flies off; Helper 1:17 lies still for 1.8 s, 7 tiles out, which is inside the side walls; Helper 1:16 flies 2 tiles and lies there for 3 s.

**Check values** (time: place -> headings)

- N1: 0: (0, 0) -> 190, 210. 0.6: source (4.638, 1.000), ours (4.474, 1.738) -> 173.3, 193.3. 1.2: (5.102, 3.343) -> 156.6, 176.6.
- N2, N3: 1.8 at (3.934, 4.662); 3.2 at (0.147, 6.098); 4.6 at (-3.704, 4.847): ten headings exactly 36 apart.
- N4: 0: 359, 119, 239. 0.2: 9, 129, 249. 0.4: 19, 139, 259.
- N5: 0: (6.973, 0.610) -> 5, (1.575, 6.821) -> 77, (-6.000, 3.605) -> 149, (-5.283, -4.592) -> 221, (2.735, -6.444) -> 293. 0.2: every angle + 5. 0.4: + 10.
- N6: 7: (0.715, -9.974) -> 120.1, 140.1; (9.974, 0.715) -> 210.1, 230.1; (-0.715, 9.974) -> 300.1, 320.1; (-9.974, -0.715) -> 30.1, 50.1. 9: every angle - 37.4. 11: - 74.8.

**Still different:** for the first 0.83 s she is up to 0.82 tiles off, which moves one pair of N1 by 0.76; the random circles take one of 12 starts 3 degrees apart; Miko:23 and 24 also give In Combat, which does not exist here, and their path is within 0.048 tiles; the Autumn Leaves picture (gap G7). The variant is fixed where the source draws one of four.

## 3. Vestiges Of Bygone Seasons (lantern, 60 s)

**Boss.** Until 1.8 s she walks toward (0, -5.4) at 3 tiles/s. Then she follows, at 8 tiles/s, a point on a circle of 5.45 tiles at bearing `b = -90 + 31.2 (t - 1.8)`, clockwise. Two sub-phases:

1. 1.8 s, no boss attacks: `move-to-point {target: {x: 0, y: -5.45}, speedTilesPerSecond: 6.5}`. The speed is ours: after Nature's Cycle she can be 11.6 tiles away, and at 3 tiles/s she would not arrive.
2. 600 s: `orbit {radiusTiles: 5.45, degreesPerSecond: 31.2, direction: "cw", approachSpeedTilesPerSecond: 8}`, which starts from the bearing she stands on, -90. Measured: the source's place to within 1e-9 tiles.

**Lantern.** The script gives it no path: it stands at the **centre**. Its own phase with `move-to-point {target: "arena-center", speedTilesPerSecond: 3}`, born with `placement {kind: "arena-ring", ringRadiusFraction: 0.001}` (0.008 tiles away), because the boss is not at the centre. Conditions: Sick, Drought.

**Edge helpers.** Two droppers stand at (-6.5, -10) and (6.5, -10), each with four shooters. Two walkers slide along y = -10 between x = -6.5 and 6.5 at 2.5 tiles/s: with `u = (8.5 + 2.5 s) mod 26`, `x = u - 6.5` for u up to 13, else `19.5 - u`. Walker 1 uses `s = t` (from x = 2, moving right), walker 2 `s = t - 1.6` (from x = -2, moving right). Each has six shooters. A shooter draws its angle **once**, at the start of the phase (the dungeon document says one angle for each helper; the script draws one for each shooter), and waits a new random time after every volley.

Boss rows are attacks of the second sub-phase, so their delay is `first - 1.8`.

| # | Shooter, shot | Count x gap | Every | First | Angle | Place | Stops | Engine |
| - | ------------- | ----------- | ----: | ----: | ----- | ----- | ----- | ------ |
| V1 | Miko:22 | 2 x 20 | 0.6 | 1.8 | first b - 10 | Miko | before 9.4 (last at 9.0) | `RING(1, 0, -90, 31.2)`, `ARM(2, 20)`, `MARKS([[0]], 0.6, 7.3)`, `miko-mine-sick` |
| V2 | Miko:26 | 2 x 20 | 0.4 | 9.4 | first b - 10 | Miko | end | the same ring, `CAD(0.4, 7.6)`, `miko-mine-curse` |
| V3 | Miko:27 | 3 x 25 | 0.4 | 9.4 | first b - 25 | Miko | end | the same ring, `ARM(3, 25)`, `CAD(0.4, 7.6)`, `miko-spike` |
| V4 | Miko:27 | 3 x 35 | 2.6 | 1.8 | first b + 145 | Miko | end | `RING(1, 0, 90, 31.2)`, `ARM(3, 35)`, `CAD(2.6, 0)`, `miko-spike` |
| V5 | Miko:27 | 2 x 35 | 2.6 | 2.2 | first b + 162.5, b read at this moment | Miko | end | `RING(1, 0, 90, 31.2)`, `ARM(2, 35)`, `CAD(2.6, 0.4)`, `miko-spike` |
| V6 | Miko:27 | 3 x 35 | 2.6 | 10.4 | first b + 145, b read at this moment | Miko | end | as V4, `CAD(2.6, 8.6)`. Only after V4 volleys at 9.4 s or later, so the first follows 9.6 |
| V7 | Helper 3:12, left | 1 | random 1 to 3 | 0.2 | one draw in 83..97 | (-6.5, -10) | end | dropper, `miko-edge-leaf-10`, 85 |
| V8 | Helper 3:9, left | 1 | same | 0.4 | same | same | end | dropper, `miko-edge-scythe-30`, 92 |
| V9 | Helper 3:10, left | 1 | same | 0.6 | same | same | end | dropper, `miko-edge-petal-0`, 88 |
| V10 | Helper 3:11, left | 1 | same | 0.8 | same | same | end | dropper, `miko-edge-star-20`, 95 |
| V11 to V14 | the same four, right | 1 | same | 0.2, 0.4, 0.6, 0.8 | same | (6.5, -10) | end | droppers, 95, 88, 92, 85 |
| V15 | Helper 1:23, walker 1 | 1 | random 1 to 3.2 | 0.47 | one draw in 79..101 | the walker | end | single, `miko-edge-scythe`, 84 |
| V16 | Helper 1:23, walker 1 | 2 x 30 | same | 1.07 | first one draw in 50..70 | the walker | end | pair, `miko-edge-scythe`, middle 70 |
| V17 | Helper 1:24, walker 1 | 1 | same | 0.66 | 79..101 | the walker | end | single, `miko-edge-petal`, 97 |
| V18 | Helper 1:24, walker 1 | 2 x 30 | same | 0.66 | 50..70 | the walker | end | pair, `miko-edge-petal`, middle 81 |
| V19 | Helper 1:25, walker 1 | 1 | same | 0.87 | 79..101 | the walker | end | single, `miko-edge-star`, 90 |
| V20 | Helper 1:26, walker 1 | 2 x 30 | same | 0.47 | 50..70 | the walker | end | pair, `miko-edge-leaf`, middle 75 |
| V21 | Helper 2:22, walker 2 | 1 | random 1.4 to 4.2 | 8.4 + one draw in 0..1.4 | 79..101 | the walker | end | single, `miko-edge-scythe`, 94, first 8.6 |
| V22 | Helper 2:22, walker 2 | 2 x 30 | same | same | 50..70 | the walker | end | pair, `miko-edge-scythe`, middle 78, first 9.4 |
| V23 | Helper 2:23, walker 2 | 1 | same | same | 79..101 | the walker | end | single, `miko-edge-petal`, 82, first 8.9 |
| V24 | Helper 2:23, walker 2 | 2 x 30 | same | same | 50..70 | the walker | end | pair, `miko-edge-petal`, middle 67, first 9.7 |
| V25 | Helper 2:24, walker 2 | 1 | same | same | 79..101 | the walker | end | single, `miko-edge-star`, 99, first 9.1 |
| V26 | Helper 2:25, walker 2 | 2 x 30 | same | same | 50..70 | the walker | end | pair, `miko-edge-leaf`, middle 84, first 8.5 |

Twenty-six fires, 26 attacks. The angles in the last column are our single draw (gap G2).

**How the edge is built** (all measured):

- A hidden enemy `miko-edge-spawner`, spawned by the phase (`arena-ring` 0.001, `despawnOnExit`), has two `spawnWaves`, `firstSpawnSeconds: 0.0166667`, `everySeconds: 600`, `maxConcurrent: 1`: `miko-walker-1` at (2, -8.9) and `miko-walker-2` at (-2, -8.9). Every enemy is held inside the walls, so they cannot stand at y = -10.
- Walkers are hidden, with a body of 0.1 tiles, and `waypoint-loop {speedTilesPerSecond: 2.5}`, offsets (4.5, 0), (-8.5, 0) for walker 1 and (8.5, 0), (-4.5, 0) for walker 2. The loop is 26 tiles long, like the source's.
- **Single** at angle c: `RING(1, 1.1, 270, 0)`, off `c - 270`: the shot starts at y = -10. **Pair** with middle c: the same ring with `ARM(2, 30)`, off `c - 270`.
- **Droppers** are attacks of walker 1 with `FAN(1, 0, c)` and `FROM(-6.5, -10)` or `FROM(6.5, -10)`.
- Random waits: `cooldownChoicesSeconds` with nine even steps: 1, 1.25 ... 3 for droppers; 1, 1.275 ... 3.2 for walker 1; 1.4, 1.75 ... 4.2 for walker 2.
- Wave-born enemies stay when the phase ends, so each walker has a first phase with `exitAfterClockSeconds: 60` and an empty second one, and `despawnAfterSeconds: 61`.
- `maxConcurrentMinions: 4` (lantern, spawner, two walkers).

**Check values**

- V1: 1.8: (0, -5.45) -> 260, 280. 2.4: (1.749, -5.162) -> 278.72, 298.72. 3.0: (3.313, -4.327) -> 297.44, 317.44. Thirteen volleys.
- V2: 9.4: (-4.577, 2.959) -> 137.12, 157.12. 9.8: (-5.108, 1.900) -> 149.6, 169.6. 10.2: (-5.398, 0.751) -> 162.08, 182.08.
- V3: the same times and places -> 122.12, 147.12, 172.12; 134.6, 159.6, 184.6; 147.08, 172.08, 197.08.
- V4: 1.8: (0, -5.45) -> 55, 90, 125. 4.4: (5.385, -0.841) -> 136.12, 171.12, 206.12. 7.0: (1.662, 5.190) -> 217.24, 252.24, 287.24.
- V5: 2.2: (1.178, -5.321) -> 84.98, 119.98. 4.8: (5.439, 0.342) -> 166.1, 201.1. 7.4: (0.502, 5.427) -> 247.22, 282.22.
- V6: 10.4: (-5.448, 0.160) -> 323.32, 358.32, 33.32. 13.0: (-0.999, -5.358) -> 44.44, 79.44, 114.44. 15.6: (5.139, -1.814) -> 125.56, 160.56, 195.56.
- Walker 1 is at x = 3.175 at 0.47 s, 3.65 at 0.66, 4.175 at 0.87, 4.675 at 1.07, 6.5 at 1.8, -1.5 at 5, -6.5 at 7. Walker 2 at x = -6.0 at 8.4, -6.5 at 8.6, -3.5 at 9.8. For V7 to V26 check the first time, the place, the angle, and that every wait lies in its range.

**Still different:** she walks faster in the first 1.8 s, when she does not shoot; the 20 angles and walker 2's six first times are the same in every attempt; a wait takes one of nine values; a pair's two shots start 0.28 tiles to each side and cross 1.1 tiles later instead of starting at one point; walkers and droppers are one step late; the two leaves of V20 and V26 wave the same way, while the source mirrors every second shot (gap G3).

## 4. Falling Petals (damage, 46.4 s)

**Boss.** She walks at 2.5 tiles/s from point to point: each point at a random angle and a random distance of 1.8 to 3.6 tiles from the centre, the next one drawn on arrival. `movement {kind: "wander", speedTilesPerSecond: 2.5, radiusTiles: 3.6, retargetSeconds: 60}`; ours draws the distance from 0 to 3.6 (gap G4). Her archetype needs `initialHeadingDegrees` for F1. **Lantern, helpers:** none. **Ring variant:** 2.

| # | Shooter, shot | Count x gap | Every | First | Angle | Place | Engine |
| - | ------------- | ----------- | ----: | ----: | ----- | ----- | ------ |
| F1 | Miko:21 | 5 x 72 | waits 0.8, 0.8, 0.8, 1.4, repeating | 2.2 | her walking direction + 18 (1 + v mod 4) | Miko | **four** attacks `{kind: "ring", arms: 5, emitterRadiusTiles: 0, initialPhaseDegrees: 0, clockwiseDegreesPerSecond: 0, aim: "front", offsetDegrees: X}`: X = 18, 36, 54, 72 with `CAD(3.8, f)`, f = 2.2, 3.0, 3.8, 4.6, `miko-scythe-slow` |
| F2 | Miko:19, harmless | 8 single | 3.8 | 5.0 | 45 k | 8 points 2 tiles around her, at 45 k | `RING(8, 2, 0, 0)`, off 180, `CAD(3.8, 5.0)`, `miko-star-warning`, a `staged` shot that becomes `miko-star` after 0.6 s |
| F3 | Miko:20 | 8 single | 3.8 | 5.6 | 45 k + 180 | the **same** 8 points, not her new place | inside F2: the stage keeps place and heading |
| F4 | Helper 1:15, columns of set 1 | 1 for each column | 0.4 for each column, a new row of columns every 2.4 | 0 | 0 | x = -6.6, -2.2, 2.2, 6.6, walking from y = -10 to 10 at 2 tiles/s | 25 attacks, one for each place `j` = 0..24: `FAN(1, 0, 0)`, `FROM-ALL` the four x at y = -10 + 0.8 j, `CAD(2.4, 0.4 j)`, `miko-still-petal` |
| F5 | Helper 1:15, columns of set 2 | 1 for each column | the same | 1.2 | 0 | x = -4.4, 0, 4.4, the same walk | 25 attacks: the three x, `CAD(2.4, 1.2 + 0.4 j)` |
| F6 to F13 | [the eight leaf fires](#the-eight-leaf-fires) | | | | | | eight copies |
| F14 | Helper A:22 (variant 2) | 1 | 0.6 | 7.0 | the helper's bearing + 180 | 2 helpers at radius 12, 180 + 180 i + 38.2 t | `RING(2, 12, 180, 38.2)`, off 180, `FROM(0, 0)`, `CAD(0.6, 7.0)`, `miko-ring-petal` |

All run to the end of the phase. Fourteen fires, 64 attacks. A column is a helper that drops a petal which does not move and lies there for 1.2 s, so three petals of each column lie on the floor at any moment, 0.8 tiles apart. Because every place and time is fixed, a list of places is **exact**: it needs no hidden enemies (the draft used 28, and lost the petals near both walls). The last petal of a column is at y = 9.2, at 9.6 s; the helper is removed at y = 10.

**Check values**

- F1: 2.2, 3.0, 3.8, then 4.6, 6.0: her walking direction (measure it in the test) + 18, 36, 54, 72, 18, and four more shots 72 apart.
- F2: 5.0, 8.8, 12.6: from her place, (2, 0), (1.414, 1.414), (0, 2), (-1.414, 1.414), (-2, 0), (-1.414, -1.414), (0, -2), (1.414, -1.414).
- F3: 5.6, 9.4, 13.2: the same points -> 180, 225, 270, 315, 0, 45, 90, 135.
- F4: 0 at y = -10; 0.4 at -9.2; 0.8 at -8.4. The second row: 2.4 at -10, together with the first at -5.2.
- F5: 1.2 at -10; 1.6 at -9.2; 2.0 at -8.4.
- F14: 7.0: (0.544, 11.988) -> 267.4, (-0.544, -11.988) -> 87.4. 7.6: (-4.167, 11.253) -> 290.32, and the opposite. 8.2: (-8.221, 8.742) -> 313.24, and the opposite.

**Still different:** she sometimes walks closer to the centre; the warning's triangle must be turned by 180 degrees in its appearance (`rotationOffsetDegrees: 270`), because the engine keeps one heading for both stages.

## 5. Life's Everlasting Bloom (lantern, 60 s)

**Boss.** She follows, at 8 tiles/s, a circle of 0.78 tiles from bearing 0 at 53.8 degrees/s **counter-clockwise**. Two sub-phases:

1. 0.6 s, no cadenced attacks: `move-to-point {target: {x: 0.659, y: -0.417}, speedTilesPerSecond: 8}`, the source's point at 0.6 s (bearing -32.28). She arrives from anywhere in Falling Petals.
2. 600 s: `orbit {radiusTiles: 0.78, degreesPerSecond: 53.8, direction: "ccw", approachSpeedTilesPerSecond: 8}`.

**Lantern.** It starts at the centre and chases, at 3 tiles/s, a point on a circle of 5.1 tiles that starts at 80 degrees and turns 13 degrees/s clockwise; it catches it at 1.85 s. Sub-phases of its own archetype phase: `move-to-point` at 3 tiles/s to (0.166, 1.490) for 0.5 s, (0.085, 2.985) for 0.5 s, (-0.416, 4.387) for 0.5 s, (-1.238, 4.947) for 0.35 s, then 600 s of `orbit {radiusTiles: 5.1, degreesPerSecond: 13, direction: "cw", approachSpeedTilesPerSecond: 3}`. Calculated: never more than 0.13 tiles from the source, and equal from 1.85 s on. The simple form, one `orbit` with `initialPhaseDegrees: 102.1`, is up to 0.72 tiles off. Born with `arena-ring` 0.001 (the boss is not at the centre). **Helpers:** none. Conditions: Sick, Drought.

| # | Shooter, shot | Count x gap | Every | First | Angle | Place | Engine |
| - | ------------- | ----------- | ----: | ----: | ----- | ----- | ------ |
| B1 | Helper 1:18 | 10 x 36 | 1.0 | 1.6 | random start for each helper | 3 helpers at radius 2.75, 120 i + 36.6 t | **three** attacks, one for each i: `RANDOM-RING(10)`, `FROM-LIST` of 59 places, `CAD(1.0, 1.0)`, `miko-burst-petal` |
| B2 | Helper 2:17 | 10 x 36 | 1.0 | 1.6 | random start for each helper | 5 helpers at radius 9, 25.4 + 72 i - 18.2 t | **five** attacks, the same way, `miko-burst-petal` |
| B3 | Miko:25 | 8 x 45 | 0.6 | 8.1 | first 180, 198, 180 ... | Miko | **two** attacks: `RING(8, 0, 180, 0)`, `CAD(1.2, 7.5)` and `RING(8, 0, 198, 0)`, `CAD(1.2, 8.1)`, `miko-scythe-3` |
| B4 | the drawn corner's warning | 1 | 2.4 | 0 | toward the centre | the corner | [the corner attack](#the-corner-attack), f = 0: four attacks, `miko-corner-warning` |
| B5 | the drawn corner's triple | 3 x 30 | 2 triples 0.4 apart, every 2.4 | 1.2 | middle toward the centre +-45 | the corner | four attacks, each warning's time + 1.2 and + 1.6, `miko-corner-leaf-3` from A, `miko-corner-leaf-1` from B, C and D |

B1 to B3 belong to the second sub-phase, so their delay is `first - 0.6`. B4 and B5 are marks on the phase itself. The place of volley `v` of B1 is `2.75 (cos a, sin a)` with `a = 120 i + 36.6 (1.6 + v)`; of B2 `9 (cos a, sin a)` with `a = 25.4 + 72 i - 18.2 (1.6 + v)`; `v` = 0..58. Generate the lists with a script and paste them. Five fires, 18 attacks. The petals of B1 and B2 live 1 s and fly 2.5 tiles: each helper blooms once a second.

**Check values**

- B1: 1.6: (1.434, 2.346), (-2.749, 0.069), (1.315, -2.415). 2.6: (-0.247, 2.739), (-2.248, -1.584), (2.496, -1.155). 3.6: (-1.832, 2.051), (-0.861, -2.612), (2.692, 0.560). At each, ten headings exactly 36 apart.
- B2: 1.6: (8.981, -0.584), (3.331, 8.361), (-6.923, 5.751), (-7.609, -4.807), (2.220, -8.722). 2.6: (8.349, -3.360), (5.775, 6.902), (-4.780, 7.626), (-8.730, -2.189), (-0.615, -8.979). 3.6: (6.882, -5.800), (7.642, 4.753), (-2.159, 8.737), (-8.977, 0.647), (-3.389, -8.338).
- B3: 8.1 at (0.192, -0.756) -> 0, 45 ... 315. 8.7 at (-0.242, -0.742) -> 18, 63 ... 333. 9.3 at (-0.600, -0.498) -> 0, 45 ...
- B4 with our order: 0 from (-8, 10) -> 308.66; 2.4 from (8, -10) -> 128.66; 4.8 from (8, 10) -> 231.34.
- B5: 1.2 and 1.6 from (-8, 10), 3.6 from (8, -10): the middle within 45 of the warning's angle, the others exactly 30 from it.
- Lantern: 5 s (-4.178, 2.925); 10 s (-4.417, -2.550).

**Still different:** the order of the corners is the same in every attempt (gap G1); the corner warning flies at an even speed (gap G6); random circles take one of 12 starts, and the triple one of 19 angles; she walks to the circle's point instead of chasing it for 0.6 s, when she does not shoot; every corner leaf has one drawing where the source picks one of six.

## 6. Floral Burst (damage, 46.4 s)

**Boss.** She goes to the centre at 8 tiles/s and stays: `move-to-point {target: "arena-center", speedTilesPerSecond: 8}`. **Lantern:** none. **Ring variant:** 4.

**The cycle.** Four cycles start at 0, 6.4, 12.8 and 19.2 s; none starts from 23 s on. Each draws two angles, the fan's `F` and the wall's `W`, each 0, 30 or 60. At + 0 and + 0.8 s the fan's warning, at + 2.0 the fan, at + 3.6 the wall's warning, at + 5.2 the wall, but only before 23 s. So there are fans at 2.0, 8.4, 14.8 and 21.2, walls at 5.2, 11.6 and 18.0, and a last warning at 22.8 that no wall follows. After that only the leaves and the ring are left.

| # | Shooter, shot | Count x gap | When | Angle | Place | Engine (on the caster unless it says boss) |
| - | ------------- | ----------- | ---- | ----- | ----- | ------ |
| P1 | Miko:18, harmless | 4 x 90 | + 0, + 0.8 | F | Miko | `FRONT(0, 0)`, marks [[0.0166667], [0.8]], `miko-warning` |
| P2 | Miko:10 | 4 x 90 | + 2.0 | F | Miko | `FRONT(0, 0)`, `miko-fan-10` |
| P3 | Miko:9 | 4 x 90, twice | + 2.0 | F - 3, F + 3 | Miko | `FRONT(0, -3)` and `FRONT(0, 3)`, `miko-fan-9` |
| P4 | Miko:8 | 4 x 90, twice | + 2.0 | F - 6, F + 6 | Miko | `FRONT(0, -6)` and `FRONT(0, 6)`, `miko-fan-8` |
| P5 | Miko:7 | 4 x 90, twice | + 2.0 | F - 9, F + 9 | Miko | `FRONT(0, -9)` and `FRONT(0, 9)`, `miko-fan-6-5` |
| P6 | Miko:18, harmless | 4 x 90 | + 3.6 | W | Miko | wall caster, `FRONT(0, 0)`; the one at 22.8 is a boss attack, `one-of` of three turned rings (as in `RANDOM-RING`, n = 4, p = 0, 30, 60), marks [[22.8]] |
| P7 | Miko:17 | 4 x 90 | + 5.2 | W | centre | wall caster, `FRONT(0, 0)`, `miko-wall-7` |
| P8 | Miko:16, 15, 14, 13, 12, 11 | 8 single of each | + 5.2 | W + 90 k | beside each arm, `d` to its left and right: 0.22, 0.36, 0.58, 0.81, 1.03, 1.17 in this order | wall caster, for each `d` two attacks: `FRONT(d, 90)` off -90 and `FRONT(d, -90)` off 90, `miko-wall-6` ... `miko-wall-1` |
| P9 to P16 | [the eight leaf fires](#the-eight-leaf-fires) | | | | | boss, eight copies |
| P17 | Helper A:24 (variant 4) | 5 x 72 | from 8.9, every 3.2 | first 24 | 2 helpers at radius 2, 180 i + 43.1 t | boss, two attacks `RING(5, 0, 24, 0)`, `FROM-LIST` of 12 places, `CAD(3.2, 8.9)`, `miko-ring-spike-70` |
| P18 | Helper B:7 (variant 4) | 5 x 72 | from 10.5, every 3.2 | first 24 | 2 helpers at radius 7.5, 180 i - 26.8 t | boss, the same with `CAD(3.2, 10.5)`, `miko-ring-spike-80` |

`FRONT(r, x)` is `{kind: "ring", arms: 4, emitterRadiusTiles: r, initialPhaseDegrees: 0, clockwiseDegreesPerSecond: 0, aim: "front", offsetDegrees: x}` with `FROM(0, 0)`. Eighteen fires, 35 attacks. What the shots do: a fan petal flies straight for 1 s and then circles the centre, 10, 9, 8 or 6.5 tiles out, 25 degrees/s counter-clockwise; a wall petal does the same 1 to 7 tiles from its own starting point, 35 degrees/s clockwise, so a wall becomes four arms that sweep 217 degrees.

**Data only, with the random angles kept** (measured). All fires of one half-cycle must share one random angle, and attacks cannot share a draw. A random **birthplace** can:

- `miko-burst-spawner`, hidden, spawned by the phase (`arena-ring` 0.001, `despawnOnExit`), `despawnAfterSeconds: 22.7`, two `spawnWaves` with `everySeconds: 6.4`, `patternSelection: "random"`, `maxConcurrent: 1` and three patterns of one point each, 0.5 tiles from the centre at bearing 0, 30 or 60: `miko-fan-caster` from 0.0166667 and `miko-wall-caster` from 3.6.
- A caster is hidden, has a body of 0.1 tiles and walks to the centre at 0.1 tiles/s. Its heading is therefore its bearing + 180, and four arms 90 apart look the same turned by 180. Times on a caster count from its birth, so the wall's are 0.0166667 for P6 and 1.6 for P7 and P8. `despawnAfterSeconds`: 2.2 for the fan, 1.8 for the wall.
- The phase lasts at least 23.2 s (46.4 at double speed), so no caster outlives it. `maxConcurrentMinions: 3`.

**Check values**

- P1: 0, 0.8, 6.4 -> F, F + 90, F + 180, F + 270, F in {0, 30, 60} and the same for both warnings and the fan of one cycle.
- P2 to P5: 2.0, 8.4, 14.8: 28 shots from (0, 0) -> F + 90 k + {0, -3, 3, -6, 6, -9, 9}.
- P6: 3.6, 10.0, 16.4, 22.8 -> W + 90 k. P7: 5.2, 11.6, 18.0.
- P8, first wall, W = 0, arm heading 0: from (0, 0.22) and (0, -0.22) shot 16; 0.36: 15; 0.58: 14; 0.81: 13; 1.03: 12; 1.17: 11. The other arms are the same turned by 90. No wall at 24.4.
- P17: 8.9: (1.833, 0.800), (-1.833, -0.800); 12.1: (-1.897, 0.634) and the opposite; 15.3: (0.983, -1.742) and the opposite -> 24, 96, 168, 240, 312.
- P18: 10.5: (1.482, 7.352) and the opposite; 13.7: (7.442, -0.935) and the opposite; 16.9: (-0.382, -7.490) and the opposite -> the same headings.

**Still different:** a cycle's first warning comes two steps late (one for the birth, one for the first heading); in the first 0.1 s the source's warning leaves from where she is, up to 0.78 tiles from the centre, ours from the centre. Nothing else that a player could see.

## 7. Youthful Spring (damage, 46.4 s)

**Boss.** She follows, at 8 tiles/s, a point on a circle of 4.9 tiles at `b = -83 + 31.6 t`, clockwise, and catches it at 0.65 s. After Floral Burst she stands at the centre: `movement {kind: "orbit", radiusTiles: 4.9, degreesPerSecond: 31.6, direction: "cw", approachSpeedTilesPerSecond: 8, initialPhaseDegrees: -63.513}`. **Lantern, helpers:** none. **Ring variant:** the script gives this phase none. A second marker circles at radius 5 at `m = 135.6 - 8.6 t`; it never shoots, and its bearing turns Y3 and Y4.

| # | Shooter, shot | Count x gap | Every | First | Angle | Place | Stops | Engine |
| - | ------------- | ----------- | ----: | ----: | ----- | ----- | ----- | ------ |
| Y1 | Miko:27 | 6 x 18 | 0.8 | 3.0 | first b + 160 (middle b + 205) | Miko | end | `RING(1, 0, 122, 31.6)`, `ARM(6, 18)`, `CAD(0.8, 3.0)`, `miko-spike` |
| Y2 | Miko:22 | 1 | 0.6 | 3.6 | b, outward | Miko | after 22.4 (last at 22.2) | `RING(1, 0, -83, 31.6)`, `MARKS([[3.6]], 0.6, 22.4)`, `miko-mine-sick` |
| Y3 | Helper 1:36 | full circles of 4, 6, 8, 6, repeating | 1.2 | 0 | first m - 180 (n - 1) / n | centre | end | `FROM(0, 0)`, spin -8.6, period 4.8: `RING(4, 0, 180.6, -8.6)` marks [[0]]; `RING(6, 0, 165.6, -8.6)` marks [[1.2], [3.6]]; `RING(8, 0, 158.1, -8.6)` marks [[2.4]]; `miko-blossom-counter-clockwise` |
| Y4 | Helper 1:14 | full circles of 5, 7, 7, 5, repeating | 1.2 | 0.6 | the same formula | centre | end | `RING(5, 0, 135.6, -8.6)` marks [[0.6], [4.2]]; `RING(7, 0, 135.6, -8.6)` marks [[1.8], [3.0]]; `miko-blossom-clockwise` |
| Y5 | the drawn corner's warning | 1 | 2.4 | 6.8 | toward the centre | the corner | end | [the corner attack](#the-corner-attack), f = 6.8 |
| Y6 | the drawn corner's triple | 3 x 30 | 4 triples 0.2 apart, every 2.4 | 8.0 | middle toward the centre +-45 | the corner | end | four attacks, each warning's time + 1.2, 1.4, 1.6, 1.8 |
| Y7 to Y14 | [the eight leaf fires](#the-eight-leaf-fires) | | | | | | | eight copies |

Fourteen fires, 23 attacks. The circles alternate every 0.6 s between petals that bend right and left; a ring's turn is counted from the start of the phase, so five attacks give the source's angles exactly.

**Check values**

- Y1: 3.0: (4.796, 1.002) -> 171.8, 189.8, 207.8, 225.8, 243.8, 261.8. 3.8: (3.909, 2.954) -> 197.08 ... 287.08. 4.6: (2.273, 4.341) -> 222.36 ... 312.36.
- Y2: 3.6: (4.211, 2.506) -> 30.76. 4.2: (3.168, 3.738) -> 49.72. 4.8: (1.782, 4.565) -> 68.68. Thirty-two shots, none after 22.2.
- Y3, Y4: 0: four from 0.6, gap 90. 0.6: five from 346.44, gap 72. 1.2: six from 335.28, gap 60. 1.8: seven from 325.83, gap 51.43. 2.4: eight from 317.46, gap 45. 3.0: seven from 315.51. 3.6: six from 314.64. 4.2: five from 315.48. 4.8: four, 41.28 degrees before those of 0.
- Y5 with our order: 6.8 from (-8, 10) -> 308.66; 9.2 from (8, -10) -> 128.66; 11.6 from (8, 10) -> 231.34.
- Y6: 8.0, 8.2, 8.4, 8.6 from (-8, 10); 10.4 from (8, -10).

**Still different:** the corner order is the same in every attempt and the warning flies at an even speed (gaps G1, G6); she is up to 0.60 tiles off for the first 0.65 s, before she shoots; the triple takes one of 19 angles; the path of Y3 and Y4 is within 0.027 tiles.

## Shots

Fifty-four shots are fired (object + id), fifty-two of them new to our data; after removing doubles they are **42 new entries**, plus a mirrored copy of each waving leaf (2) and one harmless end stage. Every entry below was converted, accepted by our validator and flown in our simulation to its end. All pass through and hit once (`MultiHit`), all are `lifetime-only`. AP is armor-piercing. Bleeding uses our 20 HP per second. `acc a, d -> s` means: from age `d` the speed changes by `a` tiles/s each second until it is `s`.

| Id | Source | Damage, conditions | Speed, motion | Life, range | Engine motion |
| -- | ------ | ------------------ | ------------- | ----------- | ------------- |
| `miko-fan-6-5`, `-8`, `-9`, `-10` | Miko:7, 8, 9, 10 | 60, Bleeding 2, AP | 6.5, 8, 9, 10; from 1 s circles its start at -25 deg/s | 7.2 s | `path`, 2 legs |
| `miko-wall-1` ... `-7` | Miko:11 ... 17 | 80, Bleeding 3, AP | 1 ... 7; from 1 s circles its start at +35 deg/s | 7.2 s | `path`, 2 legs |
| `miko-warning` | Miko:18 | 0, harmless | 6, straight | 2 s, 12 | `staged`, firstStageSeconds 2 (ends outside the walls) |
| `miko-star-warning` | Miko:19 | 0, harmless | 0 | 0.6 s | `staged`, firstStageSeconds 0.6, next `miko-star`. The converter refuses speed 0 |
| `miko-star` | Miko:20 | 80, Cursed 3, Sick 3, **not AP** | 2, acc 20, 0.3 -> 6 | 4 s, 22.4 | `accelerating` |
| `miko-scythe-slow` | Miko:21 | 60, AP | 0.3 | 5 s, 1.5 | `linear` |
| `miko-mine-sick` | Miko:22 | 90, Sick 3, AP | 0, acc 8, **8.0** -> 6 | 12 s, 21.75 | `accelerating` |
| `miko-star-clockwise`, `-counter-clockwise` | Miko:23, 24 | 100, Cursed 3 (In Combat dropped), **not AP** | 3.5, swings +65, -65 over its life | 5 s, 17.5 | `path`, 6 legs, fit 0.048 |
| `miko-scythe-3` | Miko:25 | 30, Cursed 5, Bleeding 2, AP | 3 | 5 s, 15 | `linear` |
| `miko-mine-curse` | Miko:26 | 60, Cursed 5, AP | 0, acc 8, **8.0** -> 6 | 14 s, 33.75 | `accelerating` |
| `miko-spike` | Miko:27 | 50, Cursed 5, AP | 5 | 3.5 s, 17.5 | `linear` |
| `miko-blossom-clockwise`, `-counter-clockwise` | Helper 1:14, 1:36 | 50, Bleeding 2.5, AP | 1.5, acc 1, 0 -> 3.5, swings +30, -30 | 5 s, 15.5 | `path`, 4 legs, fit 0.027 |
| `miko-still-petal` | Helper 1:15 | 70, Bleeding 3, AP | 0 | 1.2 s | `path`, speed 0, legs `[{seconds: 1.2, endSpeedTilesPerSecond: 0.001}]`: `path` needs one moving leg. The converter refuses it |
| `miko-scythe-stop` | Helper 1:16 | 100, Sick 2, AP | 4, acc -4, 0 -> 0 | 4 s, 2 | `path`, speed 4, legs `[{seconds: 1, endSpeedTilesPerSecond: 0}, {seconds: 3}]`. **The converter's entry is wrong**: gone after 0.98 s |
| `miko-scythe-wait` | Helper 1:17 | 120, Sick 3, Bleeding 3, AP | 0, acc 8, 1.8 -> 3 | 3.5 s, 4.5375 | `accelerating` |
| `miko-burst-petal` | Helper 1:18 = Helper 2:17 | 50, AP | 2.5 | 1 s, 2.5 | `linear` |
| `miko-edge-scythe`; `-30` | Helper 1:23 = 2:22; Helper 3:9 | 45; 30, Bleeding 0.5, AP | 3, acc -8, 5.5 -> 1 | 10 s, 21.25 | `accelerating` |
| `miko-edge-petal`; `-0` | Helper 1:24 = 2:23; Helper 3:10 | 30, Bleeding 1.5, AP; **0, Bleeding 2, not AP** (a real hit) | 4, acc -8, 3.8 -> 1 | 9 s, 20.9625 | `accelerating` |
| `miko-edge-star`; `-20` | Helper 1:25 = 2:24; Helper 3:11 | 50, AP, no condition; 20, Bleeding 1, AP | 2.5, acc -8, 4.7 -> 1 | 14 s, 21.1906 | `accelerating` |
| `miko-edge-leaf`; `-10` (each also `-mirrored`) | Helper 1:26 = 2:25; Helper 3:12 | 40, Bleeding 1; 10, Bleeding 1.5; AP | 3.5, acc -8, 4.5 -> 1, waves 0.8 tiles to each side twice in its life | 9 s, 20.64 forward | `path`, see below |
| `miko-leaf` | Helper 2:16 = Helper 3:5 | 120, Sick 2, Bleeding 2, AP | 5 | 1.2 s, 6 | **exists** |
| `miko-corner-leaf-3`; `-1` | Helper A:21; B:5 = C:1 = D:1 | 60, Sick 3; Sick 1; AP | 3.5, acc 8, 2.4 -> 5 | 5.55 s, 24.0094 | `accelerating` |
| `miko-corner-warning` | Helper A:41 = B:14 = C:4 = D:4 | 0, harmless | 4, acc -4, 0.18 -> 0 | 1 s, 2.6552 | `staged`, speed 2.6552, firstStageSeconds 1, next the end stage (gap G6) |
| `miko-ring-petal` | Helper A:22 | 60, Slowed 2, AP | 2.5, acc -0.7, 0 -> 1.5 | 7.525 s, 12.0018 | `accelerating` |
| `miko-ring-star` | Helper A:38 | 30, Bleeding 2, Cursed 2, AP | 3.5, acc -0.5, 1 -> 0 | 8 s, 15.75 | `path`, speed 3.5, legs `[{seconds: 1}, {seconds: 7, endSpeedTilesPerSecond: 0}]`; the converter's `accelerating` ends 0.05 s early |
| `miko-ring-spike-70`, `-80` | Helper A:24, B:7 | 70, 80, Bleeding 3, AP | 1, acc 8, 2 -> 8 | 5.5 s, 26.9375; 4 s, 14.9375 | `accelerating` |
| not fired (variant 3) | Helper A:25, B:6 | 70, Cursed 5; 60, Bleeding 5; AP | 5, acc 8, 2 -> 7.5; 8; turns sharply at 1.9 s | 5.5 s; 4 s | `path`, 5 and 10 legs, fit 0.003 and 0.027 |

Two shots still worth a warning: Miko:22 and 26 lie on the floor for **8 seconds** before they fly, so a trail of them stays behind her, also into the next phase. In the source shots in flight also survive a phase's end.

### Waving Shots

`wavy` has no speed change, and the converter refuses the mix. A `path` follows the true curve within 0.0494 tiles: launch speed 3.6739, launch heading **17.7 degrees clockwise** of the volley's angle (add 17.7 to the attack's heading), 30 legs of `[seconds in steps of 1/60, turnRateDegreesPerSecond, endSpeedTilesPerSecond]`:

`[22, -5.8699, 3.6329] [23, -16.9084, 3.5443] [23, -24.2066, 3.5] [22, -24.1463, 3.5443] [22, -17.1379, 3.6295] [23, -6.1303, 3.6739] [23, 6.1303, 3.6295] [22, 17.1379, 3.5443] [22, 24.1463, 3.5] [23, 24.2066, 3.5443] [23, 16.9084, 3.6329] [22, 5.8699, 3.6739] [10, 53.6413, 2.424] [9, 124.2262, 1.421] [16, -29.2606, 1.26] [15, -54.4231, 1.0935] [16, -81.1252, 1.0008] [16, -84.4758, 1.0662] [15, -60.0156, 1.2253] [16, -33.5285, 1.3958] [16, -13.6715, 1.4912] [16, 1.8769, 1.4769] [15, 17.4481, 1.3678] [16, 38.0996, 1.1905] [16, 66.5279, 1.0359] [15, 87.1259, 1.0068] [16, 76.8501, 1.1239] [16, 48.131, 1.3052] [15, 24.5935, 1.4431] [16, 7.6023, 1.4992]`

The mirrored copy has every turn rate negated and the heading 17.7 **counter**-clockwise. The source gives every second shot the mirrored wave.

### Drawings

Sheets: `moonlightVillageObjects8x8Embed_.png` and `moonlightVillageObjects16x16Embed_.png`. Opaque sizes are read from the PNG. None is named Invisible or has Size 0. `rotationOffsetDegrees` is 45 for `AngleCorrection` 1 and 90 for 2; the spin is `57295.78 / Rotation` degrees a second, clockwise, on the appearance (the drawing's, whatever the motion). Ratio is the drawn width to our player's 0.556 tiles.

Note: the `pixelsPerTile` and width figures in this table were worked out with 1057 and 2079; the data now uses 1000 and 2000 (see [the plan](../moonlight-village-plan.md#sprite-sizes)).

| Drawing | Sheet, cell | Opaque | Turn | Shots at Size -> `pixelsPerTile`, width in tiles, ratio | Wiki image |
| ------- | ----------- | ------ | ---- | ------------------------------------------------------- | ---------- |
| MV Small Petal | 8x8, 0xF0 | 7 x 7 | 45, and spins 80 degrees a second (Rotation 720) | 100 (fans) -> 10.57, 0.662, 1.19. 90 (walls, edge petals) -> 11.74, 0.596, 1.07. 75 (still petal) -> 14.09, 0.497, 0.89 | B fills in |
| MV Petal Scythe | 8x8, 0xEC | 7 x 8 | spins 239 degrees a second (Rotation 240) | 80 (`-slow`, `-stop`) -> 13.21, 0.530, 0.95. 85 (`-3`) -> 12.44, 0.563, 1.01. 90 (`-wait`) -> 11.74, 0.596, 1.07. 100 (edge) -> 10.57, 0.662, 1.19 | B fills in |
| MV Flower Star | 8x8, 0xED | 8 x 8 | spins 159 degrees a second (Rotation 360) | 110 (ring star) -> 9.61, 0.833, 1.50. 120 (edge) -> 8.81, 0.908, 1.63 | B fills in |
| MV Flower Star Variant | 8x8, 0xF9 | 8 x 8 | spins 159 degrees a second (Rotation 360) | 90 (the two turning stars) -> 11.74, 0.681, 1.23. 100 (`miko-star`) -> 10.57, 0.757, 1.36 | B fills in |
| MV Petal Bolt | 8x8, 0xEE | 6 x 6 | 45 | 110 (`-curse`) -> 9.61, 0.624, 1.12. 120 (`-sick`) -> 8.81, 0.681, 1.23 | B fills in |
| MV Petal Spike | 8x8, 0xEF | 8 x 8 | 45 | 100 (`miko-spike`) -> 10.57, 0.757, 1.36. 120 (ring spikes) -> 8.81, 0.908, 1.63 | B fills in |
| MV Large Cherry Petal | 16x16, 0x80 | 11 x 11 | 45 | 100 (ring petal) -> 20.79, 0.529, 0.95. 110 (burst petal) -> 18.90, 0.582, 1.05. 130 (blossoms) -> 15.99, 0.688, 1.24 | `VN35q0D.png`, template `miko-petal` exists |
| MV Autumn Leaves | 8x8, one of 0xF2 to 0xF7 at random | 8 x 8 (0xF7: 8 x 7) | 45, and spins 53 degrees a second (Rotation 1080) | 100 (corner) -> 10.57, 0.757, 1.36. 110 (edge) -> 9.61, 0.833, 1.50 | B fills in |
| MV Leaf Scythe | 8x8, 0xF8 | 8 x 8 | spins 239 degrees a second (Rotation 240) | 90 -> 11.74, 0.681, 1.23 | `7VWsCHB.png`, exists |
| MV Warning Projectile | 16x16, 0x72, 0x73, 0x74, 0.25 s each | 14 x 14 | 90 | 100 (star) -> 20.79, 0.673, 1.21. 150 (line) -> 13.86, 1.010, 1.82. 180 (corner) -> 11.55, 1.212, 2.18 | B fills in |
| MV Autumn Leaves Alternate (not fired) | as Autumn Leaves | 8 x 8 | 45, no spin | 110, 130 -> 9.61, 8.13 | - |

The warning's three cells have one shape and differ only in colour, so one white drawing with `tintCycle {secondsPerColor: 0.25, colors: ["#FFAF00", "#FBE256", "#FFECAE"]}` reproduces the animation.

## Gaps

"Listed" says whether the plan's "Suspected Gaps" table has it.

| # | Gap | Fires | Nearest data-only way, and what a player would notice | Smallest engine change | Listed |
| - | --- | ----- | ----------------------------------------------------- | ---------------------- | ------ |
| G1 | A random corner shared by a warning and its later triples | B4, B5, Y5, Y6 | A fixed order of 12 beats (see [The Corner Attack](#the-corner-attack)). Places, times and angles are exact. **Lost: after a few attempts the order can be learned.** Alternative: random hidden casters from `spawnWaves`; random, but the fan then opens 1.3 tiles nearer and a triple can outlive the phase | An optional `drawGroup: "name"` on `volleyOrigins.randomSets`: attacks of one enemy with the same name reuse the set drawn by the group's first volley of the beat | yes |
| G2 | An angle drawn once for the whole phase | V7 to V26 | A fixed angle for each shooter. Lost: the same twenty lanes in every attempt | `one-of` with `drawOnce: "phase"` | no |
| G3 | A wave on a shot that also changes speed, mirrored on every second shot | V7, V11, V20, V26 | The `path` above, exact to 0.05 tiles. Both leaves of a pair wave the same way. Give V7 one side and V11 the other. An exact mirror needs two attacks on the same written-out `marks`, which fixes the random waits | Let `wavy` take the acceleration fields and flip by shot parity. Not worth it | no |
| G4 | `wander` has no inner radius | boss of Falling Petals | `wander` with radius 3.6. Lost: some of her points lie within 1.8 tiles of the centre, so she sometimes takes very short legs | `minimumRadiusTiles` on `wander` | no |
| G5 | Random waits between volleys | V7 to V26 | `cooldownChoicesSeconds` with nine values. **Nothing noticeable: closed by data** | none | yes |
| G6 | A harmless moving shot | P1, P6, B4, Y5 (F2 is exact) | A 0-damage bullet still counts as a hit. `staged` is harmless while it flies: exact for the line warning, which ends outside the walls. The corner warning flies at an even 2.66 tiles/s instead of slowing from 4, and its end stage (0 damage, body 0.01 tiles, one step long) could count one hit in a rare case | `harmless: true` on a bullet, which skips its collision test | no |
| G7 | Random drawings; see-through pixels | Autumn Leaves | The extract draws one of six pictures (0xF2 to 0xF7) at random per shot; we draw 0xF2 for all. Only the looks change; the hit area is nearly round | Pictures chosen at random per shot (E16) | no |
| G8 | The lantern clock: 1.67 times as fast within 1.75 tiles and 1.11 within 3.5, at once, with healing and the cure of Bleeding out to 3.5 | phases 1, 3, 5 | As phase 1: 2 times within 1.75 after 1 s. Staying close takes about 31 s instead of 36, staying at 3 tiles 60 instead of 54 | `clockMultiplier` as a fraction (30000 / 18000) and a second, outer radius with its own multiplier and the cure | no |
| G9 | The hit area is a square that does not turn | every shot | A body of **0.50** instead of 0.45: reach 0.528 sideways, 0.484 up and down, 94% of the source's area instead of 85%. Needs a decision, because the plan fixes 0.45 | A shot's hit test as a point against a square of +-0.5 (closed by E18 (`hitSquareHalfTiles`)) | no |
| G10 | 5.4 s of rest after a lantern phase, 5.2 s after a damage phase, 7.3 s after Youthful Spring before the finale | every change of phase | A phase without attacks and with `exitAfterSeconds` between two phases. Costs six extra entries in the phase list | `restSeconds` on a phase | no |

Closed without a gap, although the plan suspected them: Miko's long lists (F1, as four attacks), the petal columns (F4, F5: 50 timed places, exact), helpers on a turning circle that fire full circles (B1, B2, P17, P18: lists of places, exact), the shared random angles of Floral Burst (hidden casters, exact).

**The converter** needs three fixes before B uses it: write `path` for a shot that stops, accept speed 0, and fit a wave with a speed change. **The arena** should be 9.5 tiles to each side, not 9 (`halfHeightTiles` of `moonlight-courtyard`); the four missing corner tiles need a shape the arena does not have.

## Beauty Is Solitary, Checked Again

The script's fifteen fires, derived again, against `miko-dancer.json`, `miko-lantern.json`, `projectiles.json` and a measured 60 s run with an idle player.

| Fire | Script | Data | Measured |
| ---- | ------ | ---- | -------- |
| Miko:28 | 5 x 72, every 0.6 from 0, first 306, turn -33 | same | 101 volleys, time off by at most one step, angle by 0 |
| Miko:29 | 5 x 72, every 0.6 from 0, first 342, turn +39 | same | 101 volleys, the same |
| Helper A:34, 33, 36, 32, 35 | 4 helpers at radius 12, 90 i - 20.3 t, inward; every 2.8, 2.8, 2.8, 4.2, 2.8 from 8.0, 8.0, 9.5, 9.5, 10.9 | same | 19, 19, 19, 13, 18 volleys; time, place and angle exact |
| L1 to L8 | [the eight leaf fires](#the-eight-leaf-fires) | same times and places | 76 volleys from each of L1 to L4, 60 from each of L5 to L8; only five bearings each |

Shot values: damage, conditions, armor-piercing, speeds, accelerations, lives and ranges of all eight shots equal the XML. Sizes: 14.85, 10.57, 11.75, 13.22 and 11.75 `pixelsPerTile` agree with the rule for Size 140, 100, 90, 80 and 90. Turn and spin of the three drawings agree. **No angle, cadence, count or damage is wrong.** The differences are these, the largest first:

| # | Difference | Change |
| - | ---------- | ------ |
| 1 | **The arena is one tile too short.** Free floor is 9.5 tiles north and south, ours 9. In the source a player at the wall stands 0.5 tiles from the line of the leaf emitters at y = +-10; ours can only come within 1 | `halfHeightTiles: 9.5`. Check the arena's drawing and the other encounters that use it |
| 2 | The clock beside the lantern: 2 times after 1 s of charging, held for 0.5 s after leaving, against 1.67 times at once and 1.11 out to 3.5 tiles. 31 s against 36 s | gap G8. The data can drop the charging (`chargeSeconds` and `maxChargeSeconds` 0.0166667), but that makes the phase shorter still |
| 3 | The hit area covers 85% of the source's: up and down 0.459 instead of 0.5, on the diagonal 0.547 instead of 0.707 | body 0.50 (94%) on the eight shots; exact only with gap G9 |
| 4 | The lantern is up to **0.98 tiles** off in the first 1.95 s (0.68 at 0.5 s, 0.98 at 1.0, 0.51 at 1.6). The claim of 1.6 s in our comment and record is wrong | data only: five sub-phases of `move-to-point` at 3 tiles/s to (1.010, -0.646), (2.123, -1.088), (3.311, -1.203), (4.402, -0.757) for 0.4 s each and (4.796, 0.184) for 0.35 s, then the `orbit` for 600 s. At most 0.12 tiles off, equal from 1.95 s |
| 5 | A leaf fan has 5 bearings, 8.75 apart; the source any within +-17.5 | data only: 15 entries 2.5 apart in each `one-of` (middle - 17.5 ... + 17.5) |
| 6 | Bleeding is cured, every step, within 1.75 tiles while the zone is lit; the source cures once a second within 3.5 tiles, and gives Healing there, which Sick blocks | gap G8 |
| 7 | No 5.4 s of rest before the next phase, and no Healing and Energized for 3 s after a lantern phase | gap G10; the two effects need the game to have them |
| 8 | The petals' paths are up to 0.044 and 0.039 tiles off | data only: convert again with a smaller tolerance, which adds legs. Not visible |
| 9 | The floor outside is fog that hurts (25 damage, Sick, Silenced) and can be walked on; ours is a wall, and our four corners are open floor | a new kind of arena edge |
| 10 | First volleys at 0.017 s instead of 0 | none needed |

**The seven rows of "Differences From The Source", again**

| Row there | Is it still needed? |
| --------- | ------------------- |
| The clock runs 2 times as fast | Yes, while `clockMultiplier` must be a whole number of at least 2 (checked in the validator). A fraction is a small engine change |
| Bleeding cured within 1.75 tiles | Yes: the zone has one radius |
| Five leaf bearings | **No.** The `one-of` takes any number of entries |
| The petal's curve is a chain of legs | Yes, but the error can be as small as we like |
| The lantern walks straight to its ring | **No.** Sub-phases follow the chase |
| Bodies of 0.45 | Partly: 0.50 is closer. The reason given ("the same distance from the side") is right only for hits from the left and right |
| No health, voice, flames or loot | Scope, not engine |

Not checked: how the client draws a shot (that code is not in the extract), and the original fight itself. The extract is a recreation, so agreement with it is not proof of agreement with the game.
