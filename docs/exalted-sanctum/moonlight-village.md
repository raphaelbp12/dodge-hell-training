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
| Shots are points, the drawings are larger | a hit is a shot's centre within 0.5 tiles of the player on each axis | the player's one `hitSquareHalfTiles` of 0.5 in `encounter.json`, the same rule for every shot; the drawn petal is 0.75 tiles wide, so its rim does not hit |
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

## Sage Genji: Encounter `sage-genji`

Built from [the sheet](sheets/genji.md), in the plan's order. Training only and marked Unpolished (MV-8). Genji is the primary enemy and the only one drawn. His shots that leave from his own place are his; every other shot of the script leaves a hidden **rig**, `genji-rig-N`, one for each phase, which stands at the arena centre and is spawned when the phase starts. A lantern phase's rig also spawns the lantern, `genji-lantern`, which carries the survive zone and leaves when the rig's phase ends. `surviveSeconds` is the sum of the phases' clocks, without the rests (60 s for a lantern phase, 46.4 s for a damage phase). The player starts 4 tiles south, as in the script.

### Differences From The Sheet's Design And The Source

| Ours | Source or the sheet | Why |
| ---- | ------------------- | --- |
| One rig for each phase, spawned by the boss when the phase starts, quiet after the phase's clock exit and removed a second later | one rig for the whole fight, with eight phases | a drill of a later phase has its rig, and no rest has to be kept in step. A rig stands 0.00075 tiles from the centre (`arena-ring`, the smallest fraction that is allowed) except in phase 1, where the boss is at the centre and the rig is spawned on him |
| `maxConcurrentMinions` 4 | 2 | the previous phase's rig stays up to a second after its phase, and a short phase can end before the one before it is removed |
| The warning flies as a harmless `staged` shot | a shot of 0 damage | our engine counts a 0-damage shot as a hit |
| The player is Silenced in the lantern phases; In Combat is left out | Silenced and In Combat every 0.5 s | In Combat does not exist here |
| Shots are points that hit within 0.5 tiles of the player on both axes | the same | the player's one `hitSquareHalfTiles` of 0.5, set in `encounter.json` |
| The 1.0 s wait before the first phase is left out | the script waits 1.0 s | the fight starts at once; the 3 s countdown is ours |
| A drill loop of phase 1 starts him where he stands, not at the centre | he starts at the centre | his path and his rig are laid out from the centre |
| `genji-bolt-variant-*` draws one still frame, 0x76 (16 x 8 cells) | the extract animates two frames of 0.3 s, 0x76 and 0x154 (15 x 10 cells) | looks only (E16); not built. The frames differ in shape, not only in colour, so `tintCycle` cannot draw them |
| `genji-bubble-*` is always the picture 0xDF | the extract picks one of three pictures (0xDF, 0xE2, 0xE3) at random | looks only (E16); not built. The three differ in shape and size, not only in colour, so `tintChoices` cannot draw them |

### Phase 1: Unyielding Water On Stone

Lantern phase, 60 s, Silenced. Rows of the sheet, each its own attack: row 1 (68 rings, one for each angle of the list, `rain-<j>` on Genji), row 2 (`warning`), rows 3 to 5 (`bolt-18/19/20-<spot>`), rows 6 and 7 (`line-west/east/north/south`). Genji walks north at 1.40625 tiles/s to 4.5 tiles and then clockwise at 19.1 deg/s; the lantern is on radius 4.3 from 1.7 s.

| Difference | Source | Why |
| ---------- | ------ | --- |
| The sides of events 1, 2 and 3 of rows 6 and 7 are north, east, and west, east and south | each is a coin toss | MV-5: a fixed side for each, as the sheet says; the triples of places stay random |
| The lantern is up to 0.74 tiles off in its first 1.5 s | exact | `orbit` walks straight |
| Genji starts at the centre | first runs from (0, -3) | he is spawned at the centre |
| The volley due at 60.0 s still leaves, as the phase ends | the phase ends at 60 s | marks due at a phase's end fire |

### Phase 2: Bursting Fountain

Damage phase, 46.4 s (the strike doubles the clock). Genji wanders along x = 2.8 sin(0.83 T), y = 2.8 sin(1.21 T + 1) as a chain of 59 chords of 0.8 s, within 0.4 tiles of the curve from 3 s on. The rig fires four circles of 6, 5, 3 and 4 bubbles from the centre (random start from 13 angles in -165 to -105), a twirl of four from each corner every 1.81 s in two interleaved series, three twirl crosses that follow his path, and two columns of bolts from the north wall.

