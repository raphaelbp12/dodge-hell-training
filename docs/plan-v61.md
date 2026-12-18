# Plan V61: The Nest - The Original Exalted Sanctum King Bee Fight

Phase 172. The implementation plan is the reusable process. This file is the authority for what this change builds and why.

## Sources And Decision Authority

- The user's request of 2026-12-18: check the current Killer Bee Queen / The Nest implementation against `C:\code\extracted-exalted-sanctum`, use the exact numbers found there, adapt them to this project's way of implementing fights, use the original sprites, run verification once at the end, and do not run mutation tests before finishing.
- Original source authority: `extract/source-text/server/wServer/logic/behaviors/TheNest.cs.txt`, `BehaviorDb.TheNest.cs.txt`, `realm/worlds/TheNest.cs.txt`, `TheNestPrefabs.cs.txt`, `assets-tool/clone/server/db/data/exalt_the_nest_objects.xml` and the original `epicHive*` client sheets. The AI-written `extract/dungeons/the-nest.md` is secondary only and was cross-checked against the source.
- Plan V60 / PR #6 (`implement/plan-v60`): its `exitWhenSpawnsDestroyed` phase rule is extended here for the Phase Six hive trigger. The branch is the base of this change.
- Plan V31: the sword hit zone and Paladin player. Plan V23/V53/V55/V56: the previous video-study source for the Queen is superseded for gameplay data by this plan; the approved study artifact is regenerated from the new source-backed data so the study/export/parity tests remain meaningful.
- Plan V22 A12: gameplay data edits bump the rules version and its fingerprint in the same change.

## Confirmed Design And Adaptations

Carried forward unchanged: pure frontend, fixed-step deterministic simulation, once-only hit per projectile, lifetime-only expiry, no collision despawn, no enemy blocks the player, the Paladin player (7.06 tiles/s, 775 HP, 32 defence, 375 DPS sword), static octagon arena `nest-boss-room` with its honey hazards, and procedural backdrop/looks as fallbacks.

The fight is the original EH King Bee main fight. The optional Beekeeper lab boss, the dungeon map/seals and the dynamic boss-room venom flood are out of scope (out-of-scope rules: no shrinking/changing arena); the static honey arena stays as our way of staging the fight.

Exact source values are in the value sheet below and the full cross-checked extraction referenced by the implementation. Where the original server would need a facility this trainer does not have, the adaptation is recorded:

