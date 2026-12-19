# Kitsune Umi Against Her Sources (A1, Second Review)

Written 2026-12-19 for the Moonlight Village run ([plan](moonlight-village-plan.md), unit A1). It replaces a first review that the owner rejected because it compared our values with our own notes. This one read the sources themselves and compared them with a log of our running fight (`kitsune-umi-paladin-v6`). It changes no data, code or test.

## Sources, Labels And The Tie Rule

| Tag | Source, heaviest first | How it was read |
| --- | ---------------------- | --------------- |
| **Owner** | the owner, who plays the real fight | "The rage phase has fewer rings than the one we implemented"; sprite sizes, hit areas, angles and cadences can be wrong. Earlier (2026-12-15): the cage is three rings, the inner and outer counter-clockwise, the middle one clockwise |
| **W** | RealmEye wiki, "Kitsune Umi" (Exalt 5.2.0.0, marked a work in progress) | whole page text, in Chrome, 2026-12-19 |
| **UP** | Umi Practice, `umipractice.pages.dev` | all of `patterns.mjs`, `sim.mjs`, `render.mjs`, `app.mjs` and the fight's data in `data.json`, read and never run in node. Rage and Finale were watched live with hit boxes on; Procession and Remembrance only as the site's small previews, because the page paused |
| **US** | Umi Simulator (`game.unx`) | decoded again with `docs/orrery/gmdis.py`; the result is identical to the earlier decode. Sprite boxes and room sizes parsed as well. 8 px a tile, 60 steps a second |
| **X** | the Exalted Sanctum extract's client object XML | Umi's 25 shots **and the shots of `MV Pattern Helper 1` to `4` and `A` to `C`**, which the first review did not look at. They hold every shot of these four phases. No attack pattern of Umi exists there |
| **Ours** | the running simulation | a throwaway test logged every spawn, the boss and the lantern for 62 s of each phase, and measured each shot's hit area with the engine's own overlap function |

| Label | Meaning |
| ----- | ------- |
| **matches** | ours equals what the sources give, in the running fight and not only as one number |
| **wrong** | the owner or the heaviest source that speaks gives another value |
| **wrong (split)** | the same, but Umi Simulator, the lighter source, agrees with ours. A reader who trusts Umi Simulator more may call it owner's choice |
| **owner's choice** | the sources are silent, or too unequal in kind to rank |

**Why Umi Practice outranks Umi Simulator.** Its shot table is the client's: every Umi shot was compared with X, and speed, life, damage, condition and `Size` agree, down to the helper each belongs to (the one exception is the explosion's rainbow ring). Its timings are recorded tracks with frame numbers (`MeasuredPatterns`, `ProcessionScore`). Umi Simulator uses round numbers, and its speeds, damages and condition times differ from the wiki. Neither is the real game; the footage record, `umi-footage.md`, outranks both where it can measure.

Positions are in tiles from the fight centre, east and south positive. `t/s` is tiles per second. Times count from the start of firing, after our 3 s pause.

## What Differs From The Game, By How Much A Player Notices

The column "why ours differs today" quotes a recorded reason and judges it. It excuses nothing.

### A. Seen In Every Second Of Play

| # | Difference | Ours | Source's value | Label | Why ours differs today, and does it hold |
| - | ---------- | ---- | -------------- | ----- | ---------------------------------------- |
| 1 | **Too many cage rings** in Rage and Remembrance | 7 rings, at 9, 10, 11, 12.5, 13.5, 14.5 and 15.5 tiles | 3 rings, at 9, 10 and 11 (Owner, W, UP, X). US has 4 | **wrong** | "Three corners of the room lie outside it". Does not hold: the room is too large (row 4) and that is what opened the corners |
| 2 | **Shots hit from too far away** | a shot flying past blocks a strip 1.61 tiles wide (flame spear, wall), 1.79 (cage), 1.54 (fence, spiral, waves). The area in which the player's centre is hit is 1.97 square tiles for a spear | every shot hits when its centre is within 0.5 tiles of the player on both axes: a strip 1.0 wide, an area of 1.0 (UP `hitHalfSize` 0.5; the rule the dancers already use). US: 1.25 and 1.5 | **wrong** | "A shot hits where it is drawn". Does not hold: in the original it does not. `body` overrides the drawing, as Miko's shots do |
| 3 | **Shots drawn too large** | spears 32% to 65% too large, spirals and waves 32%, wall, four-way, scythe and slow rain 20%, fence 17%, cage 10% | `Size` in X, the same in UP | **wrong** | "Keep the fan game's outlines at 8 px/tile". Does not hold; the first review's "no Size exists" was an error |
| 4 | **The room is too big and off centre** | 20 x 22, a solid wall; from the fight centre 9.5 west, 10.5 east, 10 north, 12 south | 17 x 21, centred, small notches in the corners (UP). US: 20 x 22. X's dancers: 15 x 18 | **wrong (split)** | taken from US. It also causes rows 1, 6, 14 and 15 |
| 5 | **Cage far denser** | 93 cage shots a second in Rage, 308 in the air; 70 a second in Remembrance, 228 in the air | 29.7 a second and 105 in the air, in both (UP). US: 53 and 160 | **wrong** | rows 1 and 10 together |
| 6 | **The Finale lacks its top and bottom walls** | nothing | eight rows of large flames (80 damage, 3.5 t/s, range 21) cross the room sideways at 7, 8, 9 and 10 tiles north and south, neighbours in opposite directions, one each every 0.404 s: 19.8 a second (UP). W lists the shot in the Finale's table | **wrong** | not recorded anywhere; the first review missed the wiki row |
| 7 | **The Finale's fence has another shape** | lanes at 45 degrees from points straight above and below: a safe diamond 9 tiles to each side and 9 up and down; 34 shots every 0.5 s = 68 a second | lanes at 38 degrees from 8 tiles above and below, six a corner, 1.5 apart: a diamond 8.7 to each side and 6.8 up and down; 24 shots every 0.605 s = 39.7 a second (UP) | **wrong (split)** for the inner lanes, **wrong** for the nine outer points | US's shape; "the outer lanes close the room's corners" does not hold once rows 4 and 6 are fixed |
| 8 | **A player who follows the lantern never sees the Finale's later stages** | stages start at 12 and 30 s of real time. In a logged run inside the zone the phase ended at 31.5 s (28.5 s of firing): the explosions began halfway through and the rainbow ring never came | four stages, each a quarter of the progress (UP); "four stages as it nears completion" (W) | **wrong** | attack delays run on real time, the phase on the survive clock |
| 9 | **No Climax** | the fourth stage does not exist | "The fire rate of all attacks significantly increases" (W). UP and US lack it too, so no source gives a number | **wrong**, value open | "neither fan game has such a stage" is not a reason |

