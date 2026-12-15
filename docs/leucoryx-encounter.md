# O3: Leucoryx Counter Encounter Value Sheet

Status: approved implementation source, version 5. This is the sole value authority for the encounter and follows the extraction procedure in [docs/encounter-extraction-procedure.md](encounter-extraction-procedure.md).

The owner asked on 2026-12-15 to reproduce the installed Just Dodge room `lvlO3LeucCounter` ("O3: Leucoryx counter") as it is, following the earlier Miasma, Celestial and Patience extractions and using JSON encounter data, then asked the same day to make the encounter survive for 60 seconds, to make its waves repeat seamlessly forever, and reported that the row at the player spawn was missing red circles. Version 1 was the 15-second source room; version 2 extended the cycle to 60 seconds; version 3 removes every time-based wave/entity cap; version 4 briefly moved the spawn one tile right; version 5 restores the source spawn `(-3, -0.4375)` and replaces the source's three phase patterns with two offset alternating stripe row lists across 12 evenly spaced columns inside the arena walls (owner request 2026-12-15: shirt-stripe rows, one row filled and the next empty, two offset alternating lists, bombs spread evenly and no longer pushed by the arena edges), bumping the rules version to `leucoryx-paladin-v5`. The installed game has no full Leucoryx boss room; this is the complete counter-practice room it ships. All source values below are Just Dodge values, recorded as Just Dodge provenance in the application data with `tuningSource: "encounter-sheet"` and projectile source `docs/leucoryx-encounter.md v5`. They are not ROTMG fidelity claims.

## 1. Scope And Conventions