| Difference | Source | Why |
| ---------- | ------ | --- |
| A twirl's random turn is always 0 | a random turn | a shot's own turn is not random here |
| The columns' x is one of 15 values, the same for both volleys of a burst | the same | one draw for each burst |
| The wander is a chain of straight chords | a smooth curve | `move-to-point` only; the error stays under 0.4 tiles |
| Genji is up to 3.3 tiles off the script's `Follow` from the same start in the first 2 s (chords of 0.4 s) | exact | a leg of 2 s to the script's point at 2 s; from 2.1 s within 0.2 tiles (`moonlight-paths-drills.soak.test.ts`). Nothing leaves his body then: this phase has no shot of his own, so only his sprite is off the path |

### Phase 3: Torrent Of Memories

Lantern phase, 60 s, Silenced. Genji stands at the centre; his three fans (rows 7 to 9) turn by a fixed 45.8 degrees a volley (MV-5, G3). The rig fires the walls of four from eight places (rows 2 and 3), four turning helpers on radius 12 (rows 4 to 6), random opposite pairs (rows 10 to 12) and twelve stars with their warnings (rows 13 and 14). The lantern is chased from the centre for 4.6 s in six legs and then runs the loop at 2.6 tiles/s in 14 legs.

| Difference | Source | Why |
| ---------- | ------ | --- |
| Genji's fan always starts at angle 0 and turns by 45.8 degrees a volley | a random angle for each fan | three separate draws would break the fan apart (G3) |
| The random pairs start from 1 of 12 angles, 15 degrees apart | any angle | a `one-of` of fixed bearings; up to 7.5 degrees off |
| The lantern is up to 0.32 tiles off until 3.4 s | exact | its legs are straight |
| The rig of phase 1 is removed when a drill enters a later phase, and so is the lantern of phase 1, which belongs to Genji | one rig that persists | a drill of a later phase would otherwise carry the first phase's shots; phases 2 on need no such removal, as only phase 1 is entered by the fight itself |

### Phase 4: Crashing Waves

Damage phase, 46.4 s. Genji walks to the west, north, east, south, west and north in turn at 2.6 tiles/s (six `move-to-point` sub-phases of 4.7, 6.8 x 4 and 60 s) to the script's real points (-7.5, 0), (0, -10.5), (7.5, 0), (0, 10.5). The rig fires the walls (rows 1 to 4), their loose shots (rows 5 to 8) and four helpers on radius 11.5 (row 9, `playerWithinDegrees` 25, bursts of 3).

| Difference | Source | Why |
| ---------- | ------ | --- |
| The sides come in the order west, north, east, south, west, north | the same | MV-5 |
| Row 9 uses the player gate of the engine, 25 degrees, for each of its four helpers | the same | the sheet's G5 is closed |
| The first side is always west, then north, east, south, west, north | the script draws the first side at random (west or east, then north or south) | MV-5 |
| Dodge check: survivable by a player who plans about 2 s ahead and stays within 3 x 4 tiles of the centre; a greedy bot that looks 1 s ahead takes 5 to 13 hits | - | the Opus study of the phase: every shot is ported correctly and 6 of 6 seeds were cleared with 0 hits on replayed routes |

### Phase 5: Downpour On The Barren Fields

Lantern phase, 60 s, Silenced. Genji walks from the centre to (7, 0) in 2.9 s and then round the diamond (7, 0), (0, 7), (-7, 0), (0, -7) at 2.47 tiles/s, in 16 `move-to-point` sub-phases whose running times are rounded to whole steps. He fires a standing shot east every 0.4 s from 3 s. The rig fires four warnings, four random circles of 16 from the diamond's corners, and eleven pairs of walls (rows 1 to 8 and 10). The lantern stays at the centre.

| Difference | Source | Why |
| ---------- | ------ | --- |
| The masks of the walls come in the order 0, 1, 2 | a draw for each wall | MV-5 / G3: two walls of one event would draw different masks |
| The random circles start from 1 of 9 angles, 2.5 degrees apart | any angle | up to 1.25 degrees off |
| A wall's four shots of a place are two attacks: the place and its place + n forward, the place and its place - n back | one shooter in four directions | `ONE` fires from every origin in a set |
| The bot clears the phase with 3 to 5 hits (HP 550 to 577 of 775) | - | the dodge check |
| Genji is up to 2.2 tiles off the script's `Follow` from the same start in the first 2 s | exact | a leg of 2 s to the script's point at 2 s; from 2.1 s within 0.2 tiles. The standing shot starts at 3.0 s, so nothing leaves his body then |

### Phase 6: Converging Tides