### B. Cadence, Angles And Movement

| # | Difference | Ours | Source's value | Label | Why ours differs today, and does it hold |
| - | ---------- | ---- | -------------- | ----- | ---------------------------------------- |
| 10 | Rage: each cage point fires too often | every 0.3 s, all rings together, from 0.6 s | every 0.404 s, the middle ring half a beat later, from 0.02 s (UP) | **wrong (split)** | US's |
| 11 | Rage: the boss's flame ring | 12 shots, always at the same angle, every 2.5 s, one at once | **15 shots, the first aimed at the player**, every 2.024 s from 1.65 s (UP) | **wrong (split)** | the shot came from UP, the ring stayed US's. The engine can aim a ring |
| 12 | Rage: the four-way pairs | 20 degrees between the two, every 0.7 s, turned 20 a volley, first at 3 s: 11.4 shots a second | **15 degrees** between the two, every 0.605 s, turned 15, from 0.08 s: 13.2 a second (UP). Same direction, counter-clockwise | **wrong (split)** | US's |
| 13 | Rage: the rim's rainbow rings | 12 shots from one of eight fixed points at 9.5 tiles, 1 or 2 points at a time, the second volley 0.6 s later and 15 degrees on, every 4 s from 8.1 s: 10.4 a second | 15 shots, about 10.2 tiles out, the second volley **0.817 s** later and **12 degrees** on; 16 such pairs in 32 s, from 7.73 s: 15 a second. Sixteen recorded places, two a cycle 0.5 s apart (UP). W: "the spirits rotating around the arena" | **wrong (split)** | US's |
| 14 | Procession: the side walls have larger holes | each column fires every 1 s: 3.5 tiles between flames, 11 a second | every 0.61 s, the two halves 0.405 s apart: 2.1 tiles between flames, 16.4 a second (UP) | **wrong (split)** | US's |
| 15 | Procession: an extra wall column at the right edge | 11 columns, one at 9.5 tiles | 10 columns, 4.5 to 8.5 tiles to each side (UP and US) | **wrong** | "closes a safe strip at the right edge"; the strip exists only because of row 4 |
| 16 | Procession: the bounce ring | 12 fast and 4 slow shots, always at the same angles | 12 shots, fast and slow in turn, each ring turned 47.6 degrees for every second passed (UP) | **wrong (split)** | US's |
| 17 | Procession: the rain | nine columns, -3.5 to 4.5, uneven: the last one lies on the right wall. Slow and fast rows both every 1 s from the start, drawn at random | seven columns, -3 to 3, even. Only fast rain for the first 7.9 s, a row every 0.6 s; then both, a row every 0.75 to 1 s, from one recorded order (UP) | **wrong (split)** | US's |
| 18 | Finale: the border stars | 2 a second from two visible 100-damage flames that circle at 10 and 12 tiles, each star up to 30 degrees off the centre | 1 every 1.16 s from a random point of a circle of 12 tiles, **exactly at the centre** (UP) | **wrong (split)** | US's |
| 19 | Finale: the two 100-damage flames | they circle and hurt | no 100-damage shot in W's Finale table, none in UP | **wrong (split)** | US's only |
| 20 | Finale: the explosions | 8 tiles out, every 3 s, warned 1.5 s before | 7 tiles out, every 3.64 s (UP), warned **1.0 s** before (UP, and X's warning sign lives 1,000 ms) | **wrong (split)**; the warning **wrong** | "not for how long": X and UP say it |
| 21 | The spiral shots of the Finale bend wrongly | their heading turns 13 degrees a second, so they die 10.4 and 12.0 tiles from her; 2.6 and 3.0 tiles off at the end | their bearing seen from her swings 65 degrees in 10 s; they reach 13 and 15 tiles (X, UP, W's range) | **wrong** | "65 deg seen from the start". The angle agrees, the distance does not. `path` can do it |
| 22 | The cage shots run slightly ahead | a perfect circle at 4.4 to 4.5 t/s; up to 0.64 tiles off midway | leave at 4 t/s, speed up slightly, dip 0.3 tiles inside the circle (X, UP) | **wrong**, small | "Drawn as a quarter circle". `path` can do it |
| 23 | Rage: her walk | waits, drifts 4.5 tiles in a **random** direction, orbits at radius 4.5 and 27 deg/s for 4 s, rests 2 s; first nova at 3 s | walks at once to (3.8, -1.2), orbits at radius 5 and 28.7 deg/s for 3.84 s, rests 2.23 s; first nova at 1.93 s, then every 6.07 s (UP). Same direction | **wrong (split)** | US's |
| 24 | The lantern's paths | Procession 1.875 t/s, half a tile right of the fight centre; Finale radius 4.5 at 24 deg/s after a random drift | Procession **2.48 t/s** on the centre line, from -0.8; Finale radius **5** at **17.2 deg/s**, from 140 degrees, no drift (UP) | **wrong (split)** | US's |
| 25 | Her Procession path | 7.5 t/s, a closed loop of 8.6 s; 9 north to 11 south | 5.7 t/s sideways and 4.6 along (7.4 in all), 10 north to 10 south; 0.95 bounces a second against our 0.84 (UP) | **wrong (split)**, small | US's |

### C. Pictures

| # | Difference | Ours | Source's value | Label | Why ours differs today, and does it hold |
| - | ---------- | ---- | -------------- | ----- | ---------------------------------------- |
| 26 | Her size while she attacks | one still drawing, 2.53 x 2.27 tiles | animated. In Remembrance her pose is 27 x 33 cells and in the Finale 22 x 28 (UP, with effects): about 3.5 x 4.2 and 2.8 x 3.6 tiles. At rest 15 x 17 cells: 1.92 x 2.17 tiles | **wrong** | the still was drawn for the boss card |
| 27 | Her shots leave her middle | her sprite is centred on the shots' origin | they leave her feet (UP `feetOnFloor`) | **wrong** | not recorded. MV-11 plans the offset |
| 28 | Spinning shots spin slowly and the wrong way | wall, mine and stars 60 deg/s counter-clockwise; the scythe does not spin | clockwise: wall and scythe 239 deg/s; mine and stars 159 (X `Rotation` 240 and 360, read as UP does, in milliseconds a radian; our porting guide reads degrees a second, 240 and 360) | **wrong** | US's. "Only a `linear` shot can" spin still holds for the scythe |
| 29 | The two flames of Remembrance are invisible | not drawn | W describes "a green flame" and "a second orange flame"; UP draws both, 0.5 x 0.8 tiles | **wrong** | "Their shots show where they are" does not hold |
| 30 | The lantern is invisible | a disc on the floor | a lantern, about 0.95 x 1.4 tiles, that lights up in five steps (UP) | **wrong** | "only the boss is drawn"; a choice, not a limit |
| 31 | The nova's harmless flames | upright spirits, 0.5 x 0.75 tiles, dimmed | small flames flickering between red and yellow, 0.25 x 0.4 tiles (UP); "harmless flames" (W) | **wrong** | US's silhouette |
| 32 | The stars' colours | every star changes tint each 0.5 s | each star keeps one of **four** fixed colours (X, UP) | **wrong** | "colourful stars" was read as changing |
| 33 | The rainbow shots' colours | five tints, 0.5 s each | ten pictures, 0.2 s each (X, UP) | **wrong**, small | US's five tints |
| 34 | The explosion's warning | a circle on the floor | a warning sign (W, UP) | **wrong**, small | not recorded |
| 35 | The player is too short next to everything | 0.556 x 0.467 tiles | 26 x 35 px in the owner's screenshot: 0.58 x 0.78 of our tiles | **wrong**, whole game | the hit area and the drawing were cut together on 2026-12-16 |

### D. Rules Around The Fight

| # | Difference | Ours | Source's value | Label | Why ours differs today, and does it hold |
| - | ---------- | ---- | -------------- | ----- | ---------------------------------------- |
| 36 | Five damage phases, their seven secondary attacks and the True form are missing | 4 phases | three damage and three danmaku phases, then the Last Word (W) | **wrong**, new content | the fan games have only the four |
| 37 | Order of the phases | always Procession, Rage, Remembrance | random (W) | **wrong** | deferred item D46 |
| 38 | Conditions | Sick only | Pet Stasis, Silenced, Sick, Drought, In Combat; Stunned in the Last Word (W, UP) | **wrong** | "the engine has no Pet Stasis" is out of date: it has Pet Stasis, Silenced and Drought. It has no Stunned |
| 39 | Healing between phases | none, Sick lasts the whole attempt | 3 s of Healing and Energized after each phase (W, UP) | **wrong** | not recorded |
| 40 | The edge of the arena | a wall | fog: 25 damage each 0.25 s and Sick, and the player can walk into it (UP; X for the dancers) | **wrong (split)** | US has a wall |
| 41 | The lantern's zone | radius 3; nothing for 3 s, then the clock runs 2 times; stays lit up to 1.5 s after leaving | radius **2.4**; speeds up gradually over 2.5 s, fades over 1.25 s; 20 HP a second, which Sick blocks (UP) | **wrong (split)** | `clockMultiplier` must be a whole number: still true |
| 42 | Length of a phase | 60 s, or 31.5 s in the zone, the Finale too | 68 s to 32 s; **Finale 82 s to 43 s** (UP). US: 60 s | **wrong (split)** | US's |
| 43 | Wall, rain and fence fly too far | 22.5, 22 and 15 tiles | 21, 20 and 12 (W, X) | **wrong** | "must cross this 22-tile room" does not hold in a 21-tile room; 15 is needed only by our fence's shape |
| 44 | The pause before a phase | 3 s before Rage, Remembrance and the Finale, none before Procession, on the survive clock | UP plays 3.05 s of her transformation before any phase, off the clock. W is silent | **owner's choice** | "would take a whole ring at no distance" |
| 45 | The player's start | (0.5, 4) | (0, 2) in UP, (0.5, 4) in US, 4 south for X's dancers | **owner's choice** | - |
| 46 | The player's health and speed | 775 HP, 7.06 t/s | no source fixes them; UP's defaults are 1,000 and 7.73 | **owner's choice** | the trainer's Paladin |

## Sizes

Rule for the drawing: `1057 / Size` pixels a tile for an 8x8 sheet, `2079 / Size` for the 16x16 one ([plan](moonlight-village-plan.md#sprite-sizes)). UP draws a cell as `0.1 x Size / 100` tiles, 6% larger than that rule, which was scaled to our player; the ratios between shots are the same. "Widths" are widths of the player: ours is 0.556 tiles.

"Hits from" is the largest sideways distance between the centre of a shot flying past and the player's centre at which it still hits, measured with our engine. **The source's value is 0.5 for every row.** US gives 0.625 for spears and waves and 0.75 for the wall.

| Shot | X: shooter, id | Picture | Size | `pixelsPerTile`: ours, rule | Longest side in tiles: ours, rule | In widths: ours, rule | Hits from: ours | Hit area (source 1.0) | Label |
| ---- | -------------- | ------- | ---: | --------------------------- | --------------------------------- | --------------------- | --------------: | --------------------: | ----- |
| `umi-foxfire-fast` | Umi 14 | Flame Spear | 100 | 8, 10.57 | 1.00, 0.76 | 1.80, 1.36 | 0.81 | 1.97 | **wrong** |
| `umi-foxfire-slow` | Umi 15 | Flame Spear | 100 | 8, 10.57 | 1.00, 0.76 | 1.80, 1.36 | 0.81 | 1.97 | **wrong** |
| `umi-wall` | Helper 3, 27 | Flame Twirl | 110 | 8, 9.61 | 1.00, 0.83 | 1.80, 1.50 | 0.81 | 2.12 | **wrong** |
| `umi-rain-slow` | Helper 4, 16 | Spirit Projectile | 110 | 8, 9.61 | 0.75, 0.62 | 1.35, 1.12 | 0.53 | 1.10 | **wrong** |
| `umi-rain-fast` | Helper 4, 17 | Spirit Projectile | 95 | 11.43, 11.13 | 0.53, 0.54 | 0.94, 0.97 | 0.45 | 0.78 | **wrong** |
| `umi-foxfire` | Umi 18 | Flame Spear | 90 | 8, 11.74 | 1.00, 0.68 | 1.80, 1.23 | 0.81 | 1.97 | **wrong** |
| `umi-fourway` | Umi 13 | Flame Bolt | 110 | 8, 9.61 | 1.00, 0.83 | 1.80, 1.50 | 0.63 | 1.72 | **wrong** |
| `umi-curse` | Helper A, 47 | Firework Trail, 16x16 | 170 | 11.43, 12.23 | 1.14, 1.06 | 2.05, 1.91 | 0.53 | 1.70 | **wrong** |
| `umi-mine` | Helper 1, 44 | Flame Vortex | 85 | 11.43, 12.44 | 0.70, 0.64 | 1.26, 1.16 | 0.63 | 1.23 | **wrong** |
| `umi-cage-9`, `-10`, `-11` | Helper 4, 13 to 15 | Flame Wave | 120 | 8, 8.81 | 1.00, 0.91 | 1.80, 1.63 | 0.90 | 1.96 | **wrong** |
| `umi-cage-12-5`, `-13-5`, `-14-5`, `-15-5` | none | Flame Wave | - | 8, none | 1.00, none | 1.80, none | 0.90 | 1.96 | **wrong**: no such shot |
| `umi-star-spiral` | Umi 16 | Firework Vortex | 125 | 8.89, 8.46 | 0.68, 0.71 | 1.21, 1.28 | 0.62 | 1.18 | **wrong** |
| `umi-wave`, `-short-wait`, `-long-wait` | Helper B, 25, 24, 23 | Flame Wave | 80 | 10, 13.21 | 0.80, 0.61 | 1.44, 1.09 | 0.77 | 1.49 | **wrong** |
| `umi-scythe` | Helper 3, 40 | Flame Scythe | 110 | 8, 9.61 | 1.00, 0.83 | 1.80, 1.50 | 0.76 | 1.84 | **wrong** |
| `umi-spirit-13` | Helper C, 8 | Spirit Projectile | 95 | 11.43, 11.13 | 0.53, 0.54 | 0.94, 0.97 | 0.45 | 0.78 | **wrong** |
| `umi-spirit-12`, `umi-spirit-11` | Helper C, 9, 10 | Spirit Projectile | 110 | 8, 9.61 | 0.75, 0.62 | 1.35, 1.12 | 0.53 | 1.10 | **wrong** |
| `umi-spiral-five`, `umi-spiral-six` | Helper B, 21, 22 | Flame Wave | 80 | 10, 13.21 | 0.80, 0.61 | 1.44, 1.09 | 0.77 | 1.49 | **wrong** |
| `umi-fence` | Helper 4, 10 | Flame Wave | 90 | 10, 11.74 | 0.80, 0.68 | 1.44, 1.23 | 0.77 | 1.49 | **wrong** |
| `umi-explosion-slow` | Helper 3, 30 | Flame Spear | 80 | 8, 13.21 | 1.00, 0.61 | 1.80, 1.09 | 0.81 | 1.97 | **wrong** |
| `umi-explosion-fast` | Helper 3, 29 | Flame Spear | 90 | 8, 11.74 | 1.00, 0.68 | 1.80, 1.23 | 0.81 | 1.97 | **wrong** |
| `umi-explosion-rainbow` | Helper 1, 45 | Firework Trail, 16x16 | 180 | 11.43, 11.55 | 1.14, 1.13 | 2.05, 2.02 | 0.53 | 1.70 | drawing **matches** (1%), hit area **wrong** |
| `umi-star-fast`, `-middle`, `-slow` | Helper A, 48 to 50 | Firework Vortex | 110 | 8.89, 9.61 | 0.68, 0.62 | 1.21, 1.12 | 0.62 | 1.18 | **wrong** |
| `umi-flame-12`, `umi-flame-10` | none | Flame Wave | - | 8, none | 1.00, none | 1.80, none | 0.90 | 1.96 | **wrong**: no such shot |
| `umi-marker-*` | Helper 1's flame, scale 0.5 (UP) | a small flame | - | 8, about 20 | 0.75, 0.40 | 1.35, 0.72 | harmless | - | **wrong** |

A long shot also hits from farther ahead than from the side: the curse shot from 1.02 tiles in front, the four-way shot from 0.9. In the original the direction does not matter.

| Body | Ours | Source | Label |
| ---- | ---- | ------ | ----- |
| Umi at rest | 2.53 x 2.27 tiles, 4.5 player widths | `Size` 130: 7.83 cells a tile, so 15 x 17 cells with art are 1.92 x 2.17, 3.4 widths. US: 2.38 x 2.0 | **wrong** |
| Umi while attacking | the same still | 2.8 to 3.5 tiles wide, 3.6 to 4.2 tall, with effects (UP) | **wrong** |
| Her hit area | 2.375 x 2; unused, because she cannot be struck and does no contact damage | 2.0 (W, X) | **wrong** in width, no effect in play |
| Lantern zone | radius 3 | 2.4 (UP), 3 (US), 3.5 with full effect inside 1.75 (X, dancers) | **wrong (split)** |

The size rule was checked: UP draws her with the same `1.3 x 0.1` a cell, so a 32x32 character sheet does not halve its cells. Her resting pose has 17 rows, not 16, in UP's drawing; our 17-row grid should therefore use **7.83** cells a tile, and not the 8.32 of the first review.

## Every Shot

Damage, condition, speed, acceleration and range, ours against W and X. Every shot ignores defence and hits once, as in W and UP. Sizes are above.

| Shot | Ours | W and X | Label |
| ---- | ---- | ------- | ----- |
| `umi-foxfire-fast` | 60, Exposed 4 s, 0 to 4 at 3 after 0.2 s, 20.5 | the same | **matches** |
| `umi-foxfire-slow` | 50, Exposed 4 s, 0 to 3.5 at 1.8 after 0.4 s, 19.7 | the same | **matches** |
| `umi-wall` | 80, 3.5, range 22.5 | range 21. UP fires another shot of the list here, 4 t/s, range 20; W outranks it | **wrong**: range |
| `umi-rain-slow` | 60, Curse 2.4 s, 2, range 22 | range 20 | **wrong**: range |
| `umi-rain-fast` | 60, Curse 2.4 s, 3.5, range 22 | range 20 | **wrong**: range |
| `umi-foxfire` | 60, 2 to 4 at 1 after 0.75 s, 20.5 | no row in W; the same in X and UP | **matches** |
| `umi-fourway` | 60, 3.5, 19.9 | the same | **matches** |
| `umi-curse` | 50, Curse 4 s, 3.5, 17.5 | the same | **matches** |
| `umi-mine` | 40, Exposed 5 s, 0.5, 2.5 | the same | **matches** |
| `umi-marker-6` | 0, stands 2 s | the same (UP, US) | **matches** |
| `umi-marker-8`, `-12`, `-16`, `-32`, `-48` | 1.125 t/s a ring: 2.25 tiles between rings | 1.15 a ring: 2.3 tiles (UP). US: 2.25 | **wrong (split)**, 0.25 tiles at the outermost |
| `umi-cage-9` | 70, a circle at 4.502, 3.14 s | 70, leaves at 4, sweeps -45 in 3.14 s, ends 12.56 away | **wrong**: path |
| `umi-cage-10` | 100, a circle at 4.445, 3.534 s | 100, 4, +45 in 3.534 s, 14.14 away | **wrong**: path |
| `umi-cage-11` | 100, a circle at 4.4, 3.927 s | 100, 4, -45 in 3.927 s, 15.71 away | **wrong**: path |
| `umi-cage-12-5` | 100, 6.545, 3 s | none (Owner, W, UP, X); US only | **wrong**: remove |
| `umi-cage-13-5`, `-14-5`, `-15-5` | 100, 7.07 to 8.12, 3 s | none in any source | **wrong**: remove |
| `umi-star-spiral` | 40, Exposed 4 s, 2.7, 12 | the same | **matches** |
| `umi-wave` | 60, Curse 2.4 s, 1.2, 10 | the same | **matches** |
| `umi-wave-short-wait` | the same after 1.25 s | the same | **matches** |
| `umi-wave-long-wait` | the same after 2.5 s | the same | **matches** |
| `umi-scythe` | 80, 3, slowing by 1, 3.6 | the same. It dies at 1.3 t/s, so our floor of 0.05 is never reached | **matches** |
| `umi-spirit-13`, `umi-spirit-12`, `umi-spirit-11` | 60, 1, 13, 12 and 11 | the same | **matches** |
| `umi-spiral-five` | 50, Curse 2.4 s, 1.3, heading 13 deg/s: dies 10.4 away | 1.3, sweep 65 in 10 s: dies 13 away | **wrong**: path |
| `umi-spiral-six` | 50, Curse 2.4 s, 1.5, heading -13 deg/s: dies 12.0 away | 1.5, sweep -65 in 10 s: dies 15 away | **wrong**: path |
| `umi-fence` | 60, Curse 1 s, 4, range 15 | range 12 | **wrong**: range |
| `umi-explosion-slow` | 50, 2.5 slowing by 1 after 0.1 s, 3 s | the same; our floor of 0.05 t/s adds 0.02 tiles | **matches** |
| `umi-explosion-fast` | 50, 3 slowing by 0.7 after 0.2 s, 3 s | the same | **matches** |
| `umi-explosion-rainbow` | 50, Exposed 2 s, 2.2, 12 | the same. UP fires the 30-damage star here; W outranks it | **matches** |
| `umi-flame-12`, `umi-flame-10` | 100, circling | none in W, X or UP; US only | **wrong (split)**: remove |
| `umi-star-fast`, `-middle`, `-slow` | 30, Exposed 3 s, 2.3, 2 and 1.7, 24 | the same | **matches** |
| *missing* | - | Finale: 80, 3.5, range 21 (W; X Helper 3, 27; UP) | **wrong**: absent |

**The wiki's "turning" is settled.** It is the total swing of the bearing over the shot's life and not degrees a second: X's turns that happen within 1 ms would otherwise do nothing, and only this reading gives the wiki's ranges. The chords 12.56, 14.14 and 15.71 give rings of radius 8.9, 10 and 11.1. The "second reading" in `docs/mechanics.md`, rings at 8, 9 and 10, is mistaken.

## Every Attack

"Ours" is what the log shows. An attack's id is unique only inside its phase. W gives no numbers for attacks.

### Procession

| Attack | Ours | UP | US | Label |
| ------ | ---- | -- | -- | ----- |
| `bounce-ring-fast` | 12, angle 0 | 6 of a ring of 12, the ring turning 47.6 degrees a second | 12, angle 0 | **wrong (split)** |
| `bounce-ring-slow` | 4, angle 45 | the other 6 | 4, angle 45 | **wrong (split)** |
| `wall-a` | 4.5, 6.5 and 8.5 to each side, from 12 south, every 1 s from 0.6 s | the same columns, from 10 south, every 0.61 s from 0 | the same columns, every 1 s | columns **match**; period **wrong (split)** |
| `wall-b` | 5.5 and 7.5 to each side, every 1 s from 1 s | the same columns, every 0.61 s from 0.405 s | every 1 s | columns **match**; period **wrong (split)** |
| `wall-b-edge` | 9.5 east | none | none | **wrong** |
| `rain-slow` | 2 or 3 of 9 columns every 1 s from 0.6 s: 2.5 shots a second | 1 to 3 of 7 columns, 23 rows in 20 s, from 7.87 s: 2.65 a second | as ours | **wrong (split)** |
| `rain-fast` | 2 or 3 of 9 columns every 1 s from 1 s: 2.4 a second | 1 to 3 of 7 columns, every 0.6 s for the first 8 s, then 23 rows in 20 s: 2.75 a second | as ours | **wrong (split)** |

In the air at 30 s: ours 205, UP about 200. The totals agree by chance: ours has fewer wall shots and more ring shots.

### Rage

| Attack | Ours | UP | US | Label |
| ------ | ---- | -- | -- | ----- |
| `opening-ring` | 12 at 0 s, angle -12 | none; the first ring comes at 1.65 s | as ours | **wrong (split)** |
| `periodic-ring` | 12, fixed, every 2.5 s: 4.8 shots a second | 15, aimed, every 2.024 s: 7.4 a second | as ours | **wrong (split)** |
| `mine-ring-6`, `-8`, `-12`, `-16`, `-32`, `-48` | 122 flames at 3 s and every 6 s; the ring of 8 turned 22.5 degrees | the same counts and angles, at 1.93 s and every 6.07 s | as ours | counts **match**; times **wrong (split)** |
| `four-way-a`, `four-way-b` | 2 x 4, 20 apart, -20 a volley, every 0.7 s from 3 s | 2 x 4, 15 apart, -15 a volley, every 0.605 s from 0.08 s | as ours | **wrong (split)** |
| `cage-9` | 4 points, counter-clockwise, every 0.3 s | the same, every 0.404 s from 0.02 s | 9.5 tiles, 0.3 s | radius, points and direction **match**; period **wrong (split)** |
| `cage-10` | clockwise, every 0.3 s | the same, every 0.404 s from 0.22 s | 10.5 tiles, 0.3 s | as above |
| `cage-11` | counter-clockwise, every 0.3 s | the same, every 0.404 s from 0.02 s | 11.5 tiles, 0.3 s | as above |
| `cage-12-5` | every 0.3 s | none | 12.5 tiles | **wrong** (Owner, W) |
| `cage-13-5`, `cage-14-5`, `cage-15-5` | every 0.3 s | none | none | **wrong** (Owner, W) |
| `curse-rings` | row 13 | row 13 | as ours | **wrong (split)** |

In the air at 30 s: ours 566 (308 of them cage), UP about 440 (105 cage).

### Remembrance

US has no such phase. Every path was compared at its first volleys and by its turn.

| Attack | Ours | UP | Label |
| ------ | ---- | -- | ----- |
| `star-spiral` | 3 every 0.4 s from 0.2 s, angle 29, -18 a volley | 3 every 0.4024 s from 0.213 s, 29, -18 | **matches** |
| `green-flame-wave` | from 2 tiles, 71.5 deg/s clockwise, every 0.4 s | 2 tiles, 71.48 deg/s, every 0.4022 s | **matches** |
| `green-flame-long-wait` | with it | with it | **matches** |
| `green-flame-short-wait` | 0.2 s later | 0.2 s later | **matches** |
| `cage-9`, `cage-11` | every 0.4 s from 0.4 s | every 0.4021 s from 0.389 s | **matches** |
| `cage-10` | every 0.4 s from 0.2 s | every 0.4021 s from 0.194 s | **matches** UP; W's table for this phase lists only the 9 and 11 rings: **owner's choice** |
| `cage-12-5`, `cage-13-5`, `cage-14-5`, `cage-15-5` | every 0.4 s | none, and none in W | **wrong** |
| `orange-flame-scythes` | 10 every 0.6 s from 0.45 s, from (-3.67, -3.39), angle 29.6, +12 | 10 every 0.6031 s from 0.447 s, the same place, 29.6, +12.1 | **matches** |
| `spirits-13`, `spirits-12`, `spirits-11` | a row every 0.8 s from 0.45 s, first at (12.68, 3.97), -27.7 a row | the same, every 0.8003 s | **matches** |

The lantern (radius 5, 20 deg/s clockwise) **matches**. In the air at 30 s: ours 412, UP about 280; the four extra rings (120) are nearly the whole difference.

### Finale

| Attack | Ours | UP | US | Label |
| ------ | ---- | -- | -- | ----- |
| `spiral-five` | 5 every 0.605 s, -18.15 a volley, until 11.6 s | the same, until a quarter of the progress | 5 every 0.5 s, 20 | pattern **matches**; end **wrong** |
| `spiral-six` | 6 every 0.605 s, +18.23, from 12.6 s | the same, from a quarter of the progress | 6 every 0.5 s from 12 s | pattern **matches**; start **wrong** |
| `stars-12-fast`, `stars-12-middle`, `stars-12-slow` | one a second from five places at 12 tiles, 30 degrees of error | one every 1.16 s in all, from a random bearing at 12 tiles, no error | one a second from each flame, 30 degrees | **wrong (split)** |
| `stars-10-fast`, `stars-10-middle`, `stars-10-slow` | the same at 10 tiles | none at 10 tiles | as ours | **wrong (split)** |
| `flame-12`, `flame-10` | circle at 24 deg/s, 100 damage | none | as ours | **wrong (split)** |
| `fence-south`, `fence-north` | 4 points each, 45 degrees, every 0.5 s from 0.6 s | six lanes a corner, 38 degrees, every 0.605 s from 1.3 s | as ours | **wrong (split)** |
| `fence-south-corners`, `fence-north-corners` | 9 more points | none | none | **wrong** |
| `explosion-slow-a`, `explosion-slow-b` | 8 at 8 tiles, every 3 s from 12 s, warned 1.5 s | 8 at 7 tiles, every 3.64 s from a quarter of the progress, warned 1 s | 8 at 8 tiles, every 3 s from 12 s, no warning | place and period **wrong (split)**; start and warning **wrong** |
| `explosion-fast-a`, `explosion-fast-b` | 8 turned 22.5, the same times | the same difference | as ours | as above |
| `explosion-rainbow-a`, `explosion-rainbow-b` | 8, from 30 s, so never with the lantern lit | 8, from half of the progress | from the seventh explosion | start **wrong** |
| *missing*: the top and bottom walls | - | row 6 | none | **wrong** (W, UP) |
| *missing*: Climax | - | none | none | **wrong** (W) |

In the air at 30 s of the log: ours 410 (238 fence), UP about 420 (119 fence, 119 walls). The same load with another picture.

## What Our Own Notes Got Wrong

1. The first review: the extract holds 25 Umi shots and "no Size to apply" for the others. The helpers hold the rest.
2. `docs/mechanics.md`: the cage's ranges "fit radius 8, 9 and 10 even better". They fit 8.9, 10 and 11.1.
3. `docs/orrery/`: "the engine has no Pet Stasis". It does.
4. `docs/mechanics.md`: the heading turn of 13 deg/s gives "65 deg seen from the start". The angle, yes; the shot stops 3 tiles short.
5. `docs/orrery/`: Umi Practice's "code does not say" where its timings were measured. It names recorded tracks with frame numbers; it does not name the video.

## The Wrong Rows And The Change Each Needs

Paths: `P` is `app/src/game/data/projectiles.json`, `A` is `projectile-appearances.json`, `C` is `enemies/umi-controller.json`, `B` is `enemies/umi-boss.json`, `L` is `enemies/umi-lantern.json`. "(s)" marks a split row. Positions in the files are relative to the room's centre; once the room is centred on the fight (row 4) they equal the ones here.

### 1. Fixable In Data

Do 1.1 to 1.6 together: the extra rings, lanes and column cover corners that only the large room has.

| # | File, id, field | Old | New | Side effect |
| - | --------------- | --- | --- | ----------- |
| 1.1 | `C` Rage and Remembrance: attacks `cage-12-5`, `cage-13-5`, `cage-14-5`, `cage-15-5`; their shots in `P` | present | delete | in a 17 x 21 room the four corner tips lie outside the cage, as in UP. With the present room, three large corners become safe from it |
| 1.2 | `P`, every `umi-` shot that hurts: `body` | none (the drawing) | `beveled-octagon`, 0.45 x 0.45 | hits from 0.50 sideways and 0.46 up and down. Every gap gets wider, as in the original |
| 1.3 | `A`: `pixelsPerTile`, one appearance for each size | 8, 8.89, 10, 11.43 | the "rule" column of "Sizes" | `umi-foxfire` splits into 100, 90 and 80; `umi-cage-small` into 90 and 80; `umi-star` into 125 and 110; `umi-curse` into 170 and 180. Do it with 1.2, or the hit areas shrink with the drawings |
| 1.4 (s) | `arena.json` `umi-room`: `halfWidthTiles`, `halfHeightTiles`; `encounter.json`: spawn offset and `playerSpawnTiles` | 10, 11; (-0.5, -1); (0, 3) | 8.5, 10.5; (0, 0); UP (0, 2) | every authored position in `C`, `B` and `L` moves by (+0.5, +1) |
| 1.5 | `C` `wall-b-edge` | present | delete | needs 1.4, or the right edge is safe |
| 1.6 | `C` `fence-south-corners`, `fence-north-corners` | present | delete | needs 1.4 and 1.7, or the room's corners are safe |
| 1.7 | `C` Finale: new attacks; `P`: the wall shot | absent | `umi-wall` from (∓8, ±7 to ±10): y = 7 and 9 fly east, 8 and 10 east to west; y = -7 and -9 fly west, -8 and -10 east; every 0.404 s | 19.8 shots a second more, 68 to 39.7 less in the fence |
| 1.8 (s) | `C` `fence-south`, `fence-north` | 45 degrees, 4 points, 0.5 s, first 0.6 s | four attacks at 38 degrees above and below the horizontal, x = ±(-1.5, 0, 1.5, 3, 4.5, 6), y = ±8, 0.605 s, first 1.3 s | the safe diamond is 2.2 tiles shorter at the top and bottom |
| 1.9 | `P` ranges: `umi-wall`, `umi-rain-slow`, `umi-rain-fast`, `umi-fence` | 22.5, 22, 22, 15 | 21, 20, 20, 12 | needs 1.4 and 1.8, or the fence does not meet at the sides |
| 1.10 | `P` `umi-spiral-five`, `-six`, `umi-cage-9`, `-10`, `-11`: `motion` | `turning` | `path`, made by `convert_shot.py` from Helper B 21 and 22 and Helper 4 13 to 15; speed 4 for the cage | spirals reach 3 tiles farther |
| 1.11 (s) | `C` Rage `cage-*`: period, first | 0.3; 0.6 | 0.404; 9 and 11 at 0.02, 10 at 0.22 | fewer, wider-spaced cage shots |
| 1.12 (s) | `B` `opening-ring`; `periodic-ring`: `arms`, `aim`, period, first | present; 12, fixed, 2.5, 2.5 | delete; 15, `player` with `offsetDegrees` 0, 2.024, 1.65 | the ring now forces a step |
| 1.13 (s) | `B` `four-way-a`, `-b`: phases, advance, period, first | 20 and 40, -20, 0.7, 3 | 57.5 and 72.5, -15, 0.605, 0.08 | the pause still protects the start |
| 1.14 (s) | `C` `curse-rings`: `arms`, interval, advance, positions, period, first | 12, 0.6, -15, eight at 9.5, 4, 8.1 | 15, 0.817, 12, UP's sixteen in order at their own times (`marks`), 32 s loop, 7.73 | a fixed order can be learned, as in UP |
| 1.15 (s) | `C` `wall-a`, `wall-b`: period, first | 1; 0.6 and 1 | 0.61; 0 and 0.405 | nobody slips through the walls |
| 1.16 (s) | `B` `bounce-ring-*` | 12 and 4, fixed | 6 and 6, 30 degrees apart, turned per bounce | - |
| 1.17 (s) | `C` `rain-slow`, `rain-fast` | nine columns, 1 s, from 0.6 and 1 s | seven columns at -3 to 3, UP's rows (`marks`), slow from 7.87 s | - |
| 1.18 (s) | `B` `stars-*`; `C` `flame-12`, `flame-10` | six attacks; two flames | one attack: 1.16 s, random places at 12 tiles, aimed at the centre; delete the flames and their shots | less pressure from the rim |
| 1.19 (s) | `C` `explosion-*`: distance, period | 8, 3 | 7, 3.64 | explosions move with the smaller diamond |
| 1.20 | `C` `explosion-*`: `warningSeconds` | 1.5 | 1.0 | - |
| 1.21 (s) | `L` Procession speed and x; Finale movement | 1.875, half a tile right; drift, 4.5, 24 deg/s | 2.48, x = 0; radius 5, 17.2 deg/s | - |
| 1.22 (s) | `B` Rage movement | drift 1.5 x 3 s, rest 2, orbit 4 s at 27 and 4.5 | drift 2.5 x 1.6 s, rest 2.23, orbit 3.84 s at 28.7 and 5; mines every 6.07 s from 1.93 s | a fixed first direction needs engine work |
| 1.23 (s) | `B` Procession path | 7.5 t/s, 9 north to 11 south | about 7.4 t/s, 10 to 10 | bounce times are re-derived |
| 1.24 | `P` `spinDegreesPerSecond` | -60 | wall 239, mine and stars 159 | drawing only, once 1.2 is done |
| 1.25 | `A`, `P` stars | one tinted star | four colours, chosen for each shot (`projectileChoiceIds`) | four copies of each star |
| 1.26 | `A` rain, spirit and curse tints | 5 x 0.5 s | 10 x 0.2 s | - |
| 1.27 | `encounter.json` `permanentConditions` | sick | add silenced, drought and petStasis | icons only |
| 1.28 | `looks.ts` `umi-boss`: cells a tile, `positionShare` | 7.5, 0.5 | 7.83, her feet | the shots leave her feet |
| 1.29 (s) | `encounter.json` `surviveZone.radiusTiles`; phase lengths in `C` | 3; 60 each | 2.4; 68, 68, 68, 82 | the fight grows from 240 to 286 s; the floor of 34 s in the zone stays above UP's 32 |
| 1.30 (s) | `P` `umi-marker-8` to `-48`: speed | 1.125 a ring | 1.15 a ring | - |

### 2. Needs Engine Work

| # | What | Smallest change |
| - | ---- | --------------- |
| 2.1 | Finale stages by progress (row 8): `spiral-five`, `spiral-six` and every `explosion-*` | let an attack start and stop at a fraction of the phase's survive clock. A data-only way exists, four Finale phases of 15 s each, but it changes the number of phases that drills and the HUD show |
| 2.2 | Climax (row 9) | needs 2.1, then a second set of periods. The rate must come from footage or the owner |
| 2.3 | The zone's gradual speed-up and fade (row 41) | `clockMultiplier` as a fraction, with a ramp |
| 2.4 | The scythe's spin (row 28) | spin on `accelerating` motion |
| 2.5 | Her first direction in Rage (row 23) | an optional fixed bearing for the drift |

### 3. Needs A New Feature Or New Drawings

| # | What |
| - | ---- |
| 3.1 | Her attack poses, at their own size (row 26) |
| 3.2 | The green and orange flame and the lantern as visible things (rows 29, 30); the nova's flame and the warning sign (rows 31, 34). Drawings, plus two more companions in Remembrance |
| 3.3 | Healing and Energized for 3 s between phases, and Sick only inside a phase (row 39); Stunned (row 38) |
| 3.4 | A fog edge that hurts instead of a wall (row 40) |
| 3.5 | The damage phases, secondary attacks and True form (row 36); random order (row 37, D46) |
| 3.6 | The player's drawing apart from the hit area (row 35), for the whole game |

## Not Checked

- No recording of the real fight was used here; `umi-footage.md` does that. Where it measures a cadence or a ring, it outranks the split rows.
- The moving look of Procession and Remembrance in Umi Practice was seen only in the previews; their numbers come from its code.
- "About" in the counts of shots in the air means UP's rate times its life, not a count on its screen.
- Nothing was tried in our fight: whether it can still be dodged after group 1 must be tested.
