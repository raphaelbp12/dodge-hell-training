# Kitsune Umi Against Her Sources (A1)

Written 2026-12-19 for the Moonlight Village run ([plan](moonlight-village-plan.md), unit A1). It compares the four shipped phases of Kitsune Umi (`kitsune-umi-paladin-v6`: Procession, Rage, Remembrance, Finale) with the sources that exist for this fight. It changes no data, code or test. Another unit (C4) changes only the rows labelled **wrong**, because of decision MV-7.

## Sources And Labels

| Tag | Source | How it was read |
| --- | ------ | --------------- |
| **W** | RealmEye wiki, "Kitsune Umi" (page dated Exalt 5.2.0.0, Oct 2024, marked a work in progress) | Read through Claude in Chrome on 2026-12-19, the whole page text. Cited by table or section: `W/Procession`, `W/Rage`, `W/Remembrance`, `W/Finale` (the "Last Word" table), `W/Behavior` (the prose). Every wiki value below was read on that day; none comes from a document. |
| **X** | The extract: the Moonlight Village object XML, object `MV Kitsune Umi` (type 0x500d), its 25 projectiles, ids 0 to 24, and the sprite sheets | Parsed with throwaway scripts run with `python -I`. Nothing from the extract was run. Speed, acceleration and lifetime were converted as the [porting guide](porting-guide.md) says (tenths of a tile per second; lifetime to range). The extract has no attack patterns for this fight, so it never settles a timing. |
| **M** | `docs/mechanics.md`, section "The Kitsune Umi Encounter (Fan-Game Extraction)", cited by bullet name: `M/Procession`, `M/Remembrance`, `M/Finale`, `M/Rage: controller and boss`, `M/Rage: cage and curse rings`, and so on | What Umi Practice and Umi Simulator are recorded to do |
| **O** | `docs/orrery/differences-from-the-reference-fight.md`, cited by heading, for example `O/The Cage` | The same two fan games, recorded on 2026-12-15 to 2026-12-17 |
| **E** | Our own files: each projectile's `source`, each enemy file's `comment` | Explains where our value came from |

Umi Practice and Umi Simulator are read only as M and O record them. The private decode (`app/umi-study.local`) is not in this worktree and was not read.

