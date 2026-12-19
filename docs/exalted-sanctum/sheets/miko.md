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

<!-- NEXT -->
