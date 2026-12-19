# Kitsune Umi Against Her Sources (A1, With The Recordings)

Written 2026-12-19 for the Moonlight Village run ([plan](moonlight-village-plan.md), unit A1). This version merges the second review, which read the sources, with [the recordings](umi-footage.md). It compares them with a log of our running fight, `kitsune-umi-paladin-v6`. It changes no data, code or test. The corrections, step by step, are in [the build specification](umi-build-spec.md).

## Sources, Their Order And The Labels

The owner set the order (MV-14). The owner's own statements stand above it. The first source in the list that states a value decides.

| Order | Tag | Source | What it states |
| ----: | --- | ------ | -------------- |
| - | **Owner** | the owner, who plays the real fight | "The rage phase has fewer rings than the one we implemented"; sprite sizes, hit areas, angles and cadences can be wrong. The cage is three rings, the inner and outer counter-clockwise, the middle one clockwise (2026-12-15) |
| 1 | **X** | the Exalted Sanctum extract, snapshot of 2026-12-18 | every shot of these four phases: Umi's 25, and those of `MV Pattern Helper 1` to `4` and `A` to `C`. `Size`, speed, life, damage, condition, spin; the rule of what a shot hits; her pictures; the floor. It has **no script** of her fight |
| 2 | **W** | RealmEye wiki, "Kitsune Umi" (Exalt 5.2.0.0, marked a work in progress), read 2026-12-19 | shots by phase, conditions, phase names. No cadence or place |
| 3 | **R** | recordings A and B of the real fight, measured in [umi-footage.md](umi-footage.md) | cadence, angles, places, paths, the room, how a phase builds up |
| 4 | **UP** | Umi Practice, read and never run in node | the same, from recorded tracks with frame numbers. Used where R is silent |
| 5 | **US** | Umi Simulator, decoded with `docs/orrery/gmdis.py` | the same, in round numbers. Used where UP is silent too |

| Label | Meaning |
| ----- | ------- |
| **matches** | ours equals what the deciding source gives, in the running fight and not only as one number |
| **wrong** | the owner or the deciding source gives another value |
| **owner's choice** | no source states it, or a recorded rule of the plan sets it |

The label "wrong (split)" of the second review is gone. It marked rows where Umi Simulator agreed with ours and Umi Practice did not. R settles most of them, and the owner's order settles the rest.

Positions are in tiles from the centre of the room, which is also the centre of the fight; east and south are positive. `t/s` is tiles per second. Times count from the start of a phase.

## Where The Second Review And The Recordings Disagreed

