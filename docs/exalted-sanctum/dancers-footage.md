# The Three Dancers In Recordings Of The Real Fight

Measured on 2026-12-19 from recordings of Realm of the Mad God Exalt, to check the Exalted Sanctum extract, our size rules and the shipped phase Beauty is Solitary. The extract's shot values come from the game client, but its choreography is one author's recreation. Nothing here was taken as known beforehand.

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
