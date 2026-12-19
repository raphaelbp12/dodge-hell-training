# Moonlight Village: Source Record

What the Exalted Sanctum extract says about the three dancers, and how each ported phase follows it. The method is in [the porting guide](porting-guide.md). [The mechanics study](../moonlight-village/mechanics-study.md) was written from the wiki alone, before the extract was read; where it says "unknown", this file or the extract has the answer.

## Sources

| Source | Used for |
| ------ | -------- |
| `extract/source-text/.../behaviors/MoonlightVillage.cs.txt` (1,651 lines) | the fight's controller `MvDance`, the shared helpers, Nature's Cycle, Vestiges of Bygone Seasons, Thunder Dome, Rhythm of an Empty Heart |
| `extract/source-text/.../behaviors/MoonlightVillage.Festival.cs.txt` (1,952 lines) | the data-driven phase engine (`MvPaths`, `MvFire`, `MvPlan`) and every other phase |
| `extract/source-text/.../worlds/MoonlightVillage.cs.txt` | arena centre, rectangle and rest places |
| `extract/data/.../moonlightvillage.floor.txt.txt` | the floor during the fight (third column) |
| `extract/dungeons/moonlight-village.md` | a prose specification of every phase |
| `assets-tool/clone/server/db/data/exalt_moonlight_village_objects.xml` | all 355 shots |
| `https://www.realmeye.com/wiki/dancer-miko` (read 2026-12-19) | the cross-check |

Snapshot: `raymondbweaver/exalted-sanctum`, 2026-12-18, client build `4cacd81d3`.

## What Pull Request #8 Has And Lacks

It has the 69 shots of the three dancers, the map and the boss positions. It has no attack of this dungeon, because the whole fight is the custom class `MvDance`, and no helper shot. The complete XML has them:

| Shooter | Shots |
| ------- | ----: |
| Miko, Kaguya, Genji | 33, 24, 12 |
| Pattern Helpers 1, 2, 3, 4 | 49, 40, 42, 19 |
| Pattern Helpers A, B, C, D | 51, 26, 12, 12 |
| Kitsune Umi | 25 |

Umi's 25 shots are client values that the wiki-based Kitsune Umi encounter could be checked against. The extract has no choreography for that fight.

## The Dance

- The dancers come in random order: 2 phases for the first, 4 for the second, 4 and a finale for the third. Phases alternate damage and lantern, drawn from each dancer's own pools without repeats.
- A phase is a bar of 30 steps. A **lantern phase** adds to it every 0.2 s: 18,000 always, 20,000 with the player within 3.5 tiles of the lantern, 30,000 within 1.75; a step costs 180,000. Alone that is 60 s, near 54 s, close 36 s.
- A **damage phase** gains 1/45 of the boss's health per second by itself and everything the player deals; a step costs 1/30. Alone that is **46.4 s**: the first of 30 steps is free, and a step costs 1/30 while the bar gains 1/225 of her health every 0.2 s (sheets/miko.md, rule 1). 43.5 s was an early estimate.
- Every 0.5 s a lantern phase renews, for 1 s: Sick and Drought (Miko), Pet Stasis and In Combat (Kaguya), Silenced and In Combat (Genji); a finale gives all of them. The lantern gives Healing, which Sick blocks, and ends Bleeding, both within 3.5 tiles.
- During the damage phases of the second and third dancers, the previous dancer circles the arena and shoots too.
- The lantern moves at 3 tiles/s at most, so at a phase's start it chases its path from the centre.

## The Arena

The fight centre is (122.5, 113.5) on the map. During the fight the floor outside x 115 to 130, y 104 to 122 becomes Ethereal Fog: 25 damage with Sick and Silenced. The free floor is built as **15 x 19 tiles**, 9.5 tiles to the north and to the south of the fight centre, without its four corner tiles (dancers-footage.md, engine-gaps.md).

`moonlight-courtyard` is that rectangle, centred on the fight centre, and its edge is a wall, not fog.

## Phases And What They Need

