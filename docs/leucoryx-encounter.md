# O3: Leucoryx Counter Encounter Value Sheet

Status: approved implementation source, version 7. This is the sole value authority for the encounter and follows the extraction procedure in [docs/encounter-extraction-procedure.md](encounter-extraction-procedure.md).

The owner asked on 2026-12-15 to reproduce the installed Just Dodge room `lvlO3LeucCounter` ("O3: Leucoryx counter") as it is, following the earlier Miasma, Celestial and Patience extractions and using JSON encounter data, then asked the same day to make the encounter survive for 60 seconds, to make its waves repeat seamlessly forever, and reported that the row at the player spawn was missing red circles. Version 1 was the 15-second source room; version 2 extended the cycle to 60 seconds; version 3 removes every time-based wave/entity cap; version 4 briefly moved the spawn one tile right; version 5 restores the source spawn `(-3, -0.4375)` and replaces the source's three phase patterns with two offset alternating stripe row lists across 12 evenly spaced columns inside the arena walls (owner request 2026-12-15: shirt-stripe rows, one row filled and the next empty, two offset alternating lists, bombs spread evenly and no longer pushed by the arena edges), bumping the rules version to `leucoryx-paladin-v5`. Version 6 (owner correction 2026-12-15: the v5 description was wrong; the phase is "evenly spaced rows of Holy Rays that sweep down the whole arena (going south)") restores the source's three phase patterns, whose rows move 2 tiles south each wave, and replaces the 1.5 x 1.5 placeholder portal body with the source's measured damaging collision mask, a 2 x 2-tile rectangle. The v5 lists left a 1.5-tile lane between rows that no portal ever struck. Version 7 (owner requirements the same day: the portals must be circular, must not overlap each other, and must leave no safe area; v6's squares overlapped at the walls and never struck below `y = 12.5`) keeps the southward sweep but lays the portals on a 17 x 24 grid of circles that just fit the 25 x 36-tile arena, so the rows sweep 1.5 tiles per wave. Rules version `leucoryx-paladin-v7`. The installed game has no full Leucoryx boss room; this is the complete counter-practice room it ships. All source values below are Just Dodge values, recorded as Just Dodge provenance in the application data with `tuningSource: "encounter-sheet"` and projectile source `docs/leucoryx-encounter.md v7`. They are not ROTMG fidelity claims.

## 1. Scope And Conventions

