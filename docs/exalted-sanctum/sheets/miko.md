# Dancer Miko, Phases 2 To 7: Sheet

Source: the extract, Moonlight Village script (the dancer's phases, the shared helpers, the shot tables) and the shot XML. Values only, no script text. Where this sheet and a document differ, the script wins and the row says so.

Phase order and ids (phase 1 is done):

| # | Phase | Kind | Clock | Phase id |
| - | ----- | ---- | ----: | -------- |
| 2 | Nature's Cycle | damage | 43.5 s | `phase-2-natures-cycle` |
| 3 | Vestiges of Bygone Seasons | lantern | 60 s | `phase-3-vestiges-of-bygone-seasons` |
| 4 | Falling Petals | damage | 43.5 s | `phase-4-falling-petals` |
| 5 | Life's Everlasting Bloom | lantern | 60 s | `phase-5-lifes-everlasting-bloom` |
| 6 | Floral Burst | damage | 43.5 s | `phase-6-floral-burst` |
| 7 | Youthful Spring | damage | 43.5 s | `phase-7-youthful-spring` |

Damage phases: `exitAfterClockSeconds: 43.5`, `strikeClockMultiplier: 2`, no `playerConditions`, no lantern. Lantern phases: `exitAfterClockSeconds: 60`, `playerConditions: ["sick", "drought"]`, the lantern (`miko-lantern`) spawned for the phase with `surviveZone` as phase 1.

## Conventions Used By Every Row

Angles and positions follow the porting guide: 0 degrees east, 90 south, positive turns clockwise on screen; positions are tiles from the fight centre. Time is the script's milliseconds divided by 1000, with no tick rounding. Every row's `first` and `period` are from the phase's start. `v` is the number of the volley fired so far by that fire (0 for the first).

Shorthand for engine fields (all of them exist today; checked in `config/validate` and `simulation`):

| Shorthand | Expands to |
| --------- | ---------- |
| `CAD(p, f)` | `cadence {shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: p, initialDelaySeconds: f}` |
| `MARKS(f, p, stop)` | `marks {bursts: [[f]], periodSeconds: p, stopAfterSeconds: stop}`: a volley at `f`, then every `p`, no new volley after `stop`. This is the data-only way to write the script's `Till`. A list such as `bursts: [[t0, t1, t2]]` is a volley at each of those offsets |
| `FAN(n, g, c)` | `pattern {kind: "spread", shots: n, arcDegrees: g * (n - 1), aim: "fixed", fixedBearingDegrees: c, emitterRadiusTiles: 0}`, where `c` is the first shot's angle plus `g * (n - 1) / 2` (the script's fan is not centred) |
| `RING(n, r, ph, spin)` | `pattern {kind: "ring", arms: n, emitterRadiusTiles: r, initialPhaseDegrees: ph, clockwiseDegreesPerSecond: spin}`. A script volley of `n` shots with gap `360 / n` is this ring, `ph` its first angle |
| `RANDOM-RING(n, r)` | the script's `Random()` on a full circle: `pattern {kind: "one-of", patterns: [RING(n, r, 0, 0), RING(n, r, 360/n/k, 0), ...]}` with `k` entries at evenly spaced phases covering one arm spacing. This sheet uses `k = 6` unless a row says otherwise |
| `FAN-ARM(n, g)` | `armPattern {kind: "spread", shots: n, arcDegrees: g * (n - 1)}` on a `ring`: a fan whose centre turns by `perVolleyAdvanceDegrees` each volley |
| `HOST` | the centre host: a hidden enemy (`drawAs: "hidden"`, `movement {kind: "stationary"}`, tiny `body`) of archetype `miko-host`, one phase per Miko phase, spawned by the Miko phase with `spawns {archetype: "miko-host", count: 1, despawnOnExit: true, startPhaseIndex: <its phase>, placement {kind: "arena-ring", ringRadiusFraction: 0.001}}`. It stands about 0.009 tiles from the centre, which no row can show. A fire "from Helper N at the centre" is an attack of this host. Hosts count against `maxConcurrentMinions` of the encounter (now 1, which the lantern already uses), so each phase says how many it needs |

