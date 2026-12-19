# Owner Decisions Of The Moonlight Village Run

This file lists every open decision of the run, so you can decide later.
The run goes on with the default of each point.
Answer with the number and the letter, for example `2B`.
Number 1 is decided (MV-16); the other numbers stay as they were.
**Read 22 first.** It is the biggest one: the recordings disagree with the extract in about 20 places.

## Summary

| # | Question | Default in the run | Recommended |
| - | -------- | ------------------ | ----------- |
| 22 | Extract against recordings | A: the extract everywhere | B for fixed patterns |
| 23 | Patterns the extract lacks | A: leave out | A |
| 2 | The player's hitbox | keep 0.556 x 0.467 | keep |
| 3 | The player's drawing | unchanged | unchanged |
| 4 | Scale of sprites | 1057, 2079, 1018 / Size | B: 1000, 2000, 1000 |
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
| 20 | Umi rows with no source (start, health) | keep shipped | your call |
| 21 | Where a boss can be struck | A: moved up | A |
| 24 | Umi's 288 s and Rage third, in the Challenge too | A: keep | A |
| 25 | The lantern's radius 2.4 (Umi Practice alone) | A: 2.4 | A |

## Extract against recordings (most important)

### 22. Where the recordings disagree with the extract

Where the real game's recordings disagree with the extract's script, which one do the dancers follow?

- The extract's shot values are the real client's. Its choreography is one author's recreation.
- The recordings are the real game. But most numbers come from one video (A), and some may be random choices seen once.

Options:

- A. The extract everywhere (default, from MV-14).
- B. The recordings wherever they measured something.
- C. The recordings only where both videos show it, the extract elsewhere.

Recommended: B for what is a fixed pattern, because the aim is the real fight.
Default in this run: A.

