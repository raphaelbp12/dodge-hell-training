# Orrery And Its Reference Fight: What Differs, And Why

Written 2026-12-15, with plan V59. This file is for the owner. It explains why Orrery is not the fight it was inspired by, lists every difference part by part, and says what would have to be built or changed to move toward that fight. It is a guide for a later, separate piece of work that the owner would do by hand if the rights holder allows it. Nothing in this file is approved work, and nothing in it is a fidelity claim.

## Why Orrery Is Different

1. **No permission yet.** The reference fight belongs to its publisher. The fan game that was studied belongs to its author. Neither had given this project permission to reproduce the fight when Orrery was built. **Update 2026-12-16:** the owner confirmed that permission was given. The Rage mode is now its own encounter, Kitsune Umi (see `docs/mechanics.md`); Orrery stays as it is.
2. **The agent's limit.** The agent that planned and built Orrery builds generic mechanics and original encounters. It does not build a reproduction of a specific existing game's fight: its name, characters, art, layout or timings. The owner accepted this on 2026-12-15 and asked for an original, creative encounter instead (plan V59, DC-V59-1).
3. **The sources do not support a fidelity claim.** `AGENTS.md` says: never invent ROTMG fidelity claims. The wiki gives numbers for each shot but no timings and no positions. The fan game is one fan's reconstruction with its own approximations. No footage of the real fight was studied.

What Orrery took from the reference is the kind of mechanic and the damage level, as the owner asked (DC-V59-2, DC-V59-3): a survive goal, a zone that speeds the clock, a ring of bullets that fences the arena, shots that ignore defence, and 100, 60, 50 and 40 damage per hit.

## The Sources And How Much To Trust Each

| Source | What it gives | What it does not give |
| --- | --- | --- |
| RealmEye page `https://www.realmeye.com/wiki/kitsune-umi`, read 2026-12-15 (page dated Exalt 5.2.0.0) | Per shot: damage, condition and its duration, speed, range, turn rate. Every shot ignores defence. | Timings, cadences, positions, how many shots per volley, how the zone works. |
| Fan game "Umi Simulator", `https://gx.games/games/va7hsb/umi-simulator/`, mode Rage, decoded 2026-12-15 | Structure and timing of one mode: clock, zone, cage, rings, mines, movement. | The real game's values. Its numbers differ from the wiki in several places. |
| Fan game "Umi Practice", `https://umipractice.pages.dev/`, by another author, who sent the code; the owner confirmed the permission on 2026-12-17 | All four danmaku phases, Remembrance included, with positions, cadences and the wiki's value for nearly every shot. Kitsune Umi takes its whole Remembrance phase, its Rage ring, its cage radii and its Finale spiral's cadence from it. | Where its timings were measured: the code does not say. |
| The owner's description of the cage, 2026-12-15 | Three rings and their directions. | Radii, cadence. |
| Footage | Not studied. | This is the only source that can settle timings and positions. |

Units used for the fan game below: it runs 60 steps per second, and 8 pixels are taken as one tile. That scale is an assumption, so every fan-game distance and speed below carries it.

The fan game's mode Finale and the wiki's account of the last phase are compared with Orrery's last phase in "Eclipse And The Last Phase" below. The mode Procession and the wiki's "Procession of Lively Spirits" are compared with Orrery's middle phase in "Transit And The Procession" below. Procession was also analysed on 2026-12-16 for the Kitsune Umi encounter, which ships all three modes; [the mechanics reference](../mechanics.md) describes them.

## Part By Part

"Engine" says what this project needs before the reference behaviour could be authored. "Data only" means the mechanics exist and only JSON would change.

### Clock And Zone

