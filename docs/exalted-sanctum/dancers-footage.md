# The Three Dancers In Recordings Of The Real Fight

Measured on 2026-12-19 from recordings of Realm of the Mad God Exalt, to check the Exalted Sanctum extract, our size rules and the shipped phase Beauty is Solitary. The extract's shot values come from the game client, but its choreography is one author's recreation. Nothing here was taken as known beforehand.

## Where The Extract Or Our Size Rules Disagree With The Real Game

Biggest first. Confidence: **two** = seen in both videos, **one** = measured in video A only, **seen** = read by eye, not measured. "BS" marks what is already wrong in the shipped Beauty is Solitary.

### Every Dancer

| What | Real game | Extract or ours | Confidence | Use |
| ---- | --------- | --------------- | ---------- | --- |
| The extra pattern of a damage phase | Each damage phase adds one pattern, from about 6 to 8 s, drawn from a pool that all of that dancer's damage phases share. The same phase had different extras in the two videos, and one extra turned up in several phases | Ties most extras to one phase, gives some phases none, and lacks some | two | one draw per phase from the dancer's pool ([Miko's](#mikos-pool)) |
| The lantern's close zone (BS) | radius **2.5 tiles** (2.25 to 2.9 in five phases, 142 bar steps) | 1.75 | one | 2.5 |
| What the close zone is worth (BS) | a step every 1.2 s instead of 2.0 s, so 1.67 times as fast, with no delay seen | extract the same; ours 2 times, after 1 s | one | 36 s inside, 60 s outside |
| Shot and character sizes (BS) | 1000, 2000, 1000 | 1057, 2079, 1018 | two | see [Sizes](#sizes) |
| The arena's height (BS) | 19 tiles | 18 | one, and the extract's own map | half height 9.5 |
| Orbit radii (BS) | round numbers, a little wider: 5.0, 5.5, 3.75, 4.5 for lanterns, 5.0, 5.5, 2.5, 0.8 for bosses | 4.8, 5.1, 3.6, 4.3 and 4.9, 5.45, 2.4, 0.78 | one | the round number |
| Where an orbit starts | a different bearing from the extract's in nine orbits; once the other way round | one fixed bearing | one | draw the start bearing, if the engine can |
| Every period | 0.6% longer than the extract's (0.604 s for 0.6 s) | round numbers | one | nothing: the recording's clock may be the cause |

### Miko

| What | Real game | Extract or ours | Confidence | Use |
| ---- | --------- | --------------- | ---------- | --- |
| Beauty: number of bolts (BS) | 4 bolts every 1.41 s: **2.8 a second** | 6.7 a second, 2.4 times too many | one | each of the 4 emitters fires one bolt, of a random one of the five kinds, every 1.4 s from 8.0 s |
| Youthful Spring: the spikes | two opposite fans of 3, 18 degrees apart: one outward, one toward the centre | one fan of 6, all on one side | one, 22 volleys | from the boss's bearing b: -18, 0, 18 and 162, 180, 198 |
| Youthful Spring: the corner leaves | not there in A; an extra of the pool | always there | two | move it to the pool |
| Falling Petals: the corner leaves | there in both videos | never there | two | the same |
| Life's Everlasting Bloom: the corner leaves | the second triple comes 0.61 s after the first | 0.4 s | one, 6 pairs | 0.6 s |
| Floral Burst: the last wall | a 4th wall at 24.6 s | stops at 23 s | one | do not stop |
| Nature's Cycle: her direction | counter-clockwise in A | always clockwise | one; B's author tells players to find it out first | draw it |
| Falling Petals: how far she walks | up to 5.5 tiles from the centre | 1.8 to 3.6 | one | 5.5 at most |
| Nature's Cycle: the inner spiral's start | 35 degrees behind the extract's, same speed | 359 degrees at 0 s | one | 324 degrees |

## Videos

| Name | Video | Picture |
| ---- | ----- | ------- |
| A | [RotMG - All Moonlight Village phases No Hit](https://www.youtube.com/watch?v=0B3Z28PFib8), Lucas Gomes, 2023-04-18 | 1920 x 1080, 60 fps; the camera never turns; few players; every phase, cut together |
| B | [Moonlight Village Flame Guide](https://www.youtube.com/watch?v=sNPP47ITGOE), ity, 2026-02-20 | 1920 x 1080, 60 fps; the camera turns in many phases; every phase |

Both show the real client: its interface, its voice lines and Exalt's later phases. Times such as "T 7.1" count from the phase's first shot. Nearly all numbers come from A, because its camera is still; B was used to see whether a thing happens again. The right side of A is partly under the interface, and a fight 15 tiles wide does not fit its picture, so a shot missing there proves nothing.

**How a volley was measured.** Every shot drawing was found in the frames, joined into tracks and put on the arena's floor. Then the shot's own movement (from the object XML) was fitted backwards, which gives the moment, the place and the angle of its launch. Uncertainty: 0.03 s, 0.1 tiles, 1.5 degrees. A drawn shot floats 0.5 tiles above its place on the floor, and that is corrected.

## Sizes

Measured first, because other work waits for them.

| Rule in [the plan](moonlight-village-plan.md#sprite-sizes) | Real game | Rule gives | Verdict |
| --- | --- | --- | --- |
| Shot of an 8x8 sheet: `pixelsPerTile = 1057 / Size` | **1000 / Size** (0.5% uncertainty) | every shot 5.4% too small in tiles | change the constant |
| Shot of a 16x16 sheet: `2079 / Size` | **2000 / Size** (0.5%) | every shot 3.8% too small | change the constant |
| Character: `cellsPerTile = 1018 / Size` | **1000 / Size** (0.5%) | 1.8% too small | change the constant |
| Arena: 15 x 18 tiles | **15 x 19 tiles**, centred on the fight centre, without its four corner tiles | one row missing | `halfHeightTiles: 9.5` |

One cell of an 8x8 sheet is 0.1 tiles at `Size` 100, one cell of a 16x16 shot sheet is 0.05 tiles, and one cell of a character is 0.1 tiles. These are exact round numbers within the uncertainty, in two videos with different zoom.

### How The Sizes Were Measured

- **Scale.** Video A shows the floor's lattice repeating every 50.0 pixels (Fourier peak 49.95 across, 50.03 down), so 1 tile is 50.0 +- 0.1 pixels. Video B has 66.5 +- 0.3 pixels per tile. Neither camera tilts; A's never turns.
- **Shots.** In video A, up to 30 separate shots were taken from each of 10 frames of 24 phases. The client's own pixel grid was drawn over each one, and its scale, turn and place were changed until it fitted best. Only fits with a correlation above 0.9 count: 2,134 shots from 8x8 sheets and 333 from 16x16 sheets. The median cell is 5.005 pixels x `Size` / 100 (constant 999, spread 0.8%) and 2.493 pixels x `Size` / 100 (constant 2006, spread 0.7%).
- **Control.** The fitted sizes fall on the `Size` values of the object XML and on nothing between them, so the extract's sizes are the real ones. In video B a Flower Star of size 120 measures 7.99 pixels a cell: 0.1001 tiles at size 100, the same rule.
- **Dancers.** Between two phases, with nothing in front of them, a cell of Miko, Kaguya and Genji (`Size` 140) measures 6.98, 6.98 and 6.99 pixels: 7.00 is 1000 / 140.
- **The lantern** (`Size` 110) measures 5.43 pixels a cell in 5 clear frames (5.37 to 5.52), so it follows the character rule too.

### What To Use

| Drawing | Opaque cells (wide x high) | Real size in tiles | Our rule gives |
| ------- | -------------------------- | ------------------ | -------------- |
| Miko, front, idle | 10 x 16 | 1.40 x 2.24 | 1.38 x 2.20 |
| Kaguya, front | 9 x 15 or 16 | 1.26 x 2.10 to 2.24 | 1.24 x 2.06 to 2.20 |
| Genji, front | 10 x 15 | 1.40 x 2.10 | 1.38 x 2.06 |
| The lantern | 8 x 12 | 0.88 x 1.32 | not drawn to a rule |
| Large Cherry Petal, 140 | 11 x 11 | 0.77 x 0.77 | 0.74 |
| Leaf Scythe, 90 | 8 x 8 | 0.72 x 0.72 | 0.68 |
| Flower Bolt, 80 / 90 / 100 | 8 x 8 | 0.64 / 0.72 / 0.80 | 0.61 / 0.68 / 0.76 |
| Static Ball, 100 | 8 x 8 | 0.80 x 0.80 | 0.76 |
| Water Twirl, 100 | 8 x 8 | 0.80 x 0.80 | 0.76 |
| Sonic Boom, 180 | 11 x 11 | 0.99 x 0.99 | 0.95 |

**The player.** A player's cell is 0.1 tiles as well: 6.8 pixels in video B, where the skin is 7 cells wide and 8 high, or 0.7 x 0.8 tiles. The character in the owner's screenshot is 26 pixels wide at that picture's 43.3 pixels per tile: 6 cells, 0.6 tiles. Ours is 0.556 x 0.467 tiles.

The old constants came from dividing by our player's 0.556 tiles as if it were the real width. Two conventions are possible, and the port should take the first:

1. **True in tiles: 1000, 2000 and 1000.** Speeds, distances between shots, the arena and the boss's path are all in tiles, so only these constants keep the gaps between neighbouring drawings as wide as in the real game.
2. True against the player's width: 1080, 2160 and 1080, for a 6-cell player drawn 0.556 tiles wide. Everything would then be 7% smaller than the gaps it is measured against.

### The Arena

The floor without fog is 15 tiles wide and **19** tiles high. In video A, tile borders (the steps of the light) lie 750 pixels apart across and 950 down, and the fight centre (the point Miko's petals leave from, see below) is the exact middle. The extract agrees: its unfogged floor is x 115 to 129 and y 104 to 122, both ends included, around (122.5, 113.5). [The source record](moonlight-village.md#the-arena) counted the last row as a border. All four corner tiles are outside, not only the two northern ones.

## The Lantern's Clock

The bar has 30 steps. The time each one lights was read in five lantern phases of video A, with the player's and the lantern's places at that moment.

| What | Real game | Extract | Ours | Verdict |
| ---- | --------- | ------- | ---- | ------- |
| A step, far from the lantern | 2.0 s (seen at the start of Beauty and Bloom, the player 7 to 8 tiles away) | 2.0 s | 2.0 s | agrees |
| A step, close to it | 1.20 s, in all five phases | 1.2 s | 1.0 s | ours is 17% too fast |
| The close radius | best fit 2.75 for all five together; 2.5, 2.5, 2.25, 2.9 and 2.6 alone. 1.75 fits 43% worse | 1.75 | 1.75 | **2.5 tiles** |
| The middle zone, 1.8 s a step within 3.5 tiles | could not be told apart: the players were almost never in it | 3.5 | none | open |
| A delay before the faster clock | none seen, at most 0.3 s | none | 1 s in, 0.5 s out | remove it |

## Dancer Miko

T counts from the phase's first shot. "n" is the number of volleys or shots measured. All numbers are from video A unless B is named.

### Miko's Pool

The extract draws one of four patterns for Falling Petals, Floral Burst and Nature's Cycle, and gives Youthful Spring the corner leaves always. In the recordings the corner leaves are in the pool too, and Youthful Spring draws from it like the others.

| Phase | Video A | Video B |
| ----- | ------- | ------- |
| Falling Petals | corner leaves | corner leaves |
| Floral Burst | petal circle | not told |
| Nature's Cycle | petal circle | not told |
| Youthful Spring | petal circle | corner leaves |

| Pattern | Real game | Extract | Verdict |
| ------- | --------- | ------- | ------- |
| Petal circle (Helper A 22) | two emitters on opposite sides of a 12-tile circle, one petal each toward the centre every 0.61 s, 22.9 degrees further each time (37.8 degrees a second); first at T 7.1 and 8.05 (n > 60) | 0.6 s, 38.2 degrees a second, first at 7 and 8 | agrees |
| Corner leaves (Helper A 21, B 5, C 1, D 1) | a random corner every 2.41 s: 4 triples, 0.2 s apart, 30 degrees between leaves; first at T 8.12, then 10.53, 12.96, 15.36, 17.91, 20.16, 22.59, 25.09, 27.43 | the same, but only in Youthful Spring and, with two triples, in Bloom | the pattern agrees, its place does not |
| The flower stars, the turning leaves and the double spike rings | in neither video | three of the four draws | could not be seen |

### Beauty Is Solitary (shipped)

A: 917.3 to 958.5 s. B: 631 to 667 s.

| What | Real game | Extract and ours | Verdict |
| ---- | --------- | ---------------- | ------- |
| Petal rings | 5 clockwise and 5 counter-clockwise petals every 0.604 s from T 0 | the same, 0.6 s | agrees |
| Turn from ring to ring | 39.45 degrees (the same as -32.55, as a ring repeats every 72) | 39 and -33 | 0.45 degrees a ring too little |
| First angle, from 0 to 72 | 40 to 45 clockwise, 4.5 to 11 counter-clockwise: 36 apart | 18 and 54: 36 apart | another start; one video, so it can be random |
| Bolts | every 1.41 s from T 8.04, one from each of 4 emitters, of a kind that changes at random | five attacks of 4 bolts with periods of 2.8 and 4.2 s | **2.4 times too many** |
| The emitters' circle | 12 tiles, -20.3 degrees a second, aimed at the centre | the same | agrees |
| Leaf fans, top and bottom | 3 leaves 15 degrees apart every 0.8 s from each corner | the same | agrees |
| Leaf fans, sides | the same every 1 s, first at 1 s | the same | agrees |
| A fan's bearing | anywhere within 17.5 degrees of its middle | extract the same; ours one of five | ours is coarser |
| Lantern circle | **5.0 tiles**, 20.1 degrees a second, clockwise; bearing 143 at T 0 (10 readings) | 4.8 tiles, 20.1, bearing 323 | radius too small; opposite start |
| Lantern's light | grey and dim until about T 10, then bright yellow | not drawn so | small |
| Miko | stands at the centre | the same | agrees |
| The other two dancers | walk around the arena's edge in both videos | extract: only in damage phases; ours: absent | small; no shot of theirs was seen here |
| Length | 41.2 s, the player close most of the time | 36 s close, 60 s far; ours about 31 s close | follows from the clock |

**What each row of "Differences From The Source" needs**, in [the source record](moonlight-village.md#differences-from-the-source):

| Ours | Exact change |
| ---- | ------------ |
| The clock runs 2 times as fast after 1 s in the zone | 5/3 times as fast, at once, within 2.5 tiles. The engine needs a multiplier that is not a whole number |
| Bleeding is cured within 1.75 tiles | at least 2.5, as the zone is wider. The real radius of the cure could not be seen |
| A leaf fan takes one of five bearings | one random turn for the whole fan, from -17.5 to 17.5 degrees |
| The petals' curve is a chain of legs | none: within 0.05 tiles the drawn path is the same |
| The lantern walks straight to its ring | radius 5.0; at T 4 it was already on the ring. Its first 2 s could not be read |
| Bodies are 0.45-tile octagons | not measured: a recording without hits gives no contact to measure. See [the hitbox evidence](hitbox-evidence.md) |
| No health, voice lines, flames or loot | the voice lines and the coloured flames around the arena are there in both videos. No effect on dodging |

And the two that the record does not list: the bolts, and the sizes (a petal 0.77 tiles, not 0.74; a leaf 0.72, not 0.68).

### Life's Everlasting Bloom

A: 961.3 to 1000.2 s.

| What | Real game | Extract | Verdict |
| ---- | --------- | ------- | ------- |
| Inner rings (Helper 1 18) | 10 petals, 36 degrees apart, every 1.01 s from T 1.6, from one of 3 emitters on 2.75 tiles, 36.5 degrees a second | the same | agrees |
| Outer rings (Helper 2 17) | the same from one of 5 emitters on 9 tiles, -18 degrees a second | the same | agrees |
| Scythes (Miko 25) | 8, 45 degrees apart, every 0.606 s from T 8.08, turning 18 to 22 degrees and back | 0, 18 | agrees |
| Corner leaves | a random corner every 2.41 s; two triples **0.61 s** apart (1.17 and 1.78, 3.53 and 4.22, 8.46 and 9.07, 10.87 and 11.48, 13.30 and 13.92, 18.06 and 18.69) | 0.4 s apart | use 0.6 |
| Lantern circle | **5.5 tiles**, 13.0 degrees a second, bearing 148 at T 0 | 5.1 tiles, 13, bearing 80 | radius too small |
| Miko's circle | 0.8 tiles, -53.8 degrees a second | 0.78, -53.8 | agrees |

### Vestiges Of Bygone Seasons

A: 1003.6 to 1041.4 s.

| What | Real game | Extract | Verdict |
| ---- | --------- | ------- | ------- |
| Spikes outward (27) | 3, 25 degrees apart, every 0.4 s; seen from T 11 | the same from 9.4 | agrees; its first second was hidden |
| Spikes toward the centre (27) | every 2.6 s: 3, then 2 after 0.4 s, and from T 9.4 on 3 more after 0.8 s (11 groups) | the same | agrees |
| Miko's circle | 5.5 tiles, 31.25 degrees a second, clockwise | 5.45, 31.2 | agrees |
| Where it starts | she walks left first, to (-5, 0) | up, to (0, -5.4) | another start |
| The drops from the top edge, the lantern's path | not measured | random intervals; a circle | open |

### Nature's Cycle

A: 817.8 to 847 s.

| What | Real game | Extract | Verdict |
| ---- | --------- | ------- | ------- |
| Miko's circle | 6.2 tiles, **counter-clockwise**, 27.7 degrees a second | 6.1 tiles, clockwise, 27.7 | direction drawn at random |
| Resting petals (22) | two every 0.6 s, each pair turned 15 to 16.5 degrees back | 16.7 | agrees |
| Star rings (23, 24) | 10 and 10 every 1.415 s | 1.4 s | agrees |
| Outer spiral (Helper 1 17) | 5 scythes on 7 tiles every 0.2 s, 5 degrees further each time | the same | agrees |
| Inner spiral (Helper 1 16) | 3 arms from the centre, 49.5 degrees a second, at 324 degrees at T 0 (n 327) | 50, at 359 | speed agrees, the start is 35 degrees off |

### Falling Petals

A: 750 to 779 s.

| What | Real game | Extract | Verdict |
| ---- | --------- | ------- | ------- |
| Columns | x -6.6, -2.2, 2.2, 6.6 at 0 s and -4.4, 0, 4.4 at 1.2 s, every 2.415 s | the same, 2.4 s | agrees |
| Star ring with warning | the triangles at about T 5.2, the stars at 5.7, every 3.8 s | 5.0 and 5.6, every 3.8 s | agrees |
| Scythes (21) | 5 around her, first at about T 2.3, then about every 0.8 s (seen) | 2.2, then 0.8, 0.8, 0.8, 1.4 | agrees as far as seen |
| Her walk | 2.0 to 2.5 tiles a second, up to 5.5 tiles from the centre | 2.5 tiles a second, 1.8 to 3.6 tiles | **goes further out** |

### Floral Burst

A: 782.5 to 815 s.

| What | Real game | Extract | Verdict |
| ---- | --------- | ------- | ------- |
| The cycle of warning, fan, warning, wall | 6.46 s | 6.4 s | agrees |
| Fan and wall: counts, angles, offsets | as in the extract, laid over the picture | - | agrees |
| The wall of the 4th cycle | at T 24.6 | dropped, as the script stops at 23 s | do not stop |

### Youthful Spring

A: 882.2 to 911 s.

| What | Real game | Extract | Verdict |
| ---- | --------- | ------- | ------- |
| Miko's circle | 5.0 tiles, 31.5 degrees a second, clockwise, bearing 315 at T 0 | 4.9, 31.6, bearing 277 | agrees; another start |
| Spikes (27): cadence | every 0.81 s from T 2.98 | 0.8 from 3.0 | agrees |
| Spikes: angles from her bearing | **-18, 0, 18 and 162, 180, 198** (22 volleys: at bearing 183 they flew to 345, 3, 21 and 166, 183, 201) | 160, 178, 196, 214, 232, 250 | wrong in the extract |
| Resting petals (22) | one every 0.6 s on her circle, 19 degrees apart | the same | agrees |
| Rings from the centre | 4, 6, 8, 6 petals of one kind and 5, 7, 7, 5 of the other, each every 1.21 s, 0.6 s apart | the same | agrees |
| Corner leaves | none in A; there in B | always | in the pool |

### What The Extract Lacks

- **Wonderous Blossom**, a damage phase of Miko, is in both videos (A 851 to 880 s, B 382 to 400 s).
- **Her finale**, "Petals carried by the Wind", is a fight of its own in both videos and not a repeat of her first lantern phase.