Damage phase, 46.4 s, nothing random. Genji is one `orbit` of radius 4 at 20.1 deg/s clockwise with `chasesCirclingPoint`: from wherever he stands he walks at 8 tiles/s toward the point of the circle that has already turned, as the script's `Follow` does. The rig fires the converging waves of four helpers on radius 12 (the wave and its mirror on alternate volleys), the turning helpers of radius 6, ten shots from six places in turn, and the outward helpers of radius 9.8.

| Difference | Source | Why |
| ---------- | ------ | --- |
| The mirrored wave leaves at 180 - 42.5 = 137.5 degrees from the volley's angle | 136.7812 (43.2188 less) | the shot's own note in `projectiles.json` says 42.5 and its path was fitted with that launch heading; the test allows 1 degree |
| A volley whose time is not a whole step leaves one step late | exact | 60 Hz steps |
| The bot clears the phase with 0 hits | - | the dodge check |

### Phase 7: Surging Rapids

Damage phase, 46.4 s, no conditions. Genji's path is authored with the script's real points: 46 chords of the circle of radius 9 at -73 - 16.25 T degrees (a first leg of 2 s at 8 tiles/s to the script's point at 2 s, the others of 1 s), and his own shots (row 6, `rapids-<arc>-<j>`, nine attacks) leave the rig from his one place on that circle, three arcs of three shots turned 120 degrees from each other (the source's `Arcs(3)`). The rig also fires three random circles from the centre on three lists of times (rows 1 to 3), two turning spirals of three arms (rows 4 and 5, 5 degrees a volley, never reset) and the two columns of bolts (row 7, `columns`).

| Difference | Source | Why |
| ---------- | ------ | --- |
| Row 6 (`rapids-<arm>-<j>`) leaves the rig from the circle, not from Genji | G:2 leaves Genji | a ring restarts with every sub-phase, and his 46 chords are 46 sub-phases, so a ring on him would lose its spin; the rig's ring at radius 9 is on his circle within 0.1 tiles |
| The random circles start from 12 angles, 10 degrees apart in rows 1 and 3 and 7.5 apart in row 2 | any angle | a `one-of` of fixed bearings (G2); up to 5 and 3.75 degrees off |
| The volleys due at exactly 46.4 s still leave, from the helpers too | the phase ends at 46.4 s | the script ticks a phase before it ends it (`moonlight-genji-idle.soak.test.ts`) |
| Genji is not on the circle at the start | exact | the first leg is 2 s long, from where he stood, to the script's point at 2 s |

### Phase 8: Tears In The Rain

Finale, lantern phase, 60 s. The player holds all three dancers' conditions in it, as the script's `AllAuras` gives them: Sick, Drought, Pet Stasis and Silenced (`playerConditions`; a test checks that they hold from the start to the end of the phase and that the phase before sets none). Genji walks (0, -3.5), (1.6, -3.5), (-1.6, -3.5) and back, a lap of 6.4 s, as 30 sub-phases, and fires rows 5 to 7 (`circle-8`, `circle-9`, `fan-<gap>`) from his place. The rig fires the two west streams (rows 1 and 2), the wall of 18 shots on 30 beats (row 3, `rain-h1-28-<k>`) and the 52 drops (row 4, `drop-<set>-h2-<shot>`, 14 attacks). The lantern is chased for 1.8 s and then runs its loop at 2 tiles/s; its phase is the last entry of `genji-lantern`, and the rig of phase 8 enters it through `startPhaseIndex`.

| Difference | Source | Why |
| ---------- | ------ | --- |
| The drops fall in the fixed order of sets 0, 1, 2, 3, 4, 0, ... | one of five sets drawn for each drop | MV-5, G3: three shots of one drop must come from one set, and the draws cannot be shared |
| Each stream of row 2 changes its side by volley (two to one side, two to the other) | each of the seven rows changes on its own | G4: mirrored shots and attacks on alternate volleys |
| The mirrored waves are within 0.048 tiles of the script's | exact | G4: mirrored shots |
| The volley due at exactly 60.0 s still leaves | the phase ends at 60 s | marks due at a phase's end fire |
| The random circles start from 12 angles, 3.75 degrees (row 5) and 3.33 degrees (row 6) apart | any angle | a `one-of` of fixed bearings (G2); under 1.9 degrees off |
| Row 8 (HD:2, 60 invisible shots of 0 damage, which only stops pets for 10 s) is left out | fired | no damage, and its only effect stops pets (Pet Stasis does nothing here) |
| Genji is up to 0.5 tiles off during his first 1.6 s, the lantern up to 0.16 tiles during its first second | exact | the first chord and legs are straight |
| The sky does not turn almost black | tint 0x0A0F14 | the arena's drawing, not this phase's |