Fight-local scope covers the playable arena, the central cylinder, its three alternating tank-row patterns, the portal hazard waves, the sixteen guns, the player spawn, and the resulting 60-second survival clear (extended from the source's 15-second goal by owner request). Presentation, music, start/exit markers, the optional no-damage goal, and the source's post-clear level complicator are outside the implementation.

Raw timings use 60 steps per second: `seconds = steps / 60`. Raw distances use `64 px = 1 tile` (the grid used throughout the source). The application coordinates have x east, y south, and headings in degrees clockwise: 0 east, 90 south, 180 west, 270 north. The source's GameMaker direction 270 (down/screen-south) therefore becomes application heading 90.

All gameplay values authored from this sheet use `tuningSource: "encounter-sheet"`. Projectile `source` is `docs/leucoryx-encounter.md v7`. Authored body sizes and appearances are placeholders, not measured collision or art; the portal body and grid are owner-directed (section 5).

## 2. Arena, Player, And Inventory

| Item | Raw source | Application value |
| --- | --- | --- |
| Playable floor | blocker-free tile rectangle x 832..2432 px, y 384..2688 px (25 x 36 tiles), centre (1632, 1536) | rectangle `leucoryx-rectangle`: centre `(0, 0)`, `halfWidthTiles: 12.5`, `halfHeightTiles: 18`, no hazards |
| Player spawn | `(1440, 1508)` | `(-3, -0.4375)` tiles (source spawn retained) |
| Cylinder | `(1632, 864)` | `(0, -10.5)` tiles, placed by `arena-offset` |
| Guns | 16 `oCylinderGun` instances, table below | spawned from the cylinder with exact offsets and headings |
| Tank columns | not source objects; implementation scaffolding for the cylinder's per-column rows | 25 hidden `leucoryx-tank-column` instances offset from the cylinder |
| Portal hazards | cylinder alarm spawns 65 `oPortalCylinder` per wave | 136 `leucoryx-portal` ground hazards per wave (owner-directed grid, section 5) |

The source room is 3200 x 3200 px (50 x 50 tiles). The playable rectangle is the central blocker-free region, not the whole room. The player is the unchanged Paladin (775 HP, 32 defence, 7.06 tiles/s). Nothing in this encounter can be damaged: every entity has no health, zero contact damage (except the timed portal hazard's phase contact), no contact conditions, no player blocking and no weapon-damage reaction.

Encounter id: `leucoryx`. Display name: `O3: Leucoryx counter`. Rules version: `leucoryx-paladin-v7`. The normal fight clears when elapsed time reaches `surviveSeconds: 60` (the source's mandatory `GoalSurvival(15)` extended to 60 seconds by owner request on 2026-12-15); Training keeps that same normal fight, as Orrery does with its own 90-second goal (DC-V59-25 precedent). The waves, tank rows and guns are not bounded by that goal: they repeat on their schedules indefinitely, so if the goal or mode lets the attempt run for 10 minutes it continues seamlessly. Like Orrery it is not in the three Challenge playlists; its difficulty block remains authored because the validator requires one, but nothing reads it. Session values are the standard start countdown 3 s, retry countdown 0 and history limit 100. The source player spawn `(-3, -0.4375)` is kept; the phase-2 portal at `(-2.94, -0.75)` covers it.

Peak `maxConcurrentMinions` is 449: 16 guns + 25 tank columns + at most 408 live portals (three overlapping 136-portal waves). At time zero the encounter opens with 41 minions plus the cylinder primary.

Spawn order at time zero: the cylinder primary first, then its phase-spawned minions in this order: 16 guns in the table order, then 25 tank columns in increasing x order.

## 3. Exact Placement And Derived Values

### Guns

All gun coordinates are absolute arena-centre-relative tiles, followed by the cylinder (owner) offset used in JSON. Every gun is stationary, unkillable, harmless, non-blocking, and a 1 x 1-tile beveled-octagon authored placeholder body. Guns have no `despawnAfterSeconds`: they stay for the whole attempt and keep firing indefinitely (owner request 2026-12-15, replacing the source's 14-wave stop and our v2 59-second lifetime).

| Raw position (px) | Arena position (tiles) | Cylinder offset (tiles) | Heading |
| --- | --- | --- | ---: |
| `(864, 832)` | `(-12, -11)` | `(-12, -0.5)` | 0 |
| `(864, 704)` | `(-12, -13)` | `(-12, -2.5)` | 0 |
| `(864, 576)` | `(-12, -15)` | `(-12, -4.5)` | 0 |
| `(864, 448)` | `(-12, -17)` | `(-12, -6.5)` | 0 |
| `(2400, 896)` | `(12, -10)` | `(12, 0.5)` | 180 |
| `(2400, 768)` | `(12, -12)` | `(12, -1.5)` | 180 |
| `(2400, 640)` | `(12, -14)` | `(12, -3.5)` | 180 |
| `(2400, 512)` | `(12, -16)` | `(12, -5.5)` | 180 |
| `(864, 2560)` | `(-12, 16)` | `(-12, 26.5)` | 0 |
| `(864, 2432)` | `(-12, 14)` | `(-12, 24.5)` | 0 |
| `(864, 2304)` | `(-12, 12)` | `(-12, 22.5)` | 0 |
| `(864, 2176)` | `(-12, 10)` | `(-12, 20.5)` | 0 |
| `(2400, 2624)` | `(12, 17)` | `(12, 27.5)` | 180 |
| `(2400, 2496)` | `(12, 15)` | `(12, 25.5)` | 180 |
| `(2400, 2368)` | `(12, 13)` | `(12, 23.5)` | 180 |
| `(2400, 2240)` | `(12, 11)` | `(12, 21.5)` | 180 |

Every offset above is the arena position minus the cylinder at `(0, -10.5)`.

### Tank columns

The source cylinder does not create column objects; it creates a row of tanks at the columns where its current 25-bit template has a `1`. To express the arbitrary column masks with the existing generic fixed-bearing attack system, the cylinder spawns 25 hidden `leucoryx-tank-column` posts at owner offsets `(i, 0)` for `i = -12..12` (increasing i), giving arena positions `(i, -10.5)`. Each post has a tiny 3e-13-tile rectangle body, is hidden, unkillable, harmless and non-blocking, and owns one fixed-bearing single-shot attack for each template that selects its column. In the authored data the 25 columns share one archetype with six stationary phases, one per distinct template subset, and the cylinder spawns each column in the phase matching its mask; this is data-equivalent to one attack list per column. Posts have no `despawnAfterSeconds` and keep firing indefinitely.

### Cylinder

One `leucoryx-cylinder` at `(0, -10.5)`, stationary, unkillable, harmless and non-blocking, with an authored 2 x 2-tile beveled-octagon body. It is the encounter primary: it owns the portal spawn wave and spawns the guns and tank columns on entry.

## 4. Movement And Timings

No entity moves (other than projectiles). The cylinder's alarm fires at step 60 and every 60 steps thereafter, at steps 60, 120, 180, ..., without end. The source room stopped after 14 waves because its goal was 15 s; here the same cadence, templates and phase cycling repeat seamlessly for as long as the attempt runs (10 minutes, or any duration), independent of the 60-second normal clear.

Each wave uses the cylinder's current `curPhase` and `curPortalPhase`, both starting at 0 and incrementing modulo 3 after every wave. Thus wave `k` (1-based, t = k s) uses template `(k-1) mod 3` and portal phase `(k-1) mod 3`. In application data:

- One portal spawn wave on the cylinder: `firstSpawnSeconds: 1`, `everySeconds: 1`, `patternSelection: "cycle"`, three 136-portal patterns (portal phases 0, 1, 2), `maxConcurrent: 408`. It has no `maxWaves` and draws no random number.
- Tank-column posts fire fixed-bearing attacks on a 3-second cadence with `initialDelaySeconds` 1, 2 or 3 s matching template 0, 1 or 2, and `cooldownAfterLastShotSeconds: 3`. Each attack is a single shot with `shotIntervalSeconds: 0.1` (immaterial for a one-shot burst).
- Guns fire one shot at step 1 (`initialDelaySeconds: 1/60`) and then every 38 steps (`cooldownAfterLastShotSeconds: 38/60 = 0.6333333333333333`).

## 5. Entity Attack Tables

### Cylinder tank rows

Three source templates, indexed `i + 12` for `i = -12..12`:

```text
template 0: 1 1 1 1 1 1 0 0 1 1 1 0 0 0 1 1 1 0 0 1 1 1 1 1 1
template 1: 1 1 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 1 1
template 2: 0 0 0 1 1 1 1 1 0 0 1 1 1 1 1 0 0 1 1 1 1 1 0 0 0
```

A selected column fires one `leucoryx-tank` at its own position `(i, -10.5)`, fixed bearing 90 (south), speed 5.5 tiles/s, range 27.5 tiles (5 s lifetime), damage 193.75 HP and Paralysed for 0.4 s (24 steps). The source tank's `baseSpeed 1.466666` is multiplied by 4 by `oBullet.setSpeed` at Super Hard to `5.866664 px/step`; `5.866664 * 60 / 64 = 5.5 tiles/s`. Its 300-step lifetime reaches `y = 17` from `y = -10.5` (`27.5` tiles). In the source, `oSpaceTank.doDamage` does not destroy itself on hit: it sets the tank `safe` and re-arms after its 30-step cooldown (`0.5 s`), so a player still overlapping it can be hit again after 0.5 s. The application uses the existing once-per-shard rule instead (one hit per tank; the tank remains in flight but cannot hit again), an authored divergence recorded in section 9.

### Gun shots

Each gun fires one shot along its fixed heading (east on the left, west on the right): `spread`, `shots: 1`, `arcDegrees: 0`, `aim: "front"`, `offsetDegrees: 0`, `emitterRadiusTiles: 0`. The source calls `b.speed = 8.533332` and `b.damage` stays at the default `2` in stage 0: application `leucoryx-gun-bullet`, speed 8 tiles/s, range 40 tiles (5 s lifetime), damage 77.5 HP, no conditions, not armour piercing.

### Portal waves

The source (`oCylinder` `Alarm_0`: `x + 32*i*4`, `y + (96*j + 32*curPortalPhase)*4` px) spawns 65 portals per wave on a 13-column grid 2 tiles apart, in three phases whose rows move 2 tiles south each wave, and its portals only reach `y = 12.5`. Version 7 keeps that sweep (three phases cycling, rows moving south each wave) on a grid sized to the arena instead, by owner requirement: each wave spawns 136 `leucoryx-portal` hazards, top row first and x ascending:

```text
x = -11.76 + 1.47i   for i = 0..16   (17 columns, 1.47 tiles apart, -11.76..11.76)
y = -17.25 + 1.5k    for k = 0..23   (24 rows, 1.5 tiles apart, -17.25..17.25)
phase p takes the rows with k mod 3 = p (8 rows per wave, 4.5 tiles apart)

phase 0 (waves 1, 4, 7, ...):  y = -17.25, -12.75, -8.25, -3.75, 0.75, 5.25,  9.75, 14.25
phase 1 (waves 2, 5, 8, ...):  y = -15.75, -11.25, -6.75, -2.25, 2.25, 6.75, 11.25, 15.75
phase 2 (waves 3, 6, 9, ...):  y = -14.25,  -9.75, -5.25, -0.75, 3.75, 8.25, 12.75, 17.25
```

Each wave's rows sit 1.5 tiles south of the previous wave's, and after phase 2 the next phase 0 row is again 1.5 tiles further south than the row above it, so the rows sweep down the whole arena continuously: "evenly spaced rows of Holy Rays that sweep down the whole arena (going south)".

The owner's three geometric requirements fix the sizes:

- **Circular.** The portal body is a 1.35-tile `beveled-octagon`, drawn by the shared ground-hazard renderer as its equal-area circle, 1.461 tiles across, the same scheme as Celestial's portals. (A rounder `regular-octagon` outline was rejected: adding a shape to `shapes.json` changes every encounter's rules fingerprint.)
- **Not overlapping.** The drawn circles (1.461) and the octagon bodies (1.35) are narrower than the 1.47-tile column pitch and the 1.5-tile row pitch, and every edge portal ends inside the wall (`11.76 + 0.675 < 12.5`, `17.25 + 0.675 < 18`), so nothing is clamped or pushed.
- **No safe area.** Circles on a square grid leave a hole at the centre of every four; it must be smaller than the player body. A scan of every player centre the arena allows, every 0.05 tiles (344,745 positions, the player's 0.556 x 0.778 beveled octagon tested against every portal body with the separating-axis test), found no position untouched by all three phases. With 2-tile circles the same hole (0.414 tiles) is larger than the player's diagonal reach (0.393), which is why the grid is this fine.

The spawn `(-3, -0.4375)` is covered by the phase-2 portal at `(-2.94, -0.75)`. All positions per pattern are listed in `app/src/game/data/enemies/leucoryx-cylinder.json`.

A portal is an unkillable, non-blocking ground hazard: idle/harmless for 85 steps (`85/60 = 1.4166666666666667 s`), damaging for 10 steps (`10/60 = 0.16666666666666666 s`), fading for 37 steps (`37/60 = 0.6166666666666666 s`), then removed at `132/60 = 2.2 s`. During the damaging phase it deals 232.5 HP contact damage (raw 6 x 775/20), not armour piercing, no conditions, with contact cooldown 0.5 s (30 steps; longer than the damaging window, so a portal can hit at most once). It uses `drawAs: "ground-hazard"` and the 1.35-tile beveled-octagon body above. For reference, the source's damaging object `oPortalDamageCylinder` draws the 96 x 96-px (1.5-tile) circular sprite `sPortalDamageCylinder` but collides with a manual 128 x 128-px (2 x 2-tile) rectangle; version 6 used that rectangle, and version 7 replaces it with a circle by owner requirement.

## 6. Cadence And Seeded Draw Order

This encounter has no gameplay random draws. Portal patterns cycle deterministically by wave index; tank templates cycle deterministically by 3-second attack phase; gun fire has no jitter and no target selection. The existing seeded generator is never advanced by Leucoryx. Existing encounters' draw order is unchanged. The source has two presentation-only random image-index draws (`oSpike_Create` inherited by the damaging portal cylinder, overwritten immediately, and `oSpaceGunnerBullet_Create`), which are excluded from the seeded gameplay port like other decorative draws.

## 7. Projectile Values And Hit Rules

All projectiles use linear motion, `expiration: "lifetime-only"` and the existing persistent `hitPolicy: "once-per-shard"` (a shot that hurts the player remains and cannot hurt again). Damage normalizes the source's 20-HP player scale with `damageHp = rawDamage * 775 / 20`.

| Projectile | Raw damage | `damageHp` | Speed | Range | Conditions | Body/appearance |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| `leucoryx-tank` | 5 | 193.75 | 5.5 tiles/s | 27.5 tiles (5 s) | `paralyzed` 0.4 s | authored 1 x 1-tile rectangle/octagon placeholder; source sprite 64 x 64 px |
| `leucoryx-gun-bullet` | 2 | 77.5 | 8 tiles/s | 40 tiles (5 s) | none | authored placeholder; source sprite 64 x 64 px scaled 1.12 |

Neither is armour piercing. Applied HP loss still passes through the current defence rules and rounding.

## 8. Body/Appearance Values

- `leucoryx-cylinder`: 2 x 2-tile beveled-octagon, authored placeholder; source sprite `sCylinder` 128 x 128 px.
- `leucoryx-gun`: 1 x 1-tile beveled-octagon, authored placeholder; source sprite `sCylinderGun` 64 x 64 px. Look uses the existing turret drawing in a new accent colour.
- `leucoryx-portal`: 1.35 x 1.35-tile beveled-octagon ground hazard, drawn as its equal-area circle (1.461 tiles) by the shared ground-hazard renderer (section 5).
- `leucoryx-tank-column`: tiny 3e-13 rectangle, hidden.
- Projectile appearances are authored pixel templates in the existing pixel-appearance system, with source text naming this sheet; no Just Dodge assets or decompiled files are shipped.

## 9. Approved Adaptations And Authored Placeholders

- Source goals/exits/markers are omitted except the mandatory survival timeout, which the owner asked on 2026-12-15 to extend from the source's 15 seconds to `surviveSeconds: 60` on the encounter entry. The owner also asked the same day that the number of waves not depend on time: the cylinder, portals, tank columns and guns loop endlessly with no time-based stop or despawn, so the encounter remains seamless even if a fight lasts 10 minutes. The optional `GoalNoDamage` is reflected by the game's normal hit tracking, not a separate rule. The encounter is not added to Challenge playlists, following Orrery's custom-goal precedent.
- Version 5's two offset stripe row lists across 12 columns (owner decision, later withdrawn) are replaced in version 6 by the source's three phase patterns across 13 columns, because the owner's v5 description was wrong and the lists left a 1.5-tile lane between rows that no portal struck. Version 7 keeps the three-phase sweep but replaces the source grid (13 columns 2 tiles apart, rows to `y = 12.5`, 2 x 2-tile square bodies) with circular portals on a 17 x 24 grid filling the arena, by owner requirement (circular, not overlapping, no safe area); the sweep moves 1.5 tiles per wave instead of 2, and a wave has 136 portals instead of 65.
- The source's `LevelComplicatorDrones(2400)` first acts at 40 s after level start; it was unreachable inside the source's 15-second goal and remains omitted from this adaptation as encounter-external.
- The two hidden `oSmartBoysDestroyerCylinder` edge triggers (top and bottom one-tile bands spanning x -12.5..12.5, y -18..-17 and 17..18) are not implemented in v1: they would cancel the 14 s gun removal and switch every gun to a stage-1 attack (damage 10 -> 387.5 HP, speed 12 px/step -> 11.25 tiles/s, range 56.25 tiles, cooldown 10 steps -> 1/6 s). Guns therefore always use stage 0; they are never removed (section 3).
- Blocker-tile player collision and bullet tile-despawn are replaced by the rectangular arena boundary and range expiry. Every portal fits inside the walls, so the arena boundary never clamps one.
- Projectiles persist after an accepted hit (existing once-per-shard rule). For the gun bullet this matches the source's destroy-on-hit effect (the shot can no longer hurt the player); for the tank, the source does not destroy on hit and can hit again after its 0.5 s cooldown, whereas the application's once-per-shard rule makes every tank hit at most once.
- All entity bodies, colors, backdrop reuse and projectile appearances are authored placeholders; no source assets are copied.
- Same-step dispatch order follows the application's existing deterministic simulation order (spawn waves then attacks; enemies in authored spawn order).

## 10. Independent Check Results

Static extraction checks: room 3200 x 3200 px with 23 instances; blocker-free rectangle x 52..151 cells by y 24..167 cells at 16 px per cell gives 25 x 36 tiles centred at (1632, 1536); player (1440, 1508); cylinder (1632, 864); 16 gun rows at the tabled positions and headings; cylinder alarm period 60 steps, 14 firings, three tank templates and three portal phase offsets; portal lifecycle 85 + 10 + 37 = 132 steps; tank speed 1.466666 * 4 * 60 / 64 = 5.5 tiles/s and lifetime 300 steps; gun speed 8.533332 * 60 / 64 = 8 tiles/s and stage-0 raw damage 2; portal raw damage 6. No gameplay RNG exists in the room's cylinder, guns, tanks or portals (two source image-index draws are presentation-only). The source player spawn is `(1440, 1508)` = `(-3, -0.4375)` and is kept. Version 6 check (2026-12-15, from the decompiled `oCylinder_Alarm_0` and the `data.win` sprite table): portal positions `x + 128i`, `y + 384j + 128*curPortalPhase` px for i = -6..6, j = -1..3; `sPortalDamageCylinder` collision box 128 x 128 px (manual, rectangular). A simulation probe of v5 pinned a player at `(-3, -1.5)`, `(5, -1.5)`, `(0, 4.5)` and against either side wall for 60 s and recorded zero portal hits; v6 struck every probed spot in `y = -17..12` but never below `y = 12.5`. Version 7 check: the 0.05-tile scan in section 5 finds no safe player position and no overlapping pair, and the simulation test pins a player at the old safe spots, the corners, the bottom band and every tile row from `y = -17` to `17` and records a portal hit at each within one sweep.

Independent cross-check results (2026-12-15): every room/position/gun count, template array, timing, portal wave formula and lifecycle, tank speed/damage/paralysis conversion, edge-trigger extent/effect, goal/complicator and normalized damage passed. The checker's one substantive correction (the source tank is not destroy-on-hit and re-arms after 0.5 s, unlike the app's once-per-shard rule) and the presentation-only RNG draws are recorded in sections 5, 6 and 9.

## 11. Implementation Acceptance Values

A completed encounter must demonstrate:

- `leucoryx-rectangle` is 25 x 36 tiles (halfWidthTiles 12.5, halfHeightTiles 18), player spawns at the source (-3, -0.4375), cylinder at (0, -10.5).
- Opening enemies: 1 cylinder, 16 guns at the exact offsets/headings, 25 hidden tank columns; capacity 449.
- Portal waves fire at step 60 and every 60 steps forever, cycling the three 136-portal phase patterns with no wave cap or time-based stop; the 60-second normal fight clears after the step-3600 update. The phase-2 portal at (-2.94, -0.75) hits the player standing at spawn (-3, -0.4375). No standing spot in the arena escapes a full sweep, and no two portals overlap.
- Portal lifecycle harmless 85 steps, damaging 10 steps at 232.5 HP, fading 37 steps, gone at 132 steps; at most one hit each.
- Tank rows match the three templates each second, fire south at 5.5 tiles/s, deal 193.75 HP and apply Paralysed for 0.4 s, continuing forever.
- Each gun fires at step 1 and every 38 steps, 8 tiles/s, 40-tile range, 77.5 HP, and persists forever.
- Clear at 60 s with the player alive; no random draw advances the seed; 10 simulated minutes with no clear continues seamlessly with 16 guns, 25 columns and the cycling waves; existing encounters' fingerprints, data and behavior are unchanged apart from the shared catalog bounds.