| Dancer | Phase | Kind | State or main obstacle |
| ------ | ----- | ---- | ---------------------- |
| Miko | Beauty is Solitary | lantern | **ported** |
| Miko | Vestiges of Bygone Seasons | lantern | **ported** |
| Miko | Life's Everlasting Bloom | lantern | **ported** |
| Miko | Nature's Cycle | damage | **ported** |
| Miko | Falling Petals | damage | **ported** |
| Miko | Floral Burst | damage | **ported** |
| Miko | Youthful Spring | damage | **ported** |
| Miko | Finale | lantern | **ported** (MV-17): the script repeats her first lantern phase; the wiki describes a fight of its own, "Petals carried by the Wind", which the extract does not have |
| Kaguya | six phases and a finale | both | lightning strikes that run along lines (a warned `bomb` on ordered origins) |
| Genji | seven phases and a finale | both | walls with random holes; long fixed angle sequences |

The wiki also lists Wonderous Blossom, a damage phase of Miko that the extract does not have. Its two shots are in Miko's table (ids 0 and 2).

## Dancer Miko: Encounter `dancer-miko`

Miko is the primary enemy and stands at the arena centre. She spawns the hidden `miko-lantern`, which carries the survive zone. The player starts at the gather point, 4 tiles south. `surviveSeconds` is the sum of the eight phases' clocks, 4 x 60 s and 4 x 46.4 s: 425.6 s, with the finale of MV-17.

### Beauty Is Solitary

`MvDances.BeautyIsSolitary` and `PetalColumns` in `MoonlightVillage.Festival.cs`. Offsets are from the fight centre; "in" is 180 degrees from the shooter's bearing.

| Fire | Shooter and shot | Shots, gap | Every | From | Angle | Attack |
| ---- | ---------------- | ---------- | ----: | ---: | ----- | ------ |
| 1 | Miko 28 | 5, 72 | 0.6 s | 0 | 306, then -33 each | `petals-clockwise` |
| 2 | Miko 29 | 5, 72 | 0.6 s | 0 | 342, then +39 each | `petals-counter-clockwise` |
| 3 | Helper A 34, 4 on radius 12, -20.3 deg/s | 1 | 2.8 s | 8 | in | `bolts-4-5` |
| 4 | the same four, A 33 | 1 | 2.8 s | 8 | in | `bolts-5` |
| 5 | the same four, A 36 | 1 | 2.8 s | 9.5 | in | `bolts-3` |
| 6 | the same four, A 32 | 1 | 4.2 s | 9.5 | in | `bolts-6` |
| 7 | the same four, A 35 | 1 | 2.8 s | 10.9 | in | `bolts-3-5` |
| 8 to 11 | Helper 2 16 at (4.8, -10), (-4.8, -10), (-4.8, 10), (4.8, 10) | 3, 15 | 0.8 s | 0 | 30, 120, 210, 300, each +-17.5 | `leaves-*-top`, `-bottom` |
| 12 to 15 | Helper 3 5 at (8, -6.8), (-8, -6.8), (-8, 6.8), (8, 6.8) | 3, 15 | 1 s | 1 | 210, 300, 30, 120, each +-17.5 | `leaves-*-side` |

Lantern: radius 4.8, from -37 degrees, 20.1 deg/s clockwise.

The bolts are named by their launch speed. All shot values match the wiki's Beauty is Solitary table: damage, conditions, speeds, accelerations and ranges.

### Differences From The Source