### Sizes Of Genji's Shots

The Size of a shot's extract entry sets how large it is drawn: cells per tile is `1000 / Size` for the 8x8 sheet and `2000 / Size` for the 16x16 sheet (MV-19). The deviation is MEASURED: each drawing was rendered from the data's pixel grid at its `pixelsPerTile`, at 3000 pixels per tile, and the width of its opaque pixels was measured and compared with the cropped cell count divided by the exact 1000 / Size or 2000 / Size (images and complete tables in `app/moonlight-shots.local/comparison-<boss>.png/.md`, not committed; the render is of the unturned drawing, resolution about 0.03 percent). The running game was not measured.

| Appearance | Drawing object | Size | Sheet | Cells per tile | Measured width against its expected width (cropped cells / (1000 or 2000 divided by Size)) | Shots (extract numbering) |
| --- | --- | --- | --- | --- | --- | --- |
| `genji-water-bolt-100` | MV Water Bolt | 100 | 8x8 | 10 | +0.00% | g-3, g-4, g-5 |
| `genji-water-bolt-110` | MV Water Bolt | 110 | 8x8 | 9.09 | +0.00% | g-2 |
| `genji-wave-120` | MV Wave | 120 | 16x16 | 16.67 | +0.00% | g-6, g-9 |
| `genji-water-twirl-80` | MV Water Twirl | 80 | 8x8 | 12.5 | +0.00% | h1-30 |
| `genji-water-twirl-90` | MV Water Twirl | 90 | 8x8 | 11.11 | +0.00% | h3-14 |
| `genji-water-twirl-95` | MV Water Twirl | 95 | 8x8 | 10.53 | -0.04% | h1-37 |
| `genji-water-twirl-100` | MV Water Twirl | 100 | 8x8 | 10 | +0.00% | h1-2, h2-2, h3-1, h4-1 |
| `genji-water-twirl-105` | MV Water Twirl | 105 | 8x8 | 9.52 | +0.04% | h1-28, h1-28-mirror |
| `genji-water-twirl-110` | MV Water Twirl | 110 | 8x8 | 9.09 | +0.00% | g-7, h1-0, h1-0-mirror, h1-5; and our own shots |
| `genji-water-spinner-100` | MV Water Spinner | 100 | 8x8 | 10 | +0.00% | g-8 |
| `genji-water-spinner-110` | MV Water Spinner | 110 | 8x8 | 9.09 | +0.00% | h3-33 |
| `genji-bubble-70` | MV Bubble | 70 | 8x8 | 14.29 | -0.06% | h3-6, h3-7, h3-8 |
| `genji-bubble-80` | MV Bubble | 80 | 8x8 | 12.5 | +0.00% | g-10, h3-2 |
| `genji-bubble-85` | MV Bubble | 85 | 8x8 | 11.76 | +0.05% | h2-8, h2-9 |
| `genji-bubble-87` | MV Bubble | 87 | 8x8 | 11.49 | +0.05% | h3-15 |
| `genji-bubble-94` | MV Bubble | 94 | 8x8 | 10.64 | +0.00% | h3-16 |
| `genji-bubble-95` | MV Bubble | 95 | 8x8 | 10.53 | -0.04% | h2-6, h2-7 |
| `genji-bolt-variant-140` | MV Water Bolt Variant | 140 | 16x16 | 14.29 | -0.03% | h1-19, h2-18 |
| `genji-bolt-variant-150` | MV Water Bolt Variant | 150 | 16x16 | 13.33 | +0.03% | h4-5, h4-5-mirror, ha-27, hb-8 |
| `genji-bolt-variant-160` | MV Water Bolt Variant | 160 | 16x16 | 12.5 | +0.00% | h1-20, h1-31, h2-19, h2-30, h3-17, h4-6 |
| `genji-bolt-variant-180` | MV Water Bolt Variant | 180 | 16x16 | 11.11 | +0.00% | h1-21, h2-20 |
| `genji-warning-120` | MV Warning Projectile | 120 | 16x16 | 16.67 | -0.04% | h4-9 |
| `genji-warning-150` | MV Warning Projectile | 150 | 16x16 | 13.33 | +0.03% | ha-40, hb-13, hc-3, hd-3 |
| `genji-warning-170` | MV Warning Projectile | 170 | 16x16 | 11.76 | +0.03% | h1-47, h2-35 |
| `genji-rain-drop-75` | MV Rain Drop | 75 | 8x8 | 13.33 | +0.00% | h2-14, h2-28 |
| `genji-rain-drop-90` | MV Rain Drop | 90 | 8x8 | 11.11 | +0.00% | h2-0, h2-29 |
| `genji-rain-drop-105` | MV Rain Drop | 105 | 8x8 | 9.52 | +0.05% | h2-15, h2-27 |
| `genji-water-scythe-105` | MV Water Scythe | 105 | 8x8 | 9.52 | +0.05% | ha-2, hb-0 |
| `genji-water-scythe-110` | MV Water Scythe | 110 | 8x8 | 9.09 | +0.00% | h4-2, ha-1 |
| `genji-small-water-bolt-90` | MV Small Water Bolt | 90 | 8x8 | 11.11 | +0.00% | ha-0 |
| `genji-ice-shard-105` | MV Ice Shard | 105 | 8x8 | 9.52 | +0.04% | ha-3, hb-1, hc-0, hd-0 |