| | Reference | Orrery |
| --- | --- | --- |
| Goal | Fan game: survive 60 s. | Survive 210 s on the survive clock, 90 s of Clockwork, 60 s of Transit and 60 s of Eclipse, in its own normal fight and in no playlist (DC-V59-25, DC-V59-27, DC-V59-30). |
| Zone radius | Fan game: 3 tiles from the lantern, centre to centre. | 2.5 tiles from the Lamp (`surviveZone.radiusTiles`). |
| Charge | Fan game: rises one step per step inside, falls one per step outside, cap 4.5 s. Above 1.5 s the lantern shows a half-lit sprite; above 3 s the clock runs at double speed. | Same rise and fall. Cap 3 s, double speed from 2 s. No half-lit stage. |
| Zone carrier | Fan game: in Rage the lantern stands still at the centre (that room's own creation code sets its speed to 0). Its default, which Rage does not use, is a straight line at about 1.9 tiles/s that turns back at each end (a span of 16 tiles). | The Lamp orbits the centre at radius 4, 12 degrees per second, counter-clockwise (DC-V59-8). |

Engine: the clock and zone are data only. A back-and-forth straight path is not among the movement kinds (`chase`, `stationary`, `orbit`, `wander`, `square-orbit`, `chase-return-cycle`), so it needs a new kind or an approval to approximate it. A half-lit stage is a drawing change in `app/src/game/phaser/survive-zone-ring.ts`.

### The Cage

| | Reference | Orrery |
| --- | --- | --- |
| Rings | Owner: three rings. The inner and outer ones run counter-clockwise, the middle one clockwise. | Two rings: inner clockwise at radius 9.75, outer counter-clockwise at radius 10.75 (DC-V59-9). |
| Start points | Owner: bearings 0, 90, 180 and 270 on every ring. | Six hidden posts per ring, 60 degrees apart, the outer set offset by 30. |
| Shot | Wiki: three turning shots, 70, 100 and 100 damage, speed 4 tiles/s, ranges 12.6, 14.1 and 15.7 tiles. | 100 damage, speed 4, ranges 10.2102 and 11.2574 (one sixth of each ring). |
| Fan game | Four radii (9.5, 10.5, 11.5 and 12.5 tiles), alternating direction, 30 degrees per second, a new bullet from each of four points every 0.3 s, 100 damage. | A shot from each post every 0.2 s. |

The wiki's three ranges are a quarter of the circumference of rings of radius 8, 9 and 10 tiles. That fits four start points per ring: each shot covers a quarter and expires where the next one started.

Engine: data only. A `turning` bullet whose turn rate is `speed / radius` (in radians per second) stays on its ring, so each ring is four hidden stationary posts that fire one shot along the tangent. `app/src/game/config/orrery-bullets.test.ts` has the "stays on its ring" test that decides the sign of each turn rate; copy it.

Open points to settle from footage:

- The wiki lists a turn rate of 45 degrees per second. At 4 tiles/s that is a circle of radius 5.1 tiles, which does not agree with its own ranges (radius 8, 9, 10 need 28.6, 25.5 and 22.9 degrees per second). One of the two is not what it seems. **Update 2026-12-17:** Umi Practice reads the 45 degrees as the whole sweep over the shot's life, seen from where it left, which a quarter circle gives. It places the rings at 9, 10 and 11 tiles; the ranges alone fit 8, 9 and 10. Kitsune Umi uses Umi Practice's radii. The radius still needs footage.
- Which ring carries the 70-damage shot.
- The cadence of each start point.

### Rings From The Boss

| | Reference | Orrery |
| --- | --- | --- |
| Fan game | A ring of 12 every 2.5 s at 3 tiles/s, 60 damage plus Exposed, always at the same angle. | `comet-ring`: 14 shots every 2.5 s from the Wanderer, each ring turned 9 degrees, 60 damage plus Exposed for 4 s. |
| Wiki | 60 damage, 3.5 tiles/s. | The comets hang at 0.8 tiles/s for 0.6 s, then speed up to 4.2 (the new `accelerating` kind). |

Engine: data only (`ring` pattern, `linear` motion).

### The Mine Field

| | Reference | Orrery |
| --- | --- | --- |
| Fan game | 122 markers in six concentric rings (6, 8, 12, 16, 32 and 48) fly out from the boss for 2 s without hurting, reaching radii of about 0, 2.25, 4.5, 6.75, 9 and 11.25 tiles. Each then turns into a slow bullet (0.375 tiles/s), 40 damage plus Exposed. | Constellations: every 6 s sixteen stars appear faint on the floor, hurt for 3 s after 1.5 s (40 damage), and fade. They do not move and apply no condition (DC-V59-10, DC-V59-21). |
| Wiki | 40 damage, Exposed for 5 s, speed 0.5 tiles/s. | |

Engine: this is the largest gap. It needs a two-stage bullet: one that travels harmlessly for a time and then becomes a different, damaging projectile at the place it reached. The owner approved that mechanic on 2026-12-15 and it was deliberately not built. The ground hazard used by Orrery cannot stand in for it, because a hazard does not travel and a condition on it would also apply while it is still harmless.

### Rotating Four-Way Shots

| | Reference | Orrery |
| --- | --- | --- |
| Fan game | Every 0.7 s two rings of 4, 20 degrees apart, each volley turned 20 degrees further, 3.75 tiles/s, 60 damage. They start after the first mine field. | `pinwheel`: three arms from the Sun turning 40 degrees per second, in bursts of 4 shots, 60 damage. |

Engine: data only (`ring` with `perBurstAdvanceDegrees`).

### Curse Rings From The Rim

| | Reference | Orrery |
| --- | --- | --- |
| Fan game | From 8 s, every 4 s: a ring of 12 from one of eight points on a circle of radius 9.5 tiles, chosen at random, and 0.6 s later a second ring from a point one to three places further round. 3.75 tiles/s, 50 damage plus Cursed. | `meteor-fan`: twelve rim posts each decide every 3 s, with a chance of 0.1, to throw five shots toward the centre. 50 damage plus Cursed for 4 s (DC-V59-11). |
| Wiki | 50 damage, Curse for 4 s, 3.5 tiles/s. | |

Engine: a random volley origin does not exist. `volleyOrigins` cycles in order. The owner approved a random-order option on 2026-12-15 and it was not built. Without it, the probabilistic posts are the closest existing tool, but they cannot guarantee "exactly one, then a second one nearby".

### The Boss, The Player And The Arena

| | Reference | Orrery |
| --- | --- | --- |
| Boss movement | Fan game: drifts for 3 s in a random direction, stops and releases the mine field, rests 2 s, circles the arena centre for 4 s at 27 degrees per second, and repeats. | The Sun never moves. The Wanderer orbits at radius 7. |
| Player | Fan game: sliders (100 to 1,000 HP, speed 0.5 to 1.5 times). | Our Paladin, unchanged: 775 HP, 32 defence, 7.06 tiles/s, with `sick` for the whole attempt so nothing regenerates (DC-V59-4, DC-V59-18). |
| Conditions | Fan game: Exposed and Cursed last 3 s each. Wiki: Exposed 5 s, Curse 4 s; other phases also apply Sick, Pet Stasis, Silenced and Drought. | Exposed 4 s, Cursed 4 s and permanent Sick. The engine has no Pet Stasis. |
| Arena | Not recorded. Take it from footage. | A circle of radius 11.5 tiles (`orrery-circle`). |
| Name and look | Theirs. | Original: a night-sky clockwork, with a floor dial, Sun, Lamp and Wanderer. |

Engine: a movement that changes by a timed cycle (drift, stop, circle) needs either phases that repeat or a new movement kind. This was not checked against the phase system.

## Eclipse And The Last Phase

Added 2026-12-15 with Orrery's last phase, Eclipse (plan V59, DC-V59-26 to DC-V59-29). The owner asked for a phase similar to the reference's last one. Eclipse takes its ideas (a boss that stays put and fires a spiral, a fence, shooters outside it, announced bursts, a climax) and none of its layout, counts or timings, for the three reasons at the top of this file. Each table has three columns because the two sources disagree with each other as much as Eclipse disagrees with either.

- **Actual game** means the RealmEye page's description of the boss's last phase, read 2026-12-15. It gives values per shot and the order of events, and no timings, counts, positions or sizes.
- **Fan game** means the mode Finale of "Umi Simulator", decoded 2026-12-15, with the same assumed scale of 8 pixels to a tile.
- **Eclipse** means the shipped data: `app/src/game/data/enemies/orrery-core.json` (phase `phase-2-eclipse`), `orrery-moon.json`, the two `orrery-lane-post-*.json` files and `projectiles.json`.

### Length, Stages And Place In The Fight

| | Actual game | Fan game | Eclipse |
| --- | --- | --- | --- |
| Place | The last phase of a longer fight. | A mode of its own, started from a menu. | The last of three phases, after 90 s of Clockwork and 60 s of Transit (DC-V59-30; it was the second of two when it was added). A drill can start it alone. |
| Length | Not given. | Survive 60 s. | 60 s of the survive clock, counted from the phase's entry (`exitAfterClockSeconds`), so a lit zone shortens it to as little as 30 s. The fight's goal is 210 s. |
| Stages | Four, each more intense; the last raises every fire rate. No times. | Changes at 12 s and at 30 s. | Marks at 12, 24 and 36 s after a 3 s telegraph, in real seconds. A player who stays by the Lamp ends the phase before the last mark. |
| Boss | Not recorded here. | Stays at the centre. | The Sun stays at the centre, as in Clockwork. |

### Zone And Its Carrier

| | Actual game | Fan game | Eclipse |
| --- | --- | --- | --- |
| Carrier's path | The lantern circles counter-clockwise. No radius or speed. | The lantern drifts 4.5 tiles in a random direction, then orbits counter-clockwise at 24 degrees per second. | The Lamp orbits counter-clockwise at radius 4, 12 degrees per second, from a fixed start at (0, 4). |
| Zone | How it works is not given. | 3 tiles; the clock doubles after 3 s inside. | 2.5 tiles; the clock doubles from 2 s of charge. Unchanged from Clockwork. |

Engine: a drift followed by an orbit is two movements in a row, which no single movement kind gives. A random start direction also needs a seeded draw at spawn. Not built.

### The Spiral From The Boss

| | Actual game | Fan game | Eclipse |
| --- | --- | --- | --- |
| Pattern | A slow clockwise spiral. Shots per volley and cadence are not given. | 5 shots every 0.5 s, each volley turned 20 degrees. From 12 s: 6 shots, turning the other way. | 5 embers every 0.5 s, each volley turned 10 degrees clockwise. From 36 s a second spiral joins, half an arm off and turning the other way; the first one never reverses. |
| Shot | 50 damage and Curse for 2.4 s, at 1.3 or 1.5 tiles/s, curving at 65 degrees per second to either side. | Not recorded in this comparison. | `orrery-ember`: 50 damage and `cursed` for 3 s, 2.2 tiles/s, straight, 7 tiles. |

Engine: data only for the counts and the turn. A curving shot exists (`turning`); whether one attack can alternate the side each shot curves to was not checked.

### The Fence

| | Actual game | Fan game | Eclipse |
| --- | --- | --- | --- |
| Shape | Not described on the page. | A diamond: 16 straight shots every 0.5 s from four points above and below the centre, 9 to 13.5 tiles out. | A diamond of four straight lanes a side, fired by 16 hidden posts standing on the inner cage ring (9.75 tiles). Lanes run at 6.894, 7.601, 8.309 and 9.016 tiles from the centre and alternate direction. Both cage rings of Clockwork stay around it; the outer one starts 3 s after the phase is entered (DC-V59-33). |
| Density | - | One volley every 0.5 s. | One bullet per post every 0.25 s at 4 tiles/s. Lanes are 0.707 tiles apart, less than the player's width plus a bullet's, so the diamond cannot be crossed. |
| Damage | - | Not recorded in this comparison. | 100, as the cage. |

Engine: data only.

### Shooters Outside The Fence

| | Actual game | Fan game | Eclipse |
| --- | --- | --- | --- |
| Who | Spirits on the border. Their number, places and cadence are not given. | Two turrets orbiting at radius 12, clockwise at 24 degrees per second. | Two Moons orbiting at radius 10.5, opposite each other, clockwise at 18 degrees per second. |
| Fire | Star shots inward. | One mine a second toward the centre, up to 30 degrees to either side. | Every 0.4 s each Moon decides, with a chance of one half, to throw one star toward the centre, anywhere in a 60 degree cone: one every 0.8 s on average. A second, identical attack from 36 s doubles that. |
| Shot | 30 damage and Exposed for 3 s, at 1.7, 2 or 2.3 tiles/s. | Not recorded in this comparison. | `orrery-moonstar`: 40 damage and `exposed` for 4 s, at 2, 2.6 or 3.2 tiles/s, 20 tiles. |

Engine: data only. The random timing is a side effect of the engine, not a choice: only the probabilistic cadence draws one of several speeds.

### Announced Bursts

| | Actual game | Fan game | Eclipse |
| --- | --- | --- | --- |
| Where and when | Explosions, each preceded by a warning sign. No places or times. | From 12 s a burst every 3 s, alternating left and right with top and bottom, 8 tiles out. | From 12 s a flare every 3 s, 5 tiles east and west of the Sun, then south and north. |
| Warning | A warning sign. Its length is not given. | Not recorded in this comparison. | A red spot on the floor for 1.5 s, growing more opaque, with a ring closing on it (`warningSeconds`, DC-V59-29). |
| The burst | A double ring of spear shots, 50 damage, that slow to a stop after 6.3 and 3.4 tiles. A third, faster ring joins later. | From 30 s the bursts come with curse rings. | Two rings of eight, 50 damage, that do the opposite: they hang at 0.3 tiles/s for 0.8 s and then speed up, to 4.5 and 6 tiles. From 24 s eight `orrery-comet` (60 damage and `exposed` for 4 s) join each flare. |

Engine: the `accelerating` kind accepts a falling speed but needs a final speed above zero, so Kitsune Umi's explosion shots end at 0.05 tiles/s instead of stopping. The warning is data only on an attack with fixed origins and one fixed cooldown; a random origin (the fan game's mine field in Rage) could not be announced without storing the drawn position first.