| Ours | Source | Why |
| ---- | ------ | --- |
| A leaf fan takes one of 15 bearings, 2.5 degrees apart | any bearing within 17.5 degrees | a `scatter` would move each leaf of a fan alone; the `one-of` takes as many fans as needed |
| The petals' curve is a chain of `path` legs | a bearing that swings 70 degrees over the petal's life | `path` bends by heading; the fit is within 0.05 tiles |
| The lantern chases that point in five legs of `move-to-point` (at most 0.12 tiles off) and then circles from where it stands | it chases a point that already circles | `orbit` walks straight; the legs follow the chase and both agree from 1.95 s on |
| Shots are points, the drawings are larger | a hit is a shot's centre within 0.5 tiles of the player on each axis | `hitSquareHalfTiles: 0.5`, with no body: the same rule, whatever the player's outline; the drawn petal is 0.75 tiles wide, so its rim does not hit |
| The boss has no health, voice lines, flames or loot | 2,520,000 HP, shielded in this phase | outside the game's scope |
| No Healing and no Energized for 3 s after a lantern phase | the script gives both when a lantern phase ends; the Healing is worth at most 60 HP | the game has no Energized, and the 60 HP are left out (owner-decisions.md, point 12) |
| The lantern itself is not drawn, only its circles | a lantern stands beside her | a hidden zone anchor, like Umi's (`miko-lantern` has the look `none`) |
| The floor outside is a wall, and the four corner tiles are inside the free floor | Ethereal Fog outside the floor hurts (25 damage, Sick, Silenced) | a new kind of arena edge (owner-decisions.md, point 11) |
| Autumn Leaves is always the picture 0xF2 | the extract picks one of six pictures (0xF2 to 0xF7) at random | looks only (E16); not built |
| The eight phases come in the fixed order of the plan's table | the script draws the order of each dancer's phases at random, and the previous dancer circles the arena and shoots in damage phases | MV-2, MV-4 and MV-5 |

### Phases 2 To 5 (Lane C1)