### The Circling Shots

`genji-h1-19/20/21` and `genji-h2-18/19/20` fly straight for 0.333 s at their own speed and then circle the point they left (radius 1.0, 2.0, 3.0, 1.0, 2.0 and 2.33 tiles). `sage-genji-circles.test.ts` follows one shot of each in the fight at four ages (0.2, 1.0, 2.5, 5.0 s). The straight leg matches the formula to 1e-6 tiles. On the circle the engine's path wanders from the ideal one by up to 4 percent of the radius and 3.6 degrees round it (the largest seen is 0.07 tiles at radius 1.0 and 0.19 tiles at radius 3.0), because the engine turns once a step; the test accepts 6 percent and 4 degrees.
The rest after Genji's phase 7 is 7.3 s, not 5.2 s: the script sets `WaitMs` 7300 before the last dancer's last phase (`MoonlightVillage.cs.txt`). The same holds for Kaguya's phase 6.

## Drummer Kaguya: Encounter `drummer-kaguya`

All seven phases are ported. Each phase spawns its own helpers and lantern (`despawnOnExit`, `staysThroughSubPhases`): at the start of a phase only its own exist (the helpers of helpers, walls and drums, leave with them), in a whole fight and in a drill from any phase. In a rest the helpers and everything they spawned stand idle and spawn no wave, so nothing fires there; only the volley due on the step a phase ends still leaves, from the helpers too, as the script ticks a phase before it ends it (`moonlight-kaguya-idle.soak.test.ts`). Nothing that can hurt is left to land in a rest: when the primary's rest starts, a staged shot still in its first stage whose next stage does damage (a strike, a drum shot) is removed unless its stage ends on that very step (the script runs its pending actions before EndPhase clears the rest), as the script's EndPhase clears its pending actions. The lantern's zone is the extract's: 1.75 tiles at x1.6667 (1 s of charge counts as 1/60 s), 3.5 tiles at x1.1111, 20 HP a second within 3.5 tiles unless the player is Sick, Bleeding cured. Her phases give Pet Stasis (In Combat does not exist here); only the finale gives Sick, Drought, Pet Stasis and Silenced. Follows `sheets/kaguya.md`.

### Differences From The Source

- Her nine slides are chains of eight `move-to-point` chords on the circle of radius 7 and not `orbit`: the config guard keeps orbit radius plus body circumradius inside the arena's 7.5, and her 2 x 2 body does not fit at radius 7. The chords leave her up to 0.04 tiles inside the circle.
- A hold and slide window is 350 steps, 5.8333 s, against 5.83 s in the sheet: up to 0.03 s of drift by the ninth.
- The lightning picture of a strike stays 0.4 s after its hit, not 2 s, so it does not read as a hazard. It is a harmless shot.
- Strikes are drawn as a ring of the hit radius while they wait, and as a disc on the hit. The script marks a strike too, with a `CircleTelegraph` effect of 0.8 x 0.4 sent 0.2 s after it spawns the marker (MoonlightVillage.cs.txt:838-842); ours is our own ring and disc, drawn at the hit radius.
- The script fires 1,856 strikes in phase 1; ours lists 1,458, those inside the arena (the others land outside it). A strike still waiting when the phase ends, which the lantern can bring on early, is cleared with the rest, as the script's EndPhase clears its pending actions (`moonlight-kaguya-follow*.soak.test.ts`).
- Her first station in phase 1 is fixed, not drawn at random: it can be up to 180 degrees round the circle from the script's, and the steps after it are exact.
- Her sprite is our own drawing (9 x 16 cells). It is drawn as Dancer Miko is: 1000 / 140 cells of the original per tile, feet 0.5 tiles below her position, because the recreation's client draws every shot 0.5 tiles above its point and we draw shots on their points. Her body is the extract's 2.0 x 2.0 tiles at her position, and she ignores walls.

