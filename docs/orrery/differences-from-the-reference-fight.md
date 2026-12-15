# Orrery And Its Reference Fight: What Differs, And Why

Written 2026-12-15, with plan V59. This file is for the owner. It explains why Orrery is not the fight it was inspired by, lists every difference part by part, and says what would have to be built or changed to move toward that fight. It is a guide for a later, separate piece of work that the owner would do by hand if the rights holder allows it. Nothing in this file is approved work, and nothing in it is a fidelity claim.

## Why Orrery Is Different

1. **No permission yet.** The reference fight belongs to its publisher. The fan game that was studied belongs to its author. Neither gave this project permission to reproduce the fight.
2. **The agent's limit.** The agent that planned and built Orrery builds generic mechanics and original encounters. It does not build a reproduction of a specific existing game's fight: its name, characters, art, layout or timings. The owner accepted this on 2026-12-15 and asked for an original, creative encounter instead (plan V59, DC-V59-1).
3. **The sources do not support a fidelity claim.** `AGENTS.md` says: never invent ROTMG fidelity claims. The wiki gives numbers for each shot but no timings and no positions. The fan game is one fan's reconstruction with its own approximations. No footage of the real fight was studied.

What Orrery took from the reference is the kind of mechanic and the damage level, as the owner asked (DC-V59-2, DC-V59-3): a survive goal, a zone that speeds the clock, a ring of bullets that fences the arena, shots that ignore defence, and 100, 60, 50 and 40 damage per hit.

## The Sources And How Much To Trust Each

| Source | What it gives | What it does not give |
| --- | --- | --- |
| RealmEye page `https://www.realmeye.com/wiki/kitsune-umi`, read 2026-12-15 (page dated Exalt 5.2.0.0) | Per shot: damage, condition and its duration, speed, range, turn rate. Every shot ignores defence. | Timings, cadences, positions, how many shots per volley, how the zone works. |
| Fan game "Umi Simulator", `https://gx.games/games/va7hsb/umi-simulator/`, mode Rage, decoded 2026-12-15 | Structure and timing of one mode: clock, zone, cage, rings, mines, movement. | The real game's values. Its numbers differ from the wiki in several places. |
| The owner's description of the cage, 2026-12-15 | Three rings and their directions. | Radii, cadence. |
| Footage | Not studied. | This is the only source that can settle timings and positions. |

Units used for the fan game below: it runs 60 steps per second, and 8 pixels are taken as one tile. That scale is an assumption, so every fan-game distance and speed below carries it.

The other two modes of the fan game (Procession and Finale) were decoded but not analysed.

## Part By Part

"Engine" says what this project needs before the reference behaviour could be authored. "Data only" means the mechanics exist and only JSON would change.

### Clock And Zone

| | Reference | Orrery |
| --- | --- | --- |
| Goal | Fan game: survive 60 s. | Survive 90 s on the survive clock, in its own normal fight and in no playlist (DC-V59-25). |
| Zone radius | Fan game: 3 tiles from the lantern, centre to centre. | 2.5 tiles from the Lamp (`surviveZone.radiusTiles`). |
| Charge | Fan game: rises one step per step inside, falls one per step outside, cap 4.5 s. Above 1.5 s the lantern shows a half-lit sprite; above 3 s the clock runs at double speed. | Same rise and fall. Cap 3 s, double speed from 2 s. No half-lit stage. |
| Zone carrier | Fan game: the lantern travels a straight line across the arena at about 1.9 tiles/s and turns back at each end (a span of 16 tiles). | The Lamp orbits the centre at radius 4, 12 degrees per second, counter-clockwise (DC-V59-8). |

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

- The wiki lists a turn rate of 45 degrees per second. At 4 tiles/s that is a circle of radius 5.1 tiles, which does not agree with its own ranges (radius 8, 9, 10 need 28.6, 25.5 and 22.9 degrees per second). One of the two is not what it seems.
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

## If Permission Arrives

1. Write down the permission: who gave it, the date and what it covers. It becomes the first source of a new plan.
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
