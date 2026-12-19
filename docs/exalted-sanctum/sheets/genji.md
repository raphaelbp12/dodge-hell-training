# Sage Genji: Phase Sheet

Unit A2 of [the plan](../moonlight-village-plan.md). Every number was derived from the extract's script, its object XML, its path formula and its sprite sheets; values only, no script text. Where a document and the script differ, the script wins and the sheet says so.

The engine fields below were not only read in the code. All eight phases were written as trial data with these fields, accepted by our validators and run for a whole fight (425.6 s). Every shot the script fixes was compared with the script's formula: **no shot missing and none extra; times within one step (0.017 s), places within 0.04 tiles and headings within 0.34 degrees**, except where a phase's "Remaining differences" says otherwise. The trial was throwaway and is not in the repository.

## How To Read This Sheet

- **Time** is seconds from the phase's start. **Angles**: 0 east, 90 south, positive clockwise. **Places** are offsets from the fight centre, which is our arena centre: x east, y south.
- **Shooter**: `G` is Genji, `H1` to `H4` and `HA` to `HD` are the script's hidden pattern helpers, each with its own shot table. `H2:18` is shot 18 of helper 2 and becomes `genji-h2-18`.
- **Count x gap**: the first shot has the angle given, the next ones add the gap. Never centred.
- A **gap** is written `Gn` and explained once under [Gaps](#gaps).

Shorthand for engine fields:

| Shorthand | Expands to |
| --------- | ---------- |
| `ONE(h)` | `pattern {kind: "spread", shots: 1, arcDegrees: 0, aim: "fixed", fixedBearingDegrees: h, emitterRadiusTiles: 0}` |
| `RING(n, r, ph, spin, off)` | `pattern {kind: "ring", arms: n, emitterRadiusTiles: r, initialPhaseDegrees: ph, clockwiseDegreesPerSecond: spin, shotHeadingOffsetDegrees: off}` |
| `FAN(n, arc)` | `armPattern {kind: "spread", shots: n, arcDegrees: arc}` on a `RING`. **Only with `r` = 0**: with a radius, the arm pattern also moves the place each shot leaves from |
| `RANDOM(n, lo, span, k)` | `pattern {kind: "one-of", patterns: [k spreads]}`, entry i: `shots: n, arcDegrees: 360 (n - 1) / n, aim: "fixed", fixedBearingDegrees: lo + span i / k + 180 (n - 1) / n, emitterRadiusTiles: 0`. It must be spreads, not rings: **G2** |
| `AT(points)` | `volleyOrigins {positionsTiles: points, jitterTiles: 0, jitterSteps: 1}`: one point per volley, in order |
| `ALL(points)` | the same with `randomSets: [{weight: 1, indices: all}]`: every point fires in every volley |
| `SETS(points, sets)` | the same with one entry of `randomSets` for each set |
| `MARKS([..], p, stop)` | `marks {bursts: [[..]], periodSeconds: p, stopAfterSeconds: stop}`. A list that must run once has `periodSeconds: 120`: without a period our engine repeats the marks |

## Rules Confirmed, And Rules That Are Wrong

| Rule | Result |
| ---- | ------ |
| A damage phase lasts 43.5 s alone (plan, porting guide, source record) | **wrong: 46.4 s.** The bar gains 1/225 of his health every 0.2 s and a step costs 1/30, which is 7.5 gains; it can only step on the 8th, and the rest is thrown away. The first step is free, so 29 x 1.6 = 46.4 s |
| A lantern phase lasts 60 s alone, 54 s near, 36 s close | confirmed (30 steps of 2.0, 1.8 or 1.2 s) |
| The finale's length | **60 s**, from the same lantern code; the plan's assumption was right. Genji's clock is 4 x 60 + 4 x 46.4 = **425.6 s**, not 414 |
| A `ring` inside a `one-of` gives a random circle (porting guide) | **wrong.** Our engine ignores `initialPhaseDegrees` of a ring inside a `one-of`: every volley starts at 0. Use spreads (G2) |
| A phase follows the one before at once | **wrong.** The script rests 5.4 s after a lantern phase and 5.2 s after a damage phase (G11) |
| Waves (`Amplitude`) are `wavy` | **imprecise.** Each shooter's shots bend first to one side, then to the other, in turn. Ours always bend to the clockwise side (G4) |
| The converter refuses H1:20, H1:21, H2:19, H2:20 | **a fault of the converter**, not a gap: it samples the curve across the bend at 0.333 s. Two legs fit within 0.004 tiles (see [Shots](#shots)) |
| 0 is east, positive is clockwise, `Volley` is not centred | confirmed |
| `TurnRate` swings the bearing seen from the launch point | confirmed in the path formula. With `CircleTurnDelay` as well (H2:6) the swing goes on while it circles, and `CircleTurnAngle` is ignored |
| A shot is a point and the player a square reaching 0.5 tiles | confirmed, and no shot of Genji changes it (`CollisionMult` is absent). Our 0.45-tile body agrees **only from the side** (G12) |
| `AngleCorrection` 1 is 45 degrees | confirmed against the drawings: it counts eighths of a turn, so 2 is `rotationOffsetDegrees: 90` and 7 is -45 |
| `Rotation` is degrees per second | **not settled.** The extract has no drawing code. The old Flash client, as we remember it, divides the age in milliseconds by `Rotation` and takes radians: 150 is then 382 degrees per second, 180 is 318, 240 is 239 and 360 is 159. Miko's leaf (240) cannot tell the two readings apart |
| 1057 / Size and 2079 / Size | not checkable in the extract; they rest on one screenshot |
| The extract's document: rain from 17 helpers; H3:14 "every 0.8 from 0.6"; H4:5 "every 0.8 from 1.0" | **wrong**: 18 helpers; pauses alternate 0.8, 0.6 and 0.8, 1.0, both from 0.6 |

Times in the script fall on server ticks, and the extract does not state the tick. Two habits follow: list-driven fires run one tick early from their second volley on, and everything can be up to one tick late. At a 0.2 s tick that is up to 0.2 s. This sheet gives the ideal times, so **every row may differ from a live fight by up to one tick**.

## Encounter

A new encounter `sage-genji`.

| Item | Value |
| ---- | ----- |
| Object | `MV Sage Genji`, type 0x4fe2, `Size` 140, 2,520,000 HP, no defence, custom hitbox scale 2.0, shadow 100 |
| Sprite | `moonlightVillageObjects16x16`, cell 0x64, opaque 11 x 16 cells. At 1018 / 140 = 7.27 cells per tile he is **1.51 x 2.20 tiles**, 2.7 times our player's width |
| Rest place | (0, -3). He walks at up to 8 tiles/s to his path at the start of every phase |
| Order | the plan's table. Lantern: Unyielding Water, Torrent, Downpour, Tears (finale). Damage: Fountain, Crashing Waves, Tides, Rapids |

**Player conditions.** Every lantern phase renews Silenced and In Combat every 0.5 s for 1 s; the finale adds Sick, Drought and Pet Stasis. Damage phases keep nothing. Ours: `playerConditions: ["silenced"]` in phases 1, 3 and 5, and `["sick", "drought", "petStasis", "silenced"]` in phase 8. All four keys exist; Silenced and Pet Stasis do nothing here. In Combat does not exist (G10).

**Three archetypes**, which the trial used in this form:

| Archetype | What it does |
| --------- | ------------ |
| `genji-sage` | the boss and `primaryArchetype`. Eight phases with `exitAfterClockSeconds` 60 or 46.4. He fires only G:6, G:3 to G:5, G:8, G:9 and G:10 |
| `genji-rig` | `drawAs: "hidden"`, `stationary` at the centre. Spawned once by the boss's phase 1 with `despawnOnExit: false`. Eight phases with the same `exitAfterClockSeconds`, so both change phase in the same step. It fires everything else. It has **no sub-phases**, so its rings never restart |
| `genji-lantern` | hidden, spawned by the **rig's** lantern phases with `despawnOnExit: true` and its own `startPhaseIndex`. The boss must not spawn it: entering any of his sub-phases would remove it |

`maxConcurrentMinions: 2`, `surviveSeconds: 425.6`, `surviveZone` as Miko's. Most shots alive at once in the trial: 418 (phase 1), 384, 342, 239, 286, 306, 302, 393.

**Sub-phases.** Genji's paths in phases 2 and 4 to 8 are chains of `move-to-point` sub-phases (G6). A `durationSeconds` is rounded **up** to whole steps, so 0.8 becomes 49 steps and a chain falls behind by 1 s in a minute. Write `steps / 60 - 0.0005`. The first sub-phase of every chain has `speedTilesPerSecond: 8`, because where he stands when the phase before ends depends on the player. No attack of his belongs in a sub-phase.

**What the porting guide still needs:** the arena exists (`moonlight-courtyard`, 15 x 18 tiles). New are the projectiles and appearances of [Shots](#shots), three enemy files in `data.ts`, the encounter with its difficulties and fingerprints, a look in `looks.ts` (`none` for the two hidden ones), the boss card, and the tests and documents the guide lists.

**Differences in every phase:** G8, G11 and G12. In every lantern phase also G9.

## Phase 1: Unyielding Water On Stone (lantern, 60 s)

**MV-5 variant: none needed.** The script draws nothing for the phase as a whole; its three lines have random sides, fixed here as "east, north, south" (rows 6 and 7).

**Boss**: straight north from the centre to radius 4.5 in 3.2 s, then clockwise at 19.1 degrees/s. Engine, exact: `orbit {radiusTiles: 4.5, degreesPerSecond: 19.1, direction: "cw", approachSpeedTilesPerSecond: 1.40625, initialPhaseDegrees: -90}`. It needs him to start exactly at the centre, so spawn him there.

**Lantern**: chases a point on radius 4.3 at 28.88 + 19.1 T degrees, at 3 tiles/s from the centre, and reaches it at 1.64 s. Engine: `orbit {radiusTiles: 4.3, degreesPerSecond: 19.1, direction: "cw", approachSpeedTilesPerSecond: 3, initialPhaseDegrees: 56.2}`.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| 1 | G | G:6 | 4 x 14.3 in each of 5 arms 72 apart | 0.6 | 1.8 | volley j starts at `A[j mod 68]` | the moving boss | end | boss: 68 attacks, attack j `RING(5, 0, A[j] + 21.45, 0, 0)` with `FAN(4, 42.9)`, `MARKS([1.8 + 0.6 j], 40.8)`. **G1**, exact |
| 2 | H2 x 6 | H2:35, warning | 1 | 6.6 | 0 | 270 | the six spots | end | rig: `ONE(270)`, `ALL(spots)`, `MARKS([0], 6.6)` |
| 3 | same | H2:18 | 2 x 180 | 6.6 | 1.0 | b + 90 | same | end | rig, one attack per spot: `RING(2, 0, b + 90, 0, 0)`, `AT(spot)`, `MARKS([1.0], 6.6)` |
| 4 | same | H2:19 | 2 x 180 | 6.6 | 1.0, 1.4 | b - 140 | same | end | as row 3, `MARKS([1.0, 1.4], 6.6)` |
| 5 | same | H2:20 | 2 x 180 | 6.6 | 1.0, 1.4, 1.8 | b - 100 | same | end | as row 3, `MARKS([1.0, 1.4, 1.8], 6.6)` |
| 6 | HA | HA:27 | 1 from each of 3 places, 3 times 0.4 apart | events | 0.4 | 0 from the west, 180 from the east | (-8, v) or (8, v), v from one random triple per event | end | rig, one attack per side: `ONE(0)` or `ONE(180)`, `SETS(24 points, 8 triples)`, marks with **one inner burst per event**, for example `[[0.4, 0.8, 1.2], [11.8, 12.2, 12.6], ..]`, period 120. A burst draws one triple and keeps it for its three volleys, as the script does |
| 7 | HB | HB:8 | 1 from each of 3 places, 4 times 0.4 apart | events | 4.2 | 90 from the north, 270 from the south | (v, -10) or (v, 10), v as above | end | as row 6 with `ONE(90)` and `ONE(270)` and four offsets per burst |

- **Spots**, with b, the bearing from the centre: (-6, -9) -123.69; (-6, 9) 123.69; (0, -9.75) -90; (0, 9.75) 90; (6, -9) -56.31; (6, 9) 56.31.
- **Events** of rows 6 and 7: 0.4 + 3.8 k. k = 0 west; 1 north (random side); 2 east (random side); 3 west, east and south (random side); from 4 on, both sides: odd k is row 6, even k is row 7. The last is k = 15 at 57.4.
- **Triples of v**, equal chance: (-5, 0, 7), (-5, -1, 3), (-4, 2, 6), (-6, -2, 4), (-1, 3, 6), (-6, 0, 4), (-4, 0, 6), (-3, 1, 5).
- **`A`**, 68 values: 59.2, 14.5, 38.2, 67.2, 23.2, 50.6, 2.1, 27.9, 55.6, 14.6, 21.9, 50.8, 11.8, 50.5, 38.9, 1.6, 42.2, 14.5, 60.8, 33.8, 9.0, 50.6, 36.9, 16.6, 55.1, 14.6, 40.5, 68.1, 23.2, 50.6, 71.7, 25.9, 54.3, 14.6, 18.4, 48.2, 10.4, 50.6, 35.6, 71.9, 41.9, 14.6, 59.9, 35.2, 10.6, 50.6, 45.2, 21.2, 56.6, 14.6, 41.1, 68.0, 22.8, 50.6, 68.9, 23.5, 52.8, 14.6, 14.7, 45.5, 9.1, 50.6, 32.4, 70.4, 42.0, 14.6, 59.7, 37.9.

**Check values**

| Row | First three volleys: time, place, first heading |
| --- | ----------------------------------------------- |
| 1 | 1.8 (0, -2.531) 59.2; 2.4 (0, -3.375) 14.5; 3.0 (0, -4.219) 38.2. Each with 19 more: + 72 a + 14.3 s |
| 2 | 0, 6.6, 13.2 at all six spots, 270 |
| 3 to 5 | at 1.0 from (0, -9.75): H2:18 at 0 and 180, H2:19 at 130 and 310, H2:20 at 170 and 350. Again at 7.6 and 14.2 |
| 6 | 0.4, 0.8, 1.2 from (-8, v), heading 0, the same three v |
| 7 | 4.2, 4.6, 5.0 from (v, -10), heading 90 (then 5.4) |

**Remaining differences**

- The lantern is up to 0.74 tiles off during its first 1.5 s, then exact.
- The sides of k = 1, 2 and 3 are always north, east and south; in the script each is a coin toss.
- The warning: 1 ms late in the script, 0 here.

## Phase 2: Bursting Fountain (damage, 46.4 s)

**MV-5 variant: "straight twirls".** Each twirl's cross is turned by 0 half of the time and by a random -40 to 30 degrees otherwise; here always 0. Everything else keeps its random draw.

**Boss**: wanders on x = 2.8 sin(0.83 T), y = 2.8 sin(1.21 T + 1), radians, chased at 8 tiles/s. Engine: a chain of `move-to-point` sub-phases every 0.8 s through the curve (59 of them, within 0.35 tiles of it; every 0.4 s would be within 0.09). He fires nothing. **G6**

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine (all on the rig) |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| 1 | H2 | H2:6 | 6 x 60 | 4.0 | 0 | random -165 to -105 | (0, 0) | end | `RANDOM(6, -165, 60, 13)`, `AT((0, 0))`, `MARKS([0], 4)` |
| 2 | H2 | H2:7 | 5 x 72 | 3.4 | 0.8 | same range | (0, 0) | end | `RANDOM(5, -165, 60, 13)`, `MARKS([0.8], 3.4)` |
| 3 | H2 | H2:9 | 3 x 120 | 2.2 | 1.6 | same range | (0, 0) | end | `RANDOM(3, -165, 60, 13)`, `MARKS([1.6], 2.2)` |
| 4 | H2 | H2:8 | 4 x 90 | 2.8 | 2.4 | same range | (0, 0) | end | `RANDOM(4, -165, 60, 13)`, `MARKS([2.4], 2.8)` |
| 5 | H1 x 4 | H1:37 | 4 x 90 | 1.81, twice each | 0.6 and 2.0 | turn, 0 | (-8, -10), (-8, 10), (8, -10), (8, 10) | end | two attacks: `RING(4, 0, 0, 0, 0)`, `ALL(corners)`, `MARKS([0.6], 1.81)` and `MARKS([2.0], 1.81)` |
| 6 | H1 x 3 | H1:37 | 4 x 90 | 3.02, twice each | 0.6 and 2.0 | turn, 0 | start at the boss, then 3.5 tiles/s along 60 (k mod 2) + 120 j | end | six attacks (j = 0, 1, 2 for each of the two volleys): `RING(4, 0, 0, 0, 0)`, `AT(16 points)`, `MARKS([0.6], 3.02)` or `([2.0], 3.02)` |
| 7 | HA | HA:0 | 1 from each of 2 places | 0.6, twice each | 6.86 and 7.06 | 90 | (x, -10) and (x - 7, -10), x random 0 to 7, the same x for both volleys | end | `ONE(90)`, `SETS((-7..7, -10), 8 pairs)`, `marks {bursts: [[6.86, 7.06]], periodSeconds: 0.6}` |

**Points of row 6.** The boss's path does not depend on the player, so these are fixed: point k = W(3.02 k) + r (cos a, sin a), with W the path above, a = 60 (k mod 2) + 120 j, r = 2.1 for the first volley and 7.0 for the second, k = 0 to 15. W(3.02 k) starts (0, 2.356), (1.661, -2.795), (-2.674, 2.516), (2.645, -1.590).

**Check values**

| Row | First three volleys |
| --- | ------------------- |
| 1 to 4 | at 0, 4, 8; at 0.8, 4.2, 7.6; at 1.6, 3.8, 6.0; at 2.4, 5.2, 8.0. All from (0, 0) |
| 5 | 0.6, 2.0, 2.41 from the four corners: 0, 90, 180, 270 |
| 6 | 0.6 from (2.1, 2.356), (-1.05, 4.175), (-1.05, 0.537); 2.0 from 7 tiles along the same lines: (7, 2.356), (-3.5, 8.418), (-3.5, -3.706); 3.62 from (2.711, -0.977), (-0.439, -2.795), (2.711, -4.614) |
| 7 | 6.86, 7.06, 7.46: heading 90, two places 7 apart |

**Remaining differences**

- Random circles step by 4.6 degrees, so an angle is up to 2.3 degrees off a true draw. More entries make the step smaller.
- The twirl's turn is always 0 (up to 40 degrees off). A shared random turn for both volleys is **G3**. Closer in data only: split row 5 into one attack for each of eight events of a 14.48 s cycle, every other one with a fixed turn such as -30, -10, 10 and 25.
- The boss is up to 0.35 tiles off his curve, and up to 1 s late at the start if the phase before ended far away. Row 6 does not follow him then: its points stay the script's.
- A new twirl flashes blue for 0.6 s in the script. Ours appears with its first shots. A harmless marker shot at the same points would show it; the six spots of row 6 need it most.

## Phase 3: Torrent Of Memories (lantern, 60 s)

**MV-5 variant: "turning fan".** Genji's own fan has a random angle per volley in the script; here it advances by 45.8 degrees (rows 7 to 9). The star sets alternate in the script too.

**Boss**: at the centre. Engine: `move-to-point {target: "arena-center", speedTilesPerSecond: 8}`.

**Lantern**: the loop (4, 7), (-4, 7), (-4, -7), (4, -7) at 2.6 tiles/s (a lap is 16.923 s), chased at 3 tiles/s from the centre and caught at 4.51 s. Engine: a chain of 20 `move-to-point` sub-phases, first through the chase, at 1, 2, 3, 3.5, 4 and 4.6 s: (0.976, 2.814), (0.121, 5.591), (-2.564, 6.802), (-3.826, 6.275), (-3.999, 4.795), (-4, 3.04); then corner to corner at 2.6 tiles/s. A `waypoint-loop` cannot do it: its path must pass through the place where it spawns.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine (on the rig, rows 7 to 9 on the boss) |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| 1 | H1 | H1:47, warning | 1 | once | 0 | 270 | (0, 0) | - | `ONE(270)`, `AT((0, 0))`, `MARKS([0], 120)` |
| 2 | H4 x 8 | H4:9, warning | 4 x 90 | 1.2 | 6.1 | 180 | (±7, ±7.8), (±7, ±9) | 7.4: two volleys | `RING(4, 0, 180, 0, 0)`, `ALL(8 points)`, `MARKS([6.1], 1.2, 7.4)` |
| 3 | same | H4:2 | 4 x 90 | 0.8 | 8.1 | 180 | same | end | same with `MARKS([8.1], 0.8)` |
| 4 | H3 x 4 | H3:6 | 1 | 3.2 | 8.1 | outward - 167 | radius 12 at 90 i + 19.1 T | end | `RING(4, 12, 0, 19.1, -167)`, `MARKS([8.1], 3.2)` |
| 5 | same | H3:7 | 1 | 3.2 | 9.3 | outward - 154 | same | end | same with -154, `MARKS([9.3], 3.2)` |
| 6 | same | H3:8 | 1 | 3.2 | 9.3 | outward + 144 | same | end | same with 144, `MARKS([9.3], 3.2)` |
| 7 | G | G:3 | 2 x 30 in each of 3 arms 120 apart | 1.8 | 1.2 | random a | the boss | end | `RING(3, 0, 15, 0, 0)` with `FAN(2, 30)`, `perVolleyAdvanceDegrees: 45.8`, `MARKS([1.2], 1.8)` |
| 8 | G | G:5 | as row 7 | 1.8 | 1.2 | the same a | the boss | end | as row 7 |
| 9 | G | G:4 | 1 in each of 3 arms | 1.8 | 1.2 | a + 15 | the boss | end | as row 7 without the fan |
| 10 | H1 | H1:19 | 2 x 180 | 2.6 | 1.0 | random | (0, 0) | end | `RANDOM(2, 0, 180, 12)`, `AT((0, 0))`, `MARKS([1.0], 2.6)` |
| 11 | H1 | H1:20 | 2 x 180 | 2.6 | 1.0, 1.4 | random each | (0, 0) | end | same, `marks.bursts: [[1.0], [1.4]]` |
| 12 | H1 | H1:21 | 2 x 180 | 2.6 | 1.0, 1.2, 1.4 | random each | (0, 0) | end | same, `marks.bursts: [[1.0], [1.2], [1.4]]` |
| 13 | stars | H1:47 or H2:35, warning | 1 | 16.18 per spot | below | 270 | below | - | one attack per spot: `ONE(270)`, `AT(spot)`, `MARKS([t], 16.18)` |
| 14 | stars | H1:21 or H2:20 | 2 x 180 at each of a - 35, a, a + 35 | 16.18 | t + 1.0 | a, the bearing to the centre | below | - | one attack per spot: `RING(2, 0, a, 0, 0)` with `FAN(3, 70)`, `AT(spot)`, `MARKS([t + 1], 16.18)` |

**Star spots.** The script starts a set every 8.09 s, set 0 first.

| Set 0: place | Shot | t | a | Set 1: place | Shot | t | a |
| ------------ | ---- | -: | -: | ------------ | ---- | -: | -: |
| (0, -6.8) | H2:20 | 0 | 90 | (-3.5, 6.2) | H1:21 | 8.09 | -60.55 |
| (4.5, 3.2) | H1:21 | 0 | -144.58 | (-3.5, -6.2) | H1:21 | 8.09 | 60.55 |
| (-4.5, 3.2) | H1:21 | 0 | -35.42 | (4.5, 0) | H2:20 | 8.09 | 180 |
| (-4.5, -3.2) | H1:21 | 1 | 35.42 | (-4.5, 0) | H1:21 | 9.09 | 0 |
| (4.5, -3.2) | H2:20 | 1 | 144.58 | (3.5, -6.2) | H2:20 | 9.09 | 119.45 |
| (0, 6.8) | H1:21 | 1 | -90 | (3.5, 6.2) | H2:20 | 9.09 | -119.45 |

A spot that fires H1:21 warns with H1:47, one that fires H2:20 with H2:35.

**Check values**

| Row | First three volleys |
| --- | ------------------- |
| 2, 3 | row 2 at 6.1 and 7.3 only; row 3 at 8.1, 8.9, 9.7; 32 shots each, headings 0, 90, 180, 270 |
| 4 | helper 0: 8.1 (-10.850, 5.126) 347.71; 11.3 (-9.729, -7.025) 48.83; 14.5 (1.452, -11.912) 109.95 |
| 5 | helper 0: 9.3 (-11.990, 0.496) 23.63; 12.5 (-6.225, -10.259) 84.75; 15.7 (5.976, -10.406) 145.87 |
| 6 | the same places as row 5: 321.63; 22.75; 83.87 |
| 7 to 9 | 1.2, 3.0, 4.8 from (0, 0). Row 9 is always in the middle of the 30 degrees of rows 7 and 8 |
| 10 to 12 | 1.0, 3.6, 6.2; 1.0, 1.4, 3.6; 1.0, 1.2, 1.4: two opposite shots from (0, 0) |
| 14 | 1.0 from the first three spots of set 0, 2.0 from the other three, 9.09 from set 1: six shots each |

**Remaining differences**

- Genji's fan turns by a fixed 45.8 degrees per volley, so its first angle is always 0 and a player can learn it. Three separate random draws would break the fan apart: **G3**.
- Random pairs step by 15 degrees (up to 7.5 off); 24 entries halve that.
- The lantern is up to 0.32 tiles off until 3.4 s, then exact.
- Rows 2 to 6 wait one more tick in the script: a helper does not fire in the tick it arrives. The sheet keeps the ideal time.

## Phase 4: Crashing Waves (damage, 46.4 s)

**MV-5 variant: "west, north, east, south, west, north".** The script draws six sides once per phase: west or east, then north or south, in turn. The holes and the loose shots stay random per wave.

**Boss**: walks to the side of each slot: (∓7.5, 0) or (0, ∓10.5), at distance / time left, held between 2.6 and 8 tiles/s. He leaves for slot 0 at 0 and for slot j at 4.7 + 6.8 (j - 1), and stands there when the wave starts. Our walls stop his 1.4-tile body at x ±6.8 and y ±8.3 (**G7**). Engine: six `move-to-point` sub-phases to (-6.8, 0), (0, -8.3), (6.8, 0), (0, 8.3), (-6.8, 0), (0, -8.3) at 2.6 tiles/s, the first 4.7 s long, the next four 6.8 s, the last 60 s. He fires nothing.

**The waves.** Slot k starts at 2.9 + 6.8 k and has four waves, 1.4 s apart for west and east, 1.2 s for north and south. The last wave is at 40.5 s; after it only the ring fires. **The wall comes from the side opposite Genji and flies towards him; the loose shots start behind him and fly the other way.**

| # | Shooter | Shot | Wave times | Wall places, 1 tile apart | Angle | Engine (all on the rig) |
| - | ------- | ---- | ---------- | ------------------------- | ----: | ------ |
| 1 | H3, west | H3:1 | 2.9, 4.3, 5.7, 7.1, 30.1, 31.5, 32.9, 34.3 | (7.5 + row, n), n -9 to 9 | 180 | `ONE(180)`, `SETS(38 points, 4 hole sets)`, `marks.bursts: [[2.9], [4.3], ..]`, period 120 |
| 2 | H4, north | H4:1 | 9.7, 10.9, 12.1, 13.3, 36.9, 38.1, 39.3, 40.5 | (n, 10.5 + row), n -8 to 8 | 270 | `ONE(270)`, `SETS(34 points, 3 hole sets)`, as row 1 |
| 3 | H1, east | H1:2 | 16.5, 17.9, 19.3, 20.7 | (-7.5 - row, n) | 0 | as row 1 |
| 4 | H2, south | H2:2 | 23.3, 24.5, 25.7, 26.9 | (n, -10.5 - row) | 90 | as row 2 |
| 5 | H3 | H3:17 | as row 1 | loose, set x 1 | 0 | `ONE(0)`, `SETS(24 points, 6 sets)`, marks of row 1 |
| 6 | H4 | H4:6 | as row 2 | loose, set x 1 | 90 | `ONE(90)`, `SETS(18 points, 6 sets)`, marks of row 2 |
| 7 | H1 | H1:31 | as row 3 | loose, set x -1 | 180 | as row 5 |
| 8 | H2 | H2:30 | as row 4 | loose, set x -1 | 270 | as row 6 |
| 9 | HA x 4 | HA:1 | bursts of 3, 0.4 apart, from 7.2; the next burst starts 2.4, 2.6 or 2.8 s after the last one | radius 11.5 at 90 i - 21.3 (T - 6.8) | to the centre | four attacks: `RING(1, 11.5, 90 i + 144.84, -21.3, 180)`, `cadence {shotsPerBurst: 3, shotIntervalSeconds: 0.4, cooldownChoicesSeconds: [1.6, 1.8, 2.0], initialDelaySeconds: 7.2}`. The player gate is missing: **G5** |

- **A wall** has two rows, row = 0 and 1, with the same holes. It is 1 tile thick and fills the side but for its holes. It does not follow anybody.
- **Every wave needs its own inner burst** in `marks`. Waves written in one burst all draw the same holes.
- **Holes, west and east** (n left out, weight): -2 to 2 (2); -7 to -3 (1); 3 to 7 (1); -7 to -4 and 4 to 7 (1). A wave has 28 shots, or 22 with the last set.
- **Holes, north and south**: -4 to -2 (4); 2 to 4 (4); both (1). A wave has 28 shots, or 22 with both.
- **Loose sets, west and east**, multiplied by 1 or -1, equal chance: (-11.5, 4) (-10.5, 5) (-9.5, -7) (-7.5, 3) / (-11.5, -2) (-10.5, 3) (-9.5, -6) (-8.5, 1) / (-12.5, 0) (-11.5, -4) (-10.5, 1) (-9.5, -2) / (-11.5, 5) (-10.5, 0) (-8.5, -2) (-7.5, -5) / (-12.5, -6) (-11.5, -3) (-7.5, 2) (-7.5, 5) / (-11.5, -1) (-8.5, -3) (-8.5, 4) (-7.5, 6).
- **Loose sets, north and south**: (-3, -16.5) (-1, -11.5) (2, -15.5) / (-5, -15.5) (-2, -14.5) (4, -11.5) / (-4, -10.5) (-1, -16.5) (0, -13.5) / (-4, -15.5) (0, -10.5) (5, -12.5) / (-1, -15.5) (1, -13.5) (3, -10.5) / (-6, -11.5) (-4, -13.5) (6, -12.5).

**Check values**

| Row | First three volleys |
| --- | ------------------- |
| 1 | 2.9, 4.3, 5.7: heading 180, x 7.5 and 8.5, 28 or 22 shots, both rows with the same holes |
| 2 to 4 | 9.7, 10.9, 12.1 heading 270; 16.5, 17.9, 19.3 heading 0; 23.3, 24.5, 25.7 heading 90 |
| 5 to 8 | the same times, 4 or 3 shots, the opposite heading |
| 9 | helper 0: 7.2 (11.373, -1.704) 171.48; 7.6 (10.995, -3.370) 162.96; 8.0 (10.375, -4.962) 154.44 |

**Remaining differences**

- Row 9 fires at everybody. In the script a helper fires a shot only if the player is within 25 degrees of its line to the centre, and gives up the rest of the burst if not. Within 4.86 tiles of the centre that is always so. At 6 tiles from the centre 61% of the ring's places would fire, at 8 tiles 42%. Averaged over the whole floor it is 63%, so **ours fires about 1.6 times as many of these shots at a player who roams**, and all of them at one near the edge.
- Genji stands 0.7 tiles nearer the centre at the west and east and **2.2 tiles nearer at the north and south**. He reaches his place up to 0.9 s early.
- The sides come in a known order.

## Phase 5: Downpour On The Barren Fields (lantern, 60 s)

**MV-5 variant: "masks in turn".** The script draws one of three wall masks per wall; here they come as 0, 1, 2, 0, ...

**Boss**: from the centre to (7, 0) in 2.9 s, then the diamond (7, 0), (0, 7), (-7, 0), (0, -7) at 2.47 tiles/s, 4.0079 s per edge. Engine: 16 `move-to-point` sub-phases, one per corner; round each corner's **running** time to whole steps, or the error adds up. He is stopped at x ±6.8, 0.2 tiles short of two corners.

**Lantern**: still at the centre. Engine: `stationary`.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine (rig, row 9 on the boss) |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| 1 | HB | HB:13, warning | 1 | 6.0 | 2.0 | 270 | (0, 5.5) | end | `ONE(270)`, `AT((0, 5.5))`, `MARKS([2], 6)` |
| 2 | HD | HD:3, warning | 1 | 6.0 | 2.0 | 90 | (0, -5.5) | end | as row 1 |
| 3 | HB | HB:1 | 16 x 22.5 | 6.0 | 3.0 | random | (0, 7) | end | `RANDOM(16, 0, 22.5, 9)`, `AT((0, 7))`, `MARKS([3], 6)` |
| 4 | HD | HD:0 | 16 x 22.5 | 6.0 | 3.0 | random | (0, -7) | end | as row 3 |
| 5 | HA | HA:40, warning | 1 | 6.0 | 5.0 | 180 | (5.5, 0) | end | as row 1, `MARKS([5], 6)` |
| 6 | HC | HC:3, warning | 1 | 6.0 | 5.0 | 0 | (-5.5, 0) | end | as row 5 |
| 7 | HA | HA:3 | 16 x 22.5 | 6.0 | 6.0 | random | (7, 0) | end | as row 3, `MARKS([6], 6)` |
| 8 | HC | HC:0 | 16 x 22.5 | 6.0 | 6.0 | random | (-7, 0) | end | as row 7 |
| 9 | G | G:8 | 1, stands still for 11 s | 0.4 | 3.0 | 0 | the moving boss | end | boss: `ONE(0)`, `MARKS([3], 0.4)`; see the standing shot in [Shots](#shots) |
| 10 | G | G:7, walls | below | 4.0 | 16.6 | a and a + 180 | a line through the boss | end, 11 walls | rig: two attacks per wall, `ONE(a)` and `ONE(a + 180)`, `ALL(points)`, `MARKS([t], 120)` |

**The walls of row 10.** A wall is a line of 26 places, 1 tile apart, through the boss and at right angles to its heading a. It does not follow him. Place i is g + (i - 12.5) u, with g the boss's place, n = (cos a, sin a) and u = (-sin a, cos a). Each `#` of the mask fires **four** shots: from its place in both directions, from its place + n in direction a, and from its place - n in direction a + 180. So two walls, each two rows thick, leave in opposite directions.

| Mask | Places | `#` | Shots |
| ---- | ------ | --: | ----: |
| 0 | `#######.#.#.#.#.#.#######.` | 19 | 76 |
| 1 | `.######..###...###..######` | 18 | 72 |
| 2 | `#########..###..#########.` | 21 | 84 |

| t | g | a | Mask | t | g | a | Mask |
| -: | - | -: | ---: | -: | - | -: | ---: |
| 16.6 | (2.928, -4.072) | 130 | 0 | 40.6 | (-2.845, 4.155) | 130 | 0 |
| 20.6 | (4.086, 2.914) | 40 | 1 | 44.6 | (-4.169, -2.831) | 40 | 1 |
| 24.6 | (-2.900, 4.100) | 130 | 2 | 48.6 | (2.818, -4.182) | 130 | 2 |
| 28.6 | (-4.114, -2.886) | 40 | 0 | 52.6 | (4.196, 2.804) | 40 | 0 |
| 32.6 | (2.873, -4.127) | 130 | 1 | 56.6 | (-2.790, 4.210) | 130 | 1 |
| 36.6 | (4.141, 2.859) | 40 | 2 | | | | |

**Check values**

| Row | First three volleys |
| --- | ------------------- |
| 1, 2, 5, 6 | 2, 8, 14 and 5, 11, 17 |
| 3, 4, 7, 8 | 3, 9, 15 and 6, 12, 18: 16 shots each |
| 9 | 3.0 (6.825, 0.175) (6.800 for us); 3.4 (6.127, 0.873); 3.8 (5.428, 1.572) |
| 10 | the first `#`: 16.6 (12.504, 3.963) at 130 and 310, (11.861, 4.729) at 130, (13.146, 3.197) at 310; 20.6 (11.478, -5.896) at 40 and 220; 24.6 (6.676, 12.135) at 130 and 310 |

**Remaining differences**

- The masks come in a known order. Kept random, the two walls of one event would draw different masks (**G3**).
- Random circles step by 2.5 degrees (1.25 off at most). The angles differ between the two circles of a pair, as in the script.
- A standing shot drifts 0.011 tiles in its life, and is laid up to 0.2 tiles off near the west and east corners.

## Phase 6: Converging Tides (damage, 46.4 s)

**MV-5 variant: none needed.** Nothing in this phase is random.

**Boss**: chases a point on radius 4 at 20.1 T degrees. Engine: a sub-phase of 1.5 s with `move-to-point` to (3.459, 2.009) at 8 tiles/s, then `orbit {radiusTiles: 4, degreesPerSecond: 20.1, direction: "cw", approachSpeedTilesPerSecond: 8, initialPhaseDegrees: 30.15}`. He fires nothing.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine (all on the rig) |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| 1 | H1 x 4 | H1:0 | 1 | 0.2 | 0 | to the centre | radius 12 at 90 i + 57.1 T | end | two attacks on alternate volleys, because the wave changes side (**G4**): `RING(4, 12, 0, 57.1, 180)`, `MARKS([0], 0.4)` and, with the mirrored shot, `RING(4, 12, 0, 57.1, 136.7812)`, `MARKS([0.2], 0.4)` |
| 2 | H2 | H2:0 | 1 | 1.2 | 0 | outward + 149 | radius 6 at 20 T | end | `RING(1, 6, 0, 20, 149)`, `MARKS([0], 1.2)` |
| 3 | H2 | H2:15 | 1 | 1.2 | 0 | outward + 174 | same | end | `RING(1, 6, 0, 20, 174)`, `MARKS([0], 1.2)` |
| 4 | H2 | H2:14 | 1 | 1.2 | 3.6 | outward + 163 | same | end | `RING(1, 6, 0, 20, 163)`, `MARKS([3.6], 1.2)` |
| 5 | H3 | H3:33 | 10 x 36 | 8.1 | 4.2 | 18, fixed | radius 3.7 at 18.3 T | end | `RING(10, 0, 18, 0, 0)`, `AT(6 points)`, `MARKS([4.2], 8.1)` |
| 6 | HA x 2 | HA:2 | 2 | 0.4 | 6.6 | outward + 151 and + 313 | radius 9.8 at 11.4 T and at -11.4 T | end | four attacks: `RING(1, 9.8, 0, 11.4 or -11.4, 151 or 313)`, `MARKS([6.6], 0.4)` |
| 7 | HB x 2 | HB:0 | 2 | 0.4 | 6.6 | outward - 176 and - 1 | radius 9.8 at 180 + 11.7 T and 180 - 11.7 T | end | four attacks: `RING(1, 9.8, 180, 11.7 or -11.7, -176 or -1)`, `MARKS([6.6], 0.4)` |

- **Points of row 5**: (0.841, 3.603), (-2.612, -2.620), (3.600, 0.852), (-3.510, 1.171), (2.367, -2.843), (-0.516, 3.664).
- Rows 6 and 7 are eight attacks of one shot each. A `FAN` would also move the place each shot leaves from.

**Check values**

| Row | First three volleys |
| --- | ------------------- |
| 1 | helper 0: 0 (12, 0) 180; 0.2 (11.762, 2.376) 191.42; 0.4 (11.059, 4.658) 202.84. The others are 90, 180 and 270 further round. The first and third volley bend clockwise first, the second the other way. The mirrored shot's launch heading is 43.2188 less |
| 2 | 0 (6, 0) 149; 1.2 (5.481, 2.440) 173; 2.4 (4.015, 4.459) 197 |
| 3 | the same places: 174; 198; 222 |
| 4 | 3.6 (1.854, 5.706) 235; 4.8 (-0.627, 5.967) 259; 6.0 (-3.000, 5.196) 283 |
| 5 | 4.2, 12.3, 20.4 from the first three points: 18, 54, 90, ... |
| 6 | 11.4, +151: 6.6 (2.497, 9.477) 226.24; 7.0 (1.735, 9.645) 230.80; 7.4 (0.963, 9.753) 235.36. The other helper mirrors the place in y: 75.76; 71.20; 66.64. The +313 shots add 162 |
| 7 | 11.7, -176: 6.6 (-2.168, -9.557) 81.22; 7.0 (-1.381, -9.702) 85.90; 7.4 (-0.585, -9.783) 90.58. The other helper: 286.78; 282.10; 277.42, y mirrored. The -1 shots add 175 |

**Remaining differences**

- The mirrored wave of row 1 is fitted by hand and is within 0.048 tiles of the script's curve.
- A volley whose time is not a whole step leaves one step late: up to 0.2 tiles and 0.95 degrees further round for row 1, under 0.04 tiles and 0.34 degrees for the rest.
- Genji is up to 0.8 tiles off during his first 1.5 s.
- HA:2 and HB:0 are the same shot twice. One id is enough in data; the sheet keeps both names so that each row can be checked.

## Phase 7: Surging Rapids (damage, 46.4 s)

**MV-5 variant: none needed.** Nothing is drawn for the phase as a whole.

**Boss**: circles **outside the arena**, radius 9 at -73 - 16.25 T degrees. Our walls hold him at x ±6.8 and y ±8.3 (**G7**). Engine: 46 `move-to-point` sub-phases along the held-back circle, the first 1.5 s at 8 tiles/s, the others 1 s. A plain `orbit` of radius 6.8 at 16.25 degrees/s counter-clockwise is the simple way: one entry, up to 2.2 tiles inside his place. He fires nothing in our data; the rig fires his shots from the right place.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine (all on the rig) |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| 1 | H3 | H3:2 | 3 x 120 | list P2, repeats after 32.4 | 0 | random | (0, 0) | end | `RANDOM(3, 0, 120, 12)`, `AT((0, 0))`, `marks.bursts`: one inner burst per time of P2, `periodSeconds: 32.4` |
| 2 | H3 | H3:15 | 4 x 90 | list P15, after 32.0 | 0.4 | random | (0, 0) | end | `RANDOM(4, 0, 90, 12)`, P15, `periodSeconds: 32` |
| 3 | H3 | H3:16 | 3 x 120 | list P16, after 31.4 | 0.8 | random | (0, 0) | end | `RANDOM(3, 0, 120, 12)`, P16, `periodSeconds: 31.4` |
| 4 | H1 | H1:5 | 3 x 120 | 9 volleys 0.2 apart, then 1.4 | 0.2 | 287 + 5 per volley, never reset | (0, 0) | end | `RING(3, 0, 287, 0, 0)`, `perVolleyAdvanceDegrees: 5`, `MARKS([0.2, 0.4, .., 1.8], 3)` |
| 5 | H1 | H1:30 | 3 x 120 | as row 4 | 0.2 | 289 + 5 per volley | (0, 0) | end | as row 4 with 289 |
| 6 | G | G:2 | 3 x 20 in each of 3 arms 120 apart | 2.0 | 3.85 | outward + 139 | radius 9 at -73 - 16.25 T | end | nine attacks: `RING(1, 9, -73, -16.25, o)`, o = 139, 159, 179, each + 0, 120, 240, `MARKS([3.85], 2)` |
| 7 | HA | HA:0 | 1 from each of 2 places | 0.6, twice each | 8.08 and 8.28 | 90 | (x, -10) and (x - 7, -10), x random 0 to 7, the same for both volleys | end | as row 7 of phase 2 with `marks {bursts: [[8.08, 8.28]], periodSeconds: 0.6}` |

**The times**, in seconds from the phase's start:

- P2: 0, 1.2, 2.2, 3.4, 4.2, 5.6, 6.4, 7.6, 8.8, 10.4, 11.4, 12.4, 13.8, 15.0, 16.2, 17.2, 18.6, 20.4, 21.6, 23.4, 24.8, 26.0, 27.0, 28.6, 29.6, 30.8, 31.6, then + 32.4.
- P15: 0.4, 2.0, 3.4, 5.0, 5.8, 7.2, 8.8, 10.2, 11.2, 12.0, 13.6, 15.2, 16.4, 17.6, 19.0, 20.0, 21.8, 22.4, 24.0, 24.6, 25.4, 26.8, 28.2, 29.2, 30.8, then + 32.0.
- P16: 0.8, 2.4, 4.0, 4.8, 5.8, 6.4, 7.8, 9.2, 10.2, 11.6, 12.4, 13.4, 15.0, 16.0, 17.6, 18.4, 19.8, 21.4, 23.0, 24.8, 26.0, 27.2, 28.8, 30.4, 31.2, then + 31.4.

**Check values**

| Row | First three volleys |
| --- | ------------------- |
| 1 to 3 | 0, 1.2, 2.2; 0.4, 2.0, 3.4; 0.8, 2.4, 4.0 from (0, 0) |
| 4 | 0.2, 0.4, 0.6: 287, 292, 297 and + 120, + 240. Volley 10 is at 3.2 with 332 |
| 5 | the same times: 289, 294, 299 |
| 6 | 3.85 (-6.426, -6.301) 3.44; 5.85 (-8.805, -1.862) 330.94; 7.85 (-8.427, 3.161) 298.44; then + 20, + 40 and the two other arms |
| 7 | 8.08, 8.28, 8.68: heading 90, two places 7 apart |

**Remaining differences**

- Genji's sprite is up to 2.2 tiles nearer the centre than in the script, so his shots of row 6 seem to start beside him. With his place corrected to ours instead, the shots would start up to 2.2 tiles too near.
- Random circles step by 10 degrees in rows 1 and 3 (up to 5 off) and 7.5 in row 2 (up to 3.75 off).
- He is up to 1.1 s late on his circle at the start.

## Phase 8: Tears In The Rain (finale, lantern, 60 s)

**MV-5 variant: "drops in turn".** The script draws one of five drop sets per drop; here they come as 0, 1, 2, 3, 4, 0, ... The rows of the two side streams stay random.

**Boss**: (0, -3.5), (1.6, -3.5), (-1.6, -3.5) and back at 1 tile/s, a lap of 6.4 s. Engine: 30 `move-to-point` sub-phases written out one after the other: (1.6, -3.5) in 1.6 s at 8 tiles/s, (-1.6, -3.5) in 3.2 s at 1 tile/s, (0, -3.5) in 1.6 s, and so on. Do not loop three sub-phases: the fast first one would come back every lap.

**Lantern**: the loop (0, 3), (-3.6, 3), (3.6, 3) at 2 tiles/s, a lap of 7.2 s, chased at 3 tiles/s and caught at 1.8 s at (-3.6, 3). Engine: 29 `move-to-point` sub-phases, first at 0.6, 1.2 and 1.8 s: (-0.441, 1.723), (-1.828, 2.808), (-3.6, 3), then end to end at 2 tiles/s.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine (rig, rows 5 to 7 on the boss) |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| 1 | H3 | H3:14 | 1 | 0.8 and 0.6 in turn | 0.6 | 0 | (-8.5, y), y random 0 to 6 | end | two attacks: `ONE(0)`, `volleyOrigins` with the 7 places and `selection: "random"`, `MARKS([0.6], 1.4)` and `MARKS([1.4], 1.4)` |
| 2 | H4 | H4:5 | 1 | 0.8 and 1.0 in turn | 0.6 | 0 | the same 7 places | end | four attacks because the wave changes side (**G4**): `ONE(0)` at 0.6 and 1.4, the mirrored shot `ONE(-39.9802)` at 2.4 and 3.2, all with period 3.6 |
| 3 | H1 x 18 | H1:28 | 1 each | 0.4 | 0.4 | 0 | (-8.5, b + v), v = -12.5 to -1.5 and 7.5 to 12.5 | end | 30 attacks, one per beat of a 12 s cycle (**G4**): beat k = 0 to 29 is `ONE(0)` for even k and the mirrored shot `ONE(-51.3167)` for odd k, `ALL(18 places)`, `MARKS([0.4 + 0.4 k], 12)` |
| 4 | H2 | H2:27, H2:28, H2:29 | 4 in all | 1.41, then 1.2, then 1.0 | 0 | 90 | (x, -10), one random set | end | 14 attacks, one per set and shot: `ONE(90)`, `ALL(its places)`, `marks.bursts`: one inner burst per time, period 120 |
| 5 | G | G:10 | 8 x 45 | 2.8 | 24.3 | random | the moving boss | 35.5: five volleys | boss: `RANDOM(8, 0, 45, 12)`, `MARKS([24.3], 2.8, 35.5)` |
| 6 | G | G:10 | 9 x 40 | 1.4 | 35.7 | random | the moving boss | end | boss: `RANDOM(9, 0, 40, 12)`, `MARKS([35.7], 1.4)` |
| 7 | G | G:9 | 4 x 17, 16 or 15 in each of 5 arms 72 apart | nine times | 14.3 | 12 | the moving boss | 39.8 | boss: three attacks `RING(5, 0, 12 + 1.5 gap, 0, 0)` with `FAN(4, 3 gap)`: gap 17 at 14.3, 17.3, 20.3; gap 16 at 25.7, 28.5, 31.4, 34.1; gap 15 at 37.0, 39.8 |
| 8 | HD | HD:2, invisible | 60 x 6 | 13.67 | 0.2 | random | (0, 0) | end | **left out**: 0 damage, and its only effect stops pets for 10 s |

- **The rain's b**: 1.875 - 1.25 min(u, 6 - u), held within ±1.76, with u = (T - 1.6) mod 6. From 0.4, every 0.4 s: 0.375, 0.875, 1.375, 1.76, 1.375, 0.875, 0.375, -0.125, -0.625, -1.125, -1.625, -1.625, -1.125, -0.625, -0.125, and again. So the open band between v = -1.5 and 7.5 moves up and down by 1.76 tiles.
- **Drop times**: the next one is 1.41 s later while T < 22.5, 1.2 s while T < 35.6, then 1.0 s. That is 52 drops: 0, 1.41, 2.82, .. 22.56, 23.76, .. 34.56, 35.76, 36.76, .. 59.76.
- **Drop sets** (x and shot): 0: -6 H2:29, 0 H2:28, 1 H2:27, 4 H2:28. 1: -4 H2:27, -3 H2:28, 1 H2:27, 6 H2:28. 2: -7 H2:27, -5 H2:28, 3 H2:29, 5 H2:28. 3: -2 H2:27, -1 H2:28, 3 H2:29, 6 H2:27. 4: -5 H2:27, -2 H2:28, 2 H2:29, 7 H2:29. Set 1 has no H2:29.
- **Stages**: the script names four, at 0, 13.3, 23.0 and 35.8 s (Gentle, Moderate, Intense, Climax). They only show a message; the fires above already hold their own times.

**Check values**

| Row | First three volleys |
| --- | ------------------- |
| 1 | 0.6, 1.4, 2.0 (then 2.8): heading 0, x -8.5 |
| 2 | 0.6, 1.4, 2.4 (then 3.2): the first two bend clockwise first (south), the next two the other way |
| 3 | 0.4: y -12.125 to -1.125 and 7.875 to 12.875; 0.8: 0.5 further south, mirrored; 1.2: 0.5 further again |
| 4 | 0 at x -6, 0, 1, 4; 1.41 at -4, -3, 1, 6; 2.82 at -7, -5, 3, 5 |
| 5, 6 | 24.3 (-1.3, -3.5), 27.1 (1.5, -3.5), 29.9 (-1.1, -3.5); 35.7 (-0.5, -3.5), 37.1 (-1.3, -3.5), 38.5 (0.1, -3.5) |
| 7 | 14.3 (1.5, -3.5): 12, 29, 46, 63 and + 72 a; 17.3 (-1.3, -3.5); 20.3 (1.1, -3.5) |

**Remaining differences**

- The drop sets come in a known order, so a player can learn them. Random sets would let the three shots of one drop come from different sets (**G3**).
- In row 2 each of the seven rows changes its side on its own in the script; ours changes by volley. Each shot still bends to one of the two sides, but not always the same one.
- The mirrored waves are within 0.048 tiles of the script's curves.
- One rain volley leaves at exactly 60.0 s in ours and ends with the phase.
- Random circles step by 3.75 and 3.33 degrees (under 1.9 off).
- Genji is up to 0.5 tiles off during his first 1.6 s, the lantern up to 0.16 tiles during its first second.
- The sky turns almost black in the script (tint 0x0A0F14). That is the arena's drawing, not this sheet's.

<!-- NEXT -->