| Question | Review | Recordings | Settled |
| -------- | ------ | ---------- | ------- |
| The room | 17 x 21 (UP) | 15 x 19 of floor, then a darker border of one tile | **15 x 19.** Both see the same room. X's courtyard is 17 x 21, and its outer ring and four inner corner tiles turn into Ethereal Fog during the fight: 25 damage, Sick and Silenced. The floor that does not hurt is 15 x 19. Our arena stays a plain rectangle, so the four corner tiles stay safe in ours |
| Wall shots | 3.5 t/s (W, X Helper 3 id 27) | 4.00 t/s in the Procession, 3.50 t/s in the Finale | **Both, as two shots of X.** Helper 3 id 28: 80 damage, 4 t/s, 5 s, `Size` 100, in the Procession. Helper 3 id 27: 80 damage, 3.5 t/s, 6 s, `Size` 110, in the Finale. The damage is the same. The sizes measured in the two phases, 10 and 9 cells a tile, agree |
| Cage speed and path | leaves at 4 t/s and speeds up slightly (X) | 4.0 t/s (3.9 to 4.1); "radius 8, 9 and 9.8" | **X.** One path gives both: it leaves at 4 t/s on a ring of 9, 10 or 11 tiles and dips inwards, so a circle fitted over part of it looks smaller. The change that the recordings propose, our circle at a lower speed, would miss the path |
| Her Procession path | 7.4 t/s, right first (UP) | goes to (-4, -6) first, a lap of 8.5 s | **R**, in both videos. Our speed and lap match; our path is mirrored |
| Bounce ring | 12 shots, fast and slow in turn, turning (UP) | 12 fast and 4 slow, the 4 at 45 degrees | **R.** Ours matches |
| Rain columns | seven, -3 to 3 (UP) | nine, -4 to 4 | **R** |
| Start of Remembrance | all together (ours and UP's) | cage at 0 s, waves at 1.3, stars and scythes at 8.1, spirits at about 11 | **R.** The last number is rough |
| Spiral shots | 1.3 and 1.5 t/s, 13 and 15 tiles out, a swing of 65 degrees (X) | 1.35 and 1.55 t/s | **X.** On X's path the speed rises from 1.3 to 1.97 and from 1.5 to 2.27, so a mean over the first seconds lies above the start |
| Her size | 7.83 cells a tile, 17 rows (UP) | 2.2 x 1.95 tiles, "about 8.6 cells" | **8.32 cells a tile for our 17-row drawing.** X's idle picture has 16 rows, so she is 16 / 7.83 = 2.04 tiles tall. Ours is then 2.28 x 2.04, within 5% of R. UP's 17 rows are not X's, and 8.6 is on the scale of the next row |
| Scale of every drawing | `1057 / Size` cells a tile | fits `1000 / Size` almost exactly | **The plan's 1057 stays** (MV-12): it was scaled to our player. Every shot is therefore drawn 5.7% smaller in tiles than in the recordings. The ratios between shots are the same. The coordinator takes this to the owner |
| Order | fixed, Rage second | Rage always second to last | **R**: Procession, Remembrance, Rage, Finale. A random order stays out (MV-2) |
| Length of a phase | 68, 68, 68 and 82 s (UP) | 38 to 45.7 s beside the lantern | **72 s of the clock each**, which is 37.5 s beside our lantern. The total, 288 s, is close to UP's 286 |
| Warning of the explosions | 1.0 s: the life of X's warning sign | a triangle for 1.2 s or more | **1.2 s.** A sign can be shown again; its life is not the length of the warning |

## What Differs From The Game, By How Much A Player Notices

"Ours" is `kitsune-umi-paladin-v6`. The last column names the step of [the build specification](umi-build-spec.md) that corrects the row, or "stays".

The rows have new numbers. Documents written before this version use the old ones: 26 is now 31, 29 and 30 are 35 and 36, 35 is 42, 36 is 44, 37 is 46, 38 is 47 and 48, 39 is 49, 40 is 50, 41 is 51 and 52, 42 is 53, 44 is 55, 45 and 46 are 58 and 59. The old lists 3.1 and 3.2 (poses, visible flames and lantern) are rows 31, 35 and 36.

### A. Seen In Every Second Of Play

| # | Difference | Ours | Deciding source's value | Label | Step |
| - | ---------- | ---- | ----------------------- | ----- | ---- |
| 1 | Too many cage rings in Rage and Remembrance | 7, at 9, 10, 11, 12.5, 13.5, 14.5 and 15.5 tiles | 3, at 9, 10 and 11 (Owner; W, X, R, UP). R looked for a ring at 12.5 tiles at 937 moments and found a shot in 0.2% of them | **wrong** | 3 |
| 2 | Shots hit from too far away | the drawing hits: a flame spear blocks a strip 1.61 tiles wide and an area of 1.97 square tiles | a shot is a point that hits when it is within 0.5 tiles of the player on both axes, whatever its picture: a strip of 1.0, an area of 1.0 (X, [evidence](hitbox-evidence.md)) | **wrong** | 5 |
| 3 | Shots drawn too large | up to 65% too large | `Size` in X; R measured the same ratios | **wrong** | 4 |
| 4 | The room is too big and off centre | 20 x 22; the fight is at (-0.5, -1) | 15 x 19, the fight in its centre (X, R) | **wrong** | 1 |
| 5 | The cage is far denser | 93 cage shots a second in Rage, 70 in Remembrance | 29.4 a second in both (R) | **wrong** | 3, 7, 8 |
| 6 | The Finale lacks its top and bottom walls | nothing | eight rows of flames (80 damage, 3.5 t/s, X) at 7, 8, 9 and 10 tiles north and south, neighbours in opposite directions, one each every 0.408 s, all phase long (R; W lists the shot) | **wrong** | 9 |
| 7 | The Finale's fence has another shape | 45 degrees; 34 shots every 0.5 s | 38 degrees; six lanes a side that cross the middle at 6.9, 8.0, 9.2, 10.4, 11.5 and 12.7; each lane every 0.6 s, neighbours half a beat apart; 40 shots a second (R) | **wrong** | 9 |
| 8 | A player who follows the lantern never sees the Finale's later stages | beside the lantern the phase ends at 31.5 s; explosions start at 12 s of firing and the rainbow ring never comes | the phase lasts 38 to 41.5 s; explosions from 11.9 s, coloured from about 33 s (R) | **wrong** | 2, 9 |
| 9 | No Climax | the fourth stage does not exist | "The fire rate of all attacks significantly increases" (W). R saw the name, and the explosions kept their 3.6 s beat until 37 s | **wrong**, value open | left out: the Climax needs a fire-rate number that no source gives (owner-decisions 8) |

### B. Cadence, Angles And Movement

| # | Difference | Ours | Deciding source's value | Label | Step |
| - | ---------- | ---- | ----------------------- | ----- | ---- |
| 10 | Rage: each cage point fires too often | every 0.3 s, all rings together | every 0.408 s (R), the middle ring half a beat later (UP) | **wrong** | 8 |
| 11 | Rage: her flame ring | 12 shots, always at the same angle, every 2.5 s | 15 shots, every 2.02 s from the start, another angle each time (R); the first shot at the player (UP) | **wrong** | 8 |
| 12 | Rage: the four-way pairs | 20 degrees apart, every 0.7 s, turned 20 | 15 degrees apart, every 0.61 s, turned 15, from 2.3 s (R) | **wrong** | 8 |
| 13 | Rage: the curse rings | 12 shots from one of eight fixed points, every 4 s; the second ring 0.6 s later | 15 shots from any angle, 9 to 10 tiles out, every 3.45 s; the second ring 0.78 s later and half a gap on (R). Two places at once in 7 of 9 events (UP) | **wrong** | 8 |
| 14 | Procession: the side walls have larger holes | each column every 1 s at 3.5 t/s: 3.5 tiles between flames | every 0.613 s at 4.0 t/s: 2.45 tiles (R, X) | **wrong** | 5, 6 |
| 15 | Procession: an extra wall column at the right edge | 11 columns | 10, at 4.5 to 8.5 tiles to each side (R) | **wrong** | 6 |
| 16 | Procession: the bounce ring | 12 fast and 4 slow shots at fixed angles | the same (R) | **matches** | - |
| 17 | Procession: the rain | both rains every 1 s from the start | fast rain alone for 7.5 s, a row every 0.614 s; then both, a row every 0.86 s; columns -4 to 4 (R) | **wrong** | 6 |
| 18 | Finale: the border stars | 2 a second from two circling flames, up to 30 degrees off the centre | 1 every 1.16 s from a random point 12 tiles out, exactly at the centre (UP; R could not tell) | **wrong** | 9 |
| 19 | Finale: two flames of 100 damage circle the room | they hurt | no such shot in W's list for this phase, in X or in UP | **wrong** | 3 |
| 20 | Finale: the explosions | 8 tiles out, every 3 s, warned 1.5 s | 7 tiles out, every 3.6 s, warned 1.2 s (R) | **wrong** | 9 |
| 21 | Finale: the spiral shots bend wrongly | they die 10.4 and 12.0 tiles from her | 13 and 15 tiles, after a swing of 65 degrees (X) | **wrong** | 5 |
| 22 | The cage shots run slightly ahead | a circle at 4.4 to 4.5 t/s | leave at 4 t/s and speed up, dipping 0.3 tiles inside the circle (X) | **wrong**, small | 5 |
| 23 | Rage: her walk | waits 3 s, drifts at 1.5 t/s for 3 s, circles at 4.5 tiles and 27 deg/s | waits 1.1 s, goes 5 tiles out at about 3.2 t/s, rests 2.1 s, circles at 5 tiles and 28.3 deg/s; first nova at 2.4 s, then every 6.07 s (R) | **wrong** | 8 |
| 24 | The lantern's paths | Procession 1.875 t/s; Finale 4.5 tiles at 24 deg/s after 6 s | Procession 2.48 t/s; Finale 5 tiles at 17.2 deg/s, leaving after 0.5 s (R) | **wrong** | 6, 9 |
| 25 | Her Procession path | right first | left first; the same speed and lap (R) | **wrong** | 6 |
| 26 | Remembrance starts all at once | every attack within 0.5 s | a build-up over 11 s (R) | **wrong** | 7 |
| 27 | Remembrance's beat | 0.4 s | 0.408 s (R) | **wrong**, small | 7 |
| 28 | The lantern's way out in Remembrance | always the same direction | another direction each time (R) | **wrong**, small | left out: the engine draws a random bearing (`drift-rest-orbit-cycle`, which Umi's Finale lantern uses); what is missing is sharing that bearing with the orange flame opposite. Not in "Suspected Gaps", and its source is a recording, not the extract (MV-10) |
| 29 | Walls and rows before the phase | start with the phase | about 1 s before the phase bar (R) | **wrong**, small | left out: starting a wall before its phase needs an engine feature not in "Suspected Gaps", and its source is a recording, about 1 s (MV-10) |