Fight-local scope covers the playable arena, the central cylinder, its three alternating tank-row patterns, the portal hazard waves, the sixteen guns, the player spawn, and the resulting 60-second survival clear (extended from the source's 15-second goal by owner request). Presentation, music, start/exit markers, the optional no-damage goal, and the source's post-clear level complicator are outside the implementation.

Raw timings use 60 steps per second: `seconds = steps / 60`. Raw distances use `64 px = 1 tile` (the grid used throughout the source). The application coordinates have x east, y south, and headings in degrees clockwise: 0 east, 90 south, 180 west, 270 north. The source's GameMaker direction 270 (down/screen-south) therefore becomes application heading 90.

All gameplay values authored from this sheet use `tuningSource: "encounter-sheet"`. Projectile `source` is `docs/leucoryx-encounter.md v5`. Authored body sizes and appearances are placeholders, not measured collision or art.

## 2. Arena, Player, And Inventory

| Item | Raw source | Application value |
| --- | --- | --- |
| Playable floor | blocker-free tile rectangle x 832..2432 px, y 384..2688 px (25 x 36 tiles), centre (1632, 1536) | rectangle `leucoryx-rectangle`: centre `(0, 0)`, `halfWidthTiles: 12.5`, `halfHeightTiles: 18`, no hazards |
| Player spawn | `(1440, 1508)` | `(-3, -0.4375)` tiles (source spawn retained) |
| Cylinder | `(1632, 864)` | `(0, -10.5)` tiles, placed by `arena-offset` |
| Guns | 16 `oCylinderGun` instances, table below | spawned from the cylinder with exact offsets and headings |
| Tank columns | not source objects; implementation scaffolding for the cylinder's per-column rows | 25 hidden `leucoryx-tank-column` instances offset from the cylinder |
| Portal hazards | cylinder alarm spawns 65 `oPortalCylinder` per wave | `leucoryx-portal` ground hazards spawned by waves |

The source room is 3200 x 3200 px (50 x 50 tiles). The playable rectangle is the central blocker-free region, not the whole room. The player is the unchanged Paladin (775 HP, 32 defence, 7.06 tiles/s). Nothing in this encounter can be damaged: every entity has no health, zero contact damage (except the timed portal hazard's phase contact), no contact conditions, no player blocking and no weapon-damage reaction.

Encounter id: `leucoryx`. Display name: `O3: Leucoryx counter`. Rules version: `leucoryx-paladin-v5`. The normal fight clears when elapsed time reaches `surviveSeconds: 60` (the source's mandatory `GoalSurvival(15)` extended to 60 seconds by owner request on 2026-12-15); Training keeps that same normal fight, as Orrery does with its own 90-second goal (DC-V59-25 precedent). The waves, tank rows and guns are not bounded by that goal: they repeat on their schedules indefinitely, so if the goal or mode lets the attempt run for 10 minutes it continues seamlessly. Like Orrery it is not in the three Challenge playlists; its difficulty block remains authored because the validator requires one, but nothing reads it. Session values are the standard start countdown 3 s, retry countdown 0 and history limit 100. The source player spawn `(-3, -0.4375)` is kept; portal waves alternate two stripe row lists offset by 3 tiles (list A rows `y = -15, -9, -3, 3, 9, 15`, list B rows `y = -12, -6, 0, 6, 12`) across 12 evenly spaced columns `x = -11, -9, ..., 11`, so each wave fills alternating rows with empty rows between, the two lists interleave every 3 tiles with a 1.5-tile gap between 1.5-tile bodies, no edge column is clamped, and list B's `y = 0` row passes through the spawn area.

Peak `maxConcurrentMinions` is 245: 16 guns + 25 tank columns + at most 204 live portals (three overlapping waves A + B + A = 72 + 60 + 72 portals). At time zero the encounter opens with 41 minions plus the cylinder primary.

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

- One portal spawn wave on the cylinder: `firstSpawnSeconds: 1`, `everySeconds: 1`, `patternSelection: "cycle"`, two portal patterns alternating list A and list B, `maxConcurrent: 204`. It has no `maxWaves` and draws no random number. List A has 6 rows x 12 columns = 72 portals; list B has 5 rows x 12 columns = 60 portals.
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

Each wave spawns `leucoryx-portal` hazards at arena-relative positions in two alternating stripe row lists (owner decision, version 5):

```text
columns: x = -11, -9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 11   (12 evenly spaced, inside the arena)

list A (odd waves):  y = -15, -9, -3, 3, 9, 15               (6 rows, 72 portals)
list B (even waves): y = -12, -6, 0, 6, 12                   (5 rows, 60 portals)
```

Each wave fills alternating 3-tile rows, so one row has bombs and the next row does not. The two lists are offset by 3 tiles and alternate; a wave's portals live 2.2 s while waves fire every 1 s, so overlapping waves interleave rows every 3 tiles, leaving a 1.5-tile clear gap between rows of 1.5-tile bodies. All 12 columns span `x = -11..11`, keeping every body at least 0.75 tiles inside the ±12.5 arena edge, so no edge column is pushed or clamped. List B's `y = 0` row passes through the spawn at `(-3, -0.4375)` with a portal centered at `(-3, 0)`. All positions per pattern are listed in `app/src/game/data/enemies/leucoryx-cylinder.json` top-to-bottom by row, x ascending.

A portal is an unkillable, non-blocking ground hazard: idle/harmless for 85 steps (`85/60 = 1.4166666666666667 s`), damaging for 10 steps (`10/60 = 0.16666666666666666 s`), fading for 37 steps (`37/60 = 0.6166666666666666 s`), then removed at `132/60 = 2.2 s`. During the damaging phase it deals 232.5 HP contact damage (raw 6 x 775/20), not armour piercing, no conditions, with contact cooldown 0.5 s (30 steps; longer than the damaging window, so a portal can hit at most once). It uses `drawAs: "ground-hazard"` and a beveled-octagon body sized 1.5 x 1.5 tiles (authored placeholder from the 96 x 96-px source sprite extent; the drawn circle is the equal-area circle like Celestial's). On every even wave the list B portal at `(-3, 0)` overlaps the player standing at spawn `(-3, -0.4375)`.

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
- `leucoryx-portal`: 1.5 x 1.5-tile beveled-octagon ground hazard, drawn as an equal-area circle by the shared ground-hazard renderer (reusing Celestial's circles).
- `leucoryx-tank-column`: tiny 3e-13 rectangle, hidden.
- Projectile appearances are authored pixel templates in the existing pixel-appearance system, with source text naming this sheet; no Just Dodge assets or decompiled files are shipped.

## 9. Approved Adaptations And Authored Placeholders

- Source goals/exits/markers are omitted except the mandatory survival timeout, which the owner asked on 2026-12-15 to extend from the source's 15 seconds to `surviveSeconds: 60` on the encounter entry. The owner also asked the same day that the number of waves not depend on time: the cylinder, portals, tank columns and guns loop endlessly with no time-based stop or despawn, so the encounter remains seamless even if a fight lasts 10 minutes. The optional `GoalNoDamage` is reflected by the game's normal hit tracking, not a separate rule. The encounter is not added to Challenge playlists, following Orrery's custom-goal precedent.
- Portal waves use two offset alternating stripe row lists across 12 evenly spaced columns instead of the source's three phase patterns across 13 columns (owner decision, version 5): one row has bombs and the next row is empty, the two lists are shifted by 3 tiles and alternate, and no column is pushed inward by the arena edge. The player spawn stays at the source position `(-3, -0.4375)` and the portal body keeps its source-extent 1.5 x 1.5 placeholder; list A has 72 portals and list B 60, giving a live portal cap of 204 and an encounter minion cap of 245.
- The source's `LevelComplicatorDrones(2400)` first acts at 40 s after level start; it was unreachable inside the source's 15-second goal and remains omitted from this adaptation as encounter-external.
- The two hidden `oSmartBoysDestroyerCylinder` edge triggers (top and bottom one-tile bands spanning x -12.5..12.5, y -18..-17 and 17..18) are not implemented in v1: they would cancel the 14 s gun removal and switch every gun to a stage-1 attack (damage 10 -> 387.5 HP, speed 12 px/step -> 11.25 tiles/s, range 56.25 tiles, cooldown 10 steps -> 1/6 s). Guns therefore always use stage 0 and are removed at 14 s.
- Blocker-tile player collision and bullet tile-despawn are replaced by the rectangular arena boundary and range expiry. The portal columns are authored at `x = -11..11` (outer body edges at ±11.75, inside the ±12.5 arena edge) and the stripe rows span `y = -15..15` (outer body edges at ±15.75, inside the ±18 arena edge), so no portal is clamped or pushed by the arena boundary on spawn or afterwards. The source's edge columns at `x = ±12`, which the arena clamped to `±11.75`, are therefore replaced by the evenly spaced 12-column grid.
- Projectiles persist after an accepted hit (existing once-per-shard rule). For the gun bullet this matches the source's destroy-on-hit effect (the shot can no longer hurt the player); for the tank, the source does not destroy on hit and can hit again after its 0.5 s cooldown, whereas the application's once-per-shard rule makes every tank hit at most once.
- All entity bodies, colors, backdrop reuse and projectile appearances are authored placeholders; no source assets are copied.
- Same-step dispatch order follows the application's existing deterministic simulation order (spawn waves then attacks; enemies in authored spawn order).

## 10. Independent Check Results

Static extraction checks: room 3200 x 3200 px with 23 instances; blocker-free rectangle x 52..151 cells by y 24..167 cells at 16 px per cell gives 25 x 36 tiles centred at (1632, 1536); player (1440, 1508); cylinder (1632, 864); 16 gun rows at the tabled positions and headings; cylinder alarm period 60 steps, 14 firings, three tank templates and three portal phase offsets; portal lifecycle 85 + 10 + 37 = 132 steps; tank speed 1.466666 * 4 * 60 / 64 = 5.5 tiles/s and lifetime 300 steps; gun speed 8.533332 * 60 / 64 = 8 tiles/s and stage-0 raw damage 2; portal raw damage 6. No gameplay RNG exists in the room's cylinder, guns, tanks or portals (two source image-index draws are presentation-only). The source player spawn is `(1440, 1508)` = `(-3, -0.4375)` and is kept; by owner request (version 5) portal waves alternate two offset stripe row lists (A: y = -15..15 step 6, 72 portals; B: y = -12..12 step 6, 60 portals) across 12 evenly spaced columns x = -11..11 step 2, interleaving rows every 3 tiles with no edge clamping.

Independent cross-check results (2026-12-15): every room/position/gun count, template array, timing, portal wave formula and lifecycle, tank speed/damage/paralysis conversion, edge-trigger extent/effect, goal/complicator and normalized damage passed. The checker's one substantive correction (the source tank is not destroy-on-hit and re-arms after 0.5 s, unlike the app's once-per-shard rule) and the presentation-only RNG draws are recorded in sections 5, 6 and 9.

## 11. Implementation Acceptance Values

A completed encounter must demonstrate:

- `leucoryx-rectangle` is 25 x 36 tiles (halfWidthTiles 12.5, halfHeightTiles 18), player spawns at the source (-3, -0.4375), cylinder at (0, -10.5).
- Opening enemies: 1 cylinder, 16 guns at the exact offsets/headings, 25 hidden tank columns; capacity 245.
- Portal waves fire at step 60 and every 60 steps forever, alternating list A (72 portals) and list B (60 portals) with no wave cap or time-based stop; the 60-second normal fight clears after the step-3600 update. List B includes the row y = 0 with a portal at (-3, 0) whose damaging phase hits the player standing at spawn (-3, -0.4375) on every even wave.
- Portal lifecycle harmless 85 steps, damaging 10 steps at 232.5 HP, fading 37 steps, gone at 132 steps; at most one hit each.
- Tank rows match the three templates each second, fire south at 5.5 tiles/s, deal 193.75 HP and apply Paralysed for 0.4 s, continuing forever.
- Each gun fires at step 1 and every 38 steps, 8 tiles/s, 40-tile range, 77.5 HP, and persists forever.
- Clear at 60 s with the player alive; no random draw advances the seed; 10 simulated minutes with no clear continues seamlessly with 16 guns, 25 columns and the cycling waves; existing encounters' fingerprints, data and behavior are unchanged apart from the shared catalog bounds.