### Phase 2: Thunder Dome

- Her circles (phases 2, 3, 5 and 6) are one `orbit` each with `chasesCirclingPoint`: she walks at 8 tiles/s toward the point of the circle that has already turned, as the script's `Follow` does, from wherever she stands, and is on the circle within 2 s. Phase 7 is a chain of legs that starts with a 2 s leg at 8 tiles/s to where the script has her; phase 1 starts with a 10.9 s leg at 6 tiles/s to her station, as the script does. Her bolts (2.1) leave from her body, as the script's `Mv.Volley(C.Dancer)` does, so in a whole fight the first volley leaves where she stood when the phase began. `moonlight-paths-drills.soak.test.ts` compares every phase with the script's formula, from the fight's own start and from seven starts, within 0.2 tiles from 2.1 s.
- The opening of a dome is any angle (the width is exact), and K-2 or K-3 follow a fixed order (K-3, K-2, K-2, K-3, K-2, K-3, K-3), as the sheet proposes.
- A mark is shown from 8.45 s, 1.38 s before its pairs, instead of 1.8 s.

### Phase 3: Chorus Of Thundering Drums

- She circles at radius 0.49 with one `orbit` and `initialPhaseDegrees 0`, as in phase 2 (her first 0.5 s differ by under 1 tile).
- The drum helper is born one step before the script's tick, so its rows come up to 0.011 s earlier than the sheet's times.
- Drum angles, the start of 3.1 and the singles of 3.9 are drawn from 6, 6 and 7 values instead of continuously, and the second set's angle is drawn like the others (not the first plus 60). The pair of 3.10 has no random 8 degrees.
- The helper circle of 3.11 starts at bearing 0, not at the first set's angle; its random 6 to 11 degrees are six whole degrees. The second rings of 3.12 are written: 11 beats (2, 4, 7, 9, 12, 14, 17, 19, 22, 26, 29) alternately from the next helper and the one after.
- 3.2 is left out (no damage, no picture). The lantern joins its circle at 1.2 s with two sub-phases, as the sheet proposes; it is up to 0.8 tiles from the script's chase before 1.54 s.
- The dodge check (a greedy search of nine moves, 0.5 s ahead, every 0.1 s; HP floored at 400 so that healing shows) with the extract's zone and 20 HP/s healing: a bot that ignores the lantern is hit 17 times, loses 1,300 HP and is healed 366 (by chance, when it stands near the lantern); a bot that keeps within 3.5 tiles of the lantern when it can is hit 5 to 7 times, loses 255 to 315 HP and is healed 208 to 255, and the zone ends the phase at 47 to 50 s. The values are the script's; the heavy hits come from the 18-shot rings of the helper circle (HB-10, 40 damage), so the phase is meant to be fought from the lantern.
- Her first helper rows are tested for the first set only; the later sets use the same attacks.

### Phase 4: Lightning Rod

