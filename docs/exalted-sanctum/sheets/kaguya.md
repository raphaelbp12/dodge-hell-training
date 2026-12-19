# Drummer Kaguya: Phase Sheet

Unit A2 of [the plan](../moonlight-village-plan.md). Read from the extract's script (`MoonlightVillage.cs` and `MoonlightVillage.Festival.cs`), its object XML and its dungeon document, and checked against the engine's validators and simulation. Where the dungeon document and the script differ, **the script wins** and the row says so. Values only: no script code is copied. Nothing here is decided: each choice is labelled "pick" and can be overturned.

## How To Read This Sheet

- **Time** is seconds from the start of the phase. The script ticks every 0.2 s, so every time is a multiple of 0.2 s unless a row says otherwise. A fire that is "due" runs on the first tick at or after its time.
- **Angles** agree with ours: 0 is east, 90 is south, positive is clockwise on screen. **Places** are offsets from the fight centre in tiles (x east, y south). The fight centre is the arena centre of `moonlight-courtyard` (rectangle, half-width 7.5, half-height 9).
- **Shooter**: `K` is Kaguya (her own projectile table), `H1` to `H4`, `HA` to `HD` are "MV Pattern Helper <x>", each with its own table. `K-4` means shot 4 of the table. The [Shots](#shots) section converts each one once.
- **Volley** `n, gap`: `n` shots at `first`, `first + gap`, ... degrees, **not centred**. A full circle is a ring.
- **Engine field** names our JSON. `gap` means no data-only way exists, or the nearest one loses something; the [Gaps](#gaps) section says what. A hidden helper is an archetype with `drawAs: "hidden"` spawned by the phase's `spawns`; a helper cannot stand outside the arena (its body is clamped), so a ring with `emitterRadiusTiles` on a hidden enemy at the centre is used for every helper that stood outside it.
- Phases are listed in the plan's order: 1 Rhythm of an Empty Heart (lantern), 2 Thunder Dome (damage), 3 Chorus of Thundering Drums (lantern), 4 Lightning Rod (damage), 5 Sonic Projection (damage), 6 Unfaltering Drums (damage), 7 Light within the Storm (finale, lantern).
- Rules shared by every row of the same kind:
  - **Lantern phase**: `exitAfterClockSeconds: 60`, `surviveZone` as Miko's (1.75 tiles, `clockMultiplier: 2`). The script gives each lantern phase 30 steps of 10 ticks of 0.2 s: 60 s alone, 36 s close (within 1.75 tiles), 54 s near (within 3.5 tiles). **The finale is the same rule: 60 s.** Only its notices (at 0, 12.1, 27.3 and 39.4 s), tint and flame timers differ.
  - **Damage phase**: `exitAfterClockSeconds: 43.5` and `strikeClockMultiplier: 2` (43.5 s alone).
  - **Player conditions** a lantern phase keeps: Kaguya's own aura is Pet Stasis and In Combat. Neither exists here, so her six non-finale phases keep **nothing** (`playerConditions: []`, a recorded difference). The finale keeps every aura of the dungeon: Sick, Drought, Silenced, In Combat and Pet Stasis; ours are `playerConditions: ["sick", "drought", "silenced"]`.
  - **Projectile conditions** that do not exist here are dropped, each named in the Shots table: Stunned, In Combat and the pet-only Stasis (the converter skips the last by itself).
  - **Lantern movement** is placed directly by the script on the circle named in each phase. Ours is a hidden `orbit` archetype spawned by the boss's phase (`spawns`, `startPhaseIndex`) with `radiusTiles`, `degreesPerSecond` (the script's spin), `direction: "cw"` for positive spin, `approachSpeedTilesPerSecond: 3` and `initialPhaseDegrees`. `initialPhaseDegrees` only applies when the lantern is born exactly on the ring (or at distance 0 from the centre); otherwise its start bearing is the bearing of its birth point. So each lantern is born by `offsets-from-owner` at the ring's start point, relative to an owner standing at the centre.

## 1. Rhythm Of An Empty Heart (lantern)

| Item | Value |
| ---- | ----- |
| Kind, clock | lantern, `exitAfterClockSeconds: 60` |
| Conditions kept on the player | none that exist here (script: Pet Stasis, In Combat) |
| MV-5 variant | none: the script has one version of this phase |
| Lantern | placed directly on a circle of radius 3, start angle 180 (born at (-3, 0)), spin +360/21 = 17.142857 degrees per second clockwise (one lap in 21 s). `orbit {radiusTiles 3, degreesPerSecond 17.142857, direction "cw", approachSpeedTilesPerSecond 3, initialPhaseDegrees 180}`, born by `offsets-from-owner` at (-3, 0) |
| Boss | walks at 6 tiles per second to a station on a circle of radius 7 around the centre. Until 7.9 s the station angle `s0` is one random value. From 7.9 s the stations come in windows of 5.83 s: she holds at `b = s0 - 86.3 * m` for 3.0 s (m = 0, 1, 2 ...), then slides along the circle by -86.3 degrees (counter-clockwise) over 2.83 s, which is the next window's `b`. All five ring fires of a station happen while she holds (0.5 to 2.92 s into the window). |
| Boss, our fields | nearest exact way: two sub-phases per window (`subPhases` with `durationSeconds` 3.0 and 2.83), each with `movement: move-to-point {target: {x, y} at radius 7 and angle b, speedTilesPerSecond}` (the slide is a chord of 9.58 tiles at 3.4 tiles per second: it cuts up to 1.9 tiles inside the circle) and the ring attacks inside the holding sub-phase, whose clocks restart on entry. `s0` is random in the script; one fixed pick is fine (north, 270). Smaller: one `orbit {radiusTiles 7, degreesPerSecond 14.8, direction "ccw"}`: the boss then never holds still, and the rings leave from a point up to 4.3 tiles from the script's. Neither is a gap. |

### Fires

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| R1 | H4 | H4-0 | 4 single shots (a pinwheel) | 0.2 | 0 | headings 0, 90, 180, 270 | from the points (0, 11), (-11, 0), (0, -11), (11, 0) in that order, fixed | on a hidden enemy at the centre: `ring {arms 4, emitterRadiusTiles 11, initialPhaseDegrees 90, clockwiseDegreesPerSecond 0, shotHeadingOffsetDegrees -90}`, `cadence {shotsPerBurst 1, cooldownAfterLastShotSeconds 0.2, initialDelaySeconds 0}` |
| R2 | H2 | H2-13 | same pinwheel | 0.2 | 2.2 (helper made at 2.0, fires from the next tick) | same | same, radius 9 | same with `emitterRadiusTiles 9`, `initialDelaySeconds 2.2` |
| R3 | H3 at (ax, ay + 10 sy) | H3-19 | 9 single shots at x = ax + 2.8 i, i = -4..4 | one wall every 2.82 s from 0; five volleys per wall | wall start + 0.18, 0.38, 0.58, 0.8, 1.0 (the script's timers round up to the next 0.2 s tick) | heading 90 if sy < 0, else 270 | the row lies across the arena at y = ay + 10 sy, 10 tiles from the anchor, so outside the arena | `volleyOrigins.randomSets` of 9 indices each, `marks {bursts [[0.18, 0.38, 0.58, 0.8, 1.0]], periodSeconds 2.82}` (one draw per burst: all five volleys use the same row), `ring {arms 1, emitterRadiusTiles 0, initialPhaseDegrees 90 or 270}`; **gap** for the random anchor and side, see G5 |
| R4 | H3 at (ax + 10 sx, ay) | H3-19 | 9 single shots at y = ay + 2.8 i | same wall, same five times | same | heading 0 if sx < 0, else 180 | column at x = ax + 10 sx, outside the arena | same, `initialPhaseDegrees 0 or 180`; gap G5 |
| R5 | H3 (both rows) | H3-20, the harmless warning | the same 9 positions of R3 and of R4 | with each wall | wall start + 0.18 only | as R3, R4 | as R3, R4 | the same attacks with a second projectile, `damageHp 0`; gap G2 (a zero-damage shot still counts as a hit) |
| R6 | K | K-20 | two full rings of 10 (gap 36): angles 183 and 177 | 5.83 | 8.4, 8.81, 10.82 (station time + 0, 0.41, 2.42) | 183 and 177 (the second ring is 6 degrees back) | her own place at the station | two attacks `ring {arms 10, emitterRadiusTiles 0, initialPhaseDegrees 183 / 177}`, `marks {bursts [[8.4, 8.81, 10.82]], periodSeconds 5.83}`; nine stations fit in 60 s (8.4 to 55.04) |
| R7 | K | K-21 | two full rings of 10: 201 and 195 | 5.83 | 9.61, 10.02 (station time + 1.21, 1.62) | 201 and 195 | her own place | two attacks, `initialPhaseDegrees 201 / 195`, `marks {bursts [[9.61, 10.02]], periodSeconds 5.83}` |
| R8 | HD at centre | HD-2 (invisible, only a pet Stasis) | 60 shots gap 6, random start | 13.7 | 0.2 | random | centre | **omit**: nothing a player can see or feel (zero damage, pet-only condition) |
| R9 | the arena | strike L | lightning rows, see "Beat strikes" below | 3.6 | 0 | vertical lines | see below | `bomb` attacks L1 to L4, gap G1 (data only, long) |
| R10 | the arena | strike L | lightning crosses | 3.6 | 1.0 | vertical and horizontal lines | see below | `bomb` attacks C1 to C4, gap G1 |

The dungeon document's per-station rings and wall counts agree with the script. The document says streams "cut the arena to a triangle": in the script R1 and R2 are four fixed single-shot lines each (a tangent square), with no turn.

**Wall anchor.** The anchor is a point on the circle of radius 3 at angle `A`. The first wall uses a random `A0`; each later wall adds 23 degrees times the direction chosen (plus or minus one, equal chance) at the wall before. Between walls the anchor slides to the next angle in eight steps of 0.2 s, from 1.4 s after a wall (it is there when the next wall comes). `sx`, `sy` are drawn again, equal chance, for every wall, and independently. The rows of R3 and R4 are made at the same time from the same anchor.

**Beat strikes.** A strike is a telegraph at the point at time `t`, a circle drawn from `t + 0.2`, and at `t + 1.2` an area of radius 0.8: damage 90, Slowed 2.0 s, armor-piercing; the lightning picture stays until `t + 3.2`. One `bomb` per strike: `rangeTiles 0` (detonates where it is made), `travelSeconds 1.2`, `detonationRadiusTiles 0.8`, `damageHp 90`, `conditions [{slowed, 2}]`, `armorPiercing true` (see Shots, "Strike L"). A beat makes **runners** that step every 0.2 s by 1.5 tiles; the first strike of a runner is on the tick the beat is made. Each runner has an inner part (inside the arena) and an outer part outside it (vertical: from |y| = 11 outward, 3 or 4 strikes, 15.5 or 14 at the edge; horizontal: from |x| = 9 outward, 3 to 5 strikes). **Outer strikes are outside the arena (half-width 7.5, half-height 9) and cannot touch the player: omit them** (462 strikes). Inner part, per runner, start and direction:

- vertical line at `x = offset`, side s (-1 or +1): 13 strikes at `y = 9 s - 1.5 s k`, k = 0..12, at `t0 + 0.2 k`. The two sides strike the same 13 points in opposite orders.
- horizontal line at `y = offset`, side s: 10 strikes at `x = 7 s - 1.5 s k`, k = 0..9, at `t0 + 0.2 k`.

| Beat | Times | What it makes |
| ---- | ----- | ------------- |
| Line beats | 0, 3.6, 7.2 ... 57.6 (17) | at 0: vertical lines at x = -8 and x = 8, both sides each (4 runners, 52 strikes). Later: vertical lines at `d = round(sweep x, 1)` on both sides and at `-d` on side -1 (3 runners, 39 strikes) |
| Cross beats | 1.0, 4.6, ... 58.6 (17) | a vertical line at `x = round(sweep x, 1)` on both sides and a horizontal line at `y = round(sweep y, 1)` on both sides (4 runners, 46 strikes) |

Sweep values are not random: `sweep x` is a triangle wave of speed 2.8 tiles per second between -6.4 and 7.0 that is 0 at 1.0 s and first moves west to -6.4; `sweep y` is a triangle wave of speed 3.8 between -3.3 and 10 that is 0 at 1.0 s and first moves to -3.3. Both are 0 before 1.0 s. Computed at each beat time `T` as `u = T - 1.0` (0 before 1.0):

| Line beat T: d | |
| -------------- | - |
| 3.6: -5.5, 7.2: 4.6, 10.8: -0.6, 14.4: -2.1, 18.0: 6.0, 21.6: -4.1, 25.2: 1.4, 28.8: 2.6, 32.4: -5.3, 36.0: 4.8, 39.6: -0.9, 43.2: -1.8, 46.8: 5.8, 50.4: -4.3, 54.0: 1.6, 57.6: 2.3 | |

| Cross beat T: (x, y) | |
| -------------------- | - |
| 1.0: (0.0, 0.0), 4.6: (-2.7, 7.1), 8.2: (6.6, -0.8), 11.8: (-3.4, 7.8), 15.4: (0.7, -1.5), 19.0: (3.2, 8.6), 22.6: (-5.9, -2.3), 26.2: (4.2, 9.4), 29.8: (-0.2, -3.0), 33.4: (-2.5, 9.9), 37.0: (6.4, -2.8), 40.6: (-3.7, 9.1), 44.2: (1.0, -2.0), 47.8: (3.0, 8.4), 51.4: (-5.7, -1.3), 55.0: (4.4, 7.6), 58.6: (-0.5, -0.5) | |

(These values come from a recomputation of the script's formula, not from running it. B's test types them again from the formula.)

Engine fields of R9 and R10, nearest exact way (each attack is one runner kind, so that simultaneous strikes need separate attacks): `pattern ring {arms 1, emitterRadiusTiles 0}`, `projectile` the strike bomb, `volleyOrigins {positionsTiles [...], jitterTiles 0, jitterSteps 1, selection "cycle"}` holding the strike points of every beat one after another (13 or 10 per beat), `marks {bursts [[0, 0.2, ... 2.4]] (13 offsets; 10 offsets to 1.8 for horizontal), periodSeconds 3.6}` so that beat `n` takes points `13 n .. 13 n + 12`. R9: L1 (side -1 at d), L2 (side +1 at d), L3 (side -1 at -d), each with a first chunk of beat 0 (L1: x = -8 side -1, L2: x = -8 side +1, L3: x = 8 side -1), plus L4 (x = 8, side +1, beat 0 only, no period). R10: C1 (vertical, side -1), C2 (vertical, side +1), C3 (horizontal side -1), C4 (horizontal side +1), each starting at 1.0. In total 8 attacks and 1,458 strike points (676 + 782). Nothing a player would notice is lost; the cost is size. **This is gap G1** (listed in the plan's Suspected Gaps).

## 2. Thunder Dome (damage)

| Item | Value |
| ---- | ----- |
| Kind, clock | damage, `exitAfterClockSeconds: 43.5`, `strikeClockMultiplier: 2` |
| Conditions kept on the player | none |
| MV-5 variant | none: the script has one version of this phase (its marks at fixed points are the same style as the "marks" variant of Lightning Rod and Sonic Projection) |
| Boss | follows a circle of radius 1.15 around the centre, start angle 0, spin -35.8 degrees per second (counter-clockwise), the script moves her at up to 8 tiles per second, so she is on the circle. `orbit {radiusTiles 1.15, degreesPerSecond 35.8, direction "ccw", approachSpeedTilesPerSecond 8, initialPhaseDegrees 0}` (the start bearing applies only if she is at the centre or on the circle at entry; otherwise it is the bearing of her entry point: a difference). |
| Lantern | none in a damage phase |

### Fires

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| D1 | K | K-4 | 3 shots, gap 120 (a ring of 3) | 0.8 | 0 | `spike`: 270, then +60, -30, +60, -30 ... (270, 330, 300, 360, 330, 390, 360 ...) | the boss | two attacks, because the turns alternate: even volleys 270, 300, 330 ... and odd volleys 330, 360, 390 ... both +30 per 1.6 s. `ring {arms 3, emitterRadiusTiles 0, initialPhaseDegrees 270 / 330, perVolleyAdvanceDegrees 30}`, `cadence {shotsPerBurst 1, cooldownAfterLastShotSeconds 1.6, initialDelaySeconds 0 / 0.8}` |
| D2 | K | K-2 or K-3 (equal chance, drawn once per dome) | 18 single shots of the 24 slots (15 degrees apart) | the first dome at 2.6, then every 1.8 s, except that the gap after every 7th dome is 2.8 s: 2.6, 4.4, 6.2, 8.0, 9.8, 11.6, 13.4, 16.2, 18.0, 19.8, 21.6, 23.4, 25.2, 27.0, 29.8, 31.6, 33.4, 35.2, 37.0, 38.8, 40.6, 43.4 | 2.6 | slot k: bearing `a = 15 k`; heading `a + 135` (K-2) or `a + 225` (K-3). Slots `gapA .. gapA + 2` and `gapB .. gapB + 2` are left out (`gapA` an even number 0..22, equal chance; `gapB = (gapA + 12) mod 24`) | on a circle of radius 12 around the boss's position at that moment (12 tiles is outside the arena, so the shots arrive curving inward) | `ring {arms 24, emitterRadiusTiles 12, initialPhaseDegrees 0, shotHeadingOffsetDegrees 135 / 225, gapSectorsDegrees (the slots of gapA and gapB)}` inside a `one-of` of 24 rings (12 values of gapA times two shots), fired by the boss herself; the times are a 7-cycle, so `marks {bursts [[2.6, 4.4, 6.2, 8.0, 9.8, 11.6, 13.4]], periodSeconds 13.6}`. The dome's gap and shot kind are shared with D3: **gap G3** |
| D3 | K | the same shot and gap as D2 | the same 18 shots | the same dome times plus 0.2 | 2.8 | slot bearing `a = 15 k + 7.5`, heading `a + 135` or `a + 225` | around the **captured** place of D2 (the boss has moved 0.14 tiles by then: ignored) | a second ring attack with `initialPhaseDegrees 7.5` and `initialDelaySeconds 2.8`, `marks` shifted by 0.2. Same gap G3: two attacks draw their own random choice, so their gaps and shot kinds disagree |
| D4 | none: the script adds an invisible marker ("MV Telegraph 1", `Size -1`, no drawing) at the boss's place for 1.0 s per dome | | | | | | | **omit**: it has no picture |
| D5 | HA at radius 6, angle `30 + 100 j` (`j` = 0, 1, 2 ... for each mark) | HA-12 | 5 pairs of 2 shots, gap 15, pair `p` starts at `-15 + 72 p` (-15, 57, 129, 201, 273), so the shots are at -15, 0, 57, 72, 129, 144, 201, 216, 273, 288 | marks every 2.81 from 8.45 | mark + 1.38 (9.83, 12.64, 15.45 ... 40.74) (12 marks fit in 43.5 s) | as left | the helper's point, which is 18 different points (angle `30 + 100 j`, repeating every 18 marks); all 18 are inside the arena | `ring {arms 5, emitterRadiusTiles 0, initialPhaseDegrees -7.5, armPattern spread {shots 2, arcDegrees 15}}`, `volleyOrigins {positionsTiles [18 points at radius 6, angle 30 + 100 j], selection "cycle"}`, `cadence {shotsPerBurst 1, cooldownAfterLastShotSeconds 2.81, initialDelaySeconds 9.83}`. No helper enemy is needed |
| D6 | the same HA | HA-13 | 12 single shots, gap 30 (a ring) | 2.81 | mark + 1.58 (10.03 ...) | start 180 | the same point as D5 for that mark | `ring {arms 12, emitterRadiusTiles 0, initialPhaseDegrees 180}`, the same `volleyOrigins` list, `initialDelaySeconds 10.03`. Both attacks cycle the same list from index 0, so a mark's two fires use one point |

The helper is drawn for 1.8 s with the style "KaguyaHelper" (a visible object at its point) and removed at mark + 1.8; nothing else fires from it. The dungeon document says the mark helper "appears where the boss is": the script puts it on the circle of radius 6, not at the boss. **The script wins.**

Differences to record: (1) the dome's random choice is shared by two rings in the script (G3); (2) if D5 and D6 use origins without a helper, the helper's picture is gone (a hidden helper keeps it only if B draws one); (3) "Thunder Dome" is listed in the plan's Suspected Gaps for "helpers that appear where the boss is": in the script that is not so (the domes use the boss's own position, and the marks use fixed points), so **no engine change is needed for it**.

## 3. Chorus Of Thundering Drums (lantern)

| Item | Value |
| ---- | ----- |
| Kind, clock | lantern, `exitAfterClockSeconds: 60` |
| Conditions kept on the player | none that exist here (script: Pet Stasis, In Combat) |
| MV-5 variant | none: the script has one version of this phase |
| Boss | follows a circle of radius 0.49, start 0, spin -45.9 (counter-clockwise): `orbit {radiusTiles 0.49, degreesPerSecond 45.9, direction "ccw", approachSpeedTilesPerSecond 8, initialPhaseDegrees 0}` |
| Lantern | walks at 3 tiles per second toward a circle of radius 3.6, start -74, spin +29.1 (clockwise). From the centre it reaches the circle after 1.5 s. Ours: `orbit {radiusTiles 3.6, degreesPerSecond 29.1, direction "cw", approachSpeedTilesPerSecond 3, initialPhaseDegrees -74}`, born by `offsets-from-owner` at (0.99, -3.46) on the circle: the first 1.5 s of walking are skipped (a difference) |
| Sets | three drums at a time, on a circle of radius 10 (outside the arena) at bearings `setAngle + 120 i`, every 15.1 s from 0.06 (0.06, 15.16, 30.26, 45.36). `setAngle` is `20 x` (0..5, equal chance) for sets 0, 2 and 3, and set 1 is set 0 plus 60. Each set removes the last. |
| Sets, our fields | a sub-phase for each set (`durationSeconds 15.1`; 4 fit 60 s): their attacks restart at entry, so the times below are the times from the set. `setAngle` of each set is one fixed pick (set 1 = set 0 + 60 exact). The script's random angle is lost: **gap G6** (small) |

### Fires (times are from the set, `t0`)

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| C1 | K | K-30 | 4 shots, gap 90 (a ring of 4) at a random start `a`, plus a twin ring at `a - 10` (same `a`) | 2.0 | 1.6 | random `a` in 0..360 | the boss | `one-of` of N rings, each `ring {arms 4, emitterRadiusTiles 0, initialPhaseDegrees = a - 5, armPattern spread {shots 2, arcDegrees 10}}` (an arm fires the shots at `a - 10` and `a`: the twin ring in one volley), N phases 10 degrees apart (0..80); `cadence {shotsPerBurst 1, cooldownAfterLastShotSeconds 2.0, initialDelaySeconds 1.6}` |
| C2 | HD at centre | HD-2 (invisible) | 60 shots, gap 6, random | 13.7 | 0.2 | random | centre | **omit** (nothing a player sees or feels) |
| C3 | HA drum, r = 10 + 1.5 k | HA-31, the harmless warning | 1 shot each | at `t0 + 0.06`, `0.83`, `1.64`, `2.44` | | heading `b - 150` (`b` = the drum's bearing) | the points at radius `10 + 1.5 k` along `b`: k = 1 and 7 at 0.06 and 1.64, k = 4 and 10 at 0.83 and 2.44 (radii 11.5, 20.5, 16, 25) | four attacks `ring {arms 3, emitterRadiusTiles 11.5 / 20.5 / 16 / 25, initialPhaseDegrees setAngle, shotHeadingOffsetDegrees -150}` on a hidden enemy at the centre, `marks {bursts [[0.06, 1.64]] or [[0.83, 2.44]]}`; the projectile has `damageHp 0` (gap G2) |
| C4 | HA drums | HA-28 | 1 shot per drum | 0.6 | 3.0 | heading `b - 150` | radius 11.5 (k = 1) | `ring {arms 3, emitterRadiusTiles 11.5, initialPhaseDegrees setAngle, shotHeadingOffsetDegrees -150}`, `cooldownAfterLastShotSeconds 0.6`, `initialDelaySeconds 3.0` |
| C5 | HA drums | HA-29 | 1 shot per drum | 0.6 | 3.2 | `b - 150` | radius 13 (k = 2) | same, `emitterRadiusTiles 13`, `initialDelaySeconds 3.2` |
| C6 | HA drums | HA-30 | 1 shot per drum, k = 3, 5, 7, 9 together | 0.8 | 3.0 | `b - 150` | radii 14.5, 17.5, 20.5, 23.5 | four attacks, same, one for each radius, `cooldownAfterLastShotSeconds 0.8`, `initialDelaySeconds 3.0` |
| C7 | HA drums | HA-30 | 1 shot per drum, k = 4, 6, 8, 10 together | 0.8 | 3.4 | `b - 150` | radii 16, 19, 22, 25 | four attacks, `initialDelaySeconds 3.4` |
| C8 | HA drum at its point (r = 10, bearing `b`) | HA-37 | on every second volley one single shot, on the others a pair of 2 shots, gap 30 | 2.0 | 0.2 | single: `b + 180 + u`, `u` random in -30..30; pair: `b + 180 - 15 + v` and `b + 180 + 15 + v`, `v` random in -8..8 (the pair is centred on `b + 180 + v`) | the drum's point | two attacks, each with `cooldownAfterLastShotSeconds 4.0`: the single at `initialDelaySeconds 0.2` and the pair at 2.2. The single is `ring {arms 3, emitterRadiusTiles 10, initialPhaseDegrees setAngle, shotHeadingOffsetDegrees 180, armPattern scatter {shots 1, coneDegrees 60}}`, the pair a `one-of` of rings with `armPattern spread {shots 2, arcDegrees 30}` at centre offsets -8, -4, 0, 4, 8 (B checks that an arm's scatter and spread are centred on the arm's heading) |
| C9 | HB, three helpers born at 7.45 s on a circle of radius 8 at angle `ringStart + 120 i` (`ringStart` = the first set's angle) and turning +19.3 degrees per second (clockwise) | | | | | | | the helpers are three hidden enemies: `orbit {radiusTiles 8, degreesPerSecond 19.3, direction "cw", startAfterSeconds 7.45, initialPhaseDegrees ringStart + 120 i}` spawned at phase entry at (8 cos, 8 sin) of that angle (east and west of x = 7.5 clamp by up to 0.5 tile: a difference) |
| C10 | HB, one helper per beat in turn (helper 0, 1, 2, 0, 1 ...), and with equal chance a second one chosen at random from the three (the same helper twice counts once) | HB-10 | 18 shots, gap 20 (a ring of 18) | beat every 1.6 | 9.3 | start = the helper's bearing from the centre at that moment + `u`, `u` random 6..11 | the helper's point | per helper the round-robin share is exact: `ring {arms 18, emitterRadiusTiles 0, initialPhaseDegrees = ringStart + 120 i - 19.3 x 7.45 + 8.5, clockwiseDegreesPerSecond 19.3}` (the ring turns with the helper), `cooldownAfterLastShotSeconds 4.8`, `initialDelaySeconds 9.3 + 1.6 i`. `u` is a `one-of` of 6, 8.5, 11 degrees. The random extra fire is a second attack for each helper with `cooldownChoicesSeconds [3.2, 4.8, 6.4, 8.0, 9.6]`: its rate is about one fire per 9.6 s per helper (the script: one half-chance extra per beat among three helpers, about 1 per 9.6 s) but it is not tied to the beat (a difference, not a gap) |

The dungeon document says each drum "fires rings outward or inward": in the script the drums fire single slanted shots (30 degrees off the inward line), and the rings are the three helpers of C9 and C10. **The script wins.** Every drum shot starts outside the arena (radius 11.5 to 25).

## 4. Lightning Rod (damage)

| Item | Value |
| ---- | ----- |
| Kind, clock | damage, `exitAfterClockSeconds: 43.5`, `strikeClockMultiplier: 2` |
| Conditions kept on the player | none |
| MV-5 variant | the script draws one of three helper sets at random per phase: **own** (rods), **orbit**, **marks**. **Pick: orbit** (exact in data, no engine change; Sonic Projection takes "marks", so the boss's phases differ). Rows for the other two follow, so a different pick can be made without reading the script again. The dungeon document describes all three; the script agrees with it. |
| Boss | stands still at the centre for the whole phase (`stationary` at the centre; she is the shooter of every ring below that needs no helper) |
| Lantern | none in a damage phase |

### Fires common to every variant

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| L1 | H4 at centre | H4-0 | 4 single shots (a pinwheel, no turn) | 0.2 | 0.03 | headings 0, 90, 180, 270 | from (0, 11), (-11, 0), (0, -11), (11, 0) | `ring {arms 4, emitterRadiusTiles 11, initialPhaseDegrees 90, shotHeadingOffsetDegrees -90}`, `cooldownAfterLastShotSeconds 0.2`, `initialDelaySeconds 0.03` |
| L2 | H3 at centre | H3-4 | 4 single shots, "back" | 0.2 | 1.03 | the headings of L1 but each shot leaves from the other side of its line: point at angle `a - 90`, heading `a` | radius 10: (0, -10) heading 0, (10, 0) heading 90, (0, 10) heading 180, (-10, 0) heading 270 | `ring {arms 4, emitterRadiusTiles 10, initialPhaseDegrees -90, shotHeadingOffsetDegrees 90}`, `initialDelaySeconds 1.03` |
| L3 | H2 at centre | H2-13 | 4 single shots | 0.2 | 2.04 | as L1 | radius 9 | as L1 with `emitterRadiusTiles 9`, `initialDelaySeconds 2.04` |
| L4 | K | K-8 | 4 single shots, "back" | 0.2 | 3.25 | as L2 | radius 8 | as L2 with `emitterRadiusTiles 8`, `initialDelaySeconds 3.25`, fired by the boss at the centre |
| L5 | K | K-4 | 3 shots, gap 120 (a ring of 3) | alternately 1.81 and 1.41 after each volley (3.22 for two volleys) | 3.25 | `270`, then +60 and -30 alternately: 270 at 3.25, 330 at 5.06, 300 at 6.47, 360 at 8.28, 330 at 9.69 ... | the boss | two attacks: `ring {arms 3, emitterRadiusTiles 0, initialPhaseDegrees 270 / 330, perVolleyAdvanceDegrees 30}`, `cooldownAfterLastShotSeconds 3.22`, `initialDelaySeconds 3.25 / 5.06` |
| L6 | H1 x 3 on ring 1 | H1-13 (boomerang) | 1 shot each, heading toward the centre | 1.81 | 4.86 | bearing of the helper + 180 | helpers at radius 7.4, angles 0, 120, 240, turning -27.6 degrees per second (counter-clockwise) from 4.0 s | no helper: `ring {arms 3, emitterRadiusTiles 7.4, initialPhaseDegrees 110.4, clockwiseDegreesPerSecond -27.6, shotHeadingOffsetDegrees 180}` on the boss (the arms equal the helpers' bearings from 4.0 s, and the first fire is at 4.86), `cooldownAfterLastShotSeconds 1.81`, `initialDelaySeconds 4.86` |
| L7 | H1 x 3 on ring 2 | H1-6 | 2 shots, gap 70, from each of three points | 3.6 | 6.67 | bearing of the helper + 145 and + 215 | helpers at radius 7.7, angles -80, 40, 160 (made at 1.64, standing until 6.0), then turning +27.6 (clockwise); the shots leave from the points at radius 7.5, 8.5 and 9.5 along the helper's bearing | three attacks, one for each radius: `ring {arms 3, emitterRadiusTiles 7.5 / 8.5 / 9.5, initialPhaseDegrees -245.6 (= -80 - 27.6 x 6.0), clockwiseDegreesPerSecond 27.6, shotHeadingOffsetDegrees 180, armPattern spread {shots 2, arcDegrees 70}}`, `cooldownAfterLastShotSeconds 3.6`, `initialDelaySeconds 6.67` |

L6 and L7 need no helper enemy: their helpers only carry the position, and the ring turns by the same rate. The helpers of ring 1 stand at x = 7.4, 0.1 tile inside the wall, and are drawn nowhere.

### Variant "orbit" (pick)

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| L8 | three HA helpers | HA-4, HA-5, HA-6, HA-7 and HA-20 | 1 shot each | 2.017 | 6.65 (the three helpers are made at 6.65 and fire 1 ms later) | bearing of the helper + 155 | helpers on a circle of radius 12 (outside the arena) at angles 0, 120, 240 plus 28.65 degrees per second (clockwise) from 6.65 | five attacks `ring {arms 3, emitterRadiusTiles 12, initialPhaseDegrees -190.52 (= -28.65 x 6.65), clockwiseDegreesPerSecond 28.65, shotHeadingOffsetDegrees 155}`, `cooldownAfterLastShotSeconds 2.017`, `initialDelaySeconds 6.65`. HA-20 is a harmless warning that the converter refuses (gap G4): leave it out or write its path by hand |
| L9 | the same helpers | HA-8, HA-9, HA-10, HA-11 and HA-17 | 1 shot each | 2.017 | 6.65 | bearing + 205 | the same | five attacks as L8 with `shotHeadingOffsetDegrees 205`. HA-17 is refused too (G4) |

### Variant "marks"

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| L10 | an HA helper | HA-12 | 5 pairs of 2 shots, gap 15, pair `p` at `-15 + 72 p` | 2.825 | 9.48 + 1.42 = 10.9 | as the Thunder Dome mark D5 | the helper at radius 6 and angle `270 + 100 j` (`j` = 0, 1, 2 ... one for each mark), 18 distinct points | the same fields as D5 with `volleyOrigins` from angle 270 and `cooldownAfterLastShotSeconds 2.825`, `initialDelaySeconds 10.9` |
| L11 | the same helper | HA-13 | 12 shots, gap 30, from 180 | 2.825 | 9.48 + 1.62 = 11.1 | 180 | same point | the same fields as D6 with `initialDelaySeconds 11.1` |

The helper is removed 2.02 s after its mark. Its picture, as in Thunder Dome, is a visible "KaguyaHelper" style in the script (the Sonic Projection and Thunder Dome marks use the same).

### Variant "own" (not picked)

| # | Shooter | Shot | What | Time | Engine field |
| - | ------- | ---- | ---- | ---- | ------------ |
| L12 | none (three HA helpers at radius 12, angles 0, 120, 240, made at 6.87; they fire nothing) | | a marker only | 6.87 | omit |
| L13 | a rod: an HB helper at radius 12, angle `b` | HB-3 | 1 shot toward the centre, heading `bolt = b + 180 + 10 n`, `n` an integer -3..3 | rod time + 0.2 | `volleyOrigins` (the rod's point) with a fixed `bolt`; the random `b` and `n` are **gap G1** |
| L14 | the same rod | HB-4 (stationary, 2.0 s) | 16 single shots, shot `k` (k = 1..16) at the point `rod + 1.49 k` along `bolt`, heading `b + 180` (it does not move) | rod time + 0.2 + 0.4 (k - 1): 0.2, 0.6 ... 6.2 | a stationary shot (G4: speed 0 is refused; `linear` with `speedTilesPerSecond 0.05`, `rangeTiles 0.1` lasts 2.0 s and is the nearest data-only way); positions in a `volleyOrigins` list walked by `cycle` and `marks`; random lines are **gap G1** |
| L15 | the arena | | rods: three at once at 6.87 (b = 0, 120, 240), then a delay of a random 0.2 to 3.0 s, then one rod (25%: two) at a random `b` in 0..360, until the phase ends; each rod's helper is removed 6.3 s after it appears | 6.87 and later | `marks`/`cooldownChoicesSeconds` can set the pauses; the random line is **gap G1**: smallest change, `volleyOrigins.lines` |

If "own" is picked, G1 applies in this phase (it is in the plan's list). The nearest data-only way is a fixed list of 12 to 24 rods (angles 30 degrees apart), each its own attack with its 16 trail points and its pauses taken from `cooldownChoicesSeconds`, which loses the random line.

## 5. Sonic Projection (damage)

| Item | Value |
| ---- | ----- |
| Kind, clock | damage, `exitAfterClockSeconds: 43.5`, `strikeClockMultiplier: 2` |
| Conditions kept on the player | none |
| MV-5 variant | the same random helper set as Lightning Rod (own, orbit, marks). **Pick: marks**, because Lightning Rod took orbit and marks needs no engine change. The "own" variant (lightning lines with Stunned) is listed below; it needs G1, and its Stunned is dropped as the plan says. |
| Boss | follows a circle of radius 2.4, start 0, spin -31 (counter-clockwise): `orbit {radiusTiles 2.4, degreesPerSecond 31, direction "ccw", approachSpeedTilesPerSecond 8, initialPhaseDegrees 0}` |
| Lantern | none in a damage phase |

### Fires common to every variant

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| S1 | four H2 helpers, all fire at each time | H2-12 | 1 shot each | 0.4 | 0.4 | 0 (east) | x = -8 (outside the wall at x = -7.5) at y = -10, -8, 7, 9; the shots fly east along these rows | omit the y = -10 shooter: its row cannot touch the player (half-height 9). Three attacks, each `volleyOrigins {positionsTiles [{-8, y}]}`, `ring {arms 1, emitterRadiusTiles 0, initialPhaseDegrees 0}`, `cooldownAfterLastShotSeconds 0.4`, `initialDelaySeconds 0.4` |
| S2 | four H3 helpers | H3-3 | 1 shot each | 0.4 | 0.4 | 180 (west) | x = 8 at y = -9, -7, 8, 10 | omit y = 10 (outside); three attacks with `initialPhaseDegrees 180`, x = 8 |
| S3 | K | K-6 or K-7 or K-5, one at random (equal chance) each time | K-6: 10 shots gap 36; K-7: 9 shots gap 40; K-5: 12 shots gap 30 (all full rings) | 1.41 | 1.22 | random start in 0..360 | the boss | three attacks, one for each shot, with `ring {arms 10 / 9 / 12, emitterRadiusTiles 0}` inside a `one-of` of rings at N phases (a ring of `n` arms only needs `360 / n` degrees of phase) and the kinds taken in turn: `cooldownAfterLastShotSeconds 4.23`, `initialDelaySeconds 1.22 / 2.63 / 4.04`. The random order of the three kinds is lost: **gap G8** (the shot and its count are drawn together) |
| S4 | the boss's six hex helpers (below) | H1-10 | 1 shot per hex, heading toward the centre | 3.42 | 2.17 + 0.2 = 2.37 | `b + 180` where `b = turn + 60 i`, `i` = 0..5, `turn` = 0, 20 or 40 (equal chance, drawn once for the six) | the hex point at radius 12 and angle `b` | `ring {arms 6, emitterRadiusTiles 12, initialPhaseDegrees 0, perVolleyAdvanceDegrees 20, shotHeadingOffsetDegrees 180}`, `cooldownAfterLastShotSeconds 3.42`, `initialDelaySeconds 2.37`: the turn runs 0, 20, 40, 60 (= 0 for six arms), so the cycle is exact and only the random order is lost (G6) |
| S5 | the same hexes | H1-11 | 1 shot per side | 3.42 | 2.37 | heading `b + 180` | 0.6 tile to the left and right of the hex point (perpendicular to `b`) | two attacks, `ring {arms 6, emitterRadiusTiles 12.015, initialPhaseDegrees +2.862 / -2.862, perVolleyAdvanceDegrees 20, shotHeadingOffsetDegrees 177.138 / 182.862}` (the point is 12.015 from the centre at `b` plus or minus 2.862 degrees, and the heading stays `b + 180`) |
| S6 | the same hexes | H1-12 | 1 shot per side | 3.42 | 2.37 | heading `b + 180` | 1.2 tiles to each side | two attacks, `emitterRadiusTiles 12.06`, `initialPhaseDegrees +5.711 / -5.711`, `shotHeadingOffsetDegrees 174.289 / 185.711` |

The hex helpers live 0.6 s each (made at the time of the mark, fire 0.2 s later, are removed 0.6 s after). Nothing else uses them. S4 to S6 draw 30 shots per time (six hexes times five lines).

### Variant "marks" (pick)

| # | Shooter | Shot | Shots, gap | Every | First | Angle | Place | Engine field |
| - | ------- | ---- | ---------- | ----- | ----- | ----- | ----- | ------------ |
| S7 | an HA helper | HA-12 | 5 pairs of 2 shots (gap 15), pair `p` at `-15 + 72 p` | 2.825 | 9.48 + 1.42 = 10.9 | as D5 | radius 6, angle `270 + 100 j` (18 points) | as L10 |
| S8 | the same helper | HA-13 | 12 shots, gap 30, from 180 | 2.825 | 11.1 | 180 | same point | as L11 |

### Variant "orbit" (not picked)

Exactly L8 and L9 of Lightning Rod (the same helpers, times and shots, including HA-17 and HA-20 that the converter refuses: G4).

### Variant "own" (not picked)

| # | Shooter | Shot | What | Time | Engine field |
| - | ------- | ---- | ---- | ---- | ------------ |
| S9 | 4 HA sweep markers (they follow the lines), 4 HB at (+-8, +-10) and 8 HC at (+-8, -10, -3.3, 3.3, 10) | none | they fire nothing in this phase | 8.0 | omit |
| S10 | the arena | strike S | a vertical line at `x = wx`, every 1.8 s; a horizontal line at `y = wy`, every 2.0 s | 8.0, 9.8, 11.6 ... (20 vertical lines in 43.5 s) and 8.0, 10.0 ... (18 horizontal lines) | `bomb` attacks as R9: see below. G1 |

Sweep: `u = (T - 8.0)`, `wx` is a triangle wave of speed 3 between -7.8 and 7.8, 0 at `u = 0` and first moving west; `wy` is a triangle wave of speed 4 between -10 and 3.3, 0 at `u = 0` and first moving south. A line makes strikes in each of two sides (-1, +1) as two runners that step every 0.2 s and are 2 tiles apart: an inner runner and an outer one beyond it. In the arena (outer ones are outside it: omit): vertical line at `wx`: for side `s`, strike `k` (k = 0..9) at `y = s (9 - 2 k)`, time `t0 + 0.2 k` (10 per side, 20 per line); horizontal line at `wy`: strike `k` (k = 0..7) at `x = s (7 - 2 k)`, time `t0 + 0.2 k` (8 per side, 16 per line). Strike S: a telegraph at the point at `t`, a circle from `t + 0.2` (radius 0.8), at `t + 1.0` an area of radius 0.9: damage 80, **Stunned 1.0 s (does not exist here: dropped)**, armor-piercing; the lightning picture stays until `t + 3.2`. One `bomb`: `rangeTiles 0`, `travelSeconds 1.0`, `detonationRadiusTiles 0.9`, `damageHp 80`, no condition. Totals: 400 + 288 = 688 strikes in the arena, all in `volleyOrigins` lists with one attack for each runner kind, as in R9/R10. Nothing a player would notice is lost except Stunned.

<!-- END -->