### Display

| | Actual game | Fan game | Eclipse |
| --- | --- | --- | --- |
| Phase progress | Not recorded here. | A row of about 30 small bars under the phase's name, in the top left corner (the owner's screenshot, 2026-12-15). | The same idea, by the owner's request (DC-V59-28): the phase's name, 30 bars, "Phase n of m" and the clock seconds left, in the top left corner of the playfield. The centred survive bar stays for the whole goal. |
| Colours | Theirs. | Theirs. | Orrery's own: gold is plain damage, blue is `exposed`, purple is `cursed`. No new art was made for Eclipse. |

### What To Change To Move Toward Either Source

1. Take every missing number from footage first: stage times, shots per volley, cadences, the spirits' places, the warning's length and the arena. The page gives none of them, and the fan game's are one fan's choice.
2. Data only: the spiral's counts and turn, the shooters' orbit and rate, the flare's places and period, damage and condition lengths.
3. Engine work, each in its own phase with tests: a shot that slows to a stop, a carrier that drifts and then orbits, and a volley that alternates its curve.
4. Keep the stage marks in real seconds or move them to clock seconds on purpose: today a fast player skips the climax, which neither source is known to allow.

## Transit And The Procession

Added 2026-12-15 with Orrery's middle phase, Transit (plan V59, DC-V59-30 to DC-V59-32). The owner delegated the design and asked for a phase modelled on the fan game's mode Procession, read alongside the RealmEye page's description of the matching phase. Transit takes the ideas (the arena narrowed to a central band, walls with gaps marching along it, first from one end and then from both, and a body that bursts each time it reaches the band's edge) and none of the layout, counts or timings, for the three reasons at the top of this file.

