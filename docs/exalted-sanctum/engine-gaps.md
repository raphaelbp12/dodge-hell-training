# Engine Gaps Of The Three Dancers

Written 2026-12-19 by the orchestrator from the sheets of [Miko](sheets/miko.md), [Kaguya](sheets/kaguya.md) and [Genji](sheets/genji.md). Each gap stands here once; "In the sheets" gives its number there, and the sheet holds the exact fields of the data-only way.

MV-10 of [the plan](moonlight-village-plan.md#decisions) decides: an engine change is made only for a row of "Suspected Gaps" or for MV-11 or MV-17, and only when the data-only way loses something a player would notice. Every other gap takes the data-only way, and what it loses is recorded as a difference in `moonlight-village.md`.

## Built By B

| # | Gap | In the sheets | Phases | Data-only way, and what it loses | Engine change | Decision |
| - | --- | ------------- | ------ | -------------------------------- | ------------- | -------- |
| E1 | Several attacks must use the same random place, such as a corner's warning and the shots that follow it | Miko G1, Kaguya G1, Genji G3 | Miko: Life's Everlasting Bloom, Youthful Spring. Others where their places are a random set | A fixed order of places. After a few attempts the order can be learned, so the warning no longer matters | An optional `drawGroup` name on `volleyOrigins.randomSets`: attacks of one enemy with the same name reuse the set drawn by the group's first volley of the beat | **Engine.** Listed ("Helpers that appear ... at a random corner") |
| E2 | A shot fired only while the player is in front of the shooter | Genji G5 | Crashing Waves, row 9 | Fire always: about 1.6 times as many of these shots, and standing to the side is no longer rewarded | An optional `playerWithinDegrees` on an attack, read at each shot; the burst ends when it is false | **Engine.** Listed ("An attack that fires only when the player is in front of it") |
| E3 | A struck boss's hit area is centred on her feet, where her shots leave, and misses her head | MV-11 | every damage phase | None without moving the origin of her shots | An optional vertical offset of an enemy's body | **Engine.** MV-11, replaced by MV-17. Built, but no fight uses it now: the struck area is the extract's 2.0 x 2.0 tiles centred on the boss |
| E15 | A boss who leaves the arena | Genji G7 | Crashing Waves, Surging Rapids, Downpour on the Barren Fields | the boss stops at the wall, 2.2 tiles nearer | an enemy that ignores the wall | **Engine.** MV-17 |
| E17 | The lantern's clock: 5/3 times within 1.75 tiles and 10/9 times within 3.5, at once; Bleeding cured within 3.5 | Miko G8, Genji G9, Kaguya G13 | every lantern phase | one zone of 1.75 tiles at 2 times | a fraction and a second radius | **Engine.** MV-17 |
| E21 | The corner attack never draws the same corner twice in a row | Miko's script | Life's Everlasting Bloom, Youthful Spring | a corner can repeat | a rule against a repeat in the random set | **Engine.** MV-17 |
| E19 | A rest of 5.4 s after a lantern phase and 5.2 s after a damage phase (7.3 s after Miko's Youthful Spring) | Miko G10, Genji G11 | every change of phase | An empty phase between two phases: it appears as a phase in the player's list | An optional `restSeconds` on a phase, for any encounter, never shown as a phase; when the primary's rest starts, its staged shots still in their first stage whose next stage does damage are removed unless their stage ends on that step, as the script's EndPhase clears the pending actions that are not yet due | **Engine.** MV-15, the owner's decision |
| E18 | The hit area is a square of 1.0 x 1.0 tiles that does not turn: a shot is a point and hits within 0.5 tiles of the player on both axes | Miko G9, Genji G12, Kaguya G12 | every shot | the 0.45-tile body of "Sprite Sizes": 0.503 tiles from the side against the source's 0.5; 85% of the area | one number, `player.hitSquareHalfTiles` (it was a per-projectile field until 2026-12-20) | **Engine.** MV-16, the owner's decision |

## Built With Data

| # | Gap | In the sheets | Phases | Data-only way | What a player loses | Smallest engine change | Listed |
| - | --- | ------------- | ------ | ------------- | ------------------- | ---------------------- | ------ |
| E4 | Long fixed lists of angles | Genji G1 | Unyielding Water on Stone | 68 rings with a mark each | nothing | a list of phases on `ring` | yes |
| E5 | Random waits between volleys | Miko G5 | Vestiges of Bygone Seasons | `cooldownChoicesSeconds` with nine values | nothing noticeable | none | yes |
| E6 | Lightning along lines | Kaguya G8 | Rhythm of an Empty Heart, Sonic Projection | one attack with a long ordered list of places | nothing | a line of strikes as a pattern | yes |
| E7 | Rods at random angles and times | Kaguya G3 | Lightning Rod | not needed: MV-5 gives the phase the variant "orbit" | nothing in that variant | a random pause between volleys | yes |
| E8 | Bolts at random places | Kaguya G9 | Light within the Storm | bolt helpers | the order of kinds and places among the 20 bolts | none worth it | yes |
| E9 | Walls with a random anchor and sides | Kaguya G7 | Rhythm of an Empty Heart | wall helpers with a written walk and order of sides | chance between attempts | a wall pattern with a random anchor | no; the plan lists only Genji's walls, which data expresses exactly |
| E10 | A `ring` inside a `one-of` ignores its own start angle | Kaguya G5, Genji G2, Miko's rules | every random full circle | `spread`s, or a helper with a random heading | angles between the steps, 2.5 to 15 degrees apart | read the drawn entry's phase | no |
| E11 | An angle or a wave side drawn once and shared, or mirrored on each second shot | Miko G2, G3; Genji G3, G4; Kaguya G1, G4, G10 | Vestiges of Bygone Seasons, Torrent of Memories, Downpour on the Barren Fields, Converging Tides, Tears in the Rain, Chorus of Thundering Drums, Sonic Projection, Unfaltering Drums, Light within the Storm | a fixed angle or order, a short-lived helper with a random heading, or mirrored `path` shots; each sheet names one | the same lanes in each attempt where the order is fixed | a named draw for angles | no |
| E12 | A harmless moving shot counted as a hit of 0 (built 2026-12-20: a bullet with no damage and no condition never collides) | Miko G6, Kaguya G2, Genji's rules | every moving warning | `staged`, whose last stage has an outline that touches nobody | the corner warning flies at an even speed | `harmless` on a bullet | no |
| E13 | A fan from a helper away from the centre | Kaguya G6 | Lightning Rod, Unfaltering Drums, Light within the Storm | one attack for each heading | nothing | `armPattern` that starts at the arm's point | no |
| E14 | Boss paths that are not a plain circle, a wander with an inner radius, an orbit that stops at a wall | Genji G6, Miko G4, Kaguya G15 | Bursting Fountain, Crashing Waves, Downpour on the Barren Fields, Converging Tides, Surging Rapids, Tears in the Rain, Falling Petals, Rhythm of an Empty Heart | chains of `move-to-point`; `wander` with radius 3.6; a body of at most 1.0 | at most 0.35 tiles; some short legs near the centre | `waypoint-loop` with arena places, `minimumRadiusTiles` | no |
| E16 | Frames, transparency, a random picture (spin is built: it belongs to the drawing) | Miko G7, Genji G8, Kaguya G11 | most phases | one still frame, one picture | looks only | frames in an appearance | no |
| E20 | In Combat | Genji G10 | lantern phases | left out | an icon | none | no |

## Facts The Sheets Corrected

All three sheets found these independently. They replace what the plan, the porting guide and the source record said.

| Fact | Before | Now |
| ---- | ------ | --- |
| A damage phase alone | 43.5 s | **46.4 s** |
| Clock totals | 354, 354 and 414 s | Miko 365.6 s, Kaguya 365.6 s, Genji 425.6 s (MV-17 then adds Miko's finale: Miko 425.6 s) |
| The free floor | 15 x 18 tiles, off centre | 15 x 19 tiles, 9.5 to the north and to the south of the fight centre |
| `.Random()` on a full circle | a `ring` inside a `one-of` | fires every time at angle 0 (E10): use `spread`s |
| `Loop(speed, points)` for a boss | `waypoint-loop` | `move-to-point` sub-phases (E14) |

The sheets' own lists of wrong rules hold the smaller ones. B corrects the porting guide from them.

## Status After The First Pull Request

E16 is built in part: `spinDegreesPerSecond` on an appearance, so a drawing spins whatever its shot's motion (the extract's `Rotation` is on the drawing object; the motion field is gone), and `tintChoices` on an appearance, one colour a shard keeps (Umi's stars); frames are a `tintCycle`. Transparency and the random one of six Autumn Leaves pictures are not built.

Built and used (by the data of the four bosses): E18 (`hitSquareHalfTiles`) and E19 (`restSeconds`) by Umi, Miko, Genji and Kaguya; E15 (`ignoresWalls`) and E17 (the lantern zone's outer ring) by Miko, Genji and Kaguya; E2 (`playerWithinDegrees`) by Genji alone (his Crashing Waves rig); E1 (`drawGroup`) and E21 (`neverRepeats`) by Miko alone. Built, used by no fight: E3 (`body.offsetYTiles`, which MV-17 made unused). E4 to E14 and E20 take the data-only way, as listed; E16 is built in part (above). Five fields came with the run that these tables do not number; each is in [mechanics.md](../mechanics.md), and one is only here: `chasesCirclingPoint` on `orbit` (Moonlight Village): while the enemy is off the circle it walks at `approachSpeedTilesPerSecond` toward the point that keeps turning, as the script's `Follow(path)` does, from any start, instead of straight out along a fixed bearing. Genji's Converging Tides and Kaguya's four circle phases use it; E14's orbit that starts from elsewhere is covered by it.

- `surviveZone.sickBlocksHealing`: the lantern heals nobody who is Sick, as the recreation's server does.
- `staysThroughSubPhases` on a phase-level spawn: a helper stays through the sub-phases of its owner's phase (Miko's lanterns).
- A helper whose phase ends on the survive clock rests together with the primary enemy, for its own `restSeconds` (commit f90df7a): the clock stands still in the primary's rest, so Miko's walkers, born a step later, would otherwise never end their phase.
- `hitCircleRadiusTiles` beside `hitSquareHalfTiles` (E18), and the edge of both hit areas misses (MV-19).