A script volley is all shots at once, with only the angles different. A `ring` with `armPattern` or a `spread` spawns the shots of a fan at the same point only when `emitterRadiusTiles` is 0. A fan from a helper that stands on a circle (emitter radius above 0) is therefore one attack per shot angle, with `shotHeadingOffsetDegrees` giving each angle. Rows say "one attack per angle" where this applies.

Shots are named by the id in the Shots section, `miko-<shooter><id>` (`d` is the dancer's own table, `h1`, `h2`, `h3`, `ha`, `hb` are the helpers' tables). The script takes a shot's id from the shooter's own table: the helper's table for a helper's shot, the dancer's for the dancer's.

`aim: "front"` is the heading of the enemy that fires. For the orbiting dancer it is the tangent: bearing plus 90 for a clockwise orbit, bearing minus 90 for a counter-clockwise one. A script angle "bearing + rel" is therefore `offsetDegrees: rel - 90` (clockwise) or `rel + 90` (counter-clockwise). The heading is only the tangent once she is on the ring, so a row marks where she is still walking.

## 2. Nature's Cycle (damage, 43.5 s)

Variant of the shared ring `MikoRing`: **variant 1** (HA 38, a ring of four). One of four is drawn per run in the script; MV-5 fixes one per phase, and a boss's phases use different ones (this phase 1, Falling Petals 2, Floral Burst 4; variant 3 is unused because its shots need the random texture and a 10-leg path, see G3).

Conditions on the player: none.

**Boss movement.** She orbits the centre at radius 6.1 tiles, 360/13 = 27.692 degrees per second, clockwise, starting at her own bearing. Entering from phase 1 she is at the centre, so the script's start bearing is 0 and she walks out at 8 tiles per second to follow the moving point. Engine: `movement {kind: "orbit", radiusTiles: 6.1, degreesPerSecond: 27.692, direction: "cw", approachSpeedTilesPerSecond: 8}`. At distance 0 the engine starts from bearing 0 as well (`movementPhaseRadians` is 0 on phase entry), so no `initialPhaseDegrees`.

**Host needed:** one `HOST` (the centre fires and the ring). Minions: 1. Lantern: none.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| N1 | dancer | Miko 22 `miko-d22` | 2 x 20 | 0.6 | 0 | first shot at `190 - 16.7 * v` | the dancer | end of phase | boss attack. `pattern {kind: "ring", arms: 1, emitterRadiusTiles: 0, initialPhaseDegrees: 200, clockwiseDegreesPerSecond: 0, perVolleyAdvanceDegrees: -16.7, armPattern: FAN-ARM(2, 20)}`, `CAD(0.6, 0)`. The fan centre is the first angle plus 10, so `200 - 16.7 v` |
| N2 | dancer | Miko 23 `miko-d23` | 10 x 36 | 1.4 | 1.8 | full circle, a new random start each volley | the dancer | end of phase | boss attack. `RANDOM-RING(10, 0)` (arm spacing 36, entries 0, 6, 12, 18, 24, 30), `CAD(1.4, 1.8)` |
| N3 | dancer | Miko 24 `miko-d24` | 10 x 36 | 1.4 | 1.8 | as N2, its own random start | the dancer | end of phase | boss attack, same fields as N2 with `miko-d24`. The two circles are drawn independently in the script and here (two attacks, two selection draws) |
| N4 | Helper 1 (centre) | Helper 1:16 `miko-h1-16` | 3 x 120 | 0.2 | 0 | full circle of three, first angle `359 + 10 v` | the centre | end of phase | HOST attack. `RING(3, 0, 359, 0)` with `perVolleyAdvanceDegrees: 10`, `CAD(0.2, 0)` |
| N5 | Helper 1 (centre) | Helper 1:17 `miko-h1-17` | 5 singles, one per point | 0.2 | 0 | outward, at `a + 72 k` with `a = 5 + 5 v`, k = 0..4 | five points on radius 7 around the centre at bearing `a + 72 k` | end of phase | HOST attack. `RING(5, 7, 5, 0)` with `perVolleyAdvanceDegrees: 5` and no heading offset (heading is the bearing: outward), `CAD(0.2, 0)`. The shots start at the radius, outside the arena on the long sides (arena half-height 9, half-width 7.5), as phase 1's radius-12 bolts do |
| N6a | Helper A (ring of 4, variant 1) | HA 38 `miko-ha38` | 2 x 20 (shot 1: bearing -154) | 2.0 | 7.0 | the helper's bearing from the centre plus -154, and plus -134 for the second shot | four helpers on radius 10 at `45 + 90 i - 18.7 s` (i = 0..3, s seconds since the phase began), counter-clockwise at 18.7 degrees per second | end of phase | HOST attack, **one attack per shot angle**: `RING(4, 10, 45, -18.7)` with `shotHeadingOffsetDegrees: -154`, `CAD(2.0, 7.0)` |
| N6b | same | HA 38 | second shot of N6a | 2.0 | 7.0 | bearing plus -134 | same | end of phase | HOST attack: same as N6a with `shotHeadingOffsetDegrees: -134` (same epoch, so the same ring phase) |