- **Actual game** means the RealmEye page's section "Procession of Lively Spirits", one of the boss's three danmaku phases, read 2026-12-15 through the owner's browser. Its order of events: the boss seals the left and right of the arena with walls of flame, leaving one column in the middle; a rain of rainbow shots flies down the column; the boss bounces round the arena and releases an expanding ring of fire waves each time it touches a flame wall or the top or bottom; the lantern moves up and down the arena's vertical axis. In the boss's harder form the rainbow shots come from the top and the bottom and form walls with gaps. Per shot it lists 60 damage and Curse for 2.4 s at 2 and at 3.5 tiles/s; 60 damage and Exposed for 4 s, accelerating from 0 to 4 tiles/s; 50 damage and Exposed for 4 s, accelerating from 0 to 3.5 tiles/s; and 80 damage at 3.5 tiles/s. It gives no timings, counts, positions or sizes.
- **Fan game** means the mode Procession of "Umi Simulator", decoded 2026-12-15, with the same assumed scale of 8 pixels to a tile.
- **Transit** means the shipped data: phase `phase-2-transit` of `app/src/game/data/enemies/orrery-core.json`, `orrery-traveller.json` and the `orrery-curtain` projectiles in `projectiles.json`.

### Length And Place In The Fight

| | Actual game | Fan game | Transit |
| --- | --- | --- | --- |
| Place | One of three danmaku phases, drawn in a random order between damage phases. | A mode of its own, the second in the menu (Rage, Procession, Finale). | The second of three phases, after 90 s of Clockwork and before Eclipse. A drill can start it alone. |
| Length | Not given; standing by the lantern shortens it. | Survive 60 s. | 60 s of the survive clock from the phase's entry, so a lit zone shortens it to as little as 30 s. |
| Stages | Two forms: the harder one adds shots from the bottom. | One stage. | Marks at 20.5 s (rising curtains) and 40 s (sparks join the rings), in real seconds after a 3 s telegraph. |