- **Enemy defence, Armor, StunImmune/ParalyzeImmune and other enemy statuses** are not modelled: the sword is flat 375 DPS and enemies only have HP + timed invulnerability. Enemy `Defense` values are recorded in provenance comments.
- **`MultiHit`** is a multi-target flag; with one player it is equivalent to our forced `once-per-shard` rule.
- **`target="1"` Stasis is pet-only**; it is stored as the inert `petStasis` condition.
- **`turning:true`** is only a Dazed-shooter volley recentring flag; enemies are never Dazed, so it is inert. No used projectile has TurnRate/FaceDir/wave/boomerang motion; all fight shots are linear.
- **`ExaltTickMs` jitter, Free-shooter reaction randomness, unseeded scatter/hop directions, Beehemoth orbit variance and Beehemoth FanOut drift** are not reproducible without the original unseeded server RNG. Deterministic adapters: Free aimed shooters get one minimum reaction tick (0.2 s) as initial delay; fixed-offset shooters use their exact offsets; scatter/hop/FanOut/variance are omitted; the ToFive random cross radii use the seeded generator over the exact `[0.7, 2.7)` range; the Phase Two 50/50 blue/red choice uses one seeded draw.
- **Enemy pursuit rule** (shipped encounters keep chase speed below the Paladin's 7.06): Small Bees follow at 7.0 tiles/s instead of the source's 7.4 (the source speed exceeds this trainer's Paladin speed); all other pursuit speeds (6.0 King chase, 6.0 Fat Bees, 5.0 King chase, Beehemoth 3.4) are exact.
- **Shift segments are folded into the entry of the following top-level phase** (the project's 8-phase structure is kept): `telegraphSeconds` holds the shift duration before the phase's own attacks start; `invulnerableOnEnterSeconds` is the source's total invulnerable time from crossing the threshold (shift + extra phase invulnerability). King `Home` movement during a shift is the next phase's movement: Phase Three and Phase Six move to the arena centre, Phase Five moves to the arena centre at 3 tiles/s (the source ToFive Home(3), replacing an earlier stationary adaptation), and warps/chases use the following phase's chase/orbit; King `Waking` 4.0 s is folded into phase 1's telegraph, making phase 1 invulnerable for 4.0 + 4.2 = 8.2 s. An orbit's `startAfterSeconds` hold counts from the active phase or sub-phase entry, so Phase Four holds at Home through the 2.8 s ToFour shift and Phase One and the Beehemoths hold from spawn.
- **Proximity gates are not modelled**: `Aimed` attacks and the Phase Two/hive breeding `Nearest(host, 20)` conditions always fire or breed rather than checking for a player within 20 tiles. The arena is smaller than 20 tiles, so the gate would not change the fight in practice.
- **Hives** keep exact 400,000 HP, 5,200 ms invulnerability, 90% fall threshold, attacks and breeding. On falling they retire (no corpse immediately); Phase Seven spawns the three exact corpse archetypes at the hive positions, matching the original's three corpses at hatch. Hives are removed at Phase Six exit. The source's all-hives-dead-before-brood deadlock is not reproduced: the 31.4 s timeout always exits. Phase Seven spawns the nominal three Beehemoths (one per colour) at the hive positions; if fewer than three hives fell early, the source duplicates surviving colours, which is recorded as an adaptation gap.
- **Boss room flood/seal** and dynamic hazard hardening are not modelled; static honey hazards remain.
- **Original sprites**: enemy sprites use the extracted original `epicHiveChars16x16` / `epicHiveChars8x8` character frames (Queen, three Fat Bees, Small Bee, Hives, three Corpses, three Beehemoths); projectile appearances use the extracted original `epicHiveObjects8x8` cells. They are embedded as palette-indexed pixel grids (no binary art committed), following the repository's existing `projectile-appearances.json` / Canvas texture path.

## Value Sheet

All bearings are degrees, 0 east, clockwise on screen. `Tps` values from scripted code are raw tiles/s; declarative `NestTps(v) = max(0,(v-0.74)/5.55)` but its effective speed is `v` tiles/s (already listed below).

### Entities (XML exact stats; Defence recorded, not simulated)

| Archetype id | Source object | HP | Body | Sprite sheet:index |
| --- | --- | ---: | --- | --- |
| `killer-bee-queen` | EH King Bee | 112500 | 2 x 2 (CustomHitbox 2.0) | epicHiveChars16x16:0 |
| `small-worker-bee` | EH Small Bees | 125 | 0.5 x 0.5 (Size 80) | epicHiveChars8x8:11 |
| `yellow-killer-bee` | EH Fat Bees | 400 | 1 x 1 (Size 80) | epicHiveChars8x8:2 |
| `red-killer-bee` | EH Red Fat Bees | 400 | 1 x 1 | epicHiveChars8x8:1 |
| `blue-killer-bee` | EH Blue Fat Bees | 400 | 1 x 1 | epicHiveChars8x8:0 |
| `killer-bee-nest-{blue,red,yellow}` | EH Queen {Blue,Red,Yellow} Hive | 400000 | 2 x 2 (Size 80/80/100) | epicHiveChars16x16:7 |
| `killer-bee-nest-corpse-{blue,red,yellow}` | EH Q{B,R,Y}H Corpse | none (invincible) | 2 x 2 (Size 100) | epicHiveChars16x16:8 |
| `adolescent-{yellow,red,blue}-beehemoth` | EH QLB {Yellow,Red,Blue} | 20000 | 2 x 2 (Size 100) | epicHiveChars16x16:10/11/12 |

Small Bee contact: 40 HP, armour-piercing, Slowed 1.6 s, cooldown 1.0 s (adapts the source stationary Invisible projectile). All other contact damage 0.

### King Bee phases (folded 8 phases, exact thresholds)

| # | id | enters at | source segment(s) | telegraph s | invuln s | movement | source exit |
| ---: | --- | ---: | --- | ---: | ---: | --- | --- |
| 1 | `phase-1-honey-pond` | 1 | Waking 4.0 + One | 4.0 | 8.2 | orbit center radius 5.5, 8.4 t/s ccw (angular 87.486 deg/s), start after 4.0, approach 8.4 | HP <= 0.90 |
| 2 | `phase-2-color-chase` | 0.90 | ToTwo 4.6 + Two | 4.6 | variants: blue 6.6, red 6.2 | chase 5.0, stop within 2.0 | HP <= 0.75 |
| 3 | `phase-3-pond-barrage` | 0.75 | ToThree 2.6 + Three | 2.6 | 4.8 | move-to-point arena-center, 5.5 (ToThree home; stationary at center) | HP <= 0.60 |
| 4 | `phase-4-glaive-circle` | 0.60 | ToFour 2.8 + Four | 2.8 | 2.8 | orbit center radius 0.8, 1.24 t/s ccw (88.808 deg/s), start after 2.8, approach 1.24 | HP <= 0.45 |
| 5 | `phase-5-color-return` | 0.45 | ToFive 5.0 + Five | 5.0 | 5.0 | move-to-point arena-center, 3 (ToFive Home(3); stationary at center afterwards) | HP <= 0.25 |
| 6 | `phase-6-nests` | 0.25 | Six | 0 | 31.4 | move-to-point arena-center, 5.0 | count of fallen hives >= 2 after 2.4 s, or `exitAfterSeconds` 31.4 |
| 7 | `phase-7-beehemoths` | 0.25 (repeats after duration exit) | Seven | 0 | 5.0 | orbit center radius 4.6, 3.5 t/s cw (43.590 deg/s), approach 3.5 | HP <= 0.125 |
| 8 | `phase-8-final` | 0.125 | ToEight 2.0 + Eight | 2.0 | 2.0 | move-to-point arena-center, 2.0 (home 4 then 2 adapted) | HP 0 clears |

King heals in Phase Seven (`healPerLivingMinion`): living Beehemoths among the three archetypes; 600 HP each, first after 1.0 s, every 10.0 s (solo bracket `<5 players`). `maxConcurrentMinions` for the encounter is 32.

### King Bee attacks (all exact; `R(start,period)` counts from source segment entry; phase entry includes telegraph)

- **Phase 1**:
  - Every 2004 ms from 0: `Fan(RedBig slot1, 6, gap236)` aimed at player; same aim angle `Fan(YellowSmall slot2, 4, gap232)` and `Fan(BlueBig slot5, 3, gap9)`.
  - Every 800 ms from 0: BlueCross 4 bombs at host+(-2,0),(0,-2),(0,+2),(2,0) order west,north,south,east: radius2, damage80, Quiet 1000 ms, flight1600.
  - Every 3000 ms from 0: WhiteAt: one bomb at nearest player within20: radius3, damage120, Dazed 2000 ms, flight1600 (none if no target).
- **Phase 2 Blue** (variant; entry spawns 4 `blue-killer-bee` at host; seeded 50/50 blue/red):
  - R(0,2000): if player within20, breed up to 3 `small-worker-bee` at host (cap3, persist).
  - R(5000,5000): if player within20, breed 1 `blue-killer-bee` at host (cap4).
  - R(0,1000): `Aimed(BlueBig slot5, 9, gap128)`.
  - R(1800,200): `Fan(BlueSmall slot4, centre 360 - 15*(n mod 8), 3, gap120)`.
  - R(1800,800): `Fan(BlueStasis slot7, centre 435, 12, gap30)`.
  - R(0,800): BlueCross.
- **Phase 2 Red**:
  - Entry spawns 4 `red-killer-bee`; recurring small bees same as blue; R(5000,5000) 1 `red-killer-bee` cap4.
  - R(1000,1000): `Aimed(Red slot0, 12, gap238)` then `Aimed(RedBig slot1, 5, gap124)` (two independent aim calls).
  - R(0,800): RedCross same four offsets: radius2, damage80, Unstable 1000 ms, flight1600.
- **Phase 3**:
  - R(0,6000): `Fan(RedGlaiveBreak slot6, 447, 60, gap6)`.
  - R(1000,400): `Fan(BlueBall slot8, 360+15n, 3, gap120)`; plus unless `n mod 4 == 2`, `Fan(BlueBall slot8, 420-15n, 3, gap120)`.
  - R(1000,400): `Fan(RedBall slot13, 360+11n, 2, gap180)`.
  - R(1000,2500): `Aimed(YellowBall slot9, 9, gap40)`.
  - R(1000,3000): `Aimed(BeeShot slot23, 11, gap92)`.
  - R(1000,3200): WhiteCompass at Home + 5.5*(cos,sin) for angles 0/90/180/270 (n even) or 45/135/225/315 (n odd): 4 bombs radius2.5, damage100, Dazed2000, flight1600.
- **Phase 4**:
  - R(0,1400): `c = 271 - 45n`; same tick `Fan(YellowGlaive slot10, c, 20, gap88)`, `Fan(RedGlaive slot11, c+23, 20, gap88)`, `Fan(BlueGlaive slot12, c+45, 20, gap88)`.
  - R(0,3200): WhiteCompass, n=0 cardinal.
- **Phase 5**:
  - Entry at Five: `Fan(RedGlaive slot11, 360, 15, gap24)` once.
  - R(1260,200): sequence `t = 0,1,2,3,4,5,6,7,8,7,6,5,4,3,2,1` repeating; `Fan(RedBall slot13, 315+8t, 4, gap90)`.
  - R(1260,3000): `Aimed(HiveSpiral slot14, 7, gap122)`.
  - R(1260,4000): `Aimed(RedBig slot1, 6, gap230)`.
  - ToFive Toss appearances (scheduled from ToFive start): 3400+1600=5000 ms 4 `yellow-killer-bee`, 5600 ms 4 `red-killer-bee`, 6200 ms 4 `blue-killer-bee`, each at Home + r * cardinal direction for r uniform [0.7,2.7) (seeded draws, order west,north,south,east); they persist. Home is the arena centre where Phase Five's move-to-point movement arrives.
- **Phase 6**:
  - R(2400, once): spawn the three hives at the three layout offsets.
  - R(3800,200) n=0..144: `count = 1,1,3,3,5,5,7,7,9,9, then 10`; `first = 270 + 8*max(0,n-9)`; two fans `Fan(Red slot0, first + 5*(count-1), count, gap10)` and centre +180. Authored as five finite early cadences for n=0..9 (each `shotsPerBurst: 2`, `shotIntervalSeconds: 0.2`, `cooldownAfterLastShotSeconds: 100` — longer than the 31.4 s phase — and `initialDelaySeconds` 3.8, 4.2, 4.6, 5.0, 5.4 for the 1/3/5/7/9-shot attacks) and a periodic marked late ring from n=10 at offset 5.8 s every 0.2 s (`machine-gun`: two arms with 10-shot/90-degree spread arms, initial phase 323, per-burst advance +8, bursts `[[5.8]]`, `periodSeconds:0.2`).
- **Phase 7**:
  - R(2800,3426): `Fan(RedGlaive slot11, 297, 6, gap60)`.
  - R(2800,4430): `Aimed(RedBig22 slot22, 5, gap45)`.
  - R(3000,803): `Fan(HiveSpiral slot14, 330+30n, 6, gap60)`.
  - R(3400,803): `Fan(RedBall slot13, 345+30n, 6, gap60)`.
  - R(5400,3600): `Fan(RedBigSlow slot20, 432, 10, gap36)`.
  - R(2800,800): RedBombs three at host+(-2,0),(0,-2),(+2,0): radius2, damage80, ArmorBroken 3000, flight1600.
  - R(3400,800): RedBombs single at host+(0,+2), same payload.
- **Phase 8**:
  - R(800,2400): `Fan(YellowSmallSlow slot21, 432, 10, gap36)`.
  - R(0,800): RedBombs three; R(600,800): RedBombs single.

### Projectiles (exact; 10 raw Speed = 1 tile/s; reach = Speed*Lifetime/10000)

All are linear, lifetime-only, once-per-shard. Damage/conditions/AP:

| Projectile id (existing where applicable) | Source slot | Dmg | Speed t/s | Range tiles | Conditions | AP |
| --- | --- | ---: | ---: | ---: | --- | --- |
| red-stinger-small | Red slot0 | 100 | 8.5 | 9.503 | - | yes |
| red-stinger-large-v1 | RedBig slot1 | 130 | 7.5 | 9.75 | Exposed 4 | yes |
| yellow-stinger-small-v1 | YellowSmall slot2 | 100 | 7.5 | 9.75 | Paralyzed 1.4 | no |
| blue-stinger-small-v1 | BlueSmall slot4 | 100 | 8.5 | 11.05 | Silenced 4 | no |
| blue-stinger-large | BlueBig slot5 | 120 | 8.0 | 10.4 | petStasis 4 | no |
| red-glaive-v1 | RedGlaiveBreak slot6 | 0 | 14.0 | 9.8 | armorBroken 7 | no |
| blue-ball-v1 | BlueStasis slot7 | 0 | 3.0 | 10.5 | petStasis 3 | no |
| blue-ball-v2 | BlueBall slot8 | 90 | 6.0 | 10.5 | petStasis 4 | no |
| yellow-ball-v1 | YellowBall slot9 | 90 | 4.5 | 9.0 | paralyzed 0.8 | no |
| yellow-glaive-v1 | YellowGlaive slot10 | 70 | 2.5 | 10.625 | paralyzed 0.8, dazed 3 | no |
| red-glaive-v2 | RedGlaive slot11 | 90 | 4.0 | 9.0 | armorBroken 3 | yes |
| blue-glaive-v1 | BlueGlaive slot12 | 80 | 6.0 | 9.54 | quiet 2, petStasis 6 | no |
| red-ball | RedBall slot13 | 80 | 5.5 | 11.0 | cursed 3 | no |
| hive-spiral-shot-v1 | HiveSpiral slot14 | 200 | 8.0 | 9.6 | - | yes |
| red-stinger-large-v2 | RedBigSlow slot20 | 130 | 3.5 | 10.5 | exposed 4 | yes |
| yellow-stinger-small-v2 | YellowSmallSlow slot21 | 100 | 4.5 | 9.0 | paralyzed 1.4 | no |
| red-stinger-large-v3 | RedBig22 slot22 | 100 | 5.0 | 11.0 | exposed 4 | no |
| bee-shot | BeeShot slot23 | **80** | 5.0 | 10.0 | slowed 0.8 | yes |
| yellow-killer-bee-stinger | Yellow Fat slot0 | **130** | 6.0 | 10.5 | - | no |
| red-killer-bee-stinger | Red Fat slot0 | **80** | 7.0 | 10.5 | - | yes |
| blue-killer-bee-stinger | Blue Fat slot0 | **100** | 7.5 | 9.75 | silenced 3 | no |
| nest-hive-range-shot-blue | Blue Hive slot0 | 120 | 5.5 | 7.15 | weak 2 | no |
| nest-hive-spiral-shot-red | Red Hive slot0 | 100 | 5.0 | 7.0 | - | yes |
| nest-hive-shot-yellow | Yellow Hive slot0 | 120 | 4.5 | 6.75 | dazed 2 | no |
| nest-blue-ball | QBH Corpse slot0 | 45 | 2.5 | 1.875 | petStasis 4 | no |
| nest-red-ball | QRH Corpse slot0 | 45 | 2.5 | 1.875 | cursed 2 | no |
| nest-yellow-ball | QYH Corpse slot0 | 45 | 2.5 | 1.875 | dazed 2 | no |
| beehemoth-yellow-stinger-large | Yellow Beehemoth slot0 | 150 | 7.0 | 9.8 | dazed 2 | no |
| beehemoth-yellow-glaive | Yellow Beehemoth slot1 | 80 | 5.0 | 8.5 | paralyzed 0.8 | no |
| beehemoth-red-stinger-large | Red Beehemoth slot0 | 100 | 6.0 | 10.5 | armorBroken 4 | no |
| beehemoth-red-ball | Red Beehemoth slot1 | 60 | 7.0 | 10.5 | cursed 2 | no |
| beehemoth-blue-stinger-large | Blue Beehemoth slot0 | 120 | 6.5 | 9.75 | weak 2, petStasis 3 | no |
| beehemoth-blue-glaive | Blue Beehemoth slot1 | 60 | 7.5 | 10.5 | quiet 3 | no |

Bombs (all flight 1.6 s, untargeted range 0 at the authored ring/emitter point, targeted ignores range):
- `blue-bomb`: 80, radius2, quiet 1, flight1.6.
- `red-bomb-v2`: 80, radius2, armorBroken 3, flight1.6.
- `red-bomb-unstable-v61`: 80, radius2, unstable 1, flight1.6 (Phase Two Red's RedCross; the source's Unstable differs from the RedBombs' ArmorBroken).
- `white-bomb-v3`: 100, radius2.5, dazed 2, flight1.6, range 0 for WhiteCompass.
- `white-bomb-targeted-v61`: 120, radius3, dazed 2, flight1.6, target player, `rangeTiles` positive placeholder because the engine requires one for targeted bombs (WhiteAt ignores range; WhiteAt uses 120/3/2s while WhiteCompass uses 100/2.5/2s).

### Minions

- **Small Bee**: chase 7.0 t/s (adapted below Paladin 7.06; source 7.4), stop within 0.4; contact 40 AP slowed1.6 cooldown1.0.
- **Fat Bees (yellow/red/blue)**: chase 6.0 stop within1.0; attack aimed single shot spread1 arc0; cadence yellow 1.4 s, red/blue 1.2 s; initial delay 0.2 s (minimum Free reaction tick adaptation); projectiles above.
- **Hive (blue/red/yellow)**: stationary; hp400000; phase alive invuln 5200 ms; 6 shooting cadences period 2.4 s starting at 3000 ms (one per centre 390,380,370,360,350,340; 6-shot fan gap60 arc300, projectile per colour); breeding schedule 1 Small Bee every 2.0 s starting immediately at hive position cap1; phase fall enters at 0.9 with `retireOnEnter: true`. Blue/red/yellow offsets from owner at radius 7.5 using the canonical prefab bearings: blue ~2.7 deg, red ~118.7 deg, yellow ~236.5 deg (offsets `(7.492, 0.353)`, `(-3.600, 6.580)`, `(-4.140, -6.264)`).
- **Corpses**: invincible, stationary; 15-shot fan fixed bearing90 arc336 (gap24) starting1.2 s, period0.6 s; slot0 projectile above.
- **Beehemoth (yellow/red/blue)**: hp20000; hatching invuln/telegraph 3.4 s; movement orbit owner (King) center, radius4, speed3.4 t/s (48.716 deg/s cw), approach3.4, start after3.4; attacks after hatching: slot0 2-shot fan gap15 aimed player, cadence2.2 s, initial delay0.2 s (Free reaction); slot1 3-shot fan gap10 aimed player, cadence2.0 s, initial delay1.0 s; self-heal 7500 HP at HP fractions 0.75, 0.5, 0.25 once each.

### Look And Sprites

- Original sprite frames from the extracted sheets (palette-indexed grids) for the Queen, Small Bee, three Fat Bees, three Hives, three Corpses, three Beehemoths and all mapped projectile appearance ids: 14 archetypes x 5 frame roles = 70 frames.
- Projectile appearances become 64 entries over 43 templates (eight new templates): 16 Nest appearances transcribed to exact original cells, the eight templates (`nest-queen-stinger-large`, `nest-queen-yellow-stinger-large`, `nest-red-ball`, `nest-blue-ball`, `nest-hive-shot`, `nest-hive-range-shot`, `nest-minion-stinger-small`, `nest-minion-stinger-large`, including 7 x 5 Queen stinger-large and 7 x 8 hive-shot families and the two minion stinger templates) and six exact minion/Beehemoth stinger-small/large appearances from `epicHiveObjects8x8` indices 6/4/8/7/5/9. The six minion projectile references are repointed to those exact colour cells; Queen shared ids stay intact.
- Enemy sprites are drawn upright through Canvas textures from the palette-indexed grid data (original cell top-left plus per-frame trim offset, walking/attack telegraph roles, horizontal facing); the body fill polygon is skipped for sprite-backed archetypes. Fallback procedural looks remain registered for the new corpse archetypes and all existing archetypes, so `looks.test.ts` stays valid.

## Engine Primitives Added

1. `SpreadPattern` and inner `armPattern` spread accept any nonnegative `arcDegrees` (not just <360), so the source's overlapping `Fan` geometry (gap can exceed 180) is exact. The rest of the engine (preview/export/validator) reads the same field.
2. Movement: optional `chase.stopWithinTiles` (default 0) and `orbit.center: "owner"` (default arena center).
3. `PhaseSpec.variants`: seeded weighted choice at phase entry over `{id, weight, invulnerableOnEnterSeconds, attacks, spawns}`; phase-level `attacks`/`spawns` remain the authored fallback/default for research/export. Variants are only allowed on non-first phases without sub-phases.
4. `PhaseSpawnSpec`: optional `firstSpawnSeconds` (default 0), `everySeconds` (repeat until phase exit), `maxConcurrent` (per owner + archetype cap); placement `random-cross-around-owner {minRadiusTiles, maxRadiusTiles}` (seeded, cardinal order west,north,south,east). Scheduled phase spawns are resolved by a new per-step update, are suppressed rather than queued at cap, and reset on phase entry.
5. `PhaseSpec.retireOnEnter?: true`: entering the phase removes the enemy from play after resolving its entry spawns (used by hives at 90%).
6. `PhaseSpec.exitWhenSpawnsDestroyed` accepts either `true` (existing Foundry semantics) or `{ count, delaySeconds }`. The count form tracks phase-spawned enemies per owner/archetype, arms a timer once `count` are gone, and exits after the delay; `exitAfterSeconds` remains the timeout fallback.
7. Healing: `EnemyArchetype.selfHeal?: { amountHp, atHpFractions }` (one heal per fixed step per threshold crossed, once each), and `PhaseSpec.healPerLivingMinion?: { archetypeIds, amountHp, firstAfterSeconds, everySeconds }` (counts live owner-spawned minions of those archetypes). Both clamp at max HP and emit `enemy-healed`. The difficulty transform scales both `amountHp` values with `healthMultiplier` like `maxHealthHp` and validates them as positive whole HP.

## Phase 172: Implement The Original King Bee Fight

**Files:**
- Engine: `app/src/game/config/validate/pattern.ts`, `validate/movement.ts`, `validate/monster.ts`, `config/encounter/{types,authored,validate,validate-attack,bounds}.ts`, `config/{data,encounter,difficulty-transform,phaseDossier}.ts`, `simulation/{phases,phase-queries,spawning,movement,enemies,simulation,healing}.ts` (new `healing.ts`), `models.ts`, `research/{monsterDraft,studyExport}.ts` reachability helpers.
- Data: `app/src/game/data/{encounter,projectiles,projectile-appearances,enemy-sprites}.json` (`enemy-sprites.json` new), `enemies/killer-bee-queen.json`, `enemies/killer-bee-nest-{blue,red,yellow}.json`, new `enemies/killer-bee-nest-corpse-{blue,red,yellow}.json`, `enemies/{small-worker-bee,red-killer-bee,blue-killer-bee,yellow-killer-bee,adolescent-{red,blue,yellow}-beehemoth}.json`, `config/data.ts`, `config/rules-fingerprint.json`, `config/validate/appearance.ts`, `fx/decor/looks.ts`.
- Sprite rendering: new `phaser/enemy-sprites.ts`; update `fx/entity-decor.ts`, `arena-renderer.ts`.
- Tests: new focused `config/engine-primitives-validate.test.ts`, `config/nest-exalted-data.test.ts`, `simulation/engine-primitives.test.ts`, `simulation/nest-exalted-encounter.test.ts`, `phaser/enemy-sprites.test.ts`, `phaser/fx/entity-decor-sprites.test.ts`; update existing pins/goldens/snapshots justified by the new recorded behavior (config, phase-1/3/4 findings, phaseDossier, view, simulation goldens/characterizations, study/export/parity/research, data/appearance counts, bounds, bot profiles/options, lint/mutation shard registries, tagger browser spec pin).
- Docs/study: `docs/killer-bee-queen-study-TFclwuPtC94.json` regenerated from the new source-backed data, `docs/nest-exalted-sanctum-source.md`, `docs/mechanics.md`, `docs/deferred-work.md` statuses, `docs/itch-io/description.html`, `app/src/ui/Changelog.tsx`.

**Acceptance criteria:**
- **N61-1** Every King phase threshold, folded telegraph/invulnerability, movement, attack rhythm, projectile-ish pattern and bomb timing matches the Value Sheet; the Phase Two blue/red variant is chosen 50/50 from the seeded generator and both variants are covered by tests.
- **N61-2** Every projectile in the Value Sheet has its exact damage, speed/range (or bomb flight/radius), conditions (including pet-only Stasis as inert petStasis), armour-piercing flag and appearance; `bee-shot` is 80 damage.
- **N61-3** All minions behave as the Minions section states: Fat Bees with per-colour cooldown/projectile, Small Bee slow contact, scheduled breeding caps, Hive 400,000 HP / 5.2 s invulnerability / 90% fall / six shooting phases / breeding, Corpses with 15-shot fans, Beehemoths with 20,000 HP, 3.4 s hatching, owner orbit and two aimed fans, and exact self-heal thresholds.
- **N61-4** Phase Six ends at 31.4 s or 2.4 s after the second hive falls; Phase Seven heals the King 600 per living Beehemoth at 1.0 s and every 10 s, invulnerable for 5 s; Phase Eight clears the fight at zero health.
- **N61-5** The eight encounter phases remain in order and the full fight is playable/clearable in tests; the added engine primitives are generic, validated, and covered by focused tests (including backward compatibility for `exitWhenSpawnsDestroyed: true`, spread arcs, movement defaults and existing encounters).
- **N61-6** Original sprite pixel grids are used for the Nest enemies and projectiles with source provenance documented; the fallback looks contract and all appearance/validation tests pass.
- **N61-7** The study artifact is regenerated/synced to the new Queen file so study export/parity tests pass without weakening them; rulesVersion becomes `killer-bee-queen-nest-paladin-v27` with the updated fingerprint; no unrelated encounter fingerprint changes.
- **N61-8** Player-facing docs (mechanics, itch description, changelog, deferred statuses) record the new source, rules version and adaptations; `npm run verify` passes once at the end (through the verifier); a critic reviews the change against this plan.
