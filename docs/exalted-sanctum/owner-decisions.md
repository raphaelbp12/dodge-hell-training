# Owner Decisions Of The Moonlight Village Run

This file lists every open decision of the run, so you can decide later.
The run goes on with the default of each point.
Answer with the number and the letter, for example `1B`.

## Summary

| # | Question | Default in the run | Recommended |
| - | -------- | ------------------ | ----------- |
| 1 | Hit body of the dancers' and Umi's shots | A: 0.45 | C if exactness matters most, else A |
| 2 | The player's hitbox | keep 0.556 x 0.467 | keep |
| 3 | The player's drawing | unchanged | unchanged |
| 4 | Scale of shot sprites | 1057 / Size | 1057 until you say otherwise |
| 5 | Umi's five missing phases | not built | see point 5 |
| 6 | Umi's phase order | fixed (D46 deferred) | keep fixed |
| 7 | True Umi | not built | not built |
| 8 | The Climax of the last phase | not built | needs a number |
| 9 | Her poses, lantern, flames, warning sign | not drawn | draw later |
| 10 | The lantern's clock (E17) | one zone, 1.75 tiles, 2 times | data-only |
| 11 | Fog that hurts at the edge | a wall | wall |
| 12 | Conditions and healing between phases | none | none |
| 13 | Miko's finale (MV-3) | left out | left out |
| 14 | Previous dancer joins damage phases (MV-4) | no | no |
| 15 | Random start angle, shared angles (E10, E11) | data-only | data-only |
| 16 | Harmless warnings (E12) | data-only | data-only |
| 17 | Spin, animation, transparency (E16) | data-only | data-only |
| 18 | A boss who leaves the arena (E15) | data-only | data-only |
| 19 | Never the same corner twice | can repeat | data-only |
| 20 | Umi rows with no source | see list | your call |

## Hitboxes and sizes

### 1. Hit body of the dancers' and Umi's shots

Which size should these shots hit with?

- Today: our player's hitbox is 0.556 x 0.467 tiles (beveled octagon, centred; the owner cut its height to 60% on 2026-12-16). Shot body is 0.45: hits from 0.503 sideways and 0.458 up and down, 85% of the source's area.
- Real game: in the extract a shot is a point. It hits within 0.5 tiles of the player on both axes, whatever its sprite. Together a square of 1.0 x 1.0 tiles.
- Umi's shots, as shipped before this run, hit by their drawing: up to 0.81 tiles away for a flame spear. A, B and C are all much smaller than that.

Options:

- A. Keep 0.45 (default). Hits from 0.503 sideways, 0.458 up and down. Touches the dancers and Umi.
- B. 0.50. Hits from 0.528 sideways, 0.484 up and down, 94%. Touches the dancers and Umi.
- C. Engine change: an exact 1.0-tile square for these fights, 100%. Touches the dancers and Umi.

Recommended: C if exactness matters most (you said the hitbox is what matters), else A.
Default in this run: A.

### 2. The player's hitbox itself

Keep it, or change it? It is shared by every fight.

- Today: 0.556 x 0.467 tiles.
- Real game: the player's own size does not matter there. The 1.0-tile square does.

Options:

- A. Keep 0.556 x 0.467 (default). Nothing changes in any fight.
- B. Another size you name. Every fight changes.

Recommended: A.
Default in this run: A.

### 3. The player's drawing

Draw the player at the real game's size?

- Today: 0.556 tiles wide.
- Real game: 0.7 to 0.83 wide with weapon, 0.8 tall (recordings).
- Drawing only, hitbox unchanged. Touches every fight.

Options:

- A. Unchanged (default).
- B. Match the recordings. The player looks bigger in every fight.

Recommended: A.
Default in this run: A.

### 4. The scale of shot sprites

Which scale should sprites use?

- Today: the plan uses 1057 / Size (2079 / Size for 16x16 sheets), scaled to our player's width.
- Real game: recordings of Umi fit 1000 / Size in real tiles. Our sprites are drawn 5.7% smaller than in the real game, measured in tiles.
- Drawing only.

Options:

- A. 1057 (default). Shots look slightly smaller than the real game.
- B. 1000. Shots look as big as the real game, so bigger beside our player.

Recommended: A.
Default in this run: A.

## Umi: what stays missing

### 5. Five more phases

Build Spirited Away, Playful Chase, Light Show, Fireworks Display and Bright Flares?

- Today: Umi has four phases.
- Real game: they exist (umi-review row 36).

Options:

- A. Not built in this run (default).
- B. Build them in a later run. Umi gets longer.

Default in this run: A. This is the orchestrator's default, not your decision.

### 6. Phase order

Random order, or fixed?

- Today: fixed. Rage comes before Remembrance.
- Real game: the first five come in a changing order, then Rage, then the last phase. Random order is deferred item D46.

Options:

- A. Fixed (default).
- B. Promote D46: random order for the first five.

Recommended: A.
Default in this run: A.

### 7. True Umi

Build her?

- Today: missing. Real game: she exists (umi-review row 36).

