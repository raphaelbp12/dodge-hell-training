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

With phase 1 (60 s) the clock total is **365.6 s**; with the plan's 43.5 s it would be 354 s.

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

1. The source waits 5.4 s after a lantern phase and 5.2 s after a damage phase with no attacks; we wait 0 (gap G10).
2. Any volley due at 0 s fires one step (0.017 s) later.
3. Hit area: see the table above (gap G9).
4. The clock's speed inside the lantern's zones (gap G8). In a damage phase her health also follows the player's damage, which we replace by the factor 2.
5. Warning triangles are 30% see-through in the source and solid here; drawings that spin do so only on a `linear` shot (gap G7).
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

**Still different:** for the first 0.83 s she is up to 0.82 tiles off, which moves one pair of N1 by 0.76; the random circles take one of 12 starts 3 degrees apart; Miko:23 and 24 also give In Combat, which does not exist here, and their path is within 0.048 tiles; the spin of five drawings. The variant is fixed where the source draws one of four.