| Label | Meaning |
| ----- | ------- |
| **wrong** | a source for this fight gives another value, and no document explains ours |
| **known** | ours differs from a source, and `docs/mechanics.md` (or a shot's `source`) explains why |
| **owner's choice** | the sources disagree with each other, or are silent |
| **matches** | ours equals what the sources give |

Units: t/s is tiles per second, `a` is tiles per second squared, a range is in tiles, a time is in seconds. A time in an attack row counts from the moment the phase starts firing: Rage, Remembrance and Finale open with a 3 s pause (`M/Procession` and the enemy comments), Procession has none. `cursed` is the wiki's Curse.

## Shots

Ours is read from `projectiles.json`. Damage, condition, speed, acceleration, range and turn are in one cell each. `W` rows say "no row" when the wiki lists nothing for that shot. `X` says which of the 25 extract shots has the same numbers; the extract's other shots (ids 0 to 12 and 19 to 24) match the wiki's damage-phase and Last Word rows (Fireworks, Bright Flares, Spirited Away, Playful Chase) and have no counterpart in these four phases, except id 19, discussed at `umi-curse`.

### Procession

| Shot | Ours | W | X | Label |
| ---- | ---- | - | - | ----- |
| `umi-foxfire-fast` | 60, exposed 4 s, 0 to 4 at 3/s² after 0.2 s, range 20.5 | `W/Procession`: 60, Exposed 4 s, 0 to 4, 3/s² after 0.2 s, range 20.5 | id 14: the same (Flame Spear, Size 100, 6 s) | **matches** |
| `umi-foxfire-slow` | 50, exposed 4 s, 0 to 3.5 at 1.8/s² after 0.4 s, range 19.7 | `W/Procession`: 50, Exposed 4 s, 0 to 3.5, 1.8/s² after 0.4 s, range 19.7 | id 15: the same (Flame Spear, Size 100, 7 s) | **matches** |
| `umi-wall` | 80, no condition, 3.5, range 22.5, spin -60 deg/s | `W/Procession`: 80, no condition, 3.5, range 21 | none (no 80-damage shot among the 25) | **known**: range 22.5 so a wall crosses the 22-tile room, `M/Ranges kept longer than the page's`; the spin is Umi Simulator's (E) |
| `umi-rain-slow` | 60, cursed 2.4 s, 2, range 22 | `W/Procession`: 60, Curse 2.4 s, 2, range 20 | none | **known**: range 22, `M/Ranges kept longer than the page's` |
| `umi-rain-fast` | 60, cursed 2.4 s, 3.5, range 22 | `W/Procession`: 60, Curse 2.4 s, 3.5, range 20 | none (id 13 has 60 and 3.5 but no condition) | **known**: range 22, same bullet |

### Rage

| Shot | Ours | W | X | Label |
| ---- | ---- | - | - | ----- |
| `umi-foxfire` | 60, none, 2 to 4 at 1/s² after 0.75 s, range 20.5 | no row ("rings of flame waves" only in `W/Behavior`) | id 18: the same (Flame Spear, Size 90, 6 s) | **matches**: Umi Practice's values (`M/Rage: controller and boss`), and the extract agrees |
| `umi-fourway` | 60, none, 3.5, range 19.9 | `W/Rage`: 60, 3.5, range 19.9 | id 13 (Flame Bolt) and id 17 (Flame Spear): 60, 3.5, 5.7 s, which is 19.95 | **matches** |
| `umi-curse` | 50, cursed 4 s, 3.5, range 17.5 | `W/Rage`: 50, Curse 4 s, 3.5, range 17.5 | no identical shot; id 19 has 50 and range 17.5 but Slowed 3 s at 2.5 t/s | **known**: the shot's values come from the wiki (`M/The Kitsune Umi Encounter`, first paragraph); the extract's id 19 is not recorded anywhere as this shot |
| `umi-mine` | 40, exposed 5 s, 0.5, range 2.5, spin -60 deg/s | `W/Rage`: 40, Exposed 5 s, 0.5, range 2.5 | none | **matches**; the spin is Umi Simulator's (E) |
| `umi-marker-6` | 0, none, 0 for 2 s, then `umi-mine` | silent (`W/Behavior`: harmless flames that become hazards) | none (ids 5, 23, 24 are unrelated 0-damage warnings) | **matches** Umi Simulator (E; `O/The Mine Field`) |
| `umi-marker-8` | 0, 1.125 for 2 s, then `umi-mine` | silent | none | **matches** Umi Simulator (`O/The Mine Field`: radii 0, 2.25, 4.5, 6.75, 9, 11.25 after 2 s) |
| `umi-marker-12` | 0, 2.25 for 2 s | silent | none | **matches** (same) |
| `umi-marker-16` | 0, 3.375 for 2 s | silent | none | **matches** (same) |
| `umi-marker-32` | 0, 4.5 for 2 s | silent | none | **matches** (same) |
| `umi-marker-48` | 0, 5.625 for 2 s | silent | none | **matches** (same) |
| `umi-cage-9` | 70, none, 4.502, turn -28.662 deg/s, range 14.137 | `W/Rage`: 70, 4, range 12.6, turning -45 | none (the extract has no turning shot) | **known**: a quarter circle of radius 9 in the wiki's 3.14 s; `M/What the page's "turning" means` |
| `umi-cage-10` | 100, none, 4.445, turn 25.467 deg/s, range 15.708 | `W/Rage`: 100, 4, range 14.1, turning 45 | none | **known**: radius 10, 3.534 s, same bullet |
| `umi-cage-11` | 100, none, 4.4, turn -22.918 deg/s, range 17.279 | `W/Rage`: 100, 4, range 15.7, turning -45 | none | **known**: radius 11, 3.927 s, same bullet |
| `umi-cage-12-5` | 100, none, 6.545, turn -30 deg/s, range 19.635 | silent | none | **matches** Umi Simulator's fourth ring (E; `O/The Cage`: radii up to 12.5, 30 deg/s, 100) |
| `umi-cage-13-5` | 100, none, 7.069, turn 30 deg/s, range 21.206 | silent | none | **known**: ours, `M/The three outer cage rings are ours` |
| `umi-cage-14-5` | 100, none, 7.592, turn -30 deg/s, range 22.777 | silent | none | **known**: ours, same bullet |
| `umi-cage-15-5` | 100, none, 8.116, turn 30 deg/s, range 24.347 | silent | none | **known**: ours, same bullet |

### Remembrance

Umi Simulator has no such mode, so the whole phase is Umi Practice's (`M/The Kitsune Umi Encounter`).

| Shot | Ours | W | X | Label |
| ---- | ---- | - | - | ----- |
| `umi-star-spiral` | 40, exposed 4 s, 2.7, range 12, spin -60 deg/s | `W/Remembrance`: 40, Exposed 4 s, 2.7, range 12 | id 16: the same (Firework Vortex, Size 125, 4.444 s) | **matches**; spin is Umi Simulator's (E) |
| `umi-wave` | 60, cursed 2.4 s, 1.2, range 10 | `W/Remembrance`: 60, Curse 2.4 s, 1.2, range 10 | none | **matches** |
| `umi-wave-short-wait` | 60, cursed 2.4 s, 0 to 1.2 at 100/s² after 1.25 s, range 10 | `W/Remembrance`: 60, Curse 2.4 s, 0 to 1.2, 100/s² after 1.25 s, range 10 | none | **matches** |
| `umi-wave-long-wait` | 60, cursed 2.4 s, 0 to 1.2 at 100/s² after 2.5 s, range 10 | `W/Remembrance`: the same with 2.5 s | none | **matches** |
| `umi-scythe` | 80, none, 3 to 0.05 at 1/s² after 0 s, range 3.6 | `W/Remembrance`: 80, 3 to 0 at -1/s² after 0 s, range 3.6 | none | **known**: the final 0.05 stands in for 0 because `accelerating` needs a final speed above zero (`M/Ranges kept longer than the page's`, `O/Announced Bursts`) |
| `umi-spirit-13` | 60, none, 1, range 13 | `W/Remembrance`: 60, 1, range 13 | none | **matches** |
| `umi-spirit-12` | 60, none, 1, range 12 | `W/Remembrance`: 60, 1, range 12 | none | **matches** |
| `umi-spirit-11` | 60, none, 1, range 11 | `W/Remembrance`: 60, 1, range 11 | none | **matches** |

The cage's shots `umi-cage-9` to `umi-cage-15-5` fire again in Remembrance; they are in the Rage table. `W/Remembrance` lists only two cage shots (70 at range 12.6 and 100 at range 15.7, both turning -45) and omits the 100-damage shot at range 14.1 that `W/Rage` has, so `umi-cage-10` has no wiki row there; Umi Practice's three rings are the ones recorded (`M/Remembrance`).

### Finale

| Shot | Ours | W | X | Label |
| ---- | ---- | - | - | ----- |
| `umi-spiral-five` | 50, cursed 2.4 s, 1.3, turn 13 deg/s, range 13 | `W/Finale`: 50, Curse 2.4 s, 1.3, range 13, turning 65 | none | **known**: Umi Practice reads 65 as the sweep over the shot's 10 s, which 13 deg/s gives (`M/Finale`, `M/What the page's "turning" means`) |
| `umi-spiral-six` | 50, cursed 2.4 s, 1.5, turn -13 deg/s, range 15 | `W/Finale`: 50, Curse 2.4 s, 1.5, range 15, turning -65 | none | **known**: same reading |
| `umi-fence` | 60, cursed 1 s, 4, range 15 | `W/Finale`: 60, Curse 1 s, 4, range 12 | none (id 20 is 50, Curse 2 s, 4.5) | **known**: range 15 is Umi Simulator's, so the lanes meet at the sides (`M/Ranges kept longer than the page's`) |
| `umi-explosion-slow` | 50, none, 2.5 to 0.05 at 1/s² after 0.1 s, range 3.396 | `W/Finale`: 50, 2.5 to 0, -1/s² after 0.1 s, range 3.4 | none | **known**: 0.05 stands in for 0 (`M/Ranges kept longer than the page's`); the range is the wiki's 3.4 |
| `umi-explosion-fast` | 50, none, 3 to 0.05 at 0.7/s² after 0.2 s, range 6.256 | `W/Finale`: 50, 3 to 0, -0.7/s² after 0.2 s, range 6.3 | none | **known**: same stand-in; 6.256 is the distance in Umi Practice's 3 s (`M/Finale`) and rounds to the wiki's 6.3 |
| `umi-explosion-rainbow` | 50, exposed 2 s, 2.2, range 12 | `W/Finale`: 50, Exposed 2 s, 2.2, range 12 | none | **matches** |
| `umi-flame-12` | 100, none, 5.027, turn 24 deg/s, range 15.08 | silent (`W/Behavior`: spirits on the border) | none | **matches** Umi Simulator's flame (`M/Finale`, `O/Shooters Outside The Fence`: radius 12, clockwise 24 deg/s); the 3 s stretches are ours and recorded (`M/Ours, not the fan game's`) |
| `umi-flame-10` | 100, none, 4.189, turn 24 deg/s, range 12.566 | silent | none | **matches** (radius 10, same) |
| `umi-star-fast` | 30, exposed 3 s, 2.3, range 24, spin -60 deg/s | `W/Finale`: 30, Exposed 3 s, 2.3, range 24 | none | **matches**; spin is Umi Simulator's (E) |
| `umi-star-middle` | 30, exposed 3 s, 2, range 24, spin -60 deg/s | `W/Finale`: 30, Exposed 3 s, 2, range 24 | none | **matches** |
| `umi-star-slow` | 30, exposed 3 s, 1.7, range 24.1, spin -60 deg/s | `W/Finale`: 30, Exposed 3 s, 1.7, range 24.1 | none | **matches** |

## Attacks

An attack's id is unique only inside its phase (the cage's ids repeat in Rage and Remembrance). "Boss" is the file `umi-boss.json`, "controller" is `umi-controller.json`. "Recorded" is what M and O say Umi Practice (UP) and Umi Simulator (US) do. The wiki gives no timing, count or position for any attack, so `W` cites only its prose (`W/Behavior`).

### Procession

Boss: bounces at 7.5 t/s on a closed 8.609 s loop of seven bounces from (-0.5, -10.125). Lantern: between y = -8 and y = 8 at 1.875 t/s.

| Attack | Ours | Recorded (UP, US) | W | Label |
| ------ | ---- | ----------------- | - | ----- |
| `bounce-ring-fast` (boss) | ring of 12 `umi-foxfire-fast`, start angle 0, at 0, 0.754, 2.263, 3.771, 4.838, 6.346, 7.855 s of each 8.609 s loop | US: a ring of 12 at each bounce and at the start (`M/Procession`); US speeds and damage differ, ours use the wiki's shot (`O/The Moving Body`) | `W/Behavior`: an expanding ring of fire waves each time she touches a wall or the top or bottom | **matches** |
| `bounce-ring-slow` (boss) | ring of 4 `umi-foxfire-slow`, start angle 45, same bounce times | US: a ring of 4 at each bounce (`M/Procession`) | same | **matches** |
| `wall-a` (controller) | `umi-wall` north from y = 11 at x = -9, -7, -5, 4, 6, 8, from 0.6 s, every 1 s | US: those columns from 0.6 s (`M/Procession`); `O/The Walls And The Column`: three columns a side, 2 tiles apart, a volley a second | `W/Behavior`: walls of flame close the left and right and leave one column | **matches** |
| `wall-b` (controller) | `umi-wall` north at x = -8, -6, 5, 7, from 1 s, every 1 s | US: those columns from 1 s (`M/Procession`) | same | **matches** |
| `wall-b-edge` (controller) | `umi-wall` north at x = 9, from 1 s, every 1 s | none: ours, to close a safe strip at the right edge (`M/Ours, not the fan game's`) | same | **known** |
| `rain-slow` (controller) | `umi-rain-slow` south from y = -11, two or three of nine columns x = -4 to 4, drawn from weighted sets, from 0.6 s, every 1 s | US: the same, "in two or three of the nine columns" (`M/Procession`); `O/The Walls And The Column`: three shots a second at 2.25 t/s, 1 to 4 cells apart | `W/Behavior`: a rain of rainbow shots down the column | **matches** |
| `rain-fast` (controller) | `umi-rain-fast`, same columns, from 1 s, every 1 s | US: from 1 s (`M/Procession`) | same | **matches** |

### Rage

Boss: waits 3 s at the centre, drifts 1.5 t/s for 3 s in a random direction, rests 2 s, then orbits the centre counter-clockwise at 27 deg/s and radius 4.5 for 4 s, and repeats orbit and rest. Lantern: stationary at the centre.

| Attack | Ours | Recorded (UP, US) | W | Label |
| ------ | ---- | ----------------- | - | ----- |
| `opening-ring` (boss) | ring of 12 `umi-foxfire`, start angle -12, once at 0 s | UP: an opening ring of 12 (`M/Rage: controller and boss`); US: a ring of 12 always at the same angle (`O/Rings From The Boss`); the angle's value is not in the documents | `W/Behavior`: rings of flame waves | **matches** |
| `periodic-ring` (boss) | the same ring, every 2.5 s from 2.5 s | UP: the same ring every 2.5 s from 2.5 s (`M/Rage: controller and boss`); US: every 2.5 s (`O/Rings From The Boss`) | same | **matches** |
| `mine-ring-6` (boss) | 6 `umi-marker-6`, start angle 0, from 3 s, every 6 s | US: six concentric rings (6, 8, 12, 16, 32, 48 = 122 markers) at 3 s and every 6 s (`M/Rage: controller and boss`, `O/The Mine Field`) | `W/Behavior`: she stops to release a massive nova of harmless flames that become hazards | **matches** |
| `mine-ring-8` (boss) | 8 `umi-marker-8`, start angle -22.5, same times | same | same | **matches** |
| `mine-ring-12` (boss) | 12 `umi-marker-12`, start angle 0, same times | same | same | **matches** |
| `mine-ring-16` (boss) | 16 `umi-marker-16`, start angle 0, same times | same | same | **matches** |
| `mine-ring-32` (boss) | 32 `umi-marker-32`, start angle 0, same times | same | same | **matches** |
| `mine-ring-48` (boss) | 48 `umi-marker-48`, start angle 0, same times | same | same | **matches** |
| `four-way-a` (boss) | ring of 4 `umi-fourway`, start angle 20, turned -20 per volley, every 0.7 s from 3 s | US: two rings of four, 20 deg apart, each volley turned 20 deg, every 0.7 s from 3 s (`M/Rage: controller and boss`, `O/Rotating Four-Way Shots`) | `W/Behavior`: 4-way pairs of fireballs | **matches** |
| `four-way-b` (boss) | the same, start angle 40 | same | same | **matches** |
| `cage-9` (controller) | 4 `umi-cage-9` on a ring of radius 9, every 0.3 s from 0.6 s | UP: radius 9 (`M/Rage: cage and curse rings`); US: four points a ring, a new bullet every 0.3 s (`O/The Cage`) | `W/Behavior`: she traps the players in a ring of bullets | **matches** |
| `cage-10` (controller) | 4 `umi-cage-10`, radius 10, opposite direction, same cadence | UP: radius 10 | same | **matches** |
| `cage-11` (controller) | 4 `umi-cage-11`, radius 11, same cadence | UP: radius 11 | same | **matches** |
| `cage-12-5` (controller) | 4 `umi-cage-12-5`, radius 12.5, same cadence | US: radius 12.5 (`M/Rage: cage and curse rings`) | same | **matches** |
| `cage-13-5` (controller) | 4 `umi-cage-13-5`, radius 13.5, same cadence | none: ours, for the room's corners (`M/The three outer cage rings are ours`) | same | **known** |
| `cage-14-5` (controller) | 4 `umi-cage-14-5`, radius 14.5, same cadence | none: ours (same bullet) | same | **known** |
| `cage-15-5` (controller) | 4 `umi-cage-15-5`, radius 15.5, same cadence | none: ours (same bullet; added for the 2026-12-16 hitbox cut) | same | **known** |
| `curse-rings` (controller) | ring of 12 `umi-curse` from one of eight rim points (radius 9.5 round the centre), chosen at random, and with chance 2/3 a second 1 to 3 places on, 0.6 s later; turned -15 per volley; every 4 s from 8.1 s | US: from 8 s, every 4 s, a ring of 12 from one of eight rim points at random, and 0.6 s later a second one 1 to 3 places on (`M/Rage: cage and curse rings`, `O/Curse Rings From The Rim`) | `W/Behavior`: spirits that rotate round the arena fire spreads of rainbow shots inwards; no count or timing | **owner's choice**: the wiki's rotating spirits firing spreads inward and the fan game's rim rings disagree on the shape, and neither gives numbers |

### Remembrance

Boss: stationary at the centre. Lantern: circles clockwise at 20 deg/s and radius 5 along 36 corners (`M/Remembrance`).

| Attack | Ours | Recorded (UP, US) | W | Label |
| ------ | ---- | ----------------- | - | ----- |
| `star-spiral` (boss) | 3 `umi-star-spiral`, start angle 29, turned -18 per volley, every 0.4 s from 0.2 s | UP: three armed counter-clockwise spiral every 0.4 s, each volley turned 18 deg (`M/Remembrance`); the beat 0.402 s is rounded to 0.4 s (`M/What Remembrance changes from Umi Practice`) | `W/Behavior`: Umi fires a three-armed counter-clockwise spiral of colourful stars | **matches** |
| `green-flame-wave` (boss) | 1 `umi-wave` from radius 2, start angle 92.9, advance 28.6 per 0.4 s (71.5 deg/s clockwise), every 0.4 s from 0 s | UP: the green flame circles clockwise at 71.5 deg/s, 2 tiles out, an `umi-wave` every 0.4 s that starts at once (`M/Remembrance`) | `W/Behavior`: a green flame revolves clockwise, leaving stationary flame waves that accelerate outwards | **matches** |
| `green-flame-long-wait` (boss) | 1 `umi-wave-long-wait` from the same flame, every 0.4 s from 0 s | UP: one that stands for 2.5 s (`M/Remembrance`) | same | **matches** |
| `green-flame-short-wait` (boss) | 1 `umi-wave-short-wait`, start angle 107.2, every 0.4 s from 0.2 s | UP: halfway between them, standing for 1.25 s (`M/Remembrance`) | same | **matches** |
| `cage-9` (controller) | 4 `umi-cage-9`, radius 9, every 0.4 s from 0.4 s | UP: the cage's rings every 0.4 s, neighbours 0.2 s apart (`M/Remembrance`) | `W/Behavior`: she traps the players in a ring of bullets | **matches** |
| `cage-10` (controller) | 4 `umi-cage-10`, radius 10, every 0.4 s from 0.2 s | UP: radius 10 (`M/Remembrance`); `W/Remembrance` lists no 100-damage 14.1-range shot | same | **matches** |
| `cage-11` (controller) | 4 `umi-cage-11`, radius 11, every 0.4 s from 0.4 s | UP: radius 11 | same | **matches** |
| `cage-12-5` (controller) | 4 `umi-cage-12-5`, radius 12.5, every 0.4 s from 0.2 s | none here: `M/Remembrance` says the four rings outside 11 tiles are ours | same | **known** |
| `cage-13-5` (controller) | 4 `umi-cage-13-5`, radius 13.5, every 0.4 s from 0.4 s | same | same | **known** |
| `cage-14-5` (controller) | 4 `umi-cage-14-5`, radius 14.5, every 0.4 s from 0.2 s | same | same | **known** |
| `cage-15-5` (controller) | 4 `umi-cage-15-5`, radius 15.5, every 0.4 s from 0.4 s | same | same | **known** |
| `orange-flame-scythes` (controller) | ring of 10 `umi-scythe` from one of 30 places of the orange flame (radius 5, 20 deg/s opposite the lantern), start angle 29.6, turned 12 per ring, every 0.6 s from 0.45 s | UP: ten `umi-scythe` every 0.6 s from a flame circling 5 tiles out at 20 deg/s (`M/Remembrance`) | `W/Behavior`: a second orange flame orbits farther out, shooting short-ranged rings | **matches** |
| `spirits-13` (controller) | 1 `umi-spirit-13` from one of 13 places on a ring 13.28 tiles from the fight centre, toward the centre, each row 1/13 of a turn counter-clockwise, every 0.8 s from 0.45 s | UP: a row of three every 0.8 s, each row 1/13 of a turn counter-clockwise (`M/Remembrance`) | `W/Behavior`: a ring of flames round the border shoots a converging spiral of multicoloured flames | **matches** |
| `spirits-12` (controller) | the same on a ring 12.0 tiles from the fight centre | same | same | **matches** |
| `spirits-11` (controller) | the same on a ring 10.9 tiles from the fight centre | same | same | **matches** |

### Finale

Boss: stationary at the centre. Lantern: waits 3 s at the centre, drifts 1.5 t/s for 3 s, then orbits counter-clockwise at 24 deg/s and radius 4.5 (`M/Finale`).

| Attack | Ours | Recorded (UP, US) | W | Label |
| ------ | ---- | ----------------- | - | ----- |
| `spiral-five` (boss) | ring of 5 `umi-spiral-five`, turned -18.15 per volley, every 0.605 s from 0.1 s, 20 volleys | UP: 0.605 s and 18.15 deg counter-clockwise (`M/Finale`); US: 5 shots every 0.5 s, each volley turned 20 deg (`O/The Spiral From The Boss`) | `W/Behavior`: a slow clockwise spiral of fire waves; no count or cadence | **known**: Umi Practice's cadence is used because the wiki's shots live 10 s, `M/Finale` |
| `spiral-six` (boss) | ring of 6 `umi-spiral-six`, start angle -100, turned 18.23 per volley, every 0.605 s from 12.6 s | UP: from 12.6 s, 18.23 deg clockwise (`M/Finale`); US: from 12 s, 6 shots the other way (`O/The Spiral From The Boss`) | same | **known**: same reason |
| `stars-12-fast` (boss) | 1 `umi-star-fast` toward the centre within 30 deg, every 3 s from 0 s, from 5 places on the flame at 12 tiles | US: one star a second from each flame, `umi-star-fast`, `-middle`, `-slow` in turn (`M/Finale`); the order is ours | `W/Behavior`: spirits on the border fire randomized stars toward the centre | **known**: the turn order is ours, `M/Finale` |
| `stars-12-middle` (boss) | `umi-star-middle`, every 3 s from 1 s, same flame | same | same | **known** |
| `stars-12-slow` (boss) | `umi-star-slow`, every 3 s from 2 s, same flame | same | same | **known** |
| `stars-10-fast` (boss) | `umi-star-fast`, every 3 s from 0 s, from 5 places on the flame at 10 tiles | same | same | **known** |
| `stars-10-middle` (boss) | `umi-star-middle`, every 3 s from 1 s, same flame | same | same | **known** |
| `stars-10-slow` (boss) | `umi-star-slow`, every 3 s from 2 s, same flame | same | same | **known** |
| `flame-12` (controller) | 1 `umi-flame-12` from radius 12, start angle 90, advance 72 per 3 s (24 deg/s clockwise), every 3 s from 0 s | US: two flames circle the centre clockwise at 24 deg/s, at 12 tiles from the south (`M/Finale`, `O/Shooters Outside The Fence`); the 3 s stretches are ours (`M/Ours, not the fan game's`) | `W/Behavior`: spirits on the border, no number | **matches** |
| `flame-10` (controller) | 1 `umi-flame-10` from radius 10, start angle -90, advance 72 per 3 s, every 3 s from 0 s | US: the flame at 10 tiles from the north (`M/Finale`) | same | **matches** |
| `fence-south` (controller) | 2 `umi-fence` along both diagonals toward the south, from points 9, 10.5, 12, 13.5 tiles south of the centre, every 0.5 s from 0.6 s | US: shots from points 9, 10.5, 12, 13.5 tiles south and north every 0.5 s along both diagonals (`M/Finale`, `O/The Fence`) | `W/Behavior`: bullets seal the arena except a small diamond around her | **matches** |
| `fence-north` (controller) | the same toward the north | same | same | **matches** |
| `fence-south-corners` (controller) | `umi-fence` from points 15, 16.5, 18, 19.5, 21 tiles south, same cadence | none: ours, the outer lanes close the room's corners (`M/Ours, not the fan game's`) | same | **known** |
| `fence-north-corners` (controller) | `umi-fence` from points 15, 16.5, 18, 19.5 tiles north, same cadence | none: ours (same) | same | **known** |
| `explosion-slow-a` (controller) | ring of 8 `umi-explosion-slow`, start angle 0, at 8 tiles east, then 8 tiles south of the centre, from 12 s, every 3 s, floor warning 1.5 s | US: from 12 s every 3 s, alternating left and right with top and bottom, 8 tiles out (`M/Finale`, `O/Announced Bursts`); the 1.5 s warning is ours (`M/Ours, not the fan game's`) | `W/Behavior`: explosions in pairs, each telegraphed by a warning sign, alternating left or right and top or bottom; no length | **known**: the warning length |
| `explosion-slow-b` (controller) | the same at 8 tiles west, then 8 tiles north | same | same | **known**: the warning length |
| `explosion-fast-a` (controller) | ring of 8 `umi-explosion-fast`, start angle 22.5, same places and times | US: the same double ring (`M/Finale`) | same | **matches** |
| `explosion-fast-b` (controller) | the same, west then north | same | same | **matches** |
| `explosion-rainbow-a` (controller) | ring of 8 `umi-explosion-rainbow`, start angle -11.25, same places, from 30 s, every 3 s | US: from the seventh explosion at 30 s a third ring (`M/Finale`; `O/Announced Bursts`) | `W/Behavior`: in the third stage the explosions release a third, faster ring of rainbow bullets | **matches** |
| `explosion-rainbow-b` (controller) | the same, west then north | same | same | **matches** |

The wiki's fourth stage, "Climax: the fire rate of all attacks significantly increases", has no attack here: neither fan game has such a stage (`O/Length, Stages And Place In The Fight`: US changes only at 12 s and 30 s) and the wiki gives no number. **owner's choice**; it has no id, so it is not a row above.

## What Else Differs

| Item | Ours | Sources | Label |
| ---- | ---- | ------- | ----- |
| Phase order and number | four phases in the wiki's order, no damage phases, no True Umi | `W/Behavior`: three sets of damage and danmaku phases in random order, then the Last Word, and a True form; `M/Phases`: the fan games play each phase alone | **known** |
| Phase length | 60 s of the survive clock each, a lit lantern shortens it | US: survive 60 s (`O/Clock And Zone`); `W` gives none | **matches** |
| Player conditions | `sick` for the whole attempt | `W/Behavior`: Pet Stasis, Silenced, Sick, Drought, In Combat, and Stunned in the Last Word; `O/The Boss, The Player And The Arena`: the engine has no Pet Stasis | **owner's choice**: the sources list more than this game can apply |
| Boss body | she is unkillable, harmless and non-blocking (E), body 2.375 x 2 tiles | `W/Stats`: hitbox size 2; X: `CustomHitbox` scale 2.0 | **matches** (she cannot be struck, so MV-11 does not apply) |

## Her Size And Her Shots' Sizes

Rules: "Sprite Sizes" in [the plan](moonlight-village-plan.md#sprite-sizes). Character: `cellsPerTile = 1018 / Size`. Shot from an 8x8 sheet: `pixelsPerTile = 1057 / Size`; from a 16x16 sheet: `2079 / Size`.

### The character

| Measure | Value | Source |
| ------- | ----: | ------ |
| `Size` | 130 | X, object `MV Kitsune Umi` |
| Sheet | 32x32 (`moonlightVillageChars32x32`, cell 0, her fox form) | X |
| Opaque cells of that drawing | 15 wide, 16 tall, in the lower half of a 32 x 32 cell | X, the sheet's alpha |
| The rule as written: `1018 / 130` | 7.831 cells per tile | plan |
| Her sprite by the rule | 1.92 tiles wide, 2.04 tiles tall | 15 / 7.831, 16 / 7.831 |
| Dancer Miko by the same rule | 16 rows at 7.271 cells per tile: 2.20 tiles tall (`moonlight-village.md#sprites`) | plan, A2 sheets |
| Her hit area | 2.0 tiles | X `CustomHitbox` scale 2.0; `W/Stats` hitbox size 2 |
| Our drawing | 19 x 17 cells at 7.5 cells per tile: 2.53 wide, 2.27 tall (`looks.ts`, `"umi-boss": boss("kitsune-umi", 7.5)`) | `app/src/ui/art/pixel-art.json`, `looks.ts` |

**Does the character rule hold for the 32x32 sheet?** It holds, by consistency, and is not measured on a screenshot of the original (none exists here). Three checks agree:

1. A sprite's size follows its `Size`, whatever the sheet. Miko's full 16 rows are 2.20 tiles at Size 140; Umi's 16 rows at Size 130 are 2.20 x 130 / 140 = 2.04 tiles, which is the value the rule gives.
2. Her sprite is 2.04 tiles tall and her hit area is 2.0 tiles, so the drawing covers it. The other reading, that a 32x32 cell is half a 16x16 cell as shot cells are (the plan's 2079 against 1057), would make her 1.02 tiles tall, half her own hit area.
3. Miko's own measurement already shows that a character sheet does not halve its cells the way a shot sheet does: her 16x16 cell (6.19 px at Size 140) equals an 8x8 shot cell at the same size (3.83 px at Size 90 is 5.96 px at Size 140), within 4%.

**What it gives against her present size.** Rule 3 of "Sprite Sizes" keeps the original's height: 16 opaque rows are 2.043 tiles, our drawing has 17 rows, so `cellsPerTile = 17 / (16 / 7.831) = 8.320`. Her present 7.5 draws her 2.267 tiles tall, 11.0% above the original's 2.043. Nothing in `docs/mechanics.md` explains 7.5 (it is the generic value several bosses share), so the row is **wrong**.

### Her shots

All of her shots' objects are on the 8x8 sheet except `MV Firework Trail` (16x16 sheet, index 330). The extract gives a `Size` only for the five shots it has with the same numbers. Ours are drawn at the fan games' scales (`M/New mechanics`: "The six Rage projectile sprites keep the fan game's outlines at 8 px/tile", Finale reuses them, the mine and the curse shot at 0.7), so none follows the rule.

| Appearance (object, sheet) | Ours `pixelsPerTile` | Size (X, shot) | Rule | Ours against the rule | Label |
| -------------------------- | -------------------: | -------------- | ---: | --------------------- | ----- |
| `umi-foxfire` (Flame Spear, 8x8) | 8 | 100 (ids 14, 15); 90 (id 18) | 10.57; 11.74 | drawn 32% and 47% larger | **known**: fan game scale, `M/New mechanics` |
| `umi-fourway` (Flame Bolt, 8x8) | 8 | 110 (id 13) | 9.61 | drawn 20% larger | **known**: same |
| `umi-star` (Firework Vortex, 8x8) | 8.889 | 125 (id 16) | 8.46 | drawn 4.9% smaller | **known**: same |
| `umi-cage`, `umi-cage-small` (Flame Wave, 8x8) | 8; 10 | none | none | no Size to apply | **owner's choice**: silent |
| `umi-wall` (Flame Twirl, 8x8) | 8 | none (id 22 has Size 1 and no lifetime) | none | no Size to apply | **owner's choice**: silent |
| `umi-scythe` (Flame Scythe, 8x8) | 8 | none | none | no Size to apply | **owner's choice**: silent |
| `umi-mine` (Flame Vortex, 8x8) | 11.429 | none for this shot | none | no Size to apply | **known**: 0.7 of the fan game's scale, `M/New mechanics` |
| `umi-curse` (Firework Trail, 16x16) | 11.429 | none | none | no Size to apply | **known**: same sentence |
| `umi-rain`, `umi-rain-small` (Spirit Projectile, 8x8) | 8; 11.429 | none for this shot (id 19 is a Slowed shot) | none | no Size to apply | **known**: 0.7 for the fast rain, `M/Procession` |
| `umi-marker` (Spirit Projectile, 8x8) | 8 | none (the extract's markers are `Warning Projectile`s) | none | no Size to apply | **known**: silhouette from Umi Simulator (E) |

None of her shots sets a `body`: its hit area is its drawing's (`M/New mechanics`: "a shot hits where it is drawn"). The porting guide's 0.45-tile body is for the new dancers' shots, so it is not a row here.

## Screenshots

Taken with a throwaway Playwright script (outside the repository's tests, in the ignored folder `app/moonlight-shots.local/`), on the controlled paused clock, in god mode, from `?encounter=kitsune-umi&phase=<n>`. The images are in `app/moonlight-shots.local/umi/` (git ignores them). The time is the fight clock, which includes the 3 s pause in Rage, Remembrance and Finale. All twelve images were taken; nine were looked at (marked *).

| Phase | Images | What they show against `W/Behavior` |
| ----- | ------ | ----------------------------------- |
| Procession | `p1-t03.png`*, `p1-t09.png`*, `p1-t20.png` | Three columns of wall shots close each side and leave a central band; rain falls in it; the boss, drawn as a fox in a red robe, has just burst a ring at a bounce. Matches the page's walls of flame, the single column, the rain and the bouncing ring. The lantern's zone moves along the vertical axis. |
| Rage | `p2-t06.png`*, `p2-t12.png`*, `p2-t20.png` | At 6 s the boss, off centre, releases a nova of markers; rings of turning shots fill the whole screen outside the room (cage), the lantern disc stays at the centre. At 12 s marker dots and pairs of fireballs are in flight round the boss. Matches the page's ring of bullets, the nova, the four-way pairs and a lantern at the centre. |
| Remembrance | `p3-t06.png`*, `p3-t14.png`*, `p3-t26.png` | The boss stands at the centre with a spiral of stars round it; the cage fills the border; small coloured stars are scattered through the room; the lantern disc is off centre and moving round. Matches the page's stationary boss, spiral, cage and lantern circling. |
| Finale | `p4-t06.png`*, `p4-t16.png`*, `p4-t34.png`* | The boss stands at the centre in a free diamond; crossing lanes of fence shots fill the rest of the room and its corners; at 16 s and 34 s the explosions have burst at the left and right of the diamond. Matches the page's sealed arena with a small diamond and the paired explosions; the third ring cannot be told apart in a still. The wiki's "Climax" stage is not visible: there is none. |

No image contradicts a number above. In them her drawing is 2.27 tiles tall against 2.04 by the rule, which is the **wrong** row.

## Tally

Counted by script over the tables above (every `umi-` shot id and every attack id of the four phases has a row; the script checked that), plus the character, size and "What Else Differs" rows.

| Label | Shots (41) | Attacks (60) | Other rows (character, shot sizes, What Else, Climax) | Total |
| ----- | ---------: | -----------: | ----------------------------------------------------: | ----: |
| **matches** | 25 | 39 | 2 | 66 |
| **known** | 16 | 20 | 8 | 44 |
| **owner's choice** | 0 | 1 | 5 | 6 |
| **wrong** | 0 | 0 | 1 | 1 |

## Rows That Are Wrong

One row. Another agent makes only these changes.

| # | File | Id | Field | Old value | Value from the source |
| - | ---- | -- | ----- | --------- | --------------------- |
| 1 | `app/src/game/phaser/fx/decor/looks.ts` | `"umi-boss"` | the `cellsPerTile` argument of `boss("kitsune-umi", ...)` | `7.5` | `8.32` (= 17 rows / (16 opaque rows in the extract's sheet / (1018 / Size 130))) |

Caveats for the agent: the figure holds by the three consistency checks above and not by a measurement of the original's screenshot; the change moves her drawing from 2.27 to 2.04 tiles tall, so any test of `looks.ts` that relates a sprite to its body must be read first. Nothing else in this review is **wrong**.