Script fires: 6 (N1, N2, N3, N4, N5, N6). Engine attacks: 7.

Notes:
- N2 and N3: the script draws `Random(0, 360)` per shot, but a full circle of 10 repeats every 36 degrees, so six phases between 0 and 36 lose nothing a player can tell except the 6-degree steps.
- N6: the helper ring turns by -18.7 degrees per second whatever the volley, so it is a ring with a spin, not a per-volley advance.
- MikoRing's first fire is 7.0 s here (Floral Burst: 8.0 s).

## 3. Vestiges Of Bygone Seasons (lantern, 60 s)

MV-5: this phase has no `MikoRing` (the script gives it none), so no variant is drawn.

Conditions on the player: `playerConditions: ["sick", "drought"]`.

**Boss movement.** The script walks her toward (0, -5.4) at 3 tiles per second for the first 1.8 s, then she follows a point on a circle of radius 5.45 starting at bearing -90, clockwise, 31.2 degrees per second, at 8 tiles per second. Engine, smaller option: `movement {kind: "orbit", radiusTiles: 5.45, degreesPerSecond: 31.2, direction: "cw", approachSpeedTilesPerSecond: 8}`. She enters from phase 2 at radius 6.1, so she is on the ring within 0.1 s and goes round from her own bearing; the script's point is at bearing `-90 + 31.2 (t - 1.8)`, so she is a constant angle off the script's place (the fires below aim relative to her, so the shapes are unchanged). Exact version, if wanted: `subPhases` of 1.8 s with `movement {kind: "move-to-point", target: {x: 0, y: -5.4}, speedTilesPerSecond: 3}`, then the orbit; the engine still starts the orbit from her own bearing (`initialPhaseDegrees` only applies at distance 0), so this changes only the first 1.8 s.

**Lantern movement.** The script does not move the lantern: it stays at the centre. Engine: the lantern's phase for Vestiges has `movement {kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 100}`; it is spawned at the dancer (`offsets-from-owner`, offset 0, 0, `startPhaseIndex` of that lantern phase) and is at the centre a few frames later. Hold the lantern phase with `exitAfterSeconds: null`.

**Hosts needed:** none. Droppers and walkers fire from the boss's attacks with `volleyOrigins` (arena-relative points, as phase 1's petal columns do). Minions: 1 (the lantern), so `maxConcurrentMinions` stays 1.

Shorthand for this phase (every row is a boss attack):