### C. Pictures

| # | Difference | Ours | Deciding source's value | Label | Step |
| - | ---------- | ---- | ----------------------- | ----- | ---- |
| 30 | Her size | 2.53 x 2.27 tiles | idle 2.04 tiles tall (X); 2.2 x 1.95 (R) | **wrong** | 1 |
| 31 | Her poses | one still drawing | a side view while she walks; 2.45 x 2.75 tiles with ribbons in the Finale; a cauldron beside her in Remembrance (R) | **wrong** | left out: a drawing, the owner's open choice (owner-decisions 9) |
| 32 | Her shots leave her middle | the sprite is centred on the shots' origin | they leave her feet (R, UP) | **wrong** | 1 |
| 33 | Spinning shots | wall, mine and stars 60 deg/s counter-clockwise | clockwise: wall 239 deg/s, mine and stars 159 (X `Rotation` 240 and 360, in milliseconds a radian; the turn is the drawing's, so it applies to every shot with that object) | **wrong** | built in D (MV-14) |
| 34 | The scythe does not spin | 0 | 239 deg/s clockwise (X); about 240 (R, which fits both readings of `Rotation`: it proves nothing about the unit) | **wrong** | built in D (MV-14, the scythe `Rotation` 240, on the drawing) |
| 35 | The two flames of Remembrance are invisible | not drawn | a green one 2 tiles out, an orange one 5 tiles out (W, R) | **wrong** | left out: a drawing, the owner's open choice (owner-decisions 9) |
| 36 | The lantern is invisible | a disc on the floor | a lantern, grey when off and yellow when lit (R) | **wrong** | left out: a drawing, the owner's open choice (owner-decisions 9) |
| 37 | The nova's harmless flames | 0.5 x 0.75 tiles | about 0.4 tiles wide (R) | **wrong** | 4 |
| 38 | The stars' colours | each star changes tint every 0.5 s | each star keeps one of four colours (X) | **wrong** | built in D (MV-14, `RandomTexture` of four, `tintChoices`) |
| 39 | The rainbow shots' colours | five tints, 0.5 s each | ten pictures, 0.2 s each (X) | **wrong**, small | built in D (MV-14, the Firework Trail's ten frames, `tintCycle`) |
| 40 | The explosion's warning | a circle | a triangle that points at the centre (R) | **wrong**, small | left out: a drawing, the owner's open choice (owner-decisions 9) |
| 41 | The fence is not announced | nothing | moving triangles on the floor for about 2 s (R) | **wrong**, small | left out: a drawing, the owner's open choice (owner-decisions 9) |
| 42 | The player is too small next to everything | 0.556 x 0.467 tiles | 8 cells of 0.1 tile: 0.8 tall, 0.7 to 0.83 wide with the weapon (R) | **wrong**, whole game | left out: left at the run's default, open for the owner (owner-decisions 2 and 3) |
| 43 | Every shot is 5.7% smaller in tiles than in the recordings once step 4 is done | `1057 / Size` | `1000 / Size` (R) | **owner's choice**: the plan's fixed rule | stays |