Miko (real value against the extract's):

- Beauty is Solitary, bolts (already wrong in the shipped fight): 2.8 a second against our 6.7.
- Youthful Spring, spikes: two opposite fans of 3 (-18, 0, 18 and 162, 180, 198) against one fan of 6.
- Falling Petals, her walk: up to 5.5 tiles from the centre against 1.8 to 3.6.
- Nature's Cycle: counter-clockwise in A against always clockwise; inner spiral starts at 324 degrees against 359.
- Floral Burst: a 4th wall at 24.6 s; the extract stops at 23 s.

Genji:

- Downpour: red splashes, about 23 a second over the whole floor; the extract has none.
- Converging Tides, rain: 4 drops straight down every 1.2 s against three circling streams.
- Unyielding Water, columns from top and bottom: five sets of their own against the rows' list.
- Surging Rapids, aim of his fans: 131 to 180 degrees against always 139.
- Crashing Waves, first wall: T 3.8 from any side against T 2.9 from left or right.

Kaguya:

- Light within the Storm, lantern: -12.1 degrees a second on 5.5 tiles against -5.4 on 5.3.
- Sonic Projection, her rings: from T 0 against 1.22 s.
- Unfaltering Drums, aim: random within 6 degrees of -120 and 170 against two fixed aims.
- Wisps: from T 5.8 with mirrored lines against from 8.0.
- Chorus, gold rings: a random emitter against in turn.

Every dancer:

- Extra patterns of a damage phase are drawn from a pool shared by all that dancer's damage phases; the extract ties them to one phase.
- The lantern's close zone is 2.5 tiles against 1.75 (already wrong in the shipped Beauty is Solitary).
- The clock is 1.67 times as fast in the zone against our 2 times, with no delay (already wrong in the shipped Beauty is Solitary).
- Orbit radii are round numbers a little wider than the extract's (already wrong in the shipped Beauty is Solitary).

Full tables, with confidence and what to use: [dancers-footage.md](dancers-footage.md).

### 23. Patterns and phases the extract lacks

Build what the real game has and the extract does not? Wonderous Blossom, Static Circuit, As the Sky Falls, Foaming Pools, Miko's own finale, Genji's ice shards and red splashes.

Options:

- A. Leave out (default).
- B. A later plan, built from the recordings.

Recommended: A.
Default in this run: A.

## Hitboxes and sizes

### 2. The player's hitbox itself

Keep it, or change it? It is shared by every fight.

- Today: 0.556 x 0.467 tiles.
- Real game: the player's own size does not matter there. The 1.0-tile square does. With MV-16 the player's own hitbox no longer matters in these four fights.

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

- Today: the plan uses 1057 / Size for 8x8 sheets, 2079 / Size for 16x16 sheets and 1018 / Size for characters, scaled to our player's width.
- Real game: the recordings of the dancers and of Umi, four videos, measure 1000 / Size for 8x8 sheets, 2000 / Size for 16x16 and 1000 / Size for characters, within 0.5%. Our sprites are drawn 1.8% to 5.4% smaller than in the real game, measured in tiles.
- Drawing only.

Options:

- A. The plan's 1057, 2079 and 1018 (default). Sprites look slightly smaller than the real game.
- B. 1000, 2000 and 1000. Sprites are as big as the real game, so bigger beside our player.

Recommended: B.
Default in this run: A.

### 21. Where a boss can be struck

Where should the area that the player's weapon hits sit?

- Real game: in the extract the area is 2.0 x 2.0 tiles centred on her position, near her feet.
- MV-11: the area is moved up to cover her sprite.
- Size: the extract's 2.0 x 2.0 fits Miko. Genji gets 1.5 x 2.0, because the plan does not let the area be wider than his sprite. Kaguya gets 1.0 x 2.0, because a wider body is stopped by the arena's wall in her phase 1.

Options:

- A. Moved up (default).
- B. The extract's place, near her feet.
- C. The full 2.0 x 2.0 for all three. It needs an enemy that ignores the walls (E15) and an exception to the 35% rule.

Recommended: A.
Default in this run: A.

## Umi: what stays missing

### 5. Five more phases

Build Spirited Away, Playful Chase, Light Show, Fireworks Display and Bright Flares?

- Today: Umi has four phases.
- Real game: they exist, seven phases a fight (umi-review row 44). The five were not measured.

Options:

- A. Not built in this run (default).
- B. Build them in a later run. Umi gets longer.

Default in this run: A. This is the orchestrator's default, not your decision.

### 6. Phase order

Random order, or fixed?

- Today: fixed. After C4 the order is Procession, Remembrance, Rage, Finale, as in the real fight (umi-review row 45, built).
- Real game: the first five come in a changing order, then Rage, then the last phase (row 46). Random order is deferred item D46.

Options:

- A. Fixed (default).
- B. Promote D46: random order for the first five.

Recommended: A.
Default in this run: A.

### 7. True Umi

Build her?

- Today: missing. Real game: she exists (umi-review row 44; the wiki adds her).

Options:

- A. Not built (default).
- B. Build later.

Recommended: A.
Default in this run: A.

### 8. The Climax of the last phase

Add it?

- Today: missing (umi-review row 9). Wiki: the fire rate of all attacks increases. No source gives a number; the recordings saw the explosions keep their 3.6 s beat until 37 s.

Options:

- A. Not built (default).
- B. Build it once footage or you give a rate. It needs engine work 2.1 first.

Recommended: A.
Default in this run: A.

### 9. New drawings

Draw her poses, the visible lantern, the two flames of Remembrance and the warning sign?

- Today: not drawn (umi-review rows 31, 35 and 36). The build spec lists them as medium work: drawings, a pose per phase, two companions in Remembrance.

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

- Today: a wall, and the four corner tiles of the room are safe floor. Real game: fog (25 damage, Sick, Silenced), and the player can walk into it (umi-review row 50).

Options:

- A. Wall (default). Nobody gets hurt at the edge.
- B. Fog. Walking out costs health. Touches every fight of the village and Umi.

Recommended: A.
Default in this run: A.

### 12. Conditions and healing between phases

Add them?

- Today: Sick only, for the whole attempt. C4 adds Pet Stasis, Silenced and Drought (umi-review row 47, built).
- Real game: Stunned (it does not exist in our engine), In Combat (row 48), and 3 s of Healing and Energized after a phase (row 49). These three are still not built.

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

- Row 58, the player's start. Today: (0, 3). UP has (0, 2). X, W and R are silent.
- Row 59, the player's health and speed. Today: 775 HP, 7.06 t/s. No source fixes them. UP's defaults are 1,000 and 7.73.
- Row 43, the scale of every shot: see decision 4.

Default in this run: keep the shipped values.

### 24. Umi's length and the place of Rage

Umi's fight is now 288 s of clock: 4 phases of 72 s, plus rests of 4.5 s (umi-review rows 53 and 55). Rage moved from second to third place (row 45), also in the Challenge playlists. Her old Challenge runs start again from zero.

Options:

- A. Keep the new length and order in the Challenge playlists too (default).
- B. Restore the old order there (Rage second) and keep the new phases.

Recommended: A.
Default in this run: A.

### 25. The lantern's radius for Umi

The radius is 2.4 tiles instead of 3 (umi-review row 51). It rests on Umi Practice alone. X, W and the recordings do not say.

Options:

- A. 2.4 tiles (default).
- B. Restore 3 tiles.

Recommended: A.
Default in this run: A.

## Decided

- Rests between phases and the pause before a phase (old decision 20, row 44, now umi-review rows 55 and 56): built as MV-15's `restSeconds`, 4.5 s, with no pause inside a phase, as the recordings show.
- The shot cadence of Umi's `cage-10` (old decision 20): built from the recordings, 0.408 s from the start of the phase, with the middle ring half a beat later (MV-13, MV-14; rows 10 and 27).
- The extract's exact hit square, MV-16: best evidence, not proven for the current client. See [hitbox-evidence.md](hitbox-evidence.md).
- Rests between phases are never shown as a phase (MV-15).
- The order of sources: the extract first, the wiki complements it (MV-14).
- Nothing is read as known; every value is challenged (MV-13).

