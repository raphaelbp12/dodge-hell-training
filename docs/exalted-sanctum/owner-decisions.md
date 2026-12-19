# Owner Decisions Of The Moonlight Village Run

This file lists every open decision of the run, so you can decide later.
The run goes on with the default of each point.
Answer with the number and the letter, for example `2B`.
No point must be answered for the run to go on. Numbers 1 (MV-16), 4 (MV-19), 10, 13, 18, 19, 21, 22 and 23 (MV-17) are decided and built in the first pull request (Umi and Miko); the other numbers stay open. Sage Genji and Drummer Kaguya come in the second pull request, and so do the parts of 13, 18, 19 and 21 that concern them.

## Summary

| # | Question | Default in the run | Recommended |
| - | -------- | ------------------ | ----------- |
| 2 | The player's hitbox | keep 0.556 x 0.467 | keep |
| 3 | The player's drawing | unchanged | unchanged (the client draws it 0.8 x 0.8 tiles) |
| 4 | Scale of sprites | decided (MV-19): 1000, 2000, 1000 / Size | - |
| 5 | Umi's five missing phases | not built | see point 5 |
| 6 | Umi's phase order | fixed (D46 deferred) | keep fixed |
| 7 | True Umi | not built | not built |
| 8 | The Climax of the last phase | not built | needs a number |
| 9 | Her poses, lantern, flames, warning sign | not drawn (Miko's lantern is not drawn either, only its circles) | draw later |
| 11 | Fog that hurts at the edge (outside the floor) | a wall | wall |
| 12 | Healing and Energized for 3 s after a lantern phase | none | none |
| 14 | Previous dancer joins damage phases (MV-4) | no | no |
| 15 | Random start angle, shared angles (E10, E11) | data-only | data-only |
| 16 | Harmless warnings (E12) | data-only | data-only |
| 17 | Spin, animation, transparency (E16) | data-only; now partly built (spin on every drawing, tintChoices) | data-only; now partly built |
| 20 | Umi rows with no source (start, health) | keep shipped | your call |
| 24 | Umi's 288 s and Rage third, in the Challenge too | A: keep | A |
| 25 | The lantern's radius 2.4 (Umi Practice alone) | A: 2.4 | A |

## The extract says more than we build

The owner decided that the extract is always followed (MV-17). These open points still depart from it:

- 14: the previous dancer joins damage phases. The script has it; a second boss on screen is a feature of its own.
- 11: fog that hurts instead of a wall.
- 12: Healing and Energized for 3 s after a phase.
- 15, 16 and 17: chance between fixed steps and harmless warnings (E10, E11, E12) take the data-only way; looks (E16) are now partly built: spin on every drawing and `tintChoices`.
- The fixed phase order and variants (MV-2, MV-5): the script draws them at random.

Where the recordings differ from the extract: [dancers-footage.md](dancers-footage.md), information only.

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
- Real game: 0.7 to 0.83 wide with weapon, 0.8 tall (recordings). The owner's study of the recreation's client gives the number: the real player is drawn 0.8 x 0.8 tiles (a sprite of 8 pixels is 0.8 tiles; `WorldView.cs` 340, 1626).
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
Decided 2026-12-19 (MV-19): B. The recreation's client draws one 8x8 cell 0.1 tiles wide at Size 100 and one 16x16 cell 0.05 tiles; the data uses 1000, 2000 and 1000.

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

- Today: fixed. After C4 the order is Procession, Remembrance, Rage, Finale, as in the real fight (umi-review row 45, built). Miko's eight phases are fixed too (MV-2, MV-5); the script draws hers at random.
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

- Today: Umi's player has Sick, Silenced, Drought and Pet Stasis for the whole attempt (umi-review row 47, built). Miko gives Sick and Drought in her lantern phases only, none in a damage phase, and all four in the finale (built, MV-17). Her lantern heals 20 HP a second out to 3.5 tiles, which Sick blocks.
- Real game: Stunned (it does not exist in our engine), In Combat (row 48), and 3 s of Healing and Energized after a phase (row 49). These three are still not built. The lantern's Healing is built, as the script has it; the 3 s of Healing and Energized after a lantern phase is not: Miko's worth at most 60 HP.

Options:

- A. None (default).
- B. Add healing and Energized for 3 s between phases.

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

- Today: spin on every drawing (`spinDegreesPerSecond` on the appearance, whatever the shot's motion) and `tintChoices` are built; no transparency, and Autumn Leaves draws one of its six pictures. Looks only.
- Options: A. Data-only (default). B. Engine: frames in an appearance, transparency, a random picture (spin is built).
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

- 1: the extract's hit square is built (MV-16): `hitSquareHalfTiles` 0.5 on all 78 harmful shots of Umi and Miko, Beauty is Solitary included. Since MV-19 a shot that only touches the edge or a corner misses; the sweep over each fixed step stays.
- 4: built (MV-19): `pixelsPerTile` is 1000 / Size for 8x8 sheets and 2000 / Size for 16x16 sheets (the shots of both fights lie between 8 and 20), and a character has 1000 / Size cells per tile. A boss is drawn with its feet 0.5 tiles below its position, her shots 0.5 tiles higher (MV-19, feet rule).
- 22 (A), 23 (A): the extract is followed everywhere; patterns it lacks are not built (MV-17).
- 10: the lantern clock is built as the extract has it, 5/3 times within 1.75 tiles and 10/9 within 3.5, at once (E17, MV-17; `surviveZone.outer`); Bleeding is cured within 3.5 tiles.
- 13 (B): built: Miko's `phase-8-finale`, her first lantern phase once more for 60 s, with Sick, Drought, Pet Stasis and Silenced (MV-17). Eight phases, 425.6 s of clock, `dancer-miko-paladin-v2`.
- 18 (B): built for Miko: `ignoresWalls` on `miko-dancer` (E15, MV-17). Umi's boss walks inside the room.
- 19 (B): built: `volleyOrigins.neverRepeats` (E21 in engine-gaps.md, MV-17) in the corner attacks of Life's Everlasting Bloom and Youthful Spring.
- 21: built for Miko: a struck area of exactly 2.0 x 2.0 tiles centred on her position (MV-17); `looks.test.ts` tests it in place of the 35% rule.
- Rests between phases and the pause before a phase (old decision 20, row 44, now umi-review rows 55 and 56): built as MV-15's `restSeconds`, 4.5 s, with no pause inside a phase, as the recordings show.
- The shot cadence of Umi's `cage-10` (old decision 20): built from the recordings, 0.408 s from the start of the phase, with the middle ring half a beat later (MV-13, MV-14; rows 10 and 27).
- The extract's exact hit square, MV-16: settled. The owner considers the hitbox settled (2026-12-19) after a study of the recreation's client. Note: Exalt's own run-time formula was not read, while its data fits the same square. See [hitbox-evidence.md](hitbox-evidence.md).
- Rests between phases are never shown as a phase (MV-15).
- The order of sources: the extract first, the wiki complements it (MV-14).
- Nothing is read as known; every value is challenged (MV-13).