### D. Rules Around The Fight

| # | Difference | Ours | Deciding source's value | Label | Step |
| - | ---------- | ---- | ----------------------- | ----- | ---- |
| 44 | Missing phases | 4 phases | 7 a fight: five from a pool, then Rage, then the Finale. Ours lacks Spirited Away, Playful Chase, Light Show, Fireworks Display and Bright Flares (R); W adds the True form | **wrong**, new content | left out: five phases of new content, the owner's open choice (owner-decisions 5) |
| 45 | Place of Rage | second | second to last (R) | **wrong** | 2 |
| 46 | Order of the other phases | fixed | random (W, R) | **wrong** | left out: random order is deferred item D46 (MV-2, owner-decisions 6) |
| 47 | Conditions | Sick only | Pet Stasis, Silenced, Sick and Drought (W) | **wrong** | 1 |
| 48 | In Combat, and Stunned in the Last Word | none | W | **wrong**, no effect on dodging | left out: the conditions In Combat and Stunned do not exist in this game and need an engine feature not in "Suspected Gaps" (MV-10) |
| 49 | Healing between phases | none | 3 s of Healing and Energized after each phase (W) | **wrong** | left out: healing between phases, the owner's open choice (owner-decisions 12) |
| 50 | The edge of the arena | a wall | fog that hurts: 25 damage, Sick and Silenced (X) | **wrong** | left out, and this is an unbuilt feature listed for the owner: the extract is the source (X), the fog is not built, the edge stays a wall (owner-decisions 11) |
| 51 | Reach of the lantern | radius 3 | 2.4 (UP; X, W and R do not say) | **wrong** | 1 |
| 52 | How the lantern speeds up the clock | nothing for 3 s, then twice as fast | gradually over 2.5 s, fading over 1.25 s (UP) | **wrong** | left out: a gradual speed-up needs an engine feature not in "Suspected Gaps", and its source is another fan game, not the extract (MV-10) |
| 53 | Length of a phase | 60 s of the clock, 31.5 s beside the lantern | 38 to 45.7 s beside the lantern (R) | **wrong** | 2 |
| 54 | Wall, rain and fence fly too far | 22.5, 22 and 15 tiles | 20, 20 and 12 (X, W) | **wrong** | 5 |
| 55 | Between two phases | 3 s of pause inside three of the phases | 4 to 5 s of rest between phases, and no pause inside: shots begin with the phase (R) | **wrong** | 2 |
| 56 | What she does in a rest | nothing | she walks to the centre and speaks; old shots fly on (R) | **wrong**, small | left out: a boss that walks and speaks in a rest needs an engine feature not in "Suspected Gaps", and its source is a recording (MV-10) |
| 57 | Stage names of the Finale | none | Gentle, Moderate, Intense, Climax (R) | **wrong**, small | left out: stage names need an engine feature not in "Suspected Gaps", and their source is a recording (MV-10) |
| 58 | The player's start | (0, 3) | (0, 2) in UP; X, W and R are silent | **owner's choice** | stays |
| 59 | The player's health and speed | 775 HP, 7.06 t/s | no source fixes them | **owner's choice** | stays |
| 60 | The rain shots' colours | five tints, 0.5 s each (`umi-rain`, `umi-rain-small`) | ten pictures, 0.2 s each: MV Spirit Projectile animates cells 366 to 375 of `moonlightVillageObjects8x8` (X: `exalt_encounters_b24.xml`); their middle shades x 255/214 are the same ten colours as row 39 | **wrong**, small | built in D (`tintCycle`) |

