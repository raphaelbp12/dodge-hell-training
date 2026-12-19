# Sage Genji: Phase Sheet

Unit A2 of [the plan](../moonlight-village-plan.md). Read from the extract's script (`MoonlightVillage.cs` and `MoonlightVillage.Festival.cs`), its object XML and its dungeon document. Where the document and the script differ, the script wins; every number below was read from the script. Nothing here is copied from the extract's code: values only. The extract is read, never run.

## How To Read This Sheet

- **Time** is seconds from the start of the phase. The script ticks every 0.2 s, so a time is a multiple of 0.2 s unless a row says otherwise. A fire that is due runs on the first tick at or after its time (`First`, then every `Period`; a period list is used in order and repeats).
- **Angles** agree with ours: 0 is east, 90 is south, positive is clockwise on screen. **Places** are offsets from the fight centre in tiles (x east, y south); the fight centre is the arena centre of `moonlight-courtyard` (rectangle, half-width 7.5, half-height 9). A shot from outside the arena (such as y = -10.5) is allowed; a helper's body cannot stand there, so every helper that stood outside is a `volleyOrigins` position (or a ring with `emitterRadiusTiles`) on one hidden enemy at the centre.
- **Shooter**: `G` is Genji himself (his own projectile table); `H1` to `H4` and `HA` to `HD` are "MV Pattern Helper <x>", each with its own table. `H2:18` means shot 18 of helper 2's table. The [Shots](#shots) section converts each distinct one once, under the id `genji-<shooter in lower case>-<number>`, for example `genji-h2-18`.
- **Volley** `n, gap`: `n` shots at `first`, `first + gap`, ... degrees, **not centred**. A centred fan is a `spread` whose `aim` is set to the middle: `aim + (n-1)*gap/2` is that middle. A full circle is a ring.
- **Engine** names our JSON fields. `gap` means no data-only way exists or the nearest one loses something; the [Gaps](#gaps) section lists each gap once under a number `Gn`. `marks` is `{"bursts": [[t, ...]], "periodSeconds": P}` with offsets from the phase's start (exact, ascending); a `cadence` is `shotsPerBurst`, `shotIntervalSeconds`, `cooldownAfterLastShotSeconds`, `initialDelaySeconds`.
- **Random** in the script is a uniform draw. `Random()` is 0 to 360. The data-only form of a random ring angle is a `one-of` of rings at fixed phases (this sheet says "one-of ring, 12 phases" for twelve rings 10 degrees apart, the arm spacing inside a ring stays exact); the engine has no random initial phase (not a suspected gap: the 10 degree step cannot be seen).
- **MV-5 variants.** Where the script draws one of several variants (a random side, a random mask, a random spot set), this sheet fixes one sequence per phase and names it in the phase's heading. A boss's phases use different variants.
- Phases are listed in the plan's order: 1 Unyielding Water on Stone (lantern), 2 Bursting Fountain (damage), 3 Torrent of Memories (lantern), 4 Crashing Waves (damage), 5 Downpour on the Barren Fields (lantern), 6 Converging Tides (damage), 7 Surging Rapids (damage), 8 Tears in the Rain (finale, lantern).
- Rules shared by every phase of the same kind:
  - **Lantern phase**: `exitAfterClockSeconds: 60`, `surviveZone` as Miko's (1.75 tiles, `clockMultiplier: 2`). The script gives each lantern phase 30 steps of 10 ticks of 0.2 s: 60 s alone, 36 s close (within 1.75 tiles), 54 s near (within 3.5 tiles). **The finale is the same rule: 60.0 s** (it calls the same lantern tick; only its notices, auras and fire differ).
  - **Damage phase**: `exitAfterClockSeconds: 43.5` and `strikeClockMultiplier: 2` (the script drains 1/45 of Genji's life per second passively and 1/30 per step, so 43.5 s alone; the real fight length depends on the player).
  - **Player conditions**: Genji's aura (every phase except the finale) is Silenced and In Combat, refreshed every 0.5 s for 1 s. In Combat does not exist here (dropped). Silenced exists as a `ConditionKey` but has no effect in this game, so a phase of Genji keeps **nothing** (`playerConditions: []`, a recorded deviation). The finale also applies the other dancers' auras (Sick and Drought from Miko, pet Stasis from Kaguya): `playerConditions: ["sick", "drought"]` is what the finale can keep; pet Stasis, Silenced and In Combat have no effect or do not exist.
  - **Projectile conditions** that do not exist here are dropped, each named in the Shots table: In Combat, Stunned and the pet-only Stasis (the converter skips the last by itself).
  - **Lantern** is a hidden archetype (`drawAs: "hidden"`) spawned by the boss's phase (`spawns`, `startPhaseIndex`) with its own `movement`; the script places the lantern on a path and the lantern chases it at 3 tiles per second from the fight centre. Each lantern row below says what the chase costs.
  - **Boss movement**: in the script the dancer chases its path at 8 tiles per second. A boss `waypoint-loop` counts its age from the enemy's spawn, not from the phase's start, so a boss loop in a phase after the first is written as `move-to-point` sub-phases (a lantern spawned fresh by the phase may use `waypoint-loop`).
  - **Stationary shot** (speed 0, or a warning that stays): `accelerating` with `speedTilesPerSecond: 0`, `delaySeconds` = the wait, a large `accelerationTilesPerSecondSquared` (1000), `rangeTiles` 0.02 and a `finalSpeedTilesPerSecond` of 10, so the shot sits for the wait and then leaves 0.02 tiles. The converter refuses speed 0 on its own; the Shots table writes the values.
  - **Sprite sizes** follow the plan's "Sprite Sizes" rules and are in the Shots table.

## Encounter

A new encounter `sage-genji`. It is joined to the dancers' encounter pattern of `dancer-miko` (one boss archetype per dancer, one hidden lantern archetype per dancer).

| Item | Value |
| --- | --- |
| Object | `MV Sage Genji`, type 0x4fe2, class Character |
| Size | 140 (so a 16x16 sheet character: `cellsPerTile` 1018 / 140 = 7.27) |
| Sheet and cell | `moonlightVillageObjects16x16`, index 0x64 (100), 11 x 16 opaque pixels (crop to opaque cells). Idle frames of the animated alternate texture: `moonlightVillageChars16x16` index 6, with frames 0x84, 0x85, 0x86 of the objects sheet |
| Life | MaxHitPoints 2,520,000 (for the record: the script ends a damage phase by its own drain, not by hits). No `Defense` element: 0 |
| Hit area | `CustomHitbox` scale 2.0 (the plan's MV-11 body offset applies to struck bosses); shadow 100 |
| Immune to | paralyze, petrify, slow, stun, dazed, stasis. Health bar -1 (hidden) |
| Colour | 0x33DFF2 (the lantern and bar tint of Genji's phases) |
| Rest place | (0, -3) from the fight centre (the script's rest spot 122.5, 110.5; centre 122.5, 113.5) |
| Order | lantern pool: Unyielding Water on Stone, Torrent of Memories, Downpour on the Barren Fields; damage pool: Bursting Fountain, Crashing Waves, Converging Tides, Surging Rapids; finale: Tears in the Rain. The support dancer (the previous one) is off by MV-4 |

What the porting guide needs for the new encounter (the guide's "Adding A New Encounter" steps 1 to 8): `arena.json` has `moonlight-courtyard` already (Miko); 66 shots in `projectiles.json` and the appearances in `projectile-appearances.json` (one appearance per distinct drawing and Size, see Shots); `enemies/sage-genji.json` (eight phases, named `phase-<n>-<name>`) and `enemies/sage-genji-lantern.json` (hidden, one phase per lantern phase, `maxConcurrentMinions` as Miko's 1, but see the helper rows of Gaps G3); a character sprite for Genji (cell 100, 7.27 cells per tile, plus the three idle frames if an idle is wanted); a boss card; the changelog, `docs/mechanics.md` and `docs/itch-io/description.html`.

## Phase 1: Unyielding Water On Stone (lantern)

**MV-5 variant: "fixed alternation".** The script draws the sides of the three Lines fires (F3) at random; this phase uses the fixed sequence in F3. The 68-value angle list of F1 is exact.

**Boss**: starts at the centre and walks out to the north (radius 4.5 at -90 degrees, 3.2 s), then circles clockwise at 19.1 degrees per second. The script path: `Lead` is radius 4.5 x s/3.2 at -90 degrees for s under 3.2 s, then radius 4.5 at -90 + 19.1 x (s - 3.2). Engine: `movement: {"kind": "orbit", "radiusTiles": 4.5, "degreesPerSecond": 19.1, "direction": "cw", "approachSpeedTilesPerSecond": 1.40625, "initialPhaseDegrees": -90}` (exact: 4.5 / 3.2 = 1.40625).

**Lantern**: on the circle of radius 4.3 at 28.88 + 19.1 x s degrees (28.88 = 90 - 19.1 x 3.2, so it is at the south-east when the boss reaches the north). The lantern chases the path point from the centre at 3 tiles per second and reaches it after 1.638 s at 60.13 degrees (simulated at 1/600 s steps). Engine: lantern `movement: {"kind": "orbit", "radiusTiles": 4.3, "degreesPerSecond": 19.1, "direction": "cw", "approachSpeedTilesPerSecond": 3, "initialPhaseDegrees": 56.2}`. Ours walks a straight line to the ring (1.433 s) and then circles; the script's pursuit curve is longer. With 56.2 degrees the two agree from 1.64 s on; before that the position differs by at most 0.4 tiles. Recorded, accepted.

| # | Shooter | Shot | Count, gap | Period | First | Angle | Place | Stops | Engine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1-1 | G (boss) | G:6 | 4, 14.3 per arm, 5 arms (72 apart) | 0.6 | 1.8 | volley j has base angle `A[j mod 68]` (list below); an arm's fan runs from `A[j]` to `A[j] + 42.9` | at the boss | end of phase | 68 attacks `genji-p1-wave-<j>`, `j = 0..67`: `pattern: {"kind": "ring", "arms": 5, "emitterRadiusTiles": 0, "initialPhaseDegrees": A[j] + 21.45, "clockwiseDegreesPerSecond": 0, "armPattern": {"kind": "spread", "shots": 4, "arcDegrees": 42.9}}`, `marks: {"bursts": [[1.8 + 0.6 j]], "periodSeconds": 40.8}`. A fire j+68 repeats list entry j: 40.8 = 68 x 0.6. 98 volleys in 60 s, last at 60.0 s. **G1** (suspected: long fixed angle list) |
| P1-2w | H2 at six spots | H2:35 (warning, damage 0) | 1 | 6.6 | 0 (+0.001) | 270 | (-6,-9), (-6,9), (0,-9.75), (0,9.75), (6,-9), (6,9) | each spot is removed 2.0 s after it appears | `genji-h2-35` is a stationary marker (speed missing in the XML, shot lifetime 1.0 s; see Shots). One attack: `pattern: {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 270, "emitterRadiusTiles": 0}`, `marks: {"bursts": [[0.0167]], "periodSeconds": 6.6}`, `volleyOrigins: {"positionsTiles": [the six spots], "jitterTiles": 0, "jitterSteps": 0, "randomSets": [{"weight": 1, "indices": [0,1,2,3,4,5]}]}` (all six fire in one volley) |
| P1-2a | H2 at the same six spots | H2:18 | 2, 180 | 6.6 | 1.0 (+0.001) | bearing(spot from centre) + 90 | the spots | | six attacks (one per spot, fixed bearing `theta + 90` and `theta + 270`), `marks {bursts [[1.0]], periodSeconds 6.6}`, `pattern spread {shots 2, arcDegrees 180, aim fixed, fixedBearingDegrees theta + 180}`. `theta` of the spots in order: -123.69, 123.69, -90, 90, -56.31, 56.31. The shot is `genji-h2-18` |
| P1-2b | same | H2:19 | 2, 180 | 6.6 | 1.0 and 1.4 | theta - 140 | same | | as P1-2a with `fixedBearingDegrees` = theta - 50, `bursts [[1.0, 1.4]]`. The shot `genji-h2-19` is a **converter misfit**: **G7** |
| P1-2c | same | H2:20 | 2, 180 | 6.6 | 1.0, 1.4, 1.8 | theta - 100 | same | | as P1-2a with `fixedBearingDegrees` = theta - 10, `bursts [[1.0, 1.4, 1.8]]`. `genji-h2-20` (80 damage): converter misfit, **G7** |
| P1-3A | HA ("line A", stands at (-8, 0)) | HA:27 | 1 shot from each of 3 origins, 3 bursts 0.4 s apart | 3.8 (event k at 0.4 + 3.8 k) | 0.4 | side -1: 0 (east), side +1: 180 (west) | origins (side x 8, v) for the three v of one triple (triple drawn at random per line, from the eight below) | the 3rd burst | events of line A (script `Lines`): k0 side -1; k2 side random (MV-5: +1); k3 sides -1 and +1; every odd k from 5 to 15 sides -1 and +1. Triples of v: (-5,0,7), (-5,-1,3), (-4,2,6), (-6,-2,4), (-1,3,6), (-6,0,4), (-4,0,6), (-3,1,5). Engine: two attacks `genji-p1-line-a-west` (heading 0) and `genji-p1-line-a-east` (heading 180): `pattern {"kind": "spread", "shots": 1, "arcDegrees": 0, "aim": "fixed", "fixedBearingDegrees": 0 or 180, "emitterRadiusTiles": 0}`, `volleyOrigins {"positionsTiles": the 24 points (-8, v) (east: (8, v)), "randomSets": 8 sets of 3 indices (weight 1 each), "jitterTiles": 0, "jitterSteps": 0}`, `marks.bursts` (no period): west `[[0.4,0.8,1.2],[11.8,12.2,12.6],[19.4,19.8,20.2],[27.0,27.4,27.8],[34.6,35.0,35.4],[42.2,42.6,43.0],[49.8,50.2,50.6],[57.4,57.8,58.2]]`, east the same list without the first entry and with `[8.0,8.4,8.8]` inserted after it. The triple is the script's own random draw (one set per volley is Switchyard's `wall` attack shape). 4.2 s window per event, 16 events in 60 s. |
| P1-3B | HB ("line B", stands at (0, -10)) | HB:8 | 1 shot from each of 3 origins, 4 bursts 0.4 s apart | 3.8 | 0.4 | side -1: 90 (south), side +1: 270 (north) | origins (v, side x 10) | the 4th burst | events of line B: k1 side random (MV-5: -1); k3 side random (MV-5: +1); every even k from 4 to 14 sides -1 and +1. Engine: `genji-p1-line-b-north` (origin y = -10, heading 90) and `genji-p1-line-b-south` (y = +10, heading 270), same shape as line A with `positionsTiles` (v, -10) or (v, 10) and `bursts` of four offsets: north `[[4.2,4.6,5.0,5.4],[15.6,...,16.8],[23.2,...],[30.8,...],[38.4,...],[46.0,...],[53.6,...]]` (event time e, then e+0.4, e+0.8, e+1.2: events k1, 4, 6, 8, 10, 12, 14), south the events k3, 4, 6, 8, 10, 12, 14 (11.8, 15.6, 23.2, 30.8, 38.4, 46.0, 53.6) |

Rows P1-3A and P1-3B: event times are 0.4, 4.2, 8.0, 11.8, 15.6, 19.4, 23.2, 27.0, 30.8, 34.6, 38.4, 42.2, 46.0, 49.8, 53.6, 57.4 for k = 0..15. A line that has both sides fires both in the same tick (two attacks).

`A[j]` (the 68 base angles, in degrees, from the script, j = 0 first): 59.2, 14.5, 38.2, 67.2, 23.2, 50.6, 2.1, 27.9, 55.6, 14.6, 21.9, 50.8, 11.8, 50.5, 38.9, 1.6, 42.2, 14.5, 60.8, 33.8, 9.0, 50.6, 36.9, 16.6, 55.1, 14.6, 40.5, 68.1, 23.2, 50.6, 71.7, 25.9, 54.3, 14.6, 18.4, 48.2, 10.4, 50.6, 35.6, 71.9, 41.9, 14.6, 59.9, 35.2, 10.6, 50.6, 45.2, 21.2, 56.6, 14.6, 41.1, 68.0, 22.8, 50.6, 68.9, 23.5, 52.8, 14.6, 14.7, 45.5, 9.1, 50.6, 32.4, 70.4, 42.0, 14.6, 59.7, 37.9.

## Phase 2: Bursting Fountain (damage)

**MV-5 variant: "corner twirls aim at 0"** (the script gives each corner twirl the turn 0 or a random turn between -40 and 30, half and half; this phase uses turn 0). The fountains are exact (their random angle is a draw inside one ring period, see the rows).

**Boss**: `Wander(2.8)`, a Lissajous path round the centre: x = 2.8 x sin(0.83 s), y = 2.8 x sin(1.21 s + 1) tiles from the centre, chased at 8 tiles per second (so the boss is on it). Its position only matters for the trio fire (P2-6). Engine: `movement: {"kind": "wander", "speedTilesPerSecond": 3, "retargetSeconds": 1.5, "radiusTiles": 2.8}` (random, not the Lissajous; the smaller option). The exact path is data-only as `subPhases` of `move-to-point` 0.5 s each (87 sub-phases for 43.5 s; not chosen).

**No lantern.** The first twirl and the fountains fire at 0 s.

| # | Shooter | Shot | Count, gap | Period | First | Angle | Place | Stops | Engine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P2-1 | H2 | H2:6 | 6, 60 (a ring of 6) | 4.0 | 0 | random in [-165, -105] (one ring period is 60, so it is a uniform ring phase) | (0, 0) | end of phase | `pattern: one-of` of 13 rings `{"kind": "ring", "arms": 6, "emitterRadiusTiles": 0, "initialPhaseDegrees": -165 + 5 i (i = 0..12), "clockwiseDegreesPerSecond": 0}`, `volleyOrigins {"positionsTiles": [{"x": 0, "y": 0}]}`, `marks {"bursts": [[0]], "periodSeconds": 4.0}` |
| P2-2 | H2 | H2:7 | 5, 72 (a ring of 5) | 3.4 | 0.8 | random in [-165, -105] (60 of the 72 degree period) | (0, 0) | end | as P2-1 with `arms: 5`, `bursts [[0.8]]`, `periodSeconds 3.4` |
| P2-3 | H2 | H2:9 | 3, 120 | 2.2 | 1.6 | random in [-165, -105] | (0, 0) | end | as P2-1 with `arms: 3`, `bursts [[1.6]]`, `periodSeconds 2.2` |
| P2-4 | H2 | H2:8 | 4, 90 | 2.8 | 2.4 | random in [-165, -105] | (0, 0) | end | as P2-1 with `arms: 4`, `bursts [[2.4]]`, `periodSeconds 2.8` |
| P2-5 | H1 at each of four corners | H1:37 | 4, 90 (a ring of 4) | 1.81 (a new twirl at each corner every period; the script starts at 0) | volleys at +0.6 and +2.0 s after each twirl appears | turn 0 (MV-5), else a random turn | (-8,-10), (-8,10), (8,-10), (8,10) | the twirl is removed 3.0 s after it appears | `pattern ring {arms 4, emitterRadiusTiles 0, initialPhaseDegrees 0, clockwiseDegreesPerSecond 0}`, `volleyOrigins {"positionsTiles": the four corners, "randomSets": [{"weight": 1, "indices": [0,1,2,3]}]}` (all four fire together). Two attacks: `marks {bursts [[0.6]], periodSeconds 1.81}` and `marks {bursts [[2.0]], periodSeconds 1.81}` (an offset longer than its period; if the validator refuses, list the times 2.0, 3.81, 5.62, ... in `bursts`). Each twirl also flashes for 0.2 s (visual; none here) |
| P2-6 | H1, three moving twirls | H1:37 | 4, 90 per twirl | 3.02 (three twirls each period; the script starts at 0) | volleys at +0.6 and +2.0 s after each appears | base turn 0 or random (as P2-5; MV-5: 0) | the helper appears **at the boss's position** and moves at 3.5 tiles per second along 60 x (k mod 2) + 120 x j degrees (j = 0, 1, 2; k counts the periods) for 3 s | removed 3.0 s after it appears | **gap G3** (a helper at the boss's position, moving). Nearest data-only: the same two volleys from the boss itself (`ring {arms 4, emitterRadiusTiles 0, initialPhaseDegrees 0}`, `marks {bursts [[0.6]], periodSeconds 3.02}` and `[[2.0]]`), which loses the three moving origins (the pattern of 12 shots from three places becomes 4 from one) |
| P2-7 | HA at (0, -10) (created at 6.4 s) | HA:0 | 1 shot from each of two origins, twice | 0.6 | 6.86 (the pair repeats 0.2 s later) | 90 (south) | origins (k, -10) and (k - 7, -10), with k a random whole number 0 to 7 per fire | end | `genji-ha-0`: `pattern spread {shots 1, arcDegrees 0, aim fixed, fixedBearingDegrees 90, emitterRadiusTiles 0}`, `volleyOrigins {"positionsTiles": (x, -10) for x = -7..7 (15 points), "randomSets": 8 sets of weight 1, set k = indices [k, k + 7]` (index i is x = i - 7, so the point k - 7 is index k and the point k is index k + 7), `marks {"bursts": [[6.86, 7.06]], "periodSeconds": 0.6}`. A deviation: the script repeats the same k 0.2 s later; here the repeat draws its own k (the nearest data-only; the same column twice is lost) |

## Phase 3: Torrent Of Memories (lantern)

**MV-5 variant: "turning base angle"** (the script draws the base angle of Genji's three-arm fan at random per fire, shared by his three shots; here the base angle advances 137.5 degrees per fire from 0 in all three attacks, so the three stay together and no angle repeats). The burst rings use the data-only random phase (one-of ring, 12 phases). The star sets alternate in the script's own order (set 0, set 1, set 0, ...), which is not random.

**Boss**: `Still` is the centre point (0, 0) in the script, so Genji walks to the centre at 8 tiles per second and stays. Engine: `movement: {"kind": "move-to-point", "target": "arena-center", "speedTilesPerSecond": 8}`. The shots of Genji himself (P3-7 to P3-9) come from the centre.

**Lantern**: a loop at 2.6 tiles per second through (4, 7), (-4, 7), (-4, -7), (4, -7) (legs 8, 14, 8, 14: 44 tiles, one lap 16.92 s). The lantern chases the loop's point from the centre at 3 tiles per second and joins the loop after 4.54 s at (-4, 3.21). Engine: the lantern spawned at the loop's start (4, 7) with `movement: {"kind": "waypoint-loop", "speedTilesPerSecond": 2.6, "offsetsTiles": [{"x": -8, "y": 0}, {"x": -8, "y": -14}, {"x": 0, "y": -14}]}` (a closed path from its spawn point; the lantern is spawned fresh by the phase, so its age counts from the phase). From 4.54 s on it is exactly where the script's lantern is; before that, the script's lantern rises from the centre and ours stands on the loop (recorded, accepted). The exact approach is data-only as 14 `move-to-point` sub-phases (not chosen).

| # | Shooter | Shot | Count, gap | Period | First | Angle | Place | Stops | Engine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P3-1 | H1 at the centre | H1:47 (warning, damage 0) | 1 | once | 0 (+0.001) | 270 | (0, 0) | | `genji-h1-47` stationary marker; `pattern spread {shots 1, arcDegrees 0, aim fixed, fixedBearingDegrees 270, emitterRadiusTiles 0}`, `marks {bursts [[0.0167]]}`, `volleyOrigins {positionsTiles [(0,0)]}` |
| P3-2 | eight H4 (they arrive at 6.1 s) | H4:9 (warning, damage 0, speed 3) | 4, 90 (a ring of 4) | 1.2 | 6.1 | 180 | (-7,-9), (-7,-7.8), (-7,7.8), (-7,9), (7,-9), (7,-7.8), (7,7.8), (7,9) | fires at 6.1 and 7.3 only (until 7.4) | `ring {arms 4, emitterRadiusTiles 0, initialPhaseDegrees 180, clockwiseDegreesPerSecond 0}`, `volleyOrigins {positionsTiles the eight, randomSets [{weight 1, indices 0..7}]}`, `marks {bursts [[6.1, 7.3]]}` |
| P3-3 | the same eight H4 | H4:2 | 4, 90 | 0.8 | 8.1 | 180 | the eight above | end | as P3-2, `marks {bursts [[8.1]], periodSeconds 0.8}` |
| P3-4 | four H3 on a circle (they arrive at 8.1 s) | H3:6 | 1 | 3.2 | 8.1 | outward bearing - 167 | radius 12 from the centre, at 90 x i + 19.1 x T degrees (T is the phase time in seconds) | end | `ring {arms 4, emitterRadiusTiles 12, initialPhaseDegrees 0, clockwiseDegreesPerSecond 19.1, shotHeadingOffsetDegrees -167}`, `volleyOrigins {positionsTiles [(0,0)]}`, `marks {bursts [[8.1]], periodSeconds 3.2}`. The arms stand at 19.1 x T degrees when the volley fires: if the engine counts the spin from the first volley, `initialPhaseDegrees` is 154.71 (19.1 x 8.1) |
| P3-5 | the same four | H3:7 | 1 | 3.2 | 9.3 | outward bearing - 154 | same circle | end | as P3-4 with `shotHeadingOffsetDegrees -154`, `bursts [[9.3]]`; `initialPhaseDegrees` 177.63 (19.1 x 9.3) if counted from the first volley |
| P3-6 | the same four | H3:8 | 1 | 3.2 | 9.3 | outward bearing + 144 | same circle | end | as P3-5 with `shotHeadingOffsetDegrees 144` |
| P3-7 | G (the boss) | G:3 (60, slows 2 s) | 2, 30 per arm, 3 arms (120 apart) | 1.8 | 1.2 | base angle b, b + 120, b + 240 | the boss, at the centre | end | `ring {arms 3, emitterRadiusTiles 0, initialPhaseDegrees 15 (the fan's middle is b + 15), clockwiseDegreesPerSecond 0, perVolleyAdvanceDegrees 137.5, armPattern {kind spread, shots 2, arcDegrees 30}}`, `marks {bursts [[1.2]], periodSeconds 1.8}` (MV-5 variant) |
| P3-8 | G | G:5 (60, slows 2 s) | 2, 30 per arm, 3 arms | 1.8 | 1.2 | the same b | the boss | end | as P3-7 with `genji-g-5` |
| P3-9 | G | G:4 (60, slows 2 s) | 1 per arm, 3 arms | 1.8 | 1.2 | b + 15 (the middle of the fan) | the boss | end | `ring {arms 3, ..., initialPhaseDegrees 15, perVolleyAdvanceDegrees 137.5, armPattern single}`, `genji-g-4` |
| P3-10 | H1 at the centre | H1:19 | 2, 180 | 2.6 | 1.0 | random 0 to 360 (drawn per call) | (0, 0) | end | `pattern one-of` of 12 `ring {arms 2, emitterRadiusTiles 0, initialPhaseDegrees 15 i (i = 0..11)}`, `volleyOrigins {positionsTiles [(0,0)]}`, `marks {bursts [[1.0]], periodSeconds 2.6}` |
| P3-11 | H1 | H1:20 (speed 6, size 160, **misfit G7**) | 2, 180 | 2.6 | 1.0 and 1.4 | random, one draw per call | (0, 0) | end | as P3-10, `bursts [[1.0, 1.4]]`, `genji-h1-20` |
| P3-12 | H1 | H1:21 (speed 9, size 180, **misfit G7**) | 2, 180 | 2.6 | 1.0, 1.2 and 1.4 | random, one draw per call | (0, 0) | end | as P3-10, `bursts [[1.0, 1.2, 1.4]]`, `genji-h1-21` |
| P3-13 | stars: 12 helpers, warning | H1:47 (kind 1) or H2:35 (kind 2) | 1 | 8.09 (a set per period, alternating set 0 and set 1) | at the spot's spawn (0 for the first three of a set, +1.0 for the last three), +0.001 | 270 | the spots in the table below | the spot is removed 2.63 s after it appears | per spot one attack `genji-p3-star-warn-<set>-<i>`: `spread {shots 1, arcDegrees 0, aim fixed, fixedBearingDegrees 270, emitterRadiusTiles 0}`, `volleyOrigins {positionsTiles [spot]}`, `marks {bursts [[s + 0.0167]], periodSeconds 16.18}` with `s` = the spawn offset in the table; or two attacks per set that share kind and spawn time (`randomSets` over the spots of one kind) |
| P3-14 | stars: the same helpers | H1:21 (kind 1, damage 70) or H2:20 (kind 2, damage 80), both misfits (G7) | 2, 180 at each of three angles | 8.09 | 1.0 after the spot appears | a, a - 35, a + 35 (and each + 180), `a` = bearing from the spot to the centre | the spots in the table below | the spot is removed 2.63 s after it appears | per spot `ring {arms 2, emitterRadiusTiles 0, initialPhaseDegrees a, clockwiseDegreesPerSecond 0, armPattern {kind spread, shots 3, arcDegrees 70}}`, `volleyOrigins {positionsTiles [spot]}`, `marks {bursts [[f]], periodSeconds 16.18}` with `f` = fire offset (the set's offset is 0 for set 0 and +8.09 for set 1: set 1 spots use `bursts [[8.09 + f]]`) |

The star spots (set 0 appears at 0, 16.18, 32.36, ...; set 1 at 8.09, 24.27, 40.45, ...; **a** in degrees, 0 east, 90 south; the first three spots of a set appear at once, the last three 1.0 s later; a spot fires 1.0 s after it appears):

| Set | i | Kind | Place (x, y) | Appears | Fires | a |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | H2 | (0, -6.8) | +0 | +1.0 | 90 |
| 0 | 1 | H1 | (4.5, 3.2) | +0 | +1.0 | -144.58 |
| 0 | 2 | H1 | (-4.5, 3.2) | +0 | +1.0 | -35.42 |
| 0 | 3 | H1 | (-4.5, -3.2) | +1.0 | +2.0 | 35.42 |
| 0 | 4 | H2 | (4.5, -3.2) | +1.0 | +2.0 | 144.58 |
| 0 | 5 | H1 | (0, 6.8) | +1.0 | +2.0 | -90 |
| 1 | 0 | H1 | (-3.5, 6.2) | +0 | +1.0 | -60.55 |
| 1 | 1 | H1 | (-3.5, -6.2) | +0 | +1.0 | 60.55 |
| 1 | 2 | H2 | (4.5, 0) | +0 | +1.0 | 180 |
| 1 | 3 | H1 | (-4.5, 0) | +1.0 | +2.0 | 0 |
| 1 | 4 | H2 | (3.5, -6.2) | +1.0 | +2.0 | 119.45 |
| 1 | 5 | H2 | (3.5, 6.2) | +1.0 | +2.0 | -119.45 |

A fire's `a` is the direction from the spot to the centre, so "a" is also `aim: arena-center`; the shots of a spot are `a - 35`, `a`, `a + 35` and the same three turned by 180 degrees. The star's helpers (up to six at once, for 2.63 s) are not needed in the engine, because every spot is a `volleyOrigins` position.

## Phase 4: Crashing Waves (damage)

**MV-5 variant: "sides in turn, ring every 2.6 s"** (the script draws the side of each of six slots at random, alternating an X side and a Y side; here the order is fixed to west, north, east, south, west, north, and the ring's burst gap, 2.4 s plus 0 to 0.4 s in steps of 0.2 s, is fixed at 2.6 s). The hole sets and the mate sets stay random draws (`randomSets`).

**Boss** (the script's `Lead` is none; the dancer walks to the active side): in slot k the dancer walks to the standing place of that slot's side helper and arrives at the slot's start time (speed = distance / time left, clamped to 2.6 to 8 tiles per second), then stays 1.8 s into the slot, then leaves for the next side. The standing places are the helpers' places: west (-7.5, 0), east (7.5, 0), north (0, -10.5), south (0, 10.5). Our boss body is clamped to the arena, so the north and south targets are (0, -9) and (0, 9). Every distance between two neighbouring sides is at most 12.9 tiles, so the speed is 2.6 in every slot (12.9 / 5 s is under 2.6). Engine: `subPhases` of `movement: move-to-point`, speed 2.6: durations 4.7 s (to the west), then 6.8 s each to the north (0, -9), east (7.5, 0), south (0, 9), west (-7.5, 0) and north (0, -9); the last lasts 99 s. Marked attacks keep counting across sub-phases; a cadence attack would restart in each, so every attack of this phase uses `marks`. No lantern.

**Slot times** (slot k, side, wave w = 0..3 at `2.9 + 6.8 k + w x gap`; gap 1.4 s on an X side, 1.2 s on a Y side):

| Slot k | Side (helper) | Place of the helper | Wave times (s) |
| --- | --- | --- | --- |
| 0 | west (H3, X) | (-7.5, 0) | 2.9, 4.3, 5.7, 7.1 |
| 1 | north (H4, Y) | (0, -10.5) | 9.7, 10.9, 12.1, 13.3 |
| 2 | east (H1, X) | (7.5, 0) | 16.5, 17.9, 19.3, 20.7 |
| 3 | south (H2, Y) | (0, 10.5) | 23.3, 24.5, 25.7, 26.9 |
| 4 | west (H3, X) | (-7.5, 0) | 30.1, 31.5, 32.9, 34.3 |
| 5 | north (H4, Y) | (0, -10.5) | 36.9, 38.1, 39.3, 40.5 |

A wave of an X side: two rows of single shots, `d = sign x (7.5 + row)` for row 0 and 1 and `k` = -9..9 (19 places each), skipping the hole set; and the "mate" shots from outside the other side. A wave of a Y side: `d = sign x (10.5 + row)` and `k` = -8..8 (17 places), the same skipping. `sign` is +1 for H3 and H4 and -1 for H1 and H2. The wall shots stand at (CX + d, CY + k) on an X side and (CX + k, CY + d) on a Y side (note: the **wall comes from the side opposite the helper**: the west helper's wall stands on the east at x = +7.5 and +8.5 and heads west, because `sign` is +1 but the helper stands at x = -7.5; the mates come from the helper's own side). Walls are not at the helper's place; the helper only supplies the shooter and the table.

| # | Shooter | Shot | Count, gap | Period | First | Angle | Place | Stops | Engine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P4-1 | H3 (west side) | wall H3:1, mate H3:17 | 1 per place | slots 0 and 4, 4 waves 1.4 s apart | 2.9 and 30.1 | wall 180 (west), mate 0 (east) | wall (7.5 + row, k) for row 0, 1 and k -9..9 minus the holes; mate set (offset x, y) listed with `sign` +1 below | the fourth wave | wall: `genji-p4-west-wall`: `spread {shots 1, arcDegrees 0, aim fixed, fixedBearingDegrees 180, emitterRadiusTiles 0}`, `volleyOrigins {positionsTiles the 38 places (row 0 then row 1, k ascending: index = 19 x row + k + 9), randomSets 4: holes -2..2 (weight 2: the script lists it twice), -7..-3, 3..7, and -7..-4 with 4..7 (weight 1 each), each set the indices of the places whose k is not a hole}`, `marks {bursts [[2.9, 4.3, 5.7, 7.1, 30.1, 31.5, 32.9, 34.3]]}`. mate: `genji-p4-west-mate`: `spread ... fixedBearingDegrees 0`, `volleyOrigins {positionsTiles the union of the six mate sets, randomSets 6 of 4 places}`, same marks. **G2** is closed data-only (hole sets by `randomSets`, like Switchyard's `wall`); the wall's place count is 38 origins, each its own shard |
| P4-2 | H1 (east side) | wall H1:2, mate H1:31 | 1 per place | slot 2, 1.4 s apart | 16.5 | wall 0 (east), mate 180 | wall (-7.5 - row, k); mate sets with `sign` -1 (x and y negated) | the fourth wave | as P4-1 with x negated, `fixedBearingDegrees` 0 (wall) and 180 (mate), `bursts [[16.5, 17.9, 19.3, 20.7]]` |
| P4-3 | H4 (north side) | wall H4:1, mate H4:6 | 1 per place | slots 1 and 5, 1.2 s apart | 9.7 and 36.9 | wall 270 (north), mate 90 (south) | wall (k, 10.5 + row) for row 0, 1 and k -8..8 minus the holes; mate set `sign` +1 | the fourth wave | `genji-p4-north-wall`: 34 places, `randomSets` 3: holes -4..-2 (weight 4), 2..4 (weight 4), -4..-2 with 2..4 (weight 1); `bursts [[9.7, 10.9, 12.1, 13.3, 36.9, 38.1, 39.3, 40.5]]`; mate `genji-p4-north-mate` `fixedBearingDegrees 90`, 6 sets of 3 places |
| P4-4 | H2 (south side) | wall H2:2, mate H2:30 | 1 per place | slot 3, 1.2 s apart | 23.3 | wall 90 (south), mate 270 (north) | wall (k, -10.5 - row); mate sets with `sign` -1 | the fourth wave | as P4-3 with y negated, `fixedBearingDegrees` 90 (wall) and 270 (mate), `bursts [[23.3, 24.5, 25.7, 26.9]]` |
| P4-5 | four HA on a circle | HA:1 (60, exposed 5 s, accelerates) | 1 per shot, 3 shots 0.4 s apart | burst every 2400 + 200 x (0 to 2) ms; 2.6 s (MV-5) | 7.2 (the helpers appear at 6.8 s, 0.4 s before the first burst) | at the centre | each helper at radius 11.5 and angle 90 i - 21.3 x (T - 6.8) degrees (starts at radius 12, angle 90 i, at 6.8 s) | end; a burst is cancelled if no player stands within 25 degrees of the line to the centre | four attacks `genji-p4-ring-<i>`: `ring {arms 1, emitterRadiusTiles 11.5, initialPhaseDegrees 90 i + 144.84, clockwiseDegreesPerSecond -21.3, shotHeadingOffsetDegrees 180}` (144.84 = 21.3 x 6.8: the helper's angle at phase time T is 90 i - 21.3 x (T - 6.8); if the engine counts the spin from the first volley at 7.2 s, `initialPhaseDegrees` is 90 i - 8.52), `volleyOrigins {positionsTiles [(0,0)]}`, `marks {bursts [[7.2, 7.6, 8.0]], periodSeconds 2.6}`. The player gate is **G4** (suspected): without it the ring fires always |

Mate sets (offsets from the centre in tiles, **before** `sign`; the shot's place is `sign x (x, y)`; one set is drawn per wave):

- X sides, 6 sets: (-11.5, 4), (-10.5, 5), (-9.5, -7), (-7.5, 3) | (-11.5, -2), (-10.5, 3), (-9.5, -6), (-8.5, 1) | (-12.5, 0), (-11.5, -4), (-10.5, 1), (-9.5, -2) | (-11.5, 5), (-10.5, 0), (-8.5, -2), (-7.5, -5) | (-12.5, -6), (-11.5, -3), (-7.5, 2), (-7.5, 5) | (-11.5, -1), (-8.5, -3), (-8.5, 4), (-7.5, 6).
- Y sides, 6 sets: (-3, -16.5), (-1, -11.5), (2, -15.5) | (-5, -15.5), (-2, -14.5), (4, -11.5) | (-4, -10.5), (-1, -16.5), (0, -13.5) | (-4, -15.5), (0, -10.5), (5, -12.5) | (-1, -15.5), (1, -13.5), (3, -10.5) | (-6, -11.5), (-4, -13.5), (6, -12.5).

Per wave: an X wave is 38 places minus 2 x (5 or 5 or 5 or 5 or 8) holes, and 4 mates; a Y wave is 34 places minus 2 x (3 or 3 or 6), and 3 mates. The plan's "How Many Shots Fit" counts: an X wave is at most 38 + 4 = 42 shards live; the wave lasts 19.8 / 3.3 = 6.0 s, so up to 4 waves (the 4th wave's 6 s overlaps the next slot's first) is 168 shards. The implementer checks that against the shard bound.

## Phase 5: Downpour On The Barren Fields (lantern)

**MV-5 variant: "masks in turn"** (the script draws one of three wall masks per event at random; here the events use mask 0, 1, 2, 0, 1, 2, ... in order). The rings of 16 use the data-only random phase (one-of ring, 9 phases).

**Boss**: walks from the centre out to (7, 0) in 2.9 s (2.414 tiles per second), then loops a diamond (7, 0), (0, 7), (-7, 0), (0, -7) at 2.47 tiles per second (each side is 9.8995 tiles, 4.008 s), clockwise on screen. The boss's place matters twice: the wall events use it (P5-10) and its own shot is left behind it along the path (P5-9). Engine: `subPhases` of `move-to-point`: sub-phase 0 to (7, 0) at 4.0 tiles per second for 2.9 s (the dancer enters from the previous phase's end at (0, -9), and catches the path point within the 2.9 s), then sub-phases each of 4.008 s at 2.47 tiles per second to (0, 7), (-7, 0), (0, -7), (7, 0), repeating (15 sub-phases of 4.008 s: 60.1 s); the last lasts 99 s. A `waypoint-loop` counts its age from the spawn and so cannot be used for a boss in this phase.

**Lantern**: `Still`: the lantern chases the centre point at 3 tiles per second, so it stands at (0, 0). Engine: spawned at the centre, `movement: {"kind": "stationary"}`.

| # | Shooter | Shot | Count, gap | Period | First | Angle | Place | Stops | Engine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P5-1 | HB at (0, 5.5) | HB:13 (warning, damage 0, speed 0, lifetime 1.0 s) | 1 | 6.0 | 2.0 | 270 | (0, 5.5) | end | `genji-hb-13` stationary marker: `spread {shots 1, arcDegrees 0, aim fixed, fixedBearingDegrees 270, emitterRadiusTiles 0}`, `volleyOrigins {positionsTiles [(0,5.5)]}`, `marks {bursts [[2.0]], periodSeconds 6.0}` |
| P5-2 | HD at (0, -5.5) | HD:3 (warning) | 1 | 6.0 | 2.0 | 90 | (0, -5.5) | end | as P5-1 with `genji-hd-3`, `fixedBearingDegrees 90`, origin (0, -5.5) |
| P5-3 | HB at (0, 7) | HB:1 (Ice Shard, 70, exposed 3 s) | 16, 22.5 (a ring of 16) | 6.0 | 3.0 | random | (0, 7) | end | `genji-hb-1`: `pattern one-of` of 9 `ring {arms 16, emitterRadiusTiles 0, initialPhaseDegrees 2.5 i (i = 0..8), clockwiseDegreesPerSecond 0}`, `volleyOrigins {positionsTiles [(0,7)]}`, `marks {bursts [[3.0]], periodSeconds 6.0}` |
| P5-4 | HD at (0, -7) | HD:0 (Ice Shard, same values) | 16, 22.5 | 6.0 | 3.0 | random | (0, -7) | end | as P5-3 with `genji-hd-0`, origin (0, -7) |
| P5-5 | HA at (5.5, 0) | HA:40 (warning, speed 0) | 1 | 6.0 | 5.0 | 180 | (5.5, 0) | end | as P5-1 with `genji-ha-40`, `fixedBearingDegrees 180`, `bursts [[5.0]]` |
| P5-6 | HC at (-5.5, 0) | HC:3 (warning, speed 0) | 1 | 6.0 | 5.0 | 0 | (-5.5, 0) | end | as P5-1 with `genji-hc-3`, `fixedBearingDegrees 0`, `bursts [[5.0]]` |
| P5-7 | HA at (7, 0) | HA:3 (Ice Shard) | 16, 22.5 | 6.0 | 6.0 | random | (7, 0) | end | as P5-3 with `genji-ha-3`, origin (7, 0), `bursts [[6.0]]` |
| P5-8 | HC at (-7, 0) | HC:0 (Ice Shard) | 16, 22.5 | 6.0 | 6.0 | random | (-7, 0) | end | as P5-3 with `genji-hc-0`, origin (-7, 0), `bursts [[6.0]]` |
| P5-9 | G (the boss) | G:8 (Water Spinner, damage 70, speed 0, lifetime 11 s, spins) | 1 | 0.4 | 3.0 | 0 | the boss's place | end | `genji-g-8` stationary (see the Stationary shot rule: `accelerating`, `speedTilesPerSecond 0`, `delaySeconds 10.99`, a large acceleration, `rangeTiles 0.02`): `spread {shots 1, arcDegrees 0, aim fixed, fixedBearingDegrees 0, emitterRadiusTiles 0}`, `marks {bursts [[3.0]], periodSeconds 0.4}` from the boss (it moves, so the trail follows the boss's sub-phase path). The spin (Rotation 180) is lost: **G5**. At most 11 / 0.4 = 28 spinners are alive |
| P5-10 | G (the boss), "walls" | G:7 (Water Twirl, 100) | 1 per place, four lines per slot | 4.0 | 16.6 (11 events: 16.6, 20.6, ..., 56.6) | a and a + 180, `a` = 40 on an even edge and 130 on an odd edge | from the boss's place at the event, along the line through the boss at right angles to `a`, 26 slots 1 tile apart (see below) | end | **G2** (suspected: walls on a moving boss) |

**The wall of P5-10.** At each event the boss stands at `g` (table below). Let `a` be 40 degrees when the edge number is even and 130 when it is odd, `n = (cos a, sin a)` the heading and `u = (-sin a, cos a)` the line. The edge number is `floor((T - 2.9) / 4.008) mod 4` with T the event time, the same index as the table. The mask is one of three strings of 26 slots; a `#` at slot `i` means a wall at `k = i - 12.5`. A `#` fires four shots: from `g + u k - n` heading `a + 180`; from `g + u k` heading `a`; from `g + u k` heading `a + 180`; from `g + u k + n` heading `a`.

| Mask | String | `#` count | Shots per event |
| --- | --- | --- | --- |
| 0 | `#######.#.#.#.#.#.#######.` | 19 | 76 |
| 1 | `.######..###...###..######` | 18 | 72 |
| 2 | `#########..###..#########.` | 21 | 84 |

| Event | T (s) | Edge | `a` | `g` (x, y), the boss's place | Mask (MV-5) |
| --- | --- | --- | --- | --- | --- |
| 0 | 16.6 | 3 | 130 | (2.93, -4.07) | 0 |
| 1 | 20.6 | 0 | 40 | (4.09, 2.91) | 1 |
| 2 | 24.6 | 1 | 130 | (-2.90, 4.10) | 2 |
| 3 | 28.6 | 2 | 40 | (-4.11, -2.89) | 0 |
| 4 | 32.6 | 3 | 130 | (2.87, -4.13) | 1 |
| 5 | 36.6 | 0 | 40 | (4.14, 2.86) | 2 |
| 6 | 40.6 | 1 | 130 | (-2.85, 4.15) | 0 |
| 7 | 44.6 | 2 | 40 | (-4.17, -2.83) | 1 |
| 8 | 48.6 | 3 | 130 | (2.82, -4.18) | 2 |
| 9 | 52.6 | 0 | 40 | (4.20, 2.80) | 0 |
| 10 | 56.6 | 1 | 130 | (-2.79, 4.21) | 1 |

(`g` is the script's path at T; the boss follows it at 8 tiles per second and is on it. An event whose `T` is after the phase ends does not fire: the phase lasts 60 s alone, less when a player stays in the lantern's ring.) Data-only way: 22 attacks `genji-p5-wall-<event>-forward` (heading `a`; origins `g + u k` and `g + u k + n` for every `#` of the event's mask) and `genji-p5-wall-<event>-back` (heading `a + 180`; origins `g + u k - n` and `g + u k`), each `spread {shots 1, arcDegrees 0, aim fixed, fixedBearingDegrees a or a + 180, emitterRadiusTiles 0}`, `volleyOrigins` listing the places as arena-relative points (up to 42 each), `marks {bursts [[event T]]}`. That is data-only and exact for the MV-5 variant, but it freezes the boss position: it would not follow a boss that moves differently.

## Phase 6: Converging Tides (damage)

**MV-5 variant: none needed.** Every fire of this phase is deterministic in the script (its only draws are none). The helpers are rings that turn round the centre, so each is a ring pattern whose emitters stand on a circle.

**Boss**: `Circle(4.0, 0, 20.1)`: the point (4 cos(20.1 s), 4 sin(20.1 s)), clockwise on screen from the east, and the boss chases it at 8 tiles per second (so it enters from the previous phase's end and catches up). Engine: `movement: {"kind": "orbit", "radiusTiles": 4, "degreesPerSecond": 20.1, "direction": "cw", "approachSpeedTilesPerSecond": 8, "initialPhaseDegrees": 0}`. The boss fires nothing itself. No lantern.

**Ring helpers** (the script shares one set of helpers between fires with the same ring; positions at phase time T: `start + 360 i / n + spin x T` degrees at radius r from the centre; "outward bearing" is the bearing from the centre to the helper):

| # | Shooter | Shot | Count, gap | Period | First | Angle | Place | Stops | Engine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P6-1 | four H1 on a circle, start 0, spin 57.1 degrees per second | H1:0 (Water Twirl, 120, quiet 5 s, wavy) | 1 per helper | 0.2 | 0 | outward bearing + 180 (toward the centre) | radius 12 | end | `pattern ring {arms 4, emitterRadiusTiles 12, initialPhaseDegrees 0, clockwiseDegreesPerSecond 57.1, shotHeadingOffsetDegrees 180}`, `volleyOrigins {positionsTiles [(0,0)]}`, `marks {bursts [[0]], periodSeconds 0.2}` |
| P6-2 | one H2 on a circle, start 0, spin 20 | H2:0 (Rain Drop, 60, slows 1.5 s) | 1 | 1.2 | 0 | outward bearing + 149 | radius 6 | end | `ring {arms 1, emitterRadiusTiles 6, initialPhaseDegrees 0, clockwiseDegreesPerSecond 20, shotHeadingOffsetDegrees 149}`, `volleyOrigins {positionsTiles [(0,0)]}`, `marks {bursts [[0]], periodSeconds 1.2}` |
| P6-3 | the same H2 | H2:15 (Rain Drop, speed 4) | 1 | 1.2 | 0 | outward bearing + 174 | radius 6 | end | as P6-2 with `genji-h2-15`, `shotHeadingOffsetDegrees 174` |
| P6-4 | the same H2 | H2:14 (Rain Drop, speed 2) | 1 | 1.2 | 3.6 | outward bearing + 163 | radius 6 | end | as P6-2 with `genji-h2-14`, `shotHeadingOffsetDegrees 163`, `bursts [[3.6]]` |
| P6-5 | one H3 on a circle, start 0, spin 18.3 | H3:33 (Water Spinner, 100, speed 2.5, lifetime 4.8 s) | 10, 36 (a ring of 10) | 8.1 | 4.2 | 18 (absolute, not relative to the helper) | radius 3.7: the helper's place at the fire time, below | end | `ring {arms 10, emitterRadiusTiles 0, initialPhaseDegrees 18, clockwiseDegreesPerSecond 0}`, `volleyOrigins {"positionsTiles": the six places below, "selection": "cycle"}`, `marks {bursts [[4.2]], periodSeconds 8.1}`. The origin list repeats after six fires (the phase lasts 43.5 s alone, so five fires happen) |
| P6-6 | two HA on a circle, "mirror", start 0, spin 11.4 | HA:2 (Water Scythe, 60, silenced 3 s) | 2, 162 | 0.4 | 6.6 | outward bearing + 151 and + 313 | radius 9.8: one helper turns clockwise from 0 degrees, the other counter-clockwise from 0 degrees | end | two attacks `genji-p6-ha-cw` and `genji-p6-ha-ccw`: `ring {arms 1, emitterRadiusTiles 9.8, initialPhaseDegrees 0, clockwiseDegreesPerSecond 11.4 (the other: -11.4), shotHeadingOffsetDegrees 232, armPattern {kind spread, shots 2, arcDegrees 162}}` (the fan 151 to 313 is centred on 232), `volleyOrigins {positionsTiles [(0,0)]}`, `marks {bursts [[6.6]], periodSeconds 0.4}` |
| P6-7 | two HB on a circle, "mirror", start 180, spin 11.7 | HB:0 (Water Scythe, 60, silenced 3 s) | 2, 175 | 0.4 | 6.6 | outward bearing - 176 and - 1 (that is 184 and 359) | radius 9.8, the pair starting at 180 degrees | end | as P6-6 with `initialPhaseDegrees 180`, `clockwiseDegreesPerSecond 11.7` and -11.7, `shotHeadingOffsetDegrees 271.5` (the fan 184 to 359 is centred on 271.5), `arcDegrees 175`, `genji-hb-0` |

Places of the H3 helper (radius 3.7, angle 18.3 x T degrees) at the fires of P6-5: T 4.2 s at (0.841, 3.603); 12.3 s at (-2.612, -2.620); 20.4 s at (3.600, 0.852); 28.5 s at (-3.510, 1.171); 36.6 s at (2.367, -2.843); 44.7 s at (-0.516, 3.664). If the engine's ring supports an inner ring (`armPattern` ring) that keeps an absolute orientation, one attack `ring {arms 1, emitterRadiusTiles 3.7, clockwiseDegreesPerSecond 18.3, armPattern ring {arms 10, phaseOffsetDegrees 18}}` is shorter; the implementer checks the orientation first.

<!-- END -->