- `DROP(id, first, x)`: `projectile miko-h3-<id>`, `pattern {kind: "scatter", shots: 1, coneDegrees: 14, aim: "fixed", fixedBearingDegrees: 90, emitterRadiusTiles: 0}`, `volleyOrigins {positionsTiles: [{x, y: -10}], jitterTiles: 0, jitterSteps: 1}`, `cadence {shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownChoicesSeconds: [1, 1.5, 2, 2.5, 3], initialDelaySeconds: first}`. The script draws the angle once per shooter in 83..97 and keeps it; the scatter draws a new one each shot (G2).
- `WALK1(id, first, lo, hi)`: a single shot per volley at a fixed random angle in 79..101: `projectile miko-<h1|h2>-<id>`, `pattern {kind: "scatter", shots: 1, coneDegrees: 22, aim: "fixed", fixedBearingDegrees: 90, emitterRadiusTiles: 0}`, `volleyOrigins WALKX`, cadence with `cooldownChoicesSeconds` five evenly spaced values from `lo` to `hi`, `initialDelaySeconds: first`.
- `WALK2(id, first, lo, hi)`: two shots 30 degrees apart, first shot at a random angle in 50..70 (the fan centre is 65..85): `pattern {kind: "one-of", patterns: [FAN(2, 30, 65), FAN(2, 30, 70), FAN(2, 30, 75), FAN(2, 30, 80), FAN(2, 30, 85)]}`, the rest as `WALK1`.
- `WALKX`: `volleyOrigins {positionsTiles: [{x: -6.5, y: -10}, {x: -5.5, y: -10}, ... {x: 6.5, y: -10}] (14 points, one tile apart), selection: "random", jitterTiles: 0, jitterSteps: 1}`. The script's walker slides along y = -10 as a triangle wave between x = -6.5 and 6.5 at 2.5 tiles per second (G4).

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| V1 | dancer | Miko 22 `miko-d22` | 2 x 20 | 0.6 | 1.8 | first shot at `b - 10` (the fan is centred on her bearing `b` from the centre, outward) | the dancer | no new volley at 9.4 s or later (last at 9.0) | `pattern {kind: "spread", shots: 2, arcDegrees: 20, aim: "front", offsetDegrees: -90, emitterRadiusTiles: 0}` (heading is the tangent, bearing + 90, once she is on the ring), `MARKS(1.8, 0.6, 9.4)` |
| V2 | dancer | Miko 26 `miko-d26` | 2 x 20 | 0.4 | 9.4 | first shot at `b - 10`, centred on `b` | the dancer | end of phase | as V1 with `miko-d26`, `CAD(0.4, 9.4)` |
| V3 | dancer | Miko 27 `miko-d27` | 3 x 25 | 0.4 | 9.4 | first shot at `b - 25`, centred on `b` | the dancer | end of phase | `pattern {kind: "spread", shots: 3, arcDegrees: 50, aim: "front", offsetDegrees: -90, emitterRadiusTiles: 0}`, `CAD(0.4, 9.4)` |
| V4 | dancer | Miko 27 | 3 x 35 | 2.6 | 1.8 | first shot at `b + 145`: centred on the centre of the arena (`b + 180`) | the dancer | end of phase | `pattern {kind: "spread", shots: 3, arcDegrees: 70, aim: "arena-center", emitterRadiusTiles: 0}`, `CAD(2.6, 1.8)`. Exact: `arena-center` is the bearing from the dancer at the moment of firing, the same as the script's |
| V5 | dancer | Miko 27 | 2 x 35 | 2.6 | 2.2 (0.4 after V4) | first shot at the bearing read when it fires, plus 162.5: centred on the arena centre | the dancer | end of phase | `pattern {kind: "spread", shots: 2, arcDegrees: 35, aim: "arena-center", emitterRadiusTiles: 0}`, `CAD(2.6, 2.2)` |
| V6 | dancer | Miko 27 | 3 x 35 | 2.6 | 10.4 (0.8 after V4's volley at 9.6) | as V4, bearing read when it fires | the dancer | end of phase | as V4 with `CAD(2.6, 10.4)`. The script adds this volley only to V4's volleys at 9.4 s or later (9.6, 12.2, ...), so the first is at 10.4 |
| V7 | Helper 3 at (-6.5, -10) | Helper 3:12 `miko-h3-12` | 1 | random 1 to 3 | 0.2 | fixed random in 83..97 (down) | (-6.5, -10) | end of phase | `DROP(12, 0.2, -6.5)` (shot is G3: wave plus slow-down) |
| V8 | Helper 3 at (-6.5, -10) | Helper 3:9 `miko-h3-9` | 1 | random 1 to 3 | 0.4 | as V7 | (-6.5, -10) | end of phase | `DROP(9, 0.4, -6.5)` |
| V9 | Helper 3 at (-6.5, -10) | Helper 3:10 `miko-h3-10` | 1 | random 1 to 3 | 0.6 | as V7 | (-6.5, -10) | end of phase | `DROP(10, 0.6, -6.5)` (damage 0, bleeding 2) |
| V10 | Helper 3 at (-6.5, -10) | Helper 3:11 `miko-h3-11` | 1 | random 1 to 3 | 0.8 | as V7 | (-6.5, -10) | end of phase | `DROP(11, 0.8, -6.5)` |
| V11 | Helper 3 at (6.5, -10) | Helper 3:12 | 1 | random 1 to 3 | 0.2 | as V7 | (6.5, -10) | end of phase | `DROP(12, 0.2, 6.5)` |
| V12 | Helper 3 at (6.5, -10) | Helper 3:9 | 1 | random 1 to 3 | 0.4 | as V7 | (6.5, -10) | end of phase | `DROP(9, 0.4, 6.5)` |
| V13 | Helper 3 at (6.5, -10) | Helper 3:10 | 1 | random 1 to 3 | 0.6 | as V7 | (6.5, -10) | end of phase | `DROP(10, 0.6, 6.5)` |
| V14 | Helper 3 at (6.5, -10) | Helper 3:11 | 1 | random 1 to 3 | 0.8 | as V7 | (6.5, -10) | end of phase | `DROP(11, 0.8, 6.5)` |
| V15 | Helper 1 (walker 1) | Helper 1:23 `miko-h1-23` | 1 | random 1.0 to 3.2 | 0.47 | fixed random 79..101 | the walker at fire time | end of phase | `WALK1(h1-23, 0.47, 1.0, 3.2)`, choices `[1, 1.55, 2.1, 2.65, 3.2]` |
| V16 | Helper 1 (walker 1) | Helper 1:23 | 2 x 30 | random 1.0 to 3.2 | 1.07 | first shot random 50..70 | the walker | end of phase | `WALK2(h1-23, 1.07, 1.0, 3.2)` |
| V17 | Helper 1 (walker 1) | Helper 1:24 `miko-h1-24` | 1 | random 1.0 to 3.2 | 0.66 | fixed random 79..101 | the walker | end of phase | `WALK1(h1-24, 0.66, 1.0, 3.2)` |
| V18 | Helper 1 (walker 1) | Helper 1:24 | 2 x 30 | random 1.0 to 3.2 | 0.66 | first shot random 50..70 | the walker (same moment and place as V17) | end of phase | `WALK2(h1-24, 0.66, 1.0, 3.2)` |
| V19 | Helper 1 (walker 1) | Helper 1:25 `miko-h1-25` | 1 | random 1.0 to 3.2 | 0.87 | fixed random 79..101 | the walker | end of phase | `WALK1(h1-25, 0.87, 1.0, 3.2)` |
| V20 | Helper 1 (walker 1) | Helper 1:26 `miko-h1-26` | 2 x 30 | random 1.0 to 3.2 | 0.47 | first shot random 50..70 | the walker | end of phase | `WALK2(h1-26, 0.47, 1.0, 3.2)` (shot is G3) |
| V21 | Helper 2 (walker 2) | Helper 2:22 (= Helper 1:23) `miko-h1-23` | 1 | random 1.4 to 4.2 | 8.4 + random 0..1.4 | fixed random 79..101 | walker 2 at fire time: the triangle wave 1.6 s behind walker 1 | end of phase | `WALK1(h1-23, 9.1, 1.4, 4.2)`, choices `[1.4, 2.1, 2.8, 3.5, 4.2]`; random first replaced by its mean 9.1 (G1) |
| V22 | Helper 2 (walker 2) | Helper 2:22 | 2 x 30 | random 1.4 to 4.2 | 8.4 + random 0..1.4 | first shot random 50..70 | walker 2 | end of phase | `WALK2(h1-23, 9.1, 1.4, 4.2)` |
| V23 | Helper 2 (walker 2) | Helper 2:23 (= Helper 1:24) `miko-h1-24` | 1 | random 1.4 to 4.2 | 8.4 + random 0..1.4 | fixed random 79..101 | walker 2 | end of phase | `WALK1(h1-24, 9.1, 1.4, 4.2)` |
| V24 | Helper 2 (walker 2) | Helper 2:23 | 2 x 30 | random 1.4 to 4.2 | 8.4 + random 0..1.4 | first shot random 50..70 | walker 2 | end of phase | `WALK2(h1-24, 9.1, 1.4, 4.2)` |
| V25 | Helper 2 (walker 2) | Helper 2:24 (= Helper 1:25) `miko-h1-25` | 1 | random 1.4 to 4.2 | 8.4 + random 0..1.4 | fixed random 79..101 | walker 2 | end of phase | `WALK1(h1-25, 9.1, 1.4, 4.2)` |
| V26 | Helper 2 (walker 2) | Helper 2:25 (= Helper 1:26) `miko-h1-26` | 2 x 30 | random 1.4 to 4.2 | 8.4 + random 0..1.4 | first shot random 50..70 | walker 2 | end of phase | `WALK2(h1-26, 9.1, 1.4, 4.2)` (shot is G3) |

Script fires: 26 (6 dancer, 8 droppers, 12 walker shooters). Engine attacks: 26 (V1 to V26, one each).

Notes:
- The script draws each dropper shooter's angle separately (the draw is inside the loop over its four shooters), so eight angles, not two. The document `moonlight-village.md` says "per helper"; the script says per shooter.
- V15 to V26: each walker has six shooters; the odd ones (second, fourth, sixth) fire two shots 30 degrees apart. V17 and V18 are the same moment (first 0.66 for both).
- Walkers stand at y = -10, one tile above the wall (arena half-height 9); the origins above are arena-relative points, so the shots start there as in the script.
- V1 stops by `MARKS`; no sub-phase is needed, so no clock restarts on the dancer's other attacks.

## 4. Falling Petals (damage, 43.5 s)

MV-5 variant of `MikoRing`: **variant 2** (HA 22, a ring of two).

Conditions on the player: none.

**Boss movement.** The script gives her no lead path: she walks at 2.5 tiles per second to a random point `Off(r, a)` from the centre with `r` drawn in 1.8..3.6 and `a` in 0..360, and picks the next point on arrival. Engine (nearest): `movement {kind: "wander", speedTilesPerSecond: 2.5, retargetSeconds: 60, radiusTiles: 3.6}`. The engine draws the radius uniformly in 0..3.6 instead of 1.8..3.6, so some legs are shorter than the script's (G5). `retargetSeconds: 60` leaves arrival as the only trigger.

**Hosts needed:** one `miko-petal-spawner` (hidden, stationary, spawned like `HOST`, with archetype-level `spawnWaves` for the columns, F4 and F5) which also carries the ring F14. Minions: the spawner and up to 28 columns, so set the encounter's `maxConcurrentMinions` to at least 30 (it is 1 now; each Miko phase then needs only its own hosts below that). Lantern: none.

| # | Shooter | Shot | Count x gap | Period | First | Angle | Place | Stops | Engine |
| - | ------- | ---- | ----------- | -----: | ----: | ----- | ----- | ----- | ------ |
| F1 | dancer | Miko 21 `miko-d21` | 5 x 72 (a full circle) | 0.8, 0.8, 0.8, 1.4, repeating | 2.2 | first shot at her heading `+ 18 (1 + n mod 4)`, n = the volley's number (18, 36, 54, 72, then again) | the dancer | end of phase | four boss attacks, one per angle: `pattern {kind: "ring", arms: 5, emitterRadiusTiles: 0, initialPhaseDegrees: 0, clockwiseDegreesPerSecond: 0, aim: "front", offsetDegrees: X}` with `X` = 18, 36, 54, 72 and `CAD(3.8, f)` with `f` = 2.2, 3.0, 3.8, 4.6. The volleys land at 2.2, 3.0, 3.8, 4.6, 6.0, 6.8, 7.6, 8.4, 9.8, ... exactly. Her heading is the direction she is walking (`aim: "front"` follows displacement, as the script's `heading`, which keeps the last direction when she stands) |
| F2 | dancer | Miko 19 `miko-d19` (warning) | 8, one per point | 3.8 | 5.0 | point `k` at bearing `45 k` and the shot's angle `45 k` | eight points on radius 2 around her position at that moment | not applicable | `pattern {kind: "ring", arms: 8, emitterRadiusTiles: 2, initialPhaseDegrees: 0, clockwiseDegreesPerSecond: 0, shotHeadingOffsetDegrees: 180}`, `CAD(3.8, 5.0)`, projectile `miko-d19` with `motion {kind: "staged", firstStageSeconds: 0.6, nextProjectileId: "miko-d20"}` (F3). The marker does not move (speed 0), lives 0.6 s and is replaced in place. Heading 180 off the bearing, so the replacement flies inward as F3 does. The sprite stays upright (`rotatesWithHeading: false` on its appearance). The script's heading for the marker is outward (45 k), which no player can tell, as the marker does not move |
| F3 | dancer | Miko 20 `miko-d20` | 8, one per point | 3.8 | 5.6 (0.6 after F2) | angle `45 k + 180`: back toward her position of F2 | the same eight points as F2, not her new position | not applicable | no attack of its own: it is the `nextProjectileId` of F2, which replaces each marker where it stands, 0.6 s after it, with the shot's own speed and acceleration (`miko-d20`) |
| F4 | Helper 1 columns, set 1 | Helper 1:15 `miko-h1-15` | 1 east per shot | 0.4 | 0 | 0 (east) | four columns at x = -6.6, -2.2, 2.2, 6.6, moving down at 2 tiles per second from y = -10 to 10; a new set every 2.4 s | each column ends at the bottom after 10 s | `spawnWaves {archetype: "miko-petal-column", firstSpawnSeconds: 0.8, everySeconds: 1.2, patterns: [[(-6.6, -8.4), (-2.2, -8.4), (2.2, -8.4), (6.6, -8.4)], [(-4.4, -8.4), (0, -8.4), (4.4, -8.4)]], patternSelection: "cycle", maxConcurrent: 28}` on the spawner. Column archetype: hidden, `movement {kind: "waypoint-loop", speedTilesPerSecond: 2, offsetsTiles: [{x: 0, y: 0}, {x: 0, y: 16.8}]}`, `despawnAfterSeconds: 8.4`, one attack `miko-h1-15`, `pattern {kind: "spread", shots: 1, arcDegrees: 0, aim: "fixed", fixedBearingDegrees: 0, emitterRadiusTiles: 0}`, `CAD(0.4, 0)`. Why y = -8.4 and 0.8 s: the script's helper starts at y = -10 and drops a petal every 0.8 tiles; its third petal (0.8 s) is the first inside the wall (-9) at y = -8.4, and our column starts there at 0.8 s, so every petal inside the arena is at the same place at the same time. Petals past y = 8.4 (the last tile before the wall at 9) are lost. The shot itself is G6 |
| F5 | Helper 1 columns, set 2 | Helper 1:15 | 1 east per shot | 0.4 | 1.2 | 0 | three columns at x = -4.4, 0, 4.4, same movement | as F4 | the second `patterns` entry of F4's wave: with `cycle` selection the two sets alternate every 1.2 s, set 2 first spawning at 2.0 s (script 1.2 s plus the 0.8 s shift above) |
| F6 | Helper 2 | Helper 2:16 `miko-leaf` (exists) | 3 x 15 | 0.8 | 0 | first shot `30 +- 17.5` (random), so the fan centre is `45 +- 17.5` | (4.8, -10) | end of phase | copy phase 1's attack `leaves-north-east-top` unchanged (a `one-of` of five fans, `volleyOrigins` with that point, `cooldownAfterLastShotSeconds: 0.8`, `initialDelaySeconds: 0`) |
| F7 | Helper 2 | Helper 2:16 | 3 x 15 | 0.8 | 0 | first shot `120 +- 17.5` | (-4.8, -10) | end of phase | copy `leaves-north-west-top` |
| F8 | Helper 2 | Helper 2:16 | 3 x 15 | 0.8 | 0 | first shot `210 +- 17.5` | (-4.8, 10) | end of phase | copy `leaves-south-west-bottom` |
| F9 | Helper 2 | Helper 2:16 | 3 x 15 | 0.8 | 0 | first shot `300 +- 17.5` | (4.8, 10) | end of phase | copy `leaves-south-east-bottom` |
| F10 | Helper 3 | Helper 3:5 (= `miko-leaf`) | 3 x 15 | 1.0 | 1.0 | first shot `210 +- 17.5` | (8, -6.8) | end of phase | copy `leaves-north-east-side` |
| F11 | Helper 3 | Helper 3:5 | 3 x 15 | 1.0 | 1.0 | first shot `300 +- 17.5` | (-8, -6.8) | end of phase | copy `leaves-north-west-side` |
| F12 | Helper 3 | Helper 3:5 | 3 x 15 | 1.0 | 1.0 | first shot `30 +- 17.5` | (-8, 6.8) | end of phase | copy `leaves-south-west-side` |
| F13 | Helper 3 | Helper 3:5 | 3 x 15 | 1.0 | 1.0 | first shot `120 +- 17.5` | (8, 6.8) | end of phase | copy `leaves-south-east-side` |
| F14 | Helper A (ring of two, variant 2) | HA 22 `miko-ha22` | 1 | 0.6 | 7.0 | the helper's bearing from the centre plus 180: inward | two helpers on radius 12 at `180 + 180 i + 38.2 s` (clockwise 38.2 degrees per second, s since the phase began) | end of phase | spawner attack: `RING(2, 12, 180, 38.2)` with `shotHeadingOffsetDegrees: 180`, `CAD(0.6, 7.0)` |

Script fires: 14 (F1 to F14). Engine attacks: 4 (F1) + 1 (F2, with F3 inside) + 1 wave (F4, F5) + 8 copies + 1 = 15 attacks and one wave entry.

Notes:
- The eight `leaves-*` rows are the same eight volleys phase 1 already runs. The `+- 17.5` is the script's random jitter on the fan; phase 1 expressed it as a `one-of` of five fans 8.75 degrees apart, and the copy does the same.
- F1: the engine keeps the first volley at 2.2 s even when she is mid-turn; the script reads `heading` at that tick, the engine at its step, which can differ by one step.

<!-- NEXT -->