**Differences left out of the run, with their reasons.** Rows 34, 38, 39 and 60 are built (MV-14: the extract gives their values). Seventeen rows labelled **wrong** are not built, and none is called right: 9 (the Climax has no number, owner-decisions 8); 28, 29, 52, 56 and 57 (each needs an engine feature that is not in "Suspected Gaps" and whose source is a recording or another fan game, not the extract, so MV-10 forbids it); 31, 35, 36, 40 and 41 (drawings, owner-decisions 9); 42 (owner-decisions 2 and 3); 44 (owner-decisions 5); 46 (MV-2, deferred item D46); 48 (conditions that do not exist in this game, MV-10); 49 (owner-decisions 12); and 50, the fog at the edge: an unbuilt feature listed for the owner (owner-decisions 11), whose source is the extract.

## Sizes

Rule for the drawing (MV-12): `1057 / Size` cells a tile for an 8x8 sheet, `2079 / Size` for the 16x16 one. R's fits lie on `1000 / Size`; see row 43.

Rule for the hit (MV-16): a point within 0.5 tiles of the player on both axes, for every shot. "Hits from" is the largest sideways distance at which a shot of ours hits today, measured with our engine. The source's value is 0.5 in every row, and the source's area is 1.0 square tile.

| Shot | X: shooter, id | Picture | Size | Cells a tile: ours, rule | R, cells a tile | Longest side in tiles: ours, rule | Hits from: ours | Hit area: ours | Label |
| ---- | -------------- | ------- | ---: | ------------------------ | --------------- | --------------------------------- | --------------: | -------------: | ----- |
| `umi-foxfire-fast` | Umi 14 | Flame Spear | 100 | 8, 10.57 | 10.0 | 1.00, 0.76 | 0.81 | 1.97 | **wrong** |
| `umi-foxfire-slow` | Umi 15 | Flame Spear | 100 | 8, 10.57 | 10.0 | 1.00, 0.76 | 0.81 | 1.97 | **wrong** |
| `umi-wall` (Procession) | Helper 3, 28 | Flame Twirl | 100 | 8, 10.57 | 10.0 | 1.00, 0.76 | 0.81 | 2.12 | **wrong** |
| `umi-row` (Finale), missing | Helper 3, 27 | Flame Twirl | 110 | none, 9.61 | 9 | none, 0.83 | none | none | **wrong**: absent |
| `umi-rain-slow` | Helper 4, 16 | Spirit Projectile | 110 | 8, 9.61 | about 10 | 0.75, 0.62 | 0.53 | 1.10 | **wrong** |
| `umi-rain-fast` | Helper 4, 17 | Spirit Projectile | 95 | 11.43, 11.13 | about 12 | 0.53, 0.54 | 0.45 | 0.78 | **wrong** |
| `umi-foxfire` | Umi 18 | Flame Spear | 90 | 8, 11.74 | 10 (7 fits) | 1.00, 0.68 | 0.81 | 1.97 | **wrong** |
| `umi-fourway` | Umi 13 | Flame Bolt | 110 | 8, 9.61 | 9.0 | 1.00, 0.83 | 0.63 | 1.72 | **wrong** |
| `umi-curse` | Helper A, 47 | Firework Trail, 16x16 | 170 | 11.43, 12.23 | no fit | 1.14, 1.06 | 0.53 | 1.70 | **wrong** |
| `umi-mine` | Helper 1, 44 | Flame Vortex | 85 | 11.43, 12.44 | 11.5 to 12 | 0.70, 0.64 | 0.63 | 1.23 | **wrong** |
| `umi-cage-9`, `-10`, `-11` | Helper 4, 13 to 15 | Flame Wave | 120 | 8, 8.81 | 8.5 | 1.00, 0.91 | 0.90 | 1.96 | **wrong** |
| `umi-cage-12-5`, `-13-5`, `-14-5`, `-15-5` | none | Flame Wave | - | 8, none | none | 1.00, none | 0.90 | 1.96 | **wrong**: no such shot |
| `umi-star-spiral` | Umi 16 | Firework Vortex | 125 | 8.89, 8.46 | 8.0 | 0.68, 0.71 | 0.62 | 1.18 | **wrong** |
| `umi-wave`, `-short-wait`, `-long-wait` | Helper B, 25, 24, 23 | Flame Wave | 80 | 10, 13.21 | 12.5 | 0.80, 0.61 | 0.77 | 1.49 | **wrong** |
| `umi-scythe` | Helper 3, 40 | Flame Scythe | 110 | 8, 9.61 | 9.0 | 1.00, 0.83 | 0.76 | 1.84 | **wrong** |
| `umi-spirit-13` | Helper C, 8 | Spirit Projectile | 95 | 11.43, 11.13 | none | 0.53, 0.54 | 0.45 | 0.78 | **wrong** |
| `umi-spirit-12`, `umi-spirit-11` | Helper C, 9, 10 | Spirit Projectile | 110 | 8, 9.61 | none | 0.75, 0.62 | 0.53 | 1.10 | **wrong** |
| `umi-spiral-five`, `umi-spiral-six` | Helper B, 21, 22 | Flame Wave | 80 | 10, 13.21 | 11.5 to 12.5 | 0.80, 0.61 | 0.77 | 1.49 | **wrong** |
| `umi-fence` | Helper 4, 10 | Flame Wave | 90 | 10, 11.74 | 11.5 to 12.5 | 0.80, 0.68 | 0.77 | 1.49 | **wrong** |
| `umi-explosion-slow` | Helper 3, 30 | Flame Spear | 80 | 8, 13.21 | none | 1.00, 0.61 | 0.81 | 1.97 | **wrong** |
| `umi-explosion-fast` | Helper 3, 29 | Flame Spear | 90 | 8, 11.74 | none | 1.00, 0.68 | 0.81 | 1.97 | **wrong** |
| `umi-explosion-rainbow` | Helper 1, 45 | Firework Trail, 16x16 | 180 | 11.43, 11.55 | none | 1.14, 1.13 | 0.53 | 1.70 | **wrong**: the hit; the drawing is within 1% |
| `umi-star-fast`, `-middle`, `-slow` | Helper A, 48 to 50 | Firework Vortex | 110 | 8.89, 9.61 | 9 | 0.68, 0.62 | 0.62 | 1.18 | **wrong** |
| `umi-flame-12`, `umi-flame-10` | none | Flame Wave | - | 8, none | none | 1.00, none | 0.90 | 1.96 | **wrong**: no such shot |
| `umi-marker-*` | not in X | a small flame | - | 8, none | about 10 | 0.75, 0.60 | harmless | - | **wrong** |

