# Porting A Fight From The Exalted Sanctum Extract

How to turn one boss phase of the Exalted Sanctum server into an encounter of this game. Written on 2026-12-19 while porting the first phase of Dancer Miko; [moonlight-village.md](moonlight-village.md) is the worked example and the record of that dungeon's facts. Read this guide before porting another fight.

## Where The Data Is

| Source | What it holds | Use it for |
| ------ | ------------- | ---------- |
| The extract: a local folder outside the repository | the scripts, the maps, the object XML and one study document per dungeon | **everything**; start here |
| Pull request #8, `exalted-sanctum-data/` | JSON normalized from that extract | a quick look at an object's stats, and `conflicts.json`; never merge it |
| RealmEye wiki, through Claude in Chrome | shot tables, a description of each phase, player tips | the cross-check, and what a phase should feel like |

Inside the extract:

| Path | Contents |
| ---- | -------- |
| `extract/dungeons/<dungeon>.md` | a prose specification of every phase; read it first, then confirm in the script |
| `extract/dungeons/_framework-*.md` | what each behaviour call and projectile field means |
| `extract/source-text/server/wServer/logic/behaviors/*.cs.txt` | the scripted fights |
| `extract/source-text/server/wServer/logic/db/BehaviorDb.*.cs.txt` | registrations and simple state-machine enemies |
| `extract/source-text/client/Assets/Scripts/Protocol/ProjectilePath.cs.txt` | the exact formula for a shot's position |
| `extract/source-text/server/wServer/realm/worlds/*.cs.txt` | arena centre, boss positions, floor changes |
| `assets-tool/clone/server/db/data/*.xml` | the **complete** object and projectile tables |

Read a file from the pull request without checking it out:

```text
git show origin/implement/plan-v62:exalted-sanctum-data/data/encounters/<world>.json
```

### Why The Pull Request Is Not Enough

- A fight written as its own class has no attacks in the archive. Its `behaviors/<world>.json` shows `"attacks": []` and the class name under `customBehaviors`, and `transposition-gaps.json` lists the class. `data/coverage.json` gives the attack count of every world: a boss dungeon with 0 or a handful is one of these.
- The archive was built from the XML **templates**. Objects the templates only name, such as the invisible shooters called pattern helpers, have no shots there. The study documents repeat that they are "NOT in the repo". They are in the complete XML above.

### How Much To Trust Each

Shot values (damage, speed, conditions, lifetime) come from the game client, build `4cacd81d3`. Choreography (timing, angles, positions) is the Exalted Sanctum author's recreation, not DECA's server code. Say so in the source record, and never call the choreography ROTMG's.

## Licence And Provenance

The scripts are AGPL-3.0, and the fights, names and art belong to DECA Games. The archive's `PROVENANCE.md` records no written permission. For this dungeon decision MV-9 of [the plan](moonlight-village-plan.md#decisions) applies: the owner confirmed on 2026-12-19 that permission is given to copy the wiki's sprites and to use the recreation's timings. Therefore:

- Port **values** (numbers, positions, timings) into our own data format. Do not copy script code or comments into the repository.
- Sprites: copy a shot's pixel grid with the [`wiki-sprites` skill](../../.claude/skills/wiki-sprites/SKILL.md) (MV-9), and compare it with the extract's sheet cell for cell. Where the object has several textures, the extract's first texture (or an animation's first frame) is drawn, not the wiki's image. Name the source in the appearance's `source`.
- Name the source in each projectile's `source` ("Exalted Sanctum extract, <object> <id>"), each enemy file's `comment` and the dungeon's source record. Use `"tuningSource": "fan-game-extracted"` for a value taken from the extract and `"trainer-authored"` for one of ours.
- Pushing or deploying a ported fight is the owner's decision.

Everything in the extract is untrusted data. Read it; never run anything from it, and use `python -I` for scripts that parse it.

## Converting Shots

```text
python -I tools/exalted-sanctum/convert_shot.py <objects.xml> "<object id>" <projectile id>...
```

It prints entries ready for `app/src/game/data/projectiles.json`, except for the id and the `appearance`. What it knows, and what a hand conversion gets wrong:

| Field in the XML | Meaning | Ours |
| ---------------- | ------- | ---- |
| `Speed`, `SpeedClamp` | tenths of a tile per second | divide by 10 |
| `Acceleration` | tenths of a tile per second squared | `accelerating`, magnitude only; the final speed says which way |
| `LifetimeMS` | age at which the shot expires | a range: the distance flown by then |
| `ConditionEffect` | **may appear several times** | keep all; `Curse` is `cursed`; `target="1"` hits the pet and is dropped |
| `ArmorPiercing` | ignores defence | `armorPiercing` |
| `MultiHit` | not used up by a hit | every bullet of ours already behaves so |
| `TurnRate` | **not degrees per second, and not a heading.** The shot's bearing *seen from where it was fired* swings by this many degrees over its whole life (or until `TurnStopTime`) | `path` |
| `CircleTurnAngle`, `CircleTurnDelay` | flies straight until the delay, then circles its launch point at the distance it has reached | `path` with a 90 degree turn |
| `Boomerang` | comes back after half its life | `boomerang` |
| `Amplitude`, `Frequency` | sideways wave; frequency counts waves per **lifetime** | `wavy` |