Options:

- A. Not built (default).
- B. Build later.

Recommended: A.
Default in this run: A.

### 8. The Climax of the last phase

Add it?

- Today: missing. Wiki: the fire rate of all attacks increases. No source gives a number.

Options:

- A. Not built (default).
- B. Build it once footage or you give a rate. It needs engine work 2.1 first.

Recommended: A.
Default in this run: A.

### 9. New drawings

Draw her poses, the visible lantern, the two flames of Remembrance and the warning sign?

- Today: not drawn (umi-review 3.1 and 3.2).

Options:

- A. Not drawn (default).
- B. Draw them later.

Recommended: B, after the sizes are settled.
Default in this run: A.

## Rules shared by the village's fights

### 10. The lantern's clock (E17)

Build the real clock?

- Today: one zone of 1.75 tiles at 2 times.
- Real game: 1.67 times as fast within 1.75 tiles and 1.11 times within 3.5.
- Data-only loses the outer band. The best case is about 5.5 s shorter. Touches every lantern phase of the three dancers.

Options:

- A. Data-only (default).
- B. Engine: a fraction and a second radius.

Recommended: A.
Default in this run: A.

### 11. Fog at the edge that hurts

Fog (25 damage, Sick) instead of a wall?

- Today: a wall. Real game: fog, and the player can walk into it (umi-review row 40).

Options:

- A. Wall (default). Nobody gets hurt at the edge.
- B. Fog. Walking out costs health. Touches every fight of the village and Umi.

Recommended: A.
Default in this run: A.

### 12. Conditions and healing between phases

Add them?

- Today: none. Sick lasts the whole attempt for Umi.
- Real game: Stunned (it does not exist in our engine), In Combat, and 3 s of healing after a phase (umi-review rows 38 and 39).

Options:

- A. None (default).
- B. Add healing and Energized for 3 s between phases.

Recommended: A.
Default in this run: A.

### 13. Miko's finale (MV-3)

Build one?

- Today: left out. The extract repeats a lantern phase. The wiki describes another fight.

Options:

- A. Left out (default).
- B. Repeat the lantern phase, as the extract does.
- C. Build the wiki's fight.

Recommended: A.
Default in this run: A.

### 14. The previous dancer joins in damage phases (MV-4)

Should the dancer before join in?

- Today: no. A second boss on screen is a feature of its own.

Options:

- A. No (default).
- B. Yes. Needs a feature built first.

Recommended: A.
Default in this run: A.

## Small engine improvements

Each lets data follow the script more closely. Default for all: the data-only way.

### 15. Random start angle for full rings (E10) and shared random angles (E11)

- Today: `spread`s or helpers with a random heading. Angles between the steps are 2.5 to 15 degrees apart.
- Options: A. Data-only (default). B. Engine: read the drawn entry's phase, and add a named draw for angles.
- Recommended: A. Default: A.

### 16. Harmless warnings (E12)

- Today: a harmless moving shot counts as a hit of 0. The data-only way flies the warning at an even speed.
- Options: A. Data-only (default). B. Engine: `harmless` on a bullet.
- Recommended: A. Default: A.

### 17. Spin on curving shots, animated and half-transparent sprites (E16)

- Today: no spin there, one still frame. Looks only.
- Options: A. Data-only (default). B. Engine: spin on every motion, frames in an appearance.
- Recommended: A. Default: A.

### 18. A boss who leaves the arena (E15)

- Today: the boss stops at the wall and stands up to 2.2 tiles nearer. Touches Crashing Waves, Surging Rapids, Downpour on the Barren Fields.
- Options: A. Data-only (default). B. Engine: an enemy that ignores the wall.
- Recommended: A. Default: A.

### 19. "Never the same corner twice in a row"

- Today: ours can repeat a corner. Miko's script never does.
- Options: A. Data-only, can repeat (default). B. Engine rule against a repeat.
- Recommended: A. Default: A.

## Umi: sources are silent

### 20. Rows labelled owner's choice in umi-review.md

Each needs your value. Until then the shipped value stays.

- Row 44, the pause before a phase. Today: 3 s before Rage, Remembrance and the Finale, none before Procession, on the survive clock. UP plays 3.05 s of her transformation before any phase, off the clock. W is silent.
- Row 45, the player's start. Today: (0.5, 4). UP has (0, 2), US has (0.5, 4), X's dancers 4 south.
- Row 46, the player's health and speed. Today: 775 HP, 7.06 t/s. No source fixes them. UP's defaults are 1,000 and 7.73.
- Phase `cage-10`, shot cadence. Today: every 0.4 s from 0.2 s. It matches UP. W's table for this phase lists only the 9 and 11 rings.

Default in this run: keep the shipped values.

## Decided

- Rests between phases are never shown as a phase (MV-15).
- The order of sources: the extract first, the wiki complements it (MV-14).
- Nothing is read as known; every value is challenged (MV-13).

## To be added

The disagreements between the extract and the recordings for Miko, Kaguya and Genji, once `dancers-footage.md` is finished.