| Body | Ours | Source | Label |
| ---- | ---- | ------ | ----- |
| Umi at rest | 7.5 cells a tile, 2.53 x 2.27 tiles | `Size` 130 gives 7.83 cells a tile. X's idle picture is 15 x 16 cells: 1.92 x 2.04 tiles. Our drawing has 17 rows for the same height, so it takes **8.32** cells a tile: 2.28 x 2.04 | **wrong** |
| Umi in the Finale | the same still | 2.45 x 2.75 (R) | **wrong**, left out (row 31) |
| Where she is struck | 2.375 x 2, unused: she cannot be struck and hurts nobody by touch | `CustomHitbox` scale 2.0 (X): 1.0 tile each way around her position | **wrong**, recorded only: no phase of ours lets the player strike her |
| Lantern zone | radius 3 | 2.4 (UP). X's dancers use 3.5, with full effect inside 1.75 | **wrong** |

## Every Shot

Damage, condition, speed, acceleration and range. Every shot ignores defence and hits once, as in W. Sizes and hits are above.

| Shot | Ours | Deciding source | Label |
| ---- | ---- | --------------- | ----- |
| `umi-foxfire-fast` | 60, Exposed 4 s, 0 to 4 at 3 after 0.2 s, 20.5 | the same (X) | **matches** |
| `umi-foxfire-slow` | 50, Exposed 4 s, 0 to 3.5 at 1.8 after 0.4 s, 19.7 | the same (X) | **matches** |
| `umi-wall` | 80, 3.5, range 22.5 | 80, 4, range 20 (X Helper 3 id 28, R) | **wrong**: speed, range |
| `umi-rain-slow` | 60, Curse 2.4 s, 2, range 22 | range 20 (X, W) | **wrong**: range |
| `umi-rain-fast` | 60, Curse 2.4 s, 3.5, range 22 | range 20 (X, W) | **wrong**: range |
| `umi-foxfire` | 60, 2 to 4 at 1 after 0.75 s, 20.5 | the same (X, R) | **matches** |
| `umi-fourway` | 60, 3.5, 19.9 | the same (X, R) | **matches** |
| `umi-curse` | 50, Curse 4 s, 3.5, 17.5 | the same (X). R could follow it for 14 tiles only | **matches** |
| `umi-mine` | 40, Exposed 5 s, 0.5, 2.5 | the same (X, R); its spin is row 33 | **matches** |
| `umi-marker-6` | 0, stands 2 s | the same (R) | **matches** |
| `umi-marker-8`, `-12`, `-16`, `-32`, `-48` | 2.25 tiles between rings | the same within what R measures; UP has 2.3 | **matches** |
| `umi-cage-9` | 70, a circle at 4.502, 3.14 s | 70, leaves at 4, swings -45 in 3.14 s, ends 12.56 away (X) | **wrong**: path |
| `umi-cage-10` | 100, a circle at 4.445, 3.534 s | 100, 4, +45 in 3.534 s, 14.14 away (X) | **wrong**: path |
| `umi-cage-11` | 100, a circle at 4.4, 3.927 s | 100, 4, -45 in 3.927 s, 15.71 away (X) | **wrong**: path |
| `umi-cage-12-5`, `-13-5`, `-14-5`, `-15-5` | 100, 3 s | none | **wrong**: remove |
| `umi-star-spiral` | 40, Exposed 4 s, 2.7, 12 | the same (X, R) | **matches** |
| `umi-wave`, `-short-wait`, `-long-wait` | 60, Curse 2.4 s, 1.2, 10; waits of 0, 1.25 and 2.5 s | the same (X) | **matches** |
| `umi-scythe` | 80, 3, slowing by 1, 3.6 | the same (X); its spin is row 34 | **matches** |
| `umi-spirit-13`, `umi-spirit-12`, `umi-spirit-11` | 60, 1, 13, 12 and 11 | the same (X, R) | **matches** |
| `umi-spiral-five` | 50, Curse 2.4 s, 1.3, dies 10.4 away | 1.3, swings 65 in 10 s, dies 13 away (X) | **wrong**: path |
| `umi-spiral-six` | 50, Curse 2.4 s, 1.5, dies 12.0 away | 1.5, swings -65 in 10 s, dies 15 away (X) | **wrong**: path |
| `umi-fence` | 60, Curse 1 s, 4, range 15 | range 12 (X, W) | **wrong**: range |
| `umi-explosion-slow` | 50, 2.5 slowing by 1 after 0.1 s, 3 s | the same (X) | **matches** |
| `umi-explosion-fast` | 50, 3 slowing by 0.7 after 0.2 s, 3 s | the same (X) | **matches** |
| `umi-explosion-rainbow` | 50, Exposed 2 s, 2.2, 12 | the same (X, W) | **matches** |
| `umi-flame-12`, `umi-flame-10` | 100, circling | none; only US has them | **wrong**: remove |
| `umi-star-fast`, `-middle`, `-slow` | 30, Exposed 3 s, 2.3, 2 and 1.7, 24 | the same (X, R) | **matches** |
| `umi-row`, missing | none | 80, 3.5, range 21 (X Helper 3 id 27, W, R) | **wrong**: absent |