### The Walls And The Column

| | Actual game | Fan game | Transit |
| --- | --- | --- | --- |
| Walls | Walls of flame seal the left and right, leaving one column. | Three columns of shots a side, 2 tiles apart, rising at about 3.75 tiles/s, plus a second set offset by 1 tile, a volley a second; 100 damage. The lane between them is 9 tiles wide. | No separate walls: every curtain spans the whole arena, and outside the central band (about 6 tiles wide) it has no gap, so the sides cannot be held. |
| Shots down the column | Rainbow shots fly down the column. | Every second three shots fall from the top at 2.25 tiles/s, 1 to 4 cells apart at random, and a second, smaller set at 3.75 tiles/s; 60 damage and Curse for 3 s, their colour cycling. | Every second a curtain falls at 3 tiles/s: eight cells 0.75 tiles apart in the band with a gap of two cells, which moves through four fixed slots (A, C, D, B). 60 damage and `cursed` for 3 s. |
| From both ends | The harder form: walls with gaps from the top and the bottom. | Not in the mode. | From 20.5 s a curtain also rises from the south, half a second after each falling one, inside the band only, its gap order mirrored. |

Engine: data only for everything Transit does. A wall that ends at the arena's rim needs one projectile per distance from the centre line, because a bullet's range is per projectile: the eleven side lanes are eleven projectiles. A bullet that expires on leaving the arena would make that one projectile; it does not exist. Random gaps would need a seeded draw per curtain that still guarantees one gap; a fixed order was chosen so the pattern can be learned.

