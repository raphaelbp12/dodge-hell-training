# Plan V59: Orrery - An Original Survive Encounter With A Clock-Speeding Zone

Phases 163-167. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

This plan adds a seventh encounter, Orrery: a survive fight inside a cage of counter-rotating bullets, where a small lit zone travels round the arena and doubles the survive clock for a player who stays in it. It adds two simulation mechanics the encounter needs (a bullet that changes speed in flight, and the clock-speeding zone) and builds everything else from features that already ship.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- The owner's messages of 2026-12-15. The owner declined a `/brainstorm` question round and delegated every design decision: "I don't want to make a brainstorm, I think you can figure out all the design decisions yourself." The owner's own requirements are recorded as DC-V59-1 to DC-V59-6; every other decision below was taken by the agent under that delegation and is the owner's to overturn.
- Reference material, used to understand how each mechanic behaves and to set the damage level, never as a layout to copy: the fan game "Umi Simulator" (https://gx.games/games/va7hsb/umi-simulator/, mode Rage, decoded 2026-12-15) and the RealmEye page https://www.realmeye.com/wiki/kitsune-umi (read 2026-12-15, page dated Exalt 5.2.0.0).
- Plan V40 (Loom): the precedent for an original encounter with trainer-authored values, and the model for this plan's data files and tests.
- Plan V51 (Celestial): the ground hazard that is harmless, then damaging, then fades (`celestial-portal.json`), the hidden wave spawner (`celestial-spawner.json`) and an orbiting enemy with `initialPhaseDegrees`.
- Plan V54: the survive goal (`surviveSeconds`), difficulties and playlists.
- Plan V22 A12: a gameplay data edit changes its rules version and fingerprint in the same change.

Nothing in this plan is a ROTMG fidelity claim. Orrery is not a reproduction of any existing fight: its name, look, layout, timings and attack shapes are original, and every value is trainer-authored (`tuningSource: "trainer-authored"`).

If this file and a recorded decision of an earlier plan disagree, stop and ask.

## Completed Baseline

Six encounters ship: Crystal Worm, Loom, Killer Bee Queen, Miasma, Shatters: Patience and O3: Celestial. Bullets move by one of four motion kinds (`linear`, `boomerang`, `turning`, `wavy`); no shipped projectile uses `turning` yet. A survive encounter clears in Challenge when `state.elapsedSeconds` reaches `surviveSeconds`, and is endless in Training.

## Confirmed Design

Carried forward unchanged: the fixed-step deterministic simulation, the once-only hit rule per projectile, lifetime-only expiry, no collision despawn, no enemy that blocks the player, the Paladin player and its stats, and the art direction (abstract, sober shapes; no faces or eyes; nothing sharp or beam-like outside an enemy's hull; small emblems).

Added by this plan:

- A fifth bullet motion kind, `accelerating`: a straight path whose speed changes at a constant rate after a delay until it reaches a final speed.
- A survive clock that is separate from simulation time, and an optional `surviveZone` on an encounter that makes that clock run faster while the player stays near a designated enemy.
- The encounter Orrery, with its own circular arena, floor pattern, enemies, projectiles and backdrop.

### The Fight

The arena is a circle. A hub (the Sun) sits at its centre. A small lit body (the Lamp) circles the hub counter-clockwise on an inner orbit, and a larger body (the Wanderer) circles it clockwise on an outer orbit. Because they travel in opposite directions they pass each other every 10 seconds; this plan calls that a conjunction.

- **The zone.** Standing within 2.5 tiles of the Lamp charges it. After 2 seconds of charge the survive clock runs at double speed. Leaving drains the charge at the same rate, with one second of grace.
- **The cage.** Two rings of bullets run along the rim, the inner one clockwise and the outer one counter-clockwise. They are the arena boundary that hurts: 100 damage.
- **The pinwheel.** The Sun fires three dashed spiral arms that turn clockwise. An arm sweeps across the zone about every 2.3 seconds, and the player crosses through the gaps between dashes.
- **Comet rings.** Every 2.5 seconds the Wanderer releases a ring of 14 comets that hang for a moment and then rush outward. Every fourth ring is released at a conjunction, right beside the zone.
- **Meteor fans.** Twelve hour marks on the rim each decide at random whether to throw a five-shot fan toward the centre. These shots apply Cursed.
- **Constellations.** Every 6 seconds a pattern of sixteen stars appears faint on the floor, becomes damaging after 1.5 seconds, and fades.

The pressure peaks at each conjunction, which is also where the reward is: the fight asks whether the player holds the zone through it or steps out and loses the charge.

## Recorded Decisions - 2026-12-15

Owner's requirements:

- **DC-V59-1.** The encounter is original, creative and compelling, and follows the existing art style.
- **DC-V59-2.** The encounter is challenging and uses the damage level of the reference fight: 100, 60, 50 and 40 per hit.
- **DC-V59-3.** Every shot ignores defence (`armorPiercing: true`); the star hazard's contact is armour piercing too.
- **DC-V59-4.** The player is our own Paladin, unchanged.
- **DC-V59-5.** Nothing in the encounter can be hurt; it is a survive encounter.
- **DC-V59-6.** The encounter gets its own arena and floor pattern. The owner set no bullet budget for it.

Decisions taken by the agent under the delegation:

- **DC-V59-7.** Name and identity: "Orrery", id `orrery`, rules version `orrery-paladin-v1`. A night-sky clockwork theme: brass, pale gold, moonlight blue and violet on a deep blue floor.
- **DC-V59-8.** The zone moves. The Lamp orbits; it is never at the arena centre and never stationary.
- **DC-V59-9.** The cage is built from the existing `turning` motion and twelve hidden, stationary posts that fire along the ring. A separate "orbiting bullet" motion is not built: a turning bullet whose turn rate is `speed / radius` already travels a ring.
- **DC-V59-10.** The harmless-then-damaging hazard is the existing ground hazard pattern of plan V51 (an enemy with timed phases and a phase-level contact damage). A two-stage bullet is not built.
- **DC-V59-11.** A random rim origin is achieved with the existing probabilistic cadence on twelve hidden posts, each deciding for itself. A random-order option for `volleyOrigins` is not built.
- **DC-V59-12.** The `accelerating` motion kind is built, with a positive final speed. A bullet that slows to a stop and lingers is not built.
- **DC-V59-13.** The survive clock counts in whole steps. Each step adds 1, or `clockMultiplier` while the zone is lit, to an integer `surviveClockTicks`; the attempt clears when `surviveClockTicks * fixedStepSeconds >= surviveSeconds`. In an encounter without a zone the ticks equal `ticksElapsed`, so every existing encounter clears on exactly the step it clears on today.
- **DC-V59-14.** `clockMultiplier` is an integer of at least 2. Simulation time, and every cadence, phase timer and enemy age that reads it, never changes speed.
- **DC-V59-15.** Zone membership is measured centre to centre: the player is inside when the distance from the player's position to the nearest live enemy of the zone's archetype is at most `radiusTiles`. Charge is an integer step count that rises by one per step inside, falls by one per step outside, and is clamped to `[0, maxChargeSeconds]`. The zone is lit when the charge is at least `chargeSeconds`.
- **DC-V59-16.** Wherever a time is compared with or shown against `surviveSeconds` (the Challenge HUD, the rail goal, the results panel, medals, best survive time), the value is the survive clock. Elapsed real time stays what replays, attempt length and every other display use. A stored attempt without the new field reads its elapsed time, which is the same number for every encounter that existed before this plan.
- **DC-V59-17.** In Training the encounter is endless, as every survive encounter is. The zone still charges and lights there, but there is no clock to speed. (Amended by DC-V59-25: Orrery's normal fight is no longer endless.)
- **DC-V59-18.** The player has `sick` for the whole attempt (`permanentConditions: ["sick"]`), so there is no regeneration. This is what makes 100/60/50/40 against 775 HP challenging.
- **DC-V59-19.** (Superseded by DC-V59-25.) Difficulties use the standing values of every survive encounter: 30, 45 and 60 seconds with multipliers 0.75, 1 and 1.25.
- **DC-V59-20.** (Superseded by DC-V59-25.) Orrery is the sixth of seven playlist entries, after Shatters: Patience and before O3: Celestial, in all three playlists.
- **DC-V59-21.** The star hazard applies no condition. Contact conditions are not gated by phase, so a condition on it would also apply while it is still harmless.
- **DC-V59-22.** No house replay, bot profile or landing-page showcase is added. The bot does not know about the zone.
- **DC-V59-24.** (Owner, 2026-12-15.) The look of the zone replaces the brass ring and the Lamp's three-disc halo: the Lamp is one solid circle; the zone is a translucent greenish disk at the full zone radius with a thin edge in the same green (faint idle, stronger with the charge, strongest lit, fill never above about 0.25), drawn on the floor under bodies and bullets; a pool of at most 10 small "+" and hourglass icons rises from random points inside it and fades, slower idle and faster lit; while lit the player has a soft green glow under its sprite; Training matches Challenge; reduced motion keeps the disk and a steady glow with no icons and no pulsing. The green is `zoneGreen 0x6fd08c` in `fx/decor/palette.ts`. Art direction still applies: abstract, sober, nothing sharp.
- **DC-V59-25.** (Owner, 2026-12-15.) Orrery is not part of Challenge: it leaves all three playlists, which return to their six entries and order. Orrery carries its own goal: its normal fight (the one started from its home card) is cleared when the survive clock reaches 90 seconds, authored as `surviveSeconds: 90` on its encounter entry. The zone speeds that clock exactly as before wherever a survive goal is set. There are no difficulty levels for it. This supersedes DC-V59-19 and DC-V59-20 and amends DC-V59-17. `difficulties.json` keeps an `orrery` block because the validator requires every encounter to have one; nothing reads it.
- **DC-V59-23.** (Owner, 2026-12-15.) The difficulties fingerprint is recorded per encounter, so adding an encounter needs no `difficultiesVersion` bump and existing Challenge records keep counting; changing an existing encounter's values still needs a bump. `difficultiesVersion` stays 1.
- **DC-V59-26.** (Owner delegated the design, 2026-12-15.) A phase may end on the survive clock: `exitAfterClockSeconds` on a phase ends it when the clock has advanced that many seconds since the phase was entered, counted in whole clock ticks. A lit zone speeds the clock, so it shortens the phase; simulation time and cadences still never change speed. It is never authored together with `exitAfterSeconds`, it gates a health-based advance exactly as `exitAfterSeconds` does, and a drill loops on it. The last phase of a full fight has nothing to advance to, so there it only fills the counter of DC-V59-28.
- **DC-V59-27.** (Owner delegated the design, 2026-12-15: "a new phase similar to the finale".) Orrery's fight has two phases and rules version `orrery-paladin-v2`. Phase 1, **Clockwork**, is the fight as built, for 90 s of the clock. Phase 2, **Eclipse**, lasts 60 s of the clock, so the goal is `surviveSeconds: 150` (amends DC-V59-25). Clockwork's minions leave when it ends, the Lamp included; Eclipse brings its own Lamp at (0, 4). Eclipse is an original phase built from the reference's ideas (a stationary boss with a spiral, a fence, shooters outside it, announced bursts, a climax), not a copy of its layout, counts or timings; nothing in it is a ROTMG fidelity claim. Its parts, with times in real seconds after the phase's 3 s telegraph:
  - The inner cage ring stays (6 posts, 9.75 tiles). (The outer one too, since DC-V59-33.)
  - A diamond of four straight lanes a side inside that ring, from 16 hidden posts on it: lanes at (9.75 + n) / sqrt 2 tiles from the centre (6.894, 7.601, 8.309, 9.016), alternating direction, one bullet every 0.25 s at 4 tiles/s, 100 HP. Lanes are 0.707 tiles apart, less than the player's width plus the bullet's, so the diamond is a wall. The play area is the square inside it, half-diagonal 9.75 tiles.
  - From 0 s the Sun fires a five-arm spiral of embers (50 HP, `cursed` 3 s, 2.2 tiles/s, 7 tiles) every 0.5 s, each volley turned 10 degrees clockwise.
  - Two Moons orbit outside the cage at 10.5 tiles, opposite each other, clockwise at 18 deg/s. Every 0.4 s each decides with a chance of one half to throw one star (40 HP, `exposed` 4 s, at 2, 2.6 or 3.2 tiles/s) toward the centre, anywhere in a 60 degree cone.
  - From 12 s a flare every 3 s, at 5 tiles east and west of the Sun, then south and north, alternating: two rings of eight (50 HP) that bloom slowly for 0.8 s and then burst, one to 4.5 tiles and one to 6.
  - From 24 s a ring of eight comets joins each flare.
  - From 36 s a second ember spiral, half an arm off and turning the other way, and a second, identical Moon attack, so both rates double.
  - The stage marks are real seconds, not clock seconds: a player who stays by the Lamp ends the phase before the climax.
  - No new appearance: gold is plain damage, blue is `exposed`, purple is `cursed`, as in Clockwork.
  - In Training the full fight has no goal, so Eclipse does not end; a drill of it loops or ends on its 60 s.
- **DC-V59-28.** (Owner, 2026-12-15: "a similar phase progress counter ... in almost the same region of the screen ... the counter has many bars".) A phase that ends on the clock shows a counter in the top left corner of the playfield: the phase's name, a row of 30 bars that fill as its clock runs, "Phase n of m" and the clock seconds left, with `x2` and a glow while the zone is lit. It is decorative (`aria-hidden`); the rail keeps the accessible phase and time. The centred survive bar stays, for the whole goal. On a playfield too narrow for both, the counter moves under the centred bar.
- **DC-V59-29.** (Owner, 2026-12-15: "anticipation ... the specific position before being spawned".) A volley fired from an authored arena position may be announced: `warningSeconds` on `volleyOrigins` marks the next origin on the floor that long before its volley, as a translucent red spot (the bomb telegraph's red) that grows more opaque, with a ring closing on it; reduced motion keeps the spot and drops the ring. It needs `jitterTiles` 0 and a cadence with one fixed cooldown, so the marked place and time are the volley's own. The warning is drawn from the attack clock and changes no simulation state. Eclipse's flares carry 1.5 s.

- **DC-V59-30.** (Owner delegated the design, 2026-12-15: "add a third phase ... the way PR #172 added Eclipse", modelled on the fan game's mode Procession and the RealmEye page's matching phase, "Procession of Lively Spirits".) Orrery's fight has three phases and rules version `orrery-paladin-v3`: **Clockwork** (90 s of the clock), **Transit** (60 s) and **Eclipse** (60 s), in the fan game's order. The goal is `surviveSeconds: 210` (amends DC-V59-27). Eclipse's phase id becomes `phase-3-eclipse`, so its label reads "Phase 3 - Eclipse". Clockwork's minions leave when Transit begins and Transit's leave when Eclipse begins. In Training the full fight has no goal, so the clock adds one tick a step even while the zone is lit; Clockwork and Transit still end on their clock seconds there, and Eclipse does not end.
- **DC-V59-31.** (Owner delegated the design, 2026-12-15.) Transit is an original phase built from the reference's ideas (the arena narrowed to a central band, walls with gaps marching along it from one end and later from both, a body that bursts at the band's edges), not a copy of its layout, counts or timings; nothing in it is a ROTMG fidelity claim. It reuses existing mechanics only: fixed volley origins (DC-V51-3), marked volleys with a period (plan V23), the orbit movement with a start delay, and the Lamp. Its parts, with times in real seconds after the phase's 3 s telegraph:
  - **Curtains.** From 0 s, every second, a curtain falls from the line 11.1 tiles north of the Sun at 3 tiles/s across the whole arena. Its shots are `orrery-curtain` meteors: 60 damage and `cursed` for 3 s.
  - **The band.** Inside the central band the curtain is eight cells 0.75 tiles apart (x = plus or minus 0.375, 1.125, 1.875, 2.625), fired by the Sun from fixed origins on the line. Two neighbouring cells are missing from every curtain: the gap. The cells pair into four slots, west to east A, B, C, D, and the gap moves A, C, D, B and repeats, so it jumps 3 or 1.5 tiles each second. The free width of a gap, between its neighbours' bullets, is 2 tiles; the player is 0.556 tiles wide.
  - **The sides.** Outside the band, eleven lanes a side (x = plus or minus 3.375 to 10.875, 0.75 tiles apart) fire as the curtain's line reaches the rim, on that line, and expire on the rim opposite, so the curtain is one straight line across the arena and has no gap there. Two lanes are 0.5 tiles apart between their bullets, less than the player's width, so a player outside the band is struck by every curtain.
  - **Rising curtains.** From 20.5 s a second curtain rises from 11.1 tiles south, half a second after each falling one, inside the band only, with its gap mirrored: D, B, A, C.
  - **The Traveller.** A new body, dressed as the Wanderer, waits at the north of a circle of radius 3 round the Sun for the telegraph, then turns clockwise at 45 deg/s, so it reaches the north, east, south and west of its circle every 2 s; east and west are the band's edges. At each of those points it releases a ring of 12 `orrery-comet` (60 damage, `exposed` 4 s). From 40 s a ring of 12 `orrery-spark` (60 damage), half an arm off, joins each comet ring.
  - **The Lamp** comes back at (0, 4) on its usual orbit (radius 4, counter-clockwise, 12 deg/s). Its zone always overlaps the band.
  - The stage marks are real seconds, as in Eclipse: a player who stays by the Lamp ends the phase before the rising curtains have run long.
  - No new appearance: gold is plain damage, blue is `exposed`, purple is `cursed`.
- **DC-V59-32.** (Owner delegated the design, 2026-12-15.) What Transit leaves out, because it would need a mechanic that does not exist: a body that bounces off walls (the Traveller orbits instead, and its ring times match the extremes of its circle), a Lamp that moves up and down (the zone archetype keeps its orbit), random gaps (the gap order is fixed, so it can be learned) and a bullet that expires at the arena's rim (each side lane is its own projectile with its own range). None is added to the deferred register: none is a gap a player could notice.
- **DC-V59-33.** (Owner delegated the choice, 2026-12-15, after the review of PR #173.) Eclipse also runs Clockwork's outer cage ring (6 `orrery-cage-post-outer`, 10.75 tiles), starting 3 s after the phase is entered (`initialAttackDelaySeconds` on each post). Transit has no cage, so a player could be outside the inner ring when Eclipse began and stand still there for the whole phase. The delay leaves a player at the rim the same time to run in as without the ring. Simulated on 144 places outside the inner ring with two seeds, standing still for 60 s: 99 of 288 runs survived before and none after. Rejected: rim posts alone (70 survived) and Moons that hurt on touch (56 survived). This amends DC-V59-27. The rules version stays `orrery-paladin-v3`, which had not been released. (Merging `main` on 2026-12-17 moved the unreleased version to `orrery-paladin-v5`: `main` had released its own v3 and v4.)

Approved by the owner earlier the same day and deliberately not built, because the encounter does not need them: orbiting bullets (DC-V59-9), two-stage bullets (DC-V59-10) and a random volley origin (DC-V59-11). None of them is a gap a player could notice, so none is added to the deferred register.

## Value Sheet

All values are trainer-authored. Bearings are in degrees with 0 pointing east and angles growing clockwise on screen (y points south). The simulation step is 1/60 second.

### Arena And Encounter

| Item | Value |
| ---- | ----- |
| Arena `orrery-circle` | circle, centre (0, 0), radius 11.5 tiles, no hazards |
| Player spawn | (0, 5.5) |
| Primary archetype | `orrery-core`, placed by `arena-center` |
| `maxConcurrentMinions` | 44 (1 Wanderer, 1 Lamp, 12 cage posts, 12 rim posts, 1 sky spawner, 16 stars, 1 spare) |
| `permanentConditions` | `["sick"]` |
| `surviveSeconds` | 210, cleared when the survive clock reaches it: 90 s of Clockwork, 60 s of Transit and 60 s of Eclipse (DC-V59-25, DC-V59-27, DC-V59-30) |
| `surviveZone` | archetype `orrery-lamp`, `radiusTiles` 2.5, `chargeSeconds` 2, `maxChargeSeconds` 3, `clockMultiplier` 2 |
| Session | countdown 3 s, retry countdown 0, history limit 100 |

### Enemies

Every enemy has no `health`, `contactDamageHp` 0 unless stated, no contact conditions and `blocksPlayer: false`. The core spawns every other enemy with `offsets-from-owner`; the core is at the arena centre, so an offset is an arena position.

| Archetype | Body | Placement | Movement | Drawn |
| --------- | ---- | --------- | -------- | ----- |
| `orrery-core` (the Sun) | beveled-octagon 2 x 2 | arena centre | stationary | look `sun` |
| `orrery-lamp` (the Lamp) | beveled-octagon 0.8 x 0.8 | (0, 4) | orbit, radius 4, 12 deg/s, `ccw`, `initialPhaseDegrees` 90, approach speed 3 | look `lamp` |
| `orrery-wanderer` (the Wanderer) | beveled-octagon 1.5 x 1.5 | (0, -7) | orbit, radius 7, 24 deg/s, `cw`, `initialPhaseDegrees` 270, approach speed 3 | look `planet` |
| `orrery-cage-post-inner` x 6 | rectangle 3e-13 x 3e-13 | radius 9.75 at bearings 0, 60, 120, 180, 240, 300; heading = bearing + 90 | stationary | hidden |
| `orrery-cage-post-outer` x 6 | rectangle 3e-13 x 3e-13 | radius 10.75 at bearings 30, 90, 150, 210, 270, 330; heading = bearing - 90 | stationary | hidden |
| `orrery-rim-post` x 12 | rectangle 3e-13 x 3e-13 | radius 11.2 at bearings 0, 30, ..., 330; heading = bearing + 180 | stationary | hidden |
| `orrery-sky` | beveled-octagon 1 x 1 | (0, 0) | stationary | hidden |
| `orrery-star` | beveled-octagon 0.9 x 0.9 | by the sky's waves | stationary | ground-hazard |

The Lamp and the Wanderer start half a turn apart and close at 36 degrees per second, so they share a bearing at 5 s and then every 10 s.

`orrery-star` has three phases, modelled on `celestial-portal.json`: `faint` for 1.5 s (harmless), `lit` for 3 s (`contactDamageHp` 40, armour piercing, `contactCooldownSeconds` 3.1 so one star hits at most once), `fading` for 0.5 s (harmless); `despawnAfterSeconds` 5.

### Attacks

| Attack | Owner | Projectile | Pattern | Timing |
| ------ | ----- | ---------- | ------- | ------ |
| `pinwheel` | core | `orrery-spark` | ring, 3 arms, emitter radius 1, phase 0, `clockwiseDegreesPerSecond` 40 | bursts of 4 shots 0.2 s apart, 0.6 s after the last shot, first shot at 1.5 s (a burst every 1.2 s) |
| `comet-ring` | Wanderer | `orrery-comet` | ring, 14 arms, emitter radius 0.75, rotation rate 0, `perBurstAdvanceDegrees` 9 | one volley every 2.5 s, first at 2.5 s |
| `cage-inner` | inner cage post | `orrery-cage-inner` | spread, 1 shot, arc 0, `aim: "front"`, offset 0, emitter radius 0 | one shot every 0.2 s from 0 s |
| `cage-outer` | outer cage post | `orrery-cage-outer` | spread, 1 shot, arc 0, `aim: "front"`, offset 0, emitter radius 0 | one shot every 0.2 s from 0 s |
| `meteor-fan` | rim post | `orrery-meteor` | spread, 5 shots, arc 40, `aim: "front"`, offset 0, emitter radius 0 | probabilistic: first decision at 6 s, a decision every 3 s, success chance 0.1, shot 0.5 s after a success |

The sky's wave: archetype `orrery-star`, first wave at 4 s, a wave every 6 s, `maxConcurrent` 16, one of four patterns drawn per wave. Each pattern is sixteen arena positions, authored as numbers rounded to four decimals from these definitions, where a point at radius r and bearing b is (r cos b, r sin b):

- `ring`: radius 5.5 at bearings 0, 22.5, ..., 337.5.
- `spiral`: for k = 0..15, radius 1.5 + 0.5 k at bearing 40 k.
- `cross`: bearings 45, 135, 225 and 315, each at radii 2.5, 4.5, 6.5 and 8.5.
- `lattice`: radius 3 at bearings 0, 45, ..., 315 and radius 7 at bearings 22.5, 67.5, ..., 337.5.

### Projectiles

Every projectile is a bullet with `armorPiercing: true`, `expiration: "lifetime-only"` and `hitPolicy: "once-per-shard"`.

| Projectile | Damage | Condition | Speed (tiles/s) | Motion | Body |
| ---------- | ------ | --------- | --------------- | ------ | ---- |
| `orrery-cage-inner` | 100 | none | 4 | `turning`, range 10.2102, turn rate 23.5059 deg/s toward the arena centre | rectangle 0.6 x 0.3 |
| `orrery-cage-outer` | 100 | none | 4 | `turning`, range 11.2574, turn rate 21.3194 deg/s toward the arena centre | rectangle 0.6 x 0.3 |
| `orrery-spark` | 60 | none | 3.5 | `linear`, range 9.5 | shard-hexagon 0.45 x 0.45 |
| `orrery-comet` | 60 | exposed 4 s | 0.8 | `accelerating`, range 16, delay 0.6 s, acceleration 5 tiles/s^2, final speed 4.2 | shard-hexagon 0.5 x 0.5 |
| `orrery-meteor` | 50 | cursed 4 s | 3.5 | `linear`, range 21 | rectangle 0.7 x 0.25 |

A cage shot's range is one sixth of its ring's circumference and its turn rate is `speed / radius`, so it travels the ring from its post to the next post and expires there. The sign of each turn rate is whichever keeps the shot on its ring; the acceptance test of step 165.2 decides it, not this table.

### Transit (DC-V59-30, DC-V59-31)

Phase `phase-2-transit` of `orrery-core`: `exitAfterClockSeconds` 60, `telegraphSeconds` 3, stationary. Times below are after the telegraph. Marked volleys count from the phase's entry, not from the end of its telegraph (plan V23), so every mark offset in the data is 3 s more than the time shown here.

| Part | Owner | Projectile | Pattern and origins | Timing |
| ---- | ----- | ---------- | ------------------- | ------ |
| `curtain-down` | core | `orrery-curtain` | spread, 1 shot, `aim: "fixed"` 90; 24 fixed origins on y = -11.1: four rows of six cells, each row missing slot A, C, D, then B | marks: six volleys at 0, 1, 2 and 3 s, period 4 s |
| `curtain-up` | core | `orrery-curtain` | the same, `aim: "fixed"` 270, on y = 11.1, rows missing slot D, B, A, then C | marks: six volleys at 20.5, 21.5, 22.5 and 23.5 s, period 4 s |
| `curtain-side-k`, k = 1 to 11 | core | `orrery-curtain-k` | spread, 1 shot, `aim: "fixed"` 90; origins (plus and minus x_k, -y_k) | marks: two volleys at d_k, period 1 s |
| `transit-comets` | Traveller | `orrery-comet` | ring, 12 arms, emitter radius 0.75, phase 0, no rotation | every 2 s from 0 s |
| `transit-sparks` | Traveller | `orrery-spark` | ring, 12 arms, emitter radius 0.75, phase 15, no rotation | every 2 s from 40 s |

Cells of the band: x = plus or minus 0.375, 1.125, 1.875 and 2.625; slots A = (-2.625, -1.875), B = (-1.125, -0.375), C = (0.375, 1.125), D = (1.875, 2.625).

Side lanes: x_k = 3.375 + 0.75 (k - 1). y_k is the point where the line meets a circle of radius 11.4, moved to the nearest 0.15 tiles so that the line, at 0.05 tiles a step, reaches it on a whole step: d_k = (11.1 - y_k) / 3 s, and the range of `orrery-curtain-k` is 2 y_k, so each shot ends on the rim opposite.

| k | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
| - | - | - | - | - | - | - | - | - | - | -- | -- |
| x_k | 3.375 | 4.125 | 4.875 | 5.625 | 6.375 | 7.125 | 7.875 | 8.625 | 9.375 | 10.125 | 10.875 |
| y_k | 10.95 | 10.65 | 10.35 | 9.9 | 9.45 | 8.85 | 8.25 | 7.5 | 6.45 | 5.25 | 3.45 |
| d_k (s) | 0.05 | 0.15 | 0.25 | 0.4 | 0.55 | 0.75 | 0.95 | 1.2 | 1.55 | 1.95 | 2.55 |
| range | 21.9 | 21.3 | 20.7 | 19.8 | 18.9 | 17.7 | 16.5 | 15 | 12.9 | 10.5 | 6.9 |

Every curtain shot (`orrery-curtain` with range 22.2, and `orrery-curtain-1` to `-11`) is a bullet of 60 damage, `cursed` 3 s, 3 tiles/s, `linear`, rectangle 0.7 x 0.25, appearance `orrery-meteor`, armour piercing, `lifetime-only`, `once-per-shard`.

| Archetype | Body | Placement | Movement | Drawn |
| --------- | ---- | --------- | -------- | ----- |
| `orrery-lamp` | as in Clockwork | (0, 4) | as in Clockwork | look `lamp` |
| `orrery-traveller` (the Traveller) | beveled-octagon 1.5 x 1.5 | (0, -3), orbit phase 270 | orbit, radius 3, 45 deg/s, `cw`, `startAfterSeconds` 3, approach speed 3; `telegraphSeconds` 3 | look `planet` |

### Difficulties

Superseded by DC-V59-25: Orrery is in no playlist and has no difficulty levels; its goal is the 90 s `surviveSeconds` above. The rows below are the unused block that `difficulties.json` still holds.

| Difficulty | Fire rate | Damage | Health | Survive seconds |
| ---------- | --------- | ------ | ------ | --------------- |
| easy | 0.75 | 0.75 | 0.75 | 30 |
| normal | 1 | 1 | 1 | 45 |
| hard | 1.25 | 1.25 | 1.25 | 60 |

### Look

| Element | Design |
| ------- | ------ |
| Palette | night `#0B1026`, brass `#B08D4A`, pale gold `#F3DFA2`, moonlight `#CFE3FF`, comet blue `#5B8DEF`, meteor violet `#8E7BFF`. A colour that fails the reserved-colour test is nudged until it passes, and the change is recorded. |
| Floor | A dial: two faint brass rings at the Lamp's and the Wanderer's orbit radii (4 and 7 tiles), twelve short radial ticks just inside the rim at the rim posts' bearings, and a small ring round the hub. Outside the arena: seeded small stars and two large, slowly drifting arcs. Still under reduced motion. |
| Sun (`sun` look) | A brass disc with a pale-gold inner disc and three short arcs that turn clockwise, all inside the hull. |
| Wanderer (`planet` look) | A moonlight-blue disc with two darker bands and one thin tilted ring that stays inside the hull. |
| Lamp (`lamp` look) | One solid pale-gold circle, with no halo (DC-V59-24). |
| Zone | A translucent green disk of radius 2.5 tiles (`zoneGreen 0x6fd08c`) on the floor under bodies and bullets, with a thin edge in the same green: faint while idle, stronger with the charge, strongest when lit (fill at most 0.22 opacity). Small "+" and hourglass icons (a pool of at most 10) rise from random points inside it and fade, slower while idle and faster when lit. While lit the player has a soft green glow under its sprite. Reduced motion: the disk and a steady glow, no icons, no pulse. Training looks the same as Challenge. |
| Added colours | The build added `moonBlue 0x9bbbea` (Wanderer disc), `nightBlue 0x3f5a96` (Wanderer bands and ring) and `0x1b2650` (the two drifting arcs outside the arena). |
| Nudged colours | Brass `#B08D4A` shipped as `0xb08d4b`, pale gold `#F3DFA2` as `0xf3dfa3` and moonlight `#CFE3FF` as `0xcfe3fe`, each one step, because a backdrop colour may not equal a shot colour. |
| Hidden posts, sky, star | Look `none`; the star keeps the existing ground-hazard drawing. |
| Home card | Accent `#E8C97A`; emblem: two concentric orbit circles with a dot on each. |

Projectile appearances (`pixelsPerTile` 9, each `source: "trainer-authored, plan V59"`). The implementer may adjust rows for symmetry and for the direction a sprite faces, and keeps each size and palette.

| Appearance | Template rows | Palette |
| ---------- | ------------- | ------- |
| `orrery-cage-inner` | `.AAAA.` / `ABBBBA` / `.AAAA.` | A `#8A6A2F`, B `#F3DFA2` |
| `orrery-cage-outer` | same template | A `#4E6FB8`, B `#CFE3FF` |
| `orrery-spark` | `..A..` / `.ABA.` / `ABCBA` / `.ABA.` / `..A..` | A `#B08D4A`, B `#F3DFA2`, C `#FFFFFF` |
| `orrery-comet` | `...BB.` / `AABCCB` / `ABCDDC` / `AABCCB` / `...BB.` | A `#27408B`, B `#5B8DEF`, C `#CFE3FF`, D `#FFFFFF` |
| `orrery-meteor` | `AABBC.` / `ABCCDC` / `AABBC.` | A `#3B2A7A`, B `#8E7BFF`, C `#D9D0FF`, D `#FFFFFF` |

## Architecture

- The `accelerating` motion lives where the other kinds live: the authored and runtime unions, `validateProjectileMotion`, the lifetime resolver, the per-step move, the live-shard bound and the research preview. It is computed in closed form from the shard's age, as the curved kinds are, so a result never depends on how many fixed steps one update runs.
- The survive clock and the zone charge are plain integer fields of `SimulationState`. The simulation owns the clear check, as today. The session and the UI only read the published values.
- `surviveZone` is authored on the encounter entry in `encounter.json` and is part of the rules fingerprint.
- No encounter-specific branch enters the simulation: Orrery is data plus the two generic mechanics.

## Target Data Shapes

```ts
// ProjectileMotion gains (authored and runtime):
| Readonly<{
    kind: "accelerating";
    rangeTiles: number;
    /** Age at which the speed starts to change. */
    delaySeconds: number;
    accelerationTilesPerSecondSquared: number;
    /** Positive and different from the bullet's `speedTilesPerSecond`, which is its initial speed. */
    finalSpeedTilesPerSecond: number;
  }>

// EncounterConfig and the authored encounter entry gain:
surviveZone?: Readonly<{
  archetype: string;
  radiusTiles: number;
  chargeSeconds: number;
  maxChargeSeconds: number;
  clockMultiplier: number;
}>;

// SimulationState gains:
surviveClockTicks: number;
surviveZoneChargeSteps: number;
```

Distance travelled by an `accelerating` bullet at age `t`, with initial speed `v0`, final speed `vf`, delay `D`, acceleration `a`, `s = sign(vf - v0)` and ramp time `R = |vf - v0| / a`:

- `t <= D`: `v0 t`
- `D < t <= D + R`: `v0 D + v0 (t - D) + s a (t - D)^2 / 2`
- `t > D + R`: `v0 D + (v0 + vf) R / 2 + vf (t - D - R)`

Its lifetime is the age at which that distance equals `rangeTiles`.

## Approved Scope And Review Gates

In scope: the two mechanics, the Orrery data, its look, its tests, the itch.io description and a `docs/mechanics.md` section.

Out of scope: any change to another encounter's data or behaviour; a bullet that stops; two-stage bullets; orbiting bullets; random `volleyOrigins`; a bot that uses the zone; a house replay; tuning after the first playable build, which is the owner's.

Gates:

- Every existing encounter clears on the same step as before, and no existing encounter's rules version or fingerprint changes.
- `npm run bench` against `main` passes the benchmark gate after phase 163 and after phase 164, because both touch the simulation's hot path.
- The owner plays the encounter before any value is tuned. The values above are a first build, not a balance claim.
- A change that alters what a player sees updates `docs/itch-io/description.html` in the same change; after merge the owner pastes it into the itch.io page.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 163 | Accelerating Bullets | pending | none |
| 164 | Survive Clock And Zone | pending | none |
| 165 | Orrery Data (own 90 s goal, no playlist: DC-V59-25) | pending | 163, 164 |
| 166 | Orrery Look | pending | 165 |
| 167 | Orrery Acceptance And Handoff | pending | 166 |

## Phase 163: Accelerating Bullets

Status: pending. Dependencies: none. [Phase 163](plan/phase-163.md).

- 163.1 The `accelerating` Motion Kind - pending. Dependencies: none.

## Phase 164: Survive Clock And Zone

Status: pending. Dependencies: none. [Phase 164](plan/phase-164.md).

- 164.1 Survive Clock And Zone In The Simulation - pending. Dependencies: none.
- 164.2 Survive Clock In The HUD, Results And History - pending. Dependencies: 164.1.
- 164.3 Draw The Zone - pending. Dependencies: 164.1.

## Phase 165: Orrery Data

Status: pending. Dependencies: 163, 164. [Phase 165](plan/phase-165.md).

- 165.1 Projectiles, Arena And Enemies - pending. Dependencies: 163.1.
- 165.2 Encounter Entry, Difficulties, Playlists And The Fight Test (playlists and difficulty levels dropped by DC-V59-25; the entry carries a 90 s goal) - pending. Dependencies: 165.1, 164.1.

## Phase 166: Orrery Look

Status: pending. Dependencies: 165. [Phase 166](plan/phase-166.md).

- 166.1 Backdrop Theme And Floor Dial - pending. Dependencies: 165.2.
- 166.2 Enemy Looks And The Home Card - pending. Dependencies: 165.2.

## Phase 167: Orrery Acceptance And Handoff

Status: pending. Dependencies: 166. [Phase 167](plan/phase-167.md).

- 167.1 Bounds, Benchmark And Browser Acceptance - pending. Dependencies: 166.1, 166.2.
- 167.2 Documentation Handoff - pending. Dependencies: 167.1.