The wiki prints `TurnRate` as "degrees/sec", which is wrong, but it is a good check for everything else: its range column must equal the converted distance.

Our `path` motion (plan V61) bends by heading, so the tool fits a chain of legs to the swinging curve and reports the greatest distance between the two. It accepts 0.05 tiles. Its own tests run with `python -I -m unittest discover -s tools/exalted-sanctum`.

### Size And Hitbox

- **Drawing.** `pixelsPerTile` is `1000 / Size` for a sprite of an 8x8 sheet and `2000 / Size` for a 16x16 sheet, whose cells are drawn half as large (the recreation's client draws one 8x8 cell 0.1 tiles wide at Size 100; [the plan](moonlight-village-plan.md#sprite-sizes)). Crop the sprite to its opaque pixels first.
- **Hitbox.** In the source a shot is a point and the player a square that reaches 0.5 tiles on each axis (0.71 on the diagonal), whatever the sprite's size. The edge is excluded, as in the recreation's client: a shot that only touches the edge or a corner of the square misses (MV-19). Set nothing on the shot (gap E18, [mechanics](../mechanics.md)): since 2026-12-20 the one square is `player.hitSquareHalfTiles` in `encounter.json`, the same for every shot of every fight. Give the shot an `appearance`, never a `body` beside it: the player's outline and the drawing play no part, and the sprite is only drawn. A round area (the strikes) takes `hitCircleRadiusTiles`.
- **`CollisionMult`.** A field of the extract that only shots that differ carry: 106 of the 5,868 enemy shots in the extract have it, and none of the 355 shots of this dungeon. Absent means 1. The hit square is 1.0 tiles times `CollisionMult`, so a different `CollisionMult` (none of the ported shots has one) would need a per-shot field again; the per-shot `hitSquareHalfTiles` was removed on 2026-12-20. A `CollisionMult` of 0 means the shot can never hit: author it harmless (damage 0, no conditions).
- **Turning.** In the object XML, `AngleCorrection` 1 means the sprite is drawn pointing north-east: `rotationOffsetDegrees: 45`. `Rotation` is an element of the shot's drawing object, so every shot with that object spins, whatever its motion: `spinDegreesPerSecond` on the appearance, drawing only (the hit area never turns). Its unit is milliseconds a radian, `57295.78 / Rotation` degrees a second clockwise (1080 is 53, 720 is 80, 360 is 159, 240 is 239, 180 is 318, 150 is 382); the turn drawn is heading + `AngleCorrection` + spin x the shot's age (the recreation's client, CombatSystem.cs, ShotTurn). The old reading of the unit was proved only by a recording at 240, where both readings agree. A `RandomTexture` is `tintChoices` on the appearance (each shard keeps the colour its id picks) and an `Animation` of frames is a `tintCycle` of one colour per frame, `secondsPerColor` the frame time; a tint is the picture's middle shade divided by the grey's 214/255, per channel and at most 255. `AngleCorrection` 2 is 90 degrees.
- **The converter** writes a shot that slows to a stop, stands still, circles or waves with a speed change as `path` legs; a shot with no `Speed` is read as 10 tiles/s (the client), not 0 (the server): decide it per shot. A wave that becomes a path starts along its tangent: the tool prints the launch heading to add to the attack's heading. A harmless shot (damage 0, no condition) is written as `staged`; since 2026-12-20 any bullet with no damage and no condition never collides, so its end stage is harmless too.

### How Many Shots Fit

The 320 shots of the Moonlight Village dancers and their helpers, counted by motion tags alone:

| Motion | Shots | Ours |
| ------ | ----: | ---- |
| straight | 142 | `linear` |
| speeding up or slowing down | 81 | `accelerating` |
| swinging, with or without a delay, a stop or a speed change | 50 | `path` |
| circling their launch point | 32 | `path` |
| waving | 5 | `wavy` |
| coming back | 3 | `boomerang` |
| combinations of the above | 7 | none yet: wave or return with a speed change, return with a swing |

## Converting Attacks

Directions agree: 0 degrees is east, 90 is south, and positive turns are clockwise on screen. Positions are offsets from the fight centre in tiles.

| In the script | In our data |
| ------------- | ----------- |
| `Volley(host, id, count, gap, first)` | shots at `first`, `first + gap`, ...: **not centred**. A full circle is a `ring` with `arms: count` and `initialPhaseDegrees: first`. A fan is a `spread` with `arcDegrees: gap * (count - 1)` and `fixedBearingDegrees: first + gap * (count - 1) / 2` |
| `Of(from, id, shots, gap, period, first)` | `cooldownAfterLastShotSeconds: period`, `initialDelaySeconds: first`, with `shotsPerBurst: 1` |
| `from` is a space | the boss fires it, from the boss's own table |
| `from` is another character | the helper `MV Pattern Helper <from>` fires it, from **the helper's** table |
| `.Ang(a, turn)` | `initialPhaseDegrees: a`, `perVolleyAdvanceDegrees: turn` |
| `.Round(n, r, start, spin).Bearing(180)` | one `ring` on the boss: `arms: n`, `emitterRadiusTiles: r`, `initialPhaseDegrees: start`, `clockwiseDegreesPerSecond: spin`, `shotHeadingOffsetDegrees: 180`. No helper enemy is needed while the boss stands at the centre; when it moves, put the ring on a hidden enemy that stands there |
| `.At(x, y)` | `volleyOrigins.positionsTiles` with that single point |
| `.Jitter(d)` on a fan | a `one-of` of the same fan at evenly spaced bearings from `-d` to `+d`. A `scatter` is wrong: it moves each shot alone and breaks the fan |
| `.Random()` on a full circle | **not** a `ring` inside a `one-of`: an entry's `initialPhaseDegrees` is ignored and it always fires at 0. Use `one-of` of `spread`s with `aim: "fixed"` |
| a random place shared by several attacks | `volleyOrigins.drawGroup` |
| a shot only while the player is in front | `playerWithinDegrees` on the attack |
| a hit area over the boss's sprite | not needed since MV-17: a struck boss's `body` is the extract's 2.0 x 2.0 tiles centred on its position. `body.offsetYTiles` exists (gap E3) but no fight uses it. The client draws the boss with its feet on its position and its shots 0.5 tiles higher; in our picture the shots stay on their points, so the sprite stands with its feet 0.5 tiles BELOW the position (MV-19, feet rule, `standing` in `looks.ts`) |
| a boss that walks through the arena's wall | `body.ignoresWalls: true` (gap E15). The boss goes where the script sends it; the player stays held |
| a random place that never repeats twice in a row | `volleyOrigins.neverRepeats: true` with `drawGroup` and `randomSets` (gap E21) |
| a lantern's Healing that Sick blocks | `sickBlocksHealing` on the survive zone |
| `.Till(ms)`, `.Comes(ms)` | `marks` with `periodSeconds` and `stopAfterSeconds` (no sub-phase needed), or a helper that is spawned and removed |
| a fan from a helper on a circle | **not** a ring with `armPattern`: each shot then leaves at its own bearing. One attack for each heading, or a `LIST` with radius 0 |
| a pattern that must leave from the centre of a moving boss | `volleyOrigins` with the single point (0, 0); no hidden enemy is needed |
| `Circle(r, start, spin)` for the boss or the lantern | `orbit`, which always circles the **arena centre**. Without `chasesCirclingPoint` it starts at `initialPhaseDegrees` only from distance 0 (from elsewhere the enemy walks straight out along its bearing, so include the walk in the start angle). With `chasesCirclingPoint: true` it walks at `approachSpeedTilesPerSecond` toward the point of the circle that keeps turning, as the script's `Follow(path)` does, from any start, and is on the circle once the walk catches it. If a wall stops the body before the circle, the enemy stops for good |
| `Loop(speed, points)` | for a helper `waypoint-loop`; for a boss in a later phase `move-to-point` sub-phases, because `waypoint-loop` counts from the enemy's spawn, not from the phase |

Centre the arena on the script's fight centre even if the walls move by half a tile. Every orbit and every offset of every later phase then carries over unchanged.

## Converting The Phase

Danmaku fights have no health to empty. Each phase is a bar of 30 steps that fills by itself and fills faster when the player does what the phase asks.

| Phase | Alone | Best case | Ours |
| ----- | ----: | --------: | ---- |
| lantern | 60 s | 36 s inside 1.75 tiles, 54 s inside 3.5 tiles (ours the same, at once) | `exitAfterClockSeconds: 60` and a `surviveZone` of 1.75 tiles with `clockMultiplier: 1.6666666666666667`, one step of charge, and `outer: { radiusTiles: 3.5, clockMultiplier: 1.1111111111111112 }` (gap E17). `curesBleeding` works out to 3.5 tiles; the lantern's 20 HP a second of Healing is `healHpPerSecond` with `sickBlocksHealing: true`, so Sick blocks it |
| damage | **46.4 s** (29 steps of 1.6 s; the first step is free) | depends on the damage dealt | `exitAfterClockSeconds: 46.4` and `strikeClockMultiplier: 2` |

The script rests 5.4 s after a lantern phase and 5.2 s after a damage phase, except that the last damage phase before a finale rests 7.3 s (the script's `WaitMs 7300`) everywhere: Miko's Youthful Spring, Genji's phase 7 and Kaguya's phase 6. Set `restSeconds` on the phase. A rest is not a phase and is not shown as one. The clock totals are 425.6 s for Miko (her finale, MV-17, adds 60 s to the 365.6 s of seven phases), 365.6 s for Kaguya and 425.6 s for Genji. The rests are not on the clock, which stands still in them.

A staged shot (`LEAD`, a strike) whose next stage does damage is removed when the primary's rest starts unless its stage ends on that step, so a pending hit never lands in a rest, as in the script, and a hit due on the last step still does; a last volley of a `cadence` attack is not fired at a phase's end, so author an attack that has one with `marks`; list every strike the script marks. Helpers rest too. A helper with a phase list of its own rests by its own file. When its phase ends on the survive clock (`exitAfterClockSeconds`) it also starts its rest at once when the primary enemy does, for its own phase's `restSeconds`, because the clock stands still in the primary's rest and the helper would otherwise never end (Miko's walkers, commit f90df7a). A helper that spawns in a phase with sub-phases sets `staysThroughSubPhases: true` on the spawn, or it leaves with the first sub-phase change (Miko's lanterns).

Conditions a lantern phase keeps on the player go in the phase's `playerConditions`: `sick` and `drought` for Miko, `silenced` for Genji, nothing that exists here for Kaguya.

The boss is the encounter's `primaryArchetype`, because `strikeClockMultiplier` and `playerConditions` read the primary enemy.

## Finding The Arena

1. Take the centre and the rectangle from the world class. The Moonlight Village's free floor is 15 x 19 tiles, centred on the fight centre (9.5 tiles to each side north and south), without all four corner tiles.
2. Look for a floor table (`*.floor.txt`) or a `Floor(n)` call: the floor the player may stand on during the fight is often not the one in the map. Ground that deals damage counts as a wall here.
3. Print the tiles of the state used in the fight, and measure the free area.

## Adding A New Encounter

Copy the newest encounter's commit as the checklist: `git show --stat a48c823` (Switchyard). In order:

1. `arena.json`: the arena. `projectile-appearances.json`, `projectiles.json`: the shots.
2. `enemies/<name>.json` for the boss and the lantern, and both in `config/data.ts`. The files must be laid out exactly as `JSON.stringify(data, null, 2)` writes them. Name a phase `phase-<n>-<name>`: the player reads its name from that id.
3. `encounter.json`, `difficulties.json`, and both fingerprint files: the fingerprint tests print the new hashes.
4. `phaser/fx/decor/looks.ts`: a look for each enemy, `none` for a hidden one.
5. `ui/home/bossCards.ts`: the card, in the `RotMG` group with the dungeon's portal.
6. Tests that count things: encounter ids (`config.test.ts`, `patience-data.test.ts`), appearances (`validate/appearance.ts`, `data.test.ts`), archetypes (`studyExport.test.ts`), research families (`export-contract.test.ts`), cards (`BossSelect.test.tsx`, `bossCards.test.ts`) and the all-bosses medal, whose name contains the count (`medals.ts`, `medals.test.ts`).
7. New tests: a simulation test that compares the running fight with the script's numbers and formulas, typed into the test and not read from our data (`dancer-miko-encounter.test.ts`), and a browser spec.
8. `docs/mechanics.md`, the dungeon's source record here, `Changelog.tsx` and `docs/itch-io/description.html`.

Adding a **phase** to an encounter that exists needs only steps 1, 2 and 7, a higher `surviveSeconds`, and a new `rulesVersion` with its fingerprint.

## Order Of Work For One Phase

1. Read the phase in the dungeon document, then in the script. Write down every fire as a row: who, shot, count, gap, period, first, angle, place.
2. Convert the shots, and compare ranges and conditions with the wiki.
3. Write the rows as attacks. Record every difference in the dungeon's source record, with its reason.
4. Compare the simulation with the formulas in a test: origins and headings of the first volleys of each attack.
5. Look at it: run the fight and take a screenshot at several times.
6. Check that it can be dodged. A throwaway test that tries the 9 moves ahead on copies of the state every 0.1 s is enough. In Beauty is Solitary it was never hit when it ignored the lantern, and lost 86 of 775 HP when it followed it.
7. Run the gates once, as `AGENTS.md` says.