Sheet: [sheets/miko.md](sheets/miko.md), sections 2 to 5. Every fire of these phases is tested against its check values in `dancer-miko-natures-cycle.test.ts`, `dancer-miko-vestiges.test.ts`, `dancer-miko-falling-petals.test.ts` and `dancer-miko-everlasting-bloom.test.ts`. A phase rests 5.4 s (lantern phases) or 5.2 s (damage phases) before the next one, except phase 7, which rests 7.3 s before the finale (MoonlightVillage.cs.txt sets WaitMs 7300 when the last dancer's last phase comes next). Her struck area is the extract's 2.0 x 2.0 tiles centred on her position, (`ignoresWalls`, no `offsetYTiles`); her sprite stands with its feet 0.5 tiles below that position (the client draws her shots 0.5 tiles above their points). The zone is the source's: 1.67 times as fast within 1.75 tiles and 1.11 times within 3.5, at once, with the cure of Bleeding out to 3.5. Her lantern is born with the phase at the source's time and walks the source's path (`staysThroughSubPhases`), and the corner attack never repeats a corner (`neverRepeats`). The variants of MV-5: Nature's Cycle 1, Falling Petals 2.

Differences that these phases keep, besides those of Beauty is Solitary:

| Ours | Source | Why |
| ---- | ------ | --- |
| In the first 0.83 s of Nature's Cycle she is up to 0.82 tiles off the source's path, and one pair of mines leaves 0.76 tiles away | she chases a point that already circles | `orbit` walks straight out; its start angle is the source's place after 0.77 s |
| In Vestiges she walks to her circle at 6.5 tiles/s in the first 1.8 s | 3 tiles/s | after Nature's Cycle she can be 11.6 tiles away; she shoots nothing in this time |
| The 20 edge angles and walker 2's six first times are the same in every attempt, and a wait takes one of nine values | drawn anew in each attempt, any value in the range | engine gap G2; `cooldownChoicesSeconds` closes G5 |
| Both leaves of an edge pair wave the same way; the two dropper leaves wave to opposite sides | every second shot is mirrored | gap G3 |
| The warning triangle of Falling Petals is turned 180 degrees in its drawing (270) and is solid | 30% see-through | a `staged` shot keeps one heading for both stages; gap G7 |
| In Falling Petals she picks points up to 3.6 tiles from the centre, some nearer than 1.8 | 1.8 to 3.6 tiles | `wander` has no inner radius (gap G4) |
| In Life's Everlasting Bloom she walks to the circle's point at 8 tiles/s for 0.6 s | she chases a point that already circles | she shoots nothing then |
| Blooms, edge walkers and droppers fire one step late | at their start times | the helpers' first volley follows their birth by a step |

Dodge check (throwaway, 9 moves ahead on copies of the state every 0.1 s, standing in the centre): Nature's Cycle 1 hit, no HP lost; Vestiges 6 hits, 241 of 775 HP lost; Falling Petals 4 hits, 43 HP; Life's Everlasting Bloom 1 hit, 33 HP. Every phase can be dodged.

### Sprites

The owner asked on 2026-12-19 for the wiki's projectile sprites. Each was read from the Dancer Miko wiki page, where it is drawn 5 times as large and turned 45 degrees; after undoing the turn every cell equals the extract's sprite sheet (0 of 384 cells differ).

| Sprite | Wiki image | Cells with art | Size | Drawing |
| ------ | ---------- | -------------- | ---- | ------- |
| MV Large Cherry Petal | `VN35q0D.png` | 11 x 11 | 140 | points where it flies |
| MV Flower Bolt | `1cvkfdD.png` | 8 x 8 | 100, 90 or 80 | points where it flies |
| MV Leaf Scythe | `7VWsCHB.png` | 8 x 8 | 90 | spins 239 degrees a second (Rotation 240) |

**Size.** The first reading from a screenshot (a petal 14.85, a leaf 11.75 cells a tile) is superseded by MV-19: `pixelsPerTile` is `1000 / Size` for an 8x8 sheet and `2000 / Size` for a 16x16 sheet, from the recreation's client. D measured what the game now draws (step D, 2026-12-19; `app/moonlight-shots.local/compare.mjs` draws each sprite at 60 pixels a tile and measures its coloured box; `comparison-miko.png` and `comparison-umi.png` hold the pictures). The difference row is the data's `pixelsPerTile` against the rule's value, as `compare.mjs` computes it: `(ppt - exp) / exp * 100`, a percentage.

| Measured | Miko (28 shots) | Umi (18 shots) |
| -------- | --------------- | -------------- |
| Our player's body | 0.567 x 0.467 tiles (config 0.556 x 0.467) | the same |
| The boss, in the fight | 1.983 x 2.250 tiles | 2.333 x 2.083 tiles |
| Width of a shot | 0.533 (petal-small-75) to 1.267 (warning-180) | 0.383 (rain-small) to 1.183 (curse-180) |
| Difference from the rule (percentage of `pixelsPerTile`) | 0 on 8 shots, -0.01% on 8, -0.03% on 3, -0.04% on 4; the five shots petal, bolt, bolt-90, bolt-80 and leaf have a Size in the XML (140, 100, 90, 80, 90) and all five match | 0 on all 18 (the markers and rains are 0.4 to 0.67 tall, as their art is) |
| Worst Miko shots | `miko-petal-scythe-85`, `miko-flower-star-120`, `miko-petal-bolt-120` and `miko-petal-spike-120`, each -0.04% | - |

The Miko differences are the rounded `pixelsPerTile` of the data against the exact `1000 / Size`: the largest is 0.04 percent, which is about 0.0004 tiles on a shot. They are not a rule of ours. The character's height is 0.467 tiles, 0.8 in the client; left at the run's default, open for the owner (owner-decisions 2 and 3), so every shot looks larger next to our character than in the original.

**Screenshots.** `app/moonlight-shots.local/miko/` holds two pictures of each of the eight phases, `phase-N.png` at 9 to 12 s and `phase-N-b.png` 8 s later, and `rest.png`. They were taken on a graphics card (NVIDIA RTX 4080, Direct3D 11, through Chrome), all seventeen were looked at, and every shot is whole: the phase names read "Nature's Cycle" and "Life's Everlasting Bloom", the lantern's outer circle shows on the floor, and no shot is out of scale next to the character. Software rendering (SwiftShader, the Playwright default) draws pieces of turned sprites missing; the cause is not proven, and the same drawing path was there before this branch (deferred-work D81). The pictures of Umi (`app/moonlight-shots.local/umi/`, thirteen) were retaken the same way.

Miko herself is our own drawing, on the boss card and in the fight. The client draws a character with its feet on its position and a shot 0.5 tiles above its point; we draw shots on their points, so her feet stand 0.5 tiles below her position, at 1000 / 140 = 7.143 cells a tile (16 rows, 2.24 tiles; `positionShare` 0.777). Her 2.0 x 2.0 struck area is centred on her position and she can pass the walls (`ignoresWalls`).

### Floral Burst

Sheet section 6 (damage, 46.4 s on the clock, `strikeClockMultiplier` 2, 5.2 s of rest after it). She walks to the centre at 8 tiles/s and stays. Eighteen fires, 35 attacks, all tested in `dancer-miko-floral-burst.test.ts` against the sheet's check values.

| Fire | How it is built | Difference from the script |
| ---- | --------------- | -------------------------- |
| P1 to P8 (warnings, fans, walls) | A hidden `miko-burst-spawner` (22.7 s) places `miko-fan-caster` every 6.4 s and `miko-wall-caster` 3.6 s into each cycle, each at its own draw of 0.5 tiles from the centre at bearing 0, 30 or 60. A caster walks to the centre at 0.1 tiles/s, so its heading is its bearing + 180; its four-arm rings use `aim: "front"` and leave from the centre (`volleyOrigins`), so all fires of one half-cycle share one random angle | The first warning of each cycle leaves two steps late (one for the caster's birth, one for its first heading). This stays: the first cycle starts with the phase, so the caster cannot be born earlier, and a caster's first heading needs a step of its own (a `front` ring reads it); a later cycle could start two steps early, but then the cycles would not be the same as the first. Caster times are written from its birth: the fan at 1.9833 s, the second warning at 0.7833 s |
| P6 at 22.8 s | A boss attack, a `one-of` of three turned rings | None. The wall caster of that cycle is never born because the spawner is gone at 22.7 s |
| P9 to P16 | The eight leaf fires, copied from Beauty is Solitary | A fan takes one of 15 bearings 2.5 degrees apart instead of any within 17.5 |
| P17, P18 | Two attacks each, `FROM-LIST` of the 12 places of the two helpers on a turning circle | None |

Gap G6: the warning is a harmless moving shot; `staged` makes it harmless while it flies. The Autumn Leaves picture (gap G7) and the hit area (the point rule of `projectiles.json`) are as in every phase.

### Youthful Spring

Sheet section 7 (damage, 46.4 s, 7.3 s of rest after it, the script's WaitMs 7300 before the finale). She follows the circle of 4.9 tiles at 31.6 degrees/s; fourteen fires, 23 attacks, tested in `dancer-miko-youthful-spring.test.ts`.

| Fire | How it is built | Difference from the script |
| ---- | --------------- | -------------------------- |
| Y1, Y2 | Rings of one arm that turn as fast as she does (no heading is read), `ARM(6, 18)` and a single mine | For the first 0.65 s she is up to 0.60 tiles off the source's place; she shoots first at 3.0 s |
| Y3, Y4 | Five attacks of full circles on a wheel turning back 8.6 degrees/s, from the centre, marks on a period of 4.8 s | The path of the blossoms is within 0.027 tiles |
| Y5, Y6 | Eight attacks, a warning and a triple for each corner, with `drawGroup`: one draw per 2.4 s picks the corner, so the warning and its four triples leave the same corner | The triple takes one of 19 angles 5 degrees apart instead of any within 45. A corner never comes twice in a row (`neverRepeats`); the warning flies at an even 2.66 tiles/s (gap G6) |
| Y7 to Y14 | The eight leaf fires | As in Floral Burst |

The marker that circles at radius 5 never shoots and is not built: it has no shot, no hit and no drawing, so nothing a player can see or meet differs, and it would use one of the four minion places (the cap of the fight, reached in Vestiges of Bygone Seasons).

### Finale

The extract's script repeats Beauty is Solitary for 60 s with the title "Finale" and, in that phase, the conditions of all three dancers: Sick, Drought, Pet Stasis and Silenced (`phase-8-finale`). The phase is a copy of phase 1 made by script (`dancer-miko-finale.test.ts` proves that its fifteen attacks equal phase 1's and that its first 20 s fire the same shots step for step), so every difference listed for Beauty Is Solitary above holds here too. Like the script, the copy walks her to the centre at 8 tiles/s and creates the lantern at the centre, so this is no difference of ours.

| Ours | Source | Why |
| ---- | ------ | --- |
| The wiki describes a fight of its own ("Petals carried by the Wind") | The extract repeats her first lantern phase | Owner decision 2026-12-19: the extract is followed |

## Shots Against The Wiki

Read on 2026-12-19 in Chrome from the wiki pages of the three dancers (Exalt 5.2.0.0). Every wiki row was matched by damage, conditions, launch speed and range against the shots in `projectiles.json`, which equal the object XML (checked by `dancer-shots.test.ts`). **The extract's value stays** in every case below. Nothing in the extract's shot data was changed because of the wiki.

**Differences of definition, not of value**

| What | Wiki | Extract and ours |
| ---- | ---- | ---------------- |
| Range of a shot that circles or boomerangs | the distance flown: Miko's Floral Burst 46.8, 57.6, 64.8, 72 and 7.2 to 50.4; Kaguya's `kaguya-ha-4` to `-11` 12.1 to 12.2 | the distance from the launch point at the end: 6.5 to 10 and 1 to 7 (a shot that circles keeps its radius); 11.3 |
| Pet-only Stasis, In Combat | listed as conditions | left out (no effect here) |
| Rounding | 21.8, 33.8, 21.3, 21.2, 20.6, 12, 15.8, 35.9 | 21.75, 33.75, 21.25, 21.19, 20.64, 12.0018, 15.75 |
| Acceleration of Genji's shots | `0.3 tiles/sec2` for Genji's slowing accelerators (XML 3) | 3 tiles/s per second, from the XML |

**Differences of value**

| Shot | Wiki | Extract and ours |
| ---- | ---- | ---------------- |
| `genji-h2-0`, `-14`, `-15` (rain drops, 60, Slowed 1.5) | range 20 | 19.8 (6.6, 9.9 and 4.95 s of life) |
| `genji-h1-2`, `genji-h3-1` (80, speed 3.3) | range 20 | 19.8 |
| `genji-h2-2`, `genji-h4-1` (80, speed 3.8) | range 20 | 20.14 |
| `genji-g-3` (60, speed 2, accelerating after 1 s to 5) | Slowed for 5 s | Slowed 2 s |
| `genji-h4-5` (50, wave of 1 tile) | Exposed 3 s | Slowed 1.5 s |
| Kaguya's strike S (Sonic Projection) | 90 damage, Stunned 1 s, radius 1.1 | 80 damage, radius 0.9, Stunned 1 s (the script, not an object; Stunned has no key in the app) |

**Wiki rows with no shot in the extract's scripts for that dancer**

- Miko: Wonderous Blossom (100 Bleeding 3 Curse 3; 90 Bleeding 3 In Combat 3), the Backup Dancer rows, the Last Word's four rows, and the two variant-3 leaves (70 Curse 5, 60 Bleeding 5) that the extract defines but never fires.
- Kaguya: As the Sky Falls (120 Exposed 5; 75 Silenced 3; 80 Exposed 5; 140 Exposed 4; strike 80 Slowed 1.2, radius 1.1) and Static Circuit (120 Stasis 8 tiles/s twice; 120; 80), and her Backup Dancer rows.
- Genji: 100 Exposed 5 (8 to 1 tiles/s); 100 Exposed 5 Silenced 1 (3, range 15); 40 Exposed 3 (2.3, range 18.4); 50 Silenced 3 (1.5, range 15, twice; 2, range 16); the two red-circle rains (110 Slowed 2 and 80 Weak 2, radius 0.7); and `120, speed 6, range 3`, which is Kaguya's `kaguya-h1-7`.

Everything else matches the wiki in damage, conditions, armour piercing, speed and range, to the wiki's rounding. The wiki's sprite for Long Lightning shows cell 0xEB; the object's first texture is 0xE5, which we draw.