**The wiki's "turning" is settled.** It is the total swing of a shot's bearing, seen from where it started, over its life. It is not degrees a second.

## Every Attack

"Ours" is what the log of version 6 shows. An attack's id is unique only inside its phase. X and W give no cadence, so R decides here.

### Procession

| Attack | Ours | Deciding source | Label |
| ------ | ---- | --------------- | ----- |
| `bounce-ring-fast` | 12, angle 0 | the same (R) | **matches** |
| `bounce-ring-slow` | 4, angle 45 | the same (R) | **matches** |
| `wall-a` | 4.5, 6.5 and 8.5 to each side, every 1 s | the same columns, every 0.613 s from 0 (R) | **wrong**: period |
| `wall-b` | 5.5 and 7.5 to each side, every 1 s, 0.4 s later | the same columns and delay, every 0.613 s (R) | **wrong**: period |
| `wall-b-edge` | 9.5 east | none | **wrong**: remove |
| `rain-slow` | every 1 s from 0.6 s | every 0.86 s from 7.5 s (R) | **wrong** |
| `rain-fast` | every 1 s from 1 s | every 0.614 s alone until 7.5 s, then every 0.86 s (R) | **wrong** |

### Remembrance

| Attack | Ours | Deciding source | Label |
| ------ | ---- | --------------- | ----- |
| `star-spiral` | 3 every 0.4 s, -18 a volley, from 0.2 s | 3 every 0.408 s, -18, from 8.1 s (R) | **wrong**: start |
| `green-flame-wave`, `green-flame-long-wait` | from 2 tiles, 28.6 degrees every 0.4 s | 28.95 degrees every 0.408 s, from 1.3 s (R) | **wrong**: start |
| `green-flame-short-wait` | 0.2 s later | half a beat later (UP) | **wrong**: start |
| `cage-9`, `cage-10`, `cage-11` | every 0.4 s, the middle ring half a beat apart | every 0.408 s from the start (R), half a beat apart (UP) | **wrong**, small |
| `cage-12-5`, `cage-13-5`, `cage-14-5`, `cage-15-5` | every 0.4 s | none | **wrong**: remove |
| `orange-flame-scythes` | 10 every 0.6 s, opposite the lantern | the same (R, UP), from 8.1 s (R) | **wrong**: start |
| `spirits-13`, `spirits-12`, `spirits-11` | a row every 0.8 s, -27.7 a row | the same (R), from about 11 s (R) | **wrong**: start |