- Only the variant "orbit" is built (the sheet's proposal); "own" and "marks" are never seen. In the extract one of the three is drawn for each run.
- Each warning of 4.9 and 4.11 is two straight parts (a harmless shot cannot bend): the first from radius 12, the second 0.35 s later from radius 7.04. The ring turns 28.65 degrees a second, so each part comes up to 0.017 s late and up to 0.1 tiles from the sheet's place.
- The dodge check (a greedy search of nine moves, 0.6 s ahead, every 0.1 s) is hit once (70 HP, a `kaguya-h1-6` shot at 22.4 s) in the 46.4 s; phase 2 is never hit.

### Sonic Projection (phase 5, variant "own")

Tested against the sheet by `drummer-kaguya-phase-5.test.ts`; fires 5.1 to 5.8 are all tested. Dodge check (throwaway, nine moves looked ahead 0.5 s every 0.1 s, one seed): cleared at 46.4 s with 3 hits, 240 of 775 HP; a bot that ignores the hexes died at 20 s, so the hexes and the rings near her are the phase's danger.

- Her three rings of 5.3 are a written order, 11 volleys of each kind (a fixed shuffle), not a draw (gap G4). The start angle is random in steps of 12, 10 and 10 degrees from her own heading.
- Stunned 1 s of the strike does not exist in this game: the strike deals 80 and nothing else.
- Strikes: 760 are on the sheet's lines, all listed. 720 land, the last 4 on the step the phase ends; the last 40 would hit from 46.6 s on and are cleared, as the script does. The script fires 979 in this phase; the missing ones land outside the arena. A strike is a ring of radius 0.9 while it waits (0.8 s from 0.2 s after its time) and a disc on its hit; the disc stays 0.4 s, not 2.2 s (one still frame, G11). The hit is a circle of 0.9 around the player's point, the script's area.
- Her first seconds: she chases the circling point at 8 tiles/s (`chasesCirclingPoint`), so from the centre she is on the circle at (2.31, -0.64) at 0.5 s, and from anywhere else a little later.
- The hex helper steps 0.003 tiles a second toward the centre so that its five attacks read one heading; it stands 0.05 tiles from the centre at 0, 20 or 40 degrees, as on the sheet.
- The two other sets of lines of the sheet ("orbit", "marks") are not built; this is "own".

### Unfaltering Drums (phase 6)

Tested by `drummer-kaguya-phase-6.test.ts`; fires 6.1 to 6.16 are all tested. Dodge check (throwaway bot, one seed): cleared at 46.4 s with 1 hit, 40 of 775 HP.

- Drum warning and shot are one shot, `kaguya-drum-shot`: a still warning at each corner of the drum for 1.72 s, then `kaguya-hb-2`. The corners stand instead of a ring 1.2 tiles around the drum, and the warning ends with the shot instead of 0.7 s before it.
- The three circling drum helpers are not enemies: the rings leave from the places of one hidden helper's `ring` and `LIST`. The fans of 6.8 to 6.13 use a list of the helper's places computed for each volley time (14 and 13 places).
- Her ring 6.14 starts at one of six angles 15 degrees apart from her own heading, which turns. Her first volley (0.37 s) falls inside her 0.5 s walk to the circle, up to 1.5 tiles from the script.
- The drums' places (6 pairs) are drawn once for each burst, both volleys of a burst the same.
- A warning or a strike's flash that ends on the player is not a hit: a shot with no damage and no condition never collides (gap G2).
- A drill enters its first phase by removing that phase's entry helpers and spawning them afresh, so a drill from any phase starts with only that phase's own helpers; `kaguya-b-test-support.ts` removes nothing. Real fights remove a phase's helpers, and what they spawned, when the phase ends; so does a drill that leaves the finale, which has no rest (`phase-exit-descendants.test.ts`).

### Light within the Storm (phase 7, the finale)

Tested by `drummer-kaguya-phase-7.test.ts`; fires 7.1 to 7.15 are tested (7.6 is left out). A test shows Sick, Drought and Silenced hold in the finale and not in Unfaltering Drums nor in the rest before it. Dodge check (throwaway bot, one seed): cleared at 40.6 s (in the zone) with 10 hits, 360 of 775 HP.

- 7.1 and 7.2 are written the full way: one attack for each helper and volley (92), each a `one-of` of five tilts from -20 to 20 in steps of 10 (the script draws any tilt; up to 5 degrees, 1 tile at the centre).
- Starts of 7.8 to 7.13 are three angles 10 degrees apart (up to 5 degrees). 7.12 fires 12 shots instead of 14 (two directions lose their second shot).
- Bolts: 20 places (a grid of 16 within 0.4 of the centre and 4 at 4.7 tiles) instead of any; the order of cross and plus is written (crosses are bolts 3, 6 and 10 of each bag of ten). A bolt helper is spawned at 2.2 + 4 n s, so its first warning is at 3.0 s.
- Her warning (7.7) stands at the script's places, not at where our Kaguya stands (up to 2.3 tiles in the first 2 s, 0.07 tiles of drift after).
- Lantern: up to 0.35 tiles from the script in the first 1.8 s.

- `kaguya-long-lightning-*` is always the picture 0xE5, the extract's first entry. The extract's Long Lightning picks one of two pictures (0xE5 and 0xEB) at random, and they differ in shape, not only in colour, so `tintChoices` cannot draw them. Looks only (E16); not built.

### Sizes Of Kaguya's Shots

The Size of a shot's extract entry sets how large it is drawn: cells per tile is `1000 / Size` for the 8x8 sheet and `2000 / Size` for the 16x16 sheet (MV-19). The deviation is MEASURED: each drawing was rendered from the data's pixel grid at its `pixelsPerTile`, at 3000 pixels per tile, and the width of its opaque pixels was measured and compared with the cropped cell count divided by the exact 1000 / Size or 2000 / Size (images and complete tables in `app/moonlight-shots.local/comparison-<boss>.png/.md`, not committed; the render is of the unturned drawing, resolution about 0.03 percent). The running game was not measured.

| Appearance | Drawing object | Size | Sheet | Cells per tile | Measured width against its expected width (cropped cells / (1000 or 2000 divided by Size)) | Shots (extract numbering) |
| --- | --- | --- | --- | --- | --- | --- |
| `kaguya-white-sonic-boom-120` | MV White Sonic Boom | 120 | 16x16 | 16.67 | +0.00% | hb-2 |
| `kaguya-white-sonic-boom-140` | MV White Sonic Boom | 140 | 16x16 | 14.29 | -0.04% | ha-39 |
| `kaguya-white-sonic-boom-150` | MV White Sonic Boom | 150 | 16x16 | 13.33 | +0.04% | k-30 |
| `kaguya-white-sonic-boom-180` | MV White Sonic Boom | 180 | 16x16 | 11.11 | +0.00% | k-0 |
| `kaguya-static-ball-85` | MV Static Ball | 85 | 8x8 | 11.76 | +0.05% | h4-8 |
| `kaguya-static-ball-90` | MV Static Ball | 90 | 8x8 | 11.11 | +0.00% | ha-29, ha-30 |
| `kaguya-static-ball-100` | MV Static Ball | 100 | 8x8 | 10 | +0.00% | h2-12, k-2, k-3 |
| `kaguya-static-ball-110` | MV Static Ball | 110 | 8x8 | 9.09 | +0.00% | h2-13, h3-3, h3-4, h4-0 |
| `kaguya-static-ball-120` | MV Static Ball | 120 | 8x8 | 8.33 | +0.03% | k-8 |
| `kaguya-lightning-spike-80` | MV Lightning Spike | 80 | 8x8 | 12.5 | +0.00% | h1-12 |
| `kaguya-lightning-spike-90` | MV Lightning Spike | 90 | 8x8 | 11.11 | +0.00% | h1-11 |
| `kaguya-lightning-spike-100` | MV Lightning Spike | 100 | 8x8 | 10 | +0.00% | h1-10 |
| `kaguya-lightning-spike-120` | MV Lightning Spike | 120 | 8x8 | 8.33 | +0.04% | k-4 |
| `kaguya-gold-sonic-boom-110` | MV Gold Sonic Boom | 110 | 16x16 | 18.18 | +0.00% | ha-12; and our own shots |
| `kaguya-gold-sonic-boom-115` | MV Gold Sonic Boom | 115 | 16x16 | 17.39 | +0.03% | hb-10 |
| `kaguya-gold-sonic-boom-120` | MV Gold Sonic Boom | 120 | 16x16 | 16.67 | +0.00% | k-5, k-6, k-7 |
| `kaguya-gold-sonic-boom-140` | MV Gold Sonic Boom | 140 | 16x16 | 14.29 | -0.04% | h1-7 |
| `kaguya-electric-spike-90` | MV Electric Spike | 90 | 8x8 | 11.11 | +0.00% | k-20, k-21 |
| `kaguya-electric-spike-120` | MV Electric Spike | 120 | 8x8 | 8.33 | +0.05% | h1-6 |
| `kaguya-warning-150` | MV Warning Projectile | 150 | 16x16 | 13.33 | +0.03% | ha-17, ha-20; and our own shots |
| `kaguya-warning-160` | MV Warning Projectile | 160 | 16x16 | 12.5 | +0.00% | h1-38 |
| `kaguya-warning-180` | MV Warning Projectile | 180 | 16x16 | 11.11 | +0.00% | ha-31 |
| `kaguya-warning-200` | MV Warning Projectile | 200 | 16x16 | 10 | +0.00% | k-29 |
| `kaguya-long-lightning-90` | MV Long Lightning | 90 | 8x8 | 11.11 | +0.00% | h2-31 |
| `kaguya-long-lightning-100` | MV Long Lightning | 100 | 8x8 | 10 | +0.00% | h3-19, ha-10, ha-11, ha-4, ha-5, ha-6, ha-7, ha-8, ha-9 |
| `kaguya-long-lightning-110` | MV Long Lightning | 110 | 8x8 | 9.09 | +0.00% | h1-13 |
| `kaguya-warning-variant-120` | MV Warning Projectile Variant | 120 | 16x16 | 16.67 | -0.03% | h3-20 |
| `kaguya-short-lightning-100` | MV Short Lightning | 100 | 8x8 | 10 | +0.00% | ha-13, ha-37 |
| `kaguya-small-static-ball-100` | MV Small Static Ball | 100 | 8x8 | 10 | +0.00% | ha-28 |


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