### The Moving Body

| | Actual game | Fan game | Transit |
| --- | --- | --- | --- |
| Path | Bounces round the arena. | Starts down and to the right at 7.5 tiles/s inside a band 8 tiles wide, reflecting off its sides and top; after seven bounces it turns sideways. | The Traveller, a body dressed as the Wanderer, orbits the Sun clockwise at radius 3, 45 degrees per second, from the north. The Sun itself stays put. |
| Burst | An expanding ring of fire waves at each touch of a wall, the top or the bottom. | At each bounce a ring of 12 at 4.5 tiles/s and a ring of 4 at 2.25 tiles/s, both starting at a fifth of their speed for 0.5 s; 60 damage and Exposed for 3 s. | At the north, east, south and west of its circle, every 2 s, a ring of 12 `orrery-comet` (60 damage and `exposed` for 4 s, slow for 0.6 s and then accelerating). East and west are the band's edges. From 40 s a ring of 12 gold sparks joins each one. |

Engine: a body that bounces off walls is not a movement kind. The orbit with ring times on its four extremes stands in for it.

### Zone And Its Carrier

| | Actual game | Fan game | Transit |
| --- | --- | --- | --- |
| Carrier's path | The lantern moves up and down the arena's vertical axis. | Not recorded in this comparison. | The Lamp on its usual orbit, radius 4, counter-clockwise at 12 degrees per second, from (0, 4). Its 2.5-tile zone always overlaps the band. |