The lantern, 5 tiles out at 20 deg/s clockwise, **matches** (R).

### Rage

| Attack | Ours | Deciding source | Label |
| ------ | ---- | --------------- | ----- |
| `opening-ring` | 12 at 0 s | the first of the periodic rings (R) | **wrong**: remove |
| `periodic-ring` | 12, fixed, every 2.5 s | 15, another angle each time, every 2.02 s from 0 (R) | **wrong** |
| `mine-ring-6`, `-8`, `-12`, `-16`, `-32`, `-48` | from 3 s, every 6 s | the same counts, from 2.4 s, every 6.07 s (R) | **wrong**: times |
| `four-way-a`, `four-way-b` | 20 apart, -20 a volley, every 0.7 s from 3 s | 15 apart, -15, every 0.61 s from 2.3 s (R) | **wrong** |
| `cage-9`, `cage-10`, `cage-11` | every 0.3 s from 0.6 s | every 0.408 s from 0 (R) | **wrong**: period |
| `cage-12-5`, `cage-13-5`, `cage-14-5`, `cage-15-5` | every 0.3 s | none | **wrong**: remove |
| `curse-rings` | row 13 | row 13 | **wrong** |

### Finale

| Attack | Ours | Deciding source | Label |
| ------ | ---- | --------------- | ----- |
| `spiral-five` | 5 arms every 0.605 s, until 11.6 s | 5 arms for 12 s at the same turn rate (R) | **wrong**, small: ends one volley early |
| `spiral-six` | 6 arms the other way, from 12.6 s | the same (R) | **matches** |
| `stars-12-fast`, `-middle`, `-slow`, `stars-10-fast`, `-middle`, `-slow` | row 18 | row 18 | **wrong** |
| `flame-12`, `flame-10` | circle at 24 deg/s | none | **wrong**: remove |
| `fence-south`, `fence-north` | row 7 | row 7 | **wrong** |
| `fence-south-corners`, `fence-north-corners` | 9 more points | none (R) | **wrong**: remove |
| `explosion-slow-a`, `-b`, `explosion-fast-a`, `-b` | row 20 | row 20 | **wrong** |
| `explosion-rainbow-a`, `explosion-rainbow-b` | from 30 s | from the seventh explosion, 33.5 s on our beat (R saw it at 33.3) | **wrong**: start |
| `rows-east`, `rows-west`, missing | none | row 6 | **wrong**: absent |

## What Our Own Notes Got Wrong

1. The first review: the extract holds 25 Umi shots and "no Size to apply" for the others. The helpers hold the rest.
2. The second review: 7.83 cells a tile for our drawing of her, and a room of 17 x 21. Both came from Umi Practice; the extract says otherwise.
3. `docs/mechanics.md`: the cage's ranges "fit radius 8, 9 and 10 even better". They fit 8.9, 10 and 11.1.
4. `docs/mechanics.md`: the heading turn of 13 deg/s gives "65 deg seen from the start". The angle, yes; the shot stops 3 tiles short.
5. `docs/orrery/`: "the engine has no Pet Stasis". It does.

## Not Checked

- The hit rule is settled (the owner, 2026-12-19; Exalt's own run-time formula was not read, while its data fits the same square): see [hitbox-evidence.md](hitbox-evidence.md).
- The lantern's reach and the way it speeds up the clock rest on Umi Practice alone. No recording shows them.
- The stars of the Finale, the half beat between the cage rings and the aim of her flame ring rest on Umi Practice. R is silent or does not contradict them.
- R saw the start of the spirits in Remembrance only roughly (about 11 s).
- Whether a player can stand on the border tile was not seen; X says that it hurts.
- The five missing phases were not measured.