Engine: a back-and-forth path is not a movement kind (see "Clock And Zone" above). The zone belongs to the `orrery-lamp` archetype, so a second Lamp with another path would also need the zone to name more than one archetype.

### Display

| | Actual game | Fan game | Transit |
| --- | --- | --- | --- |
| Phase progress | Not recorded here. | The same bar row as Finale. | The counter of DC-V59-28: "Transit", 30 bars, "Phase 2 of 3" and the clock seconds left. |
| Colours | Rainbow shots. | Cycling colours. | Orrery's own: purple curtains are `cursed`, blue comets are `exposed`, gold sparks are plain damage. No new art was made for Transit. |

### What To Change To Move Toward Either Source

1. Take every missing number from footage: the column's width, the rain's density and speed, the boss's speed and the lantern's path. The page gives none of them.
2. Data only: the curtain's speed and period, the gap order, the ring's counts and the stage time.
3. Engine work, each in its own phase with tests: a movement that bounces off authored walls and fires on each bounce, a back-and-forth path for the zone's carrier, a seeded gap per curtain, and a bullet that expires at the arena's rim.

## If Permission Arrives

1. Write down the permission: who gave it, the date and what it covers. It becomes the first source of a new plan. (The owner confirmed on 2026-12-16 that permission was given. Who gave it, when and what it covers are still to be written here by the owner.)
2. Keep Orrery as it is. Build the reference fight as a new encounter with its own id and rules version, so Orrery's attempts and fingerprint stay comparable.
3. Start a new plan with `/brainstorm`. It changes gameplay scope, so it needs recorded decisions.
4. Settle the open points from footage with `/study-phase`: the cage's turn rate and cadence, the arena, the boss's path, every timing. Read the wiki through Claude in Chrome, as `AGENTS.md` requires.
5. Build the two missing mechanics first, each in its own phase with tests: the two-stage bullet and the random volley origin. Then the back-and-forth movement, if the zone carrier needs it.
6. Author the data. Label each value with its real source (`wiki-prose`, `video-observation` or `footage-measured`, as the other encounters do), never `trainer-authored`.
7. Reuse the Orrery tests as models: `app/src/game/config/orrery-bullets.test.ts`, `app/src/game/simulation/orrery-encounter.test.ts`, `app/src/game/simulation/orrery-runtime-bounds.soak.test.ts` and `app/tests/orrery.spec.ts`.

The owner set no bullet budget for this fight (DC-V59-6). The reference's mine field alone is 122 bullets per release, so run the runtime-bound soak and `npm run bench` before anything else is tuned.

## How To Get The Fan Game's Logic Again

The decoded notes are not in the repository: they are another author's code. A private copy is in `app/umi-study.local/umi-code.txt`, which git ignores. To produce it again:

1. Open the game's page in a browser and start it. The game runs in a frame whose address carries a `track` and a `release` id.
2. The files are at `https://play.gx.games/<gameId>/<trackId>/<releaseId>/<file>`. `runner.json` lists them; `game.unx` holds the game's data.
3. Put `game.unx` in an empty folder and run, from another folder: `python -I docs/orrery/gmdis.py <path>/game.unx > umi-code.txt`.

[The reader script](gmdis.py) is a rough reader for GameMaker bytecode 17. It prints each event as an expression stack with labels and gotos, not as structured code. In the output, `objUmi` is the boss in all three modes, `objOtherShit2` is the Rage controller (cage and curse rings), `objLantern` is the zone, and the rooms are 1 for Rage, 2 for Procession and 4 for Finale.
