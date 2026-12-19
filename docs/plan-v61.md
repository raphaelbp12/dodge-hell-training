# Plan V61: Switchyard - An Original Boss That Carries Five New Mechanics

Phases 172-179. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

This plan adds one encounter, Switchyard: a survive fight of four phases that alternates between striking a boss which travels between platforms and staying with a signal lamp. It adds five small engine rules, one phase each, and every one of them is used in the fight.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- The owner's request of 2026-12-18: one boss that contains all the new mechanics found by [the mechanics study](moonlight-village/mechanics-study.md), with as much reuse as possible under YAGNI, DRY and SOLID. The owner was away and delegated every open decision to the agent, so every `DC-V61` below is an agent decision made under that delegation.
- Plan V59 (Orrery): the survive zone, the survive clock and phases that end on it.
- Plan V60 (Foundry): the precedent for an original encounter with trainer-authored values, and the lessons in "Lessons From Foundry".
- Plan V22 A12: a gameplay data edit changes its rules version and fingerprint in the same change.

Switchyard is not a reproduction of any existing fight. Its name, look, layout, timings and attack shapes are original, and every value is trainer-authored (`tuningSource: "trainer-authored"`). An implementer works from this plan alone and must not open the `extracted-exalted-sanctum` folder, the wiki pages cited by the study, or another game for this encounter.

If this file and a recorded decision of an earlier plan disagree, stop and ask; in an orchestrated run, mark the step `blocked`.

## Completed Baseline

Ten encounters ship. A bullet follows one motion rule for its whole life, except `staged`, whose first stage is harmless. `move-to-point` can only go to the arena centre. The survive clock runs faster only while the survive zone is lit, and the zone does nothing else. Conditions either run out or last for the whole attempt.

## Confirmed Design

Carried forward unchanged: the fixed-step deterministic simulation, the once-only hit rule per projectile, lifetime-only expiry, no collision despawn, no enemy that blocks the player, the Paladin player and its stats, and the art direction (abstract, sober shapes for an adult audience; no faces or eyes; nothing sharp outside an enemy's hull; small emblems).

Added by this plan:

- A bullet motion, `path`, made of legs.
- `move-to-point` with any point as its target.
- A phase field, `strikeClockMultiplier`.
- Two survive zone fields, `healHpPerSecond` and `curesBleeding`.
- A phase field, `playerConditions`.
- The encounter Switchyard, with its own arena, enemies, projectiles, backdrop and home card.

### The Fight

The arena is an octagon. The boss, the Shunter, has no health. The attempt is cleared when the survive clock reaches 240 seconds, 60 for each phase. The clock runs twice as fast while the player does what the phase asks, so a perfect fight takes about two minutes.

1. **Marshalling.** The Shunter travels between three platforms and stops at each. At every stop a ring flies out and then circles the platform with one opening. Striking the Shunter speeds the clock. The player learns to enter through the opening or strike from just outside the ring.
2. **Signals.** The Shunter parks at the centre, where touching it hurts. A signal lamp walks round the yard, stopping four times a lap. Natural healing is off, and only the lit lamp heals. Rings close in with one opening, curved shots slow down and make the player bleed, and a wall with one gap crosses the yard.
3. **Points.** The Shunter travels again and can be struck. Shots fly at the player and then split left and right. It drops standing shots while it moves, and each one launches at the player's old position three seconds later. Floor blasts land at random.
4. **Night Freight.** Two lines of shots make a band that slides north and south. The lamp shuttles inside it. Blasts run along the band in order and each releases four shots, while the Shunter's waving fans come faster and faster.

### How The Fight Covers The Study

| New mechanic | Where it appears |
| ------------ | ---------------- |
| C1 `path` motion | `turntable` (phase 1: out, then circle), `iris` and `spurs` (phase 2: curve while slowing), `points-left` and `points-right` (phase 3: bend after a delay) |
| C2 any point for `move-to-point` | the Shunter's platforms (1, 3) and siding (4), the lamp's stops (2, 4) |
| C3 striking speeds the clock | phases 1 and 3 |
| C4 the lamp heals and cures Bleeding | phases 2 and 4 |
| C5 conditions for one phase | Sick in phases 2 and 4 |

The study's groups A and B also appear: warned bursts, standing shots, random and ordered blasts, strikes that release shots, a wall with a random gap, orbiting helpers, a sliding band, waving shots, aimed spreads, contact damage in one phase and a rising fire rate.

## Lessons From Foundry

- An arena's flat half-width must end on a whole drawn tile, which for an octagon means a half-tile value. `arena-staircase.test.ts` checks it. 11.5 with a corner sum of 16 was checked against that rule while this plan was written.
- The arena floor is opaque and hides anything the backdrop draws beneath it. Scenery goes outside the arena only.
- A shot needs a pale or bright body to show on the dark floor. Dark colours are for outlines.
- Validator tests need legal cases that use a different enemy type or another legal shape, not only rejections.
- `PixelArt.test.tsx` requires an emblem for every original card, so the emblem arrives with the card, in phase 177.

## Recorded Decisions - 2026-12-18

Engine:

- **DC-V61-1.** One new motion kind covers every flight with more than one part. Existing kinds are not rewritten as `path`: that would change shipped data and fingerprints for no gain.
- **DC-V61-2.** A leg lasts a whole number of fixed steps, so a bend never falls inside a step and the straight sweep used for collision stays correct. The first leg may not have `turnDegrees` or `speedTilesPerSecond`; the attack's aim and the bullet's own speed already set those.
- **DC-V61-3.** Positions are computed from the spawn pose and age, as `turning` does, never added up step by step.
- **DC-V61-4.** Stops are sub-phases. A boss or lamp that walks and rests is a cycle of sub-phases, each with a `move-to-point` to its own stop. `waypoint-loop` gets no rest time, because it counts from spawn and would fall out of step with phases that end early.
- **DC-V61-5.** A point target is measured from the arena centre, like `volleyOrigins`. The existing clamp keeps the enemy inside the arena.
- **DC-V61-6.** Striking means the sword's hit zone overlaps the primary enemy and the enemy is not invulnerable. It uses the same overlap test as weapon damage and needs no health. It never changes what weapon damage does.
- **DC-V61-7.** When the zone is lit and the boss is struck on the same step, the larger multiplier applies. They never multiply each other.
- **DC-V61-8.** Both multipliers keep the rule that exists today: without a survive goal the clock adds one tick per step.
- **DC-V61-9.** The zone's healing and cure apply on every step the zone is lit, by the same "lit" rule as the clock. They do not need a survive goal.
- **DC-V61-10.** The lamp heals even while the player is Sick. Sick stops natural healing, so in phases 2 and 4 the lamp is the only way to recover. This is a trainer rule and not a claim about ROTMG.
- **DC-V61-11.** A phase condition holds while the primary enemy is in that phase and ends with it. It is stored apart from `permanentConditions`, and the HUD shows "This phase" instead of a time.

Encounter:

- **DC-V61-12.** Name and identity: "Switchyard", id `switchyard`, primary archetype `switchyard-shunter`, rules version `switchyard-paladin-v1`.
- **DC-V61-13.** Training only, in no Challenge playlist, like Orrery and Foundry. `difficulties.json` gets the block its validator requires.
- **DC-V61-14.** Phases run in a fixed order. Random order is deferred work D46 and stays deferred.
- **DC-V61-15.** A missed lamp or a missed strike costs time, never a failure: the clock always runs.
- **DC-V61-16.** The medal "Ten Crowns" becomes "Eleven Crowns". Its id `clear-every-boss` is unchanged.
- **DC-V61-17.** No bot profile. The practice bot runs once for information.
- **DC-V61-18.** The player may leave the band in phase 4. Crossing a line costs a hit, and outside it the lamp is out of reach. No new rule keeps the player inside.

## Value Sheet

Every value is a first build, not a balance claim. Bearings are in degrees with 0 pointing east and angles growing clockwise on screen (y points south). Positions are in tiles from the arena centre.

The player moves at 7.06 tiles/s and has 775 HP and 32 defence. The sword reaches 3.778 tiles from the player's centre.

### Arena And Encounter

| Item | Value |
| ---- | ----- |
| Arena `switchyard-octagon` | octagon, centre (0, 0), `flatHalfWidthTiles` 11.5, `cornerSumTiles` 16, no hazards |
| Player spawn | (0, 8) |
| Primary archetype | `switchyard-shunter`, placed by `arena-center`, never repeated |
| `maxConcurrentMinions` | 3 |
| `surviveSeconds` | 240 |
| `surviveZone` | archetype `switchyard-signal`, radius 2.5, `chargeSeconds` 2, `maxChargeSeconds` 3, `clockMultiplier` 2, `healHpPerSecond` 24, `curesBleeding` true |
| `permanentConditions` | none |
| Session | countdown 3 s, retry countdown 0, history limit 100 |

### Enemies

No enemy has health. All have `contactDamageHp` 0, no contact conditions, `contactCooldownSeconds` 1 and `blocksPlayer: false`.

| Archetype | Body | Notes |
| --------- | ---- | ----- |
| `switchyard-shunter` | beveled-octagon 1.8 x 1.8 | the boss |
| `switchyard-signal` | beveled-octagon 0.8 x 0.8 | the lamp; no attacks |
| `switchyard-wagon` | beveled-octagon 1 x 1 | phase 2 helper |
| `switchyard-post` | rectangle 3e-13 x 3e-13, `drawAs: "hidden"` | phase 4 line emitter, as `orrery-cage-post-inner` |

### Phases Of The Shunter

Every phase has `enterAtHpFraction` 1, `exitAfterSeconds` null, `exitAfterClockSeconds` 60 and `invulnerableOnEnterSeconds` 0.

| Phase id | Telegraph | Colour | Movement | Extra fields |
| -------- | --------- | ------ | -------- | ------------ |
| `phase-1-marshalling` | 2 s | amber | platforms | `strikeClockMultiplier` 2 |
| `phase-2-signals` | 2 s | cyan | `move-to-point` `arena-center`, 4 tiles/s | `playerConditions` `["sick"]`, `contactDamageHp` 200 |
| `phase-3-points` | 2 s | red | platforms | `strikeClockMultiplier` 2 |
| `phase-4-night-freight` | 3 s | white | `move-to-point` (0, -8), 4 tiles/s | `playerConditions` `["sick"]` |

"Platforms" is three sub-phases of 6 s, each with `telegraphSeconds` 0, `invulnerableOnEnterSeconds` 0, no attacks of its own and a `move-to-point` at 4 tiles/s: `platform-west` (-4.7631, -2.75), `platform-east` (4.7631, -2.75), `platform-south` (0, 5.5). Neighbouring platforms are 9.5263 tiles apart, so the Shunter arrives 2.4 s into a sub-phase and rests for 3.6 s.

Attacks in phases 1 and 3 are authored once on the phase. A phase-level cadence restarts at every sub-phase change, which ties it to the stops without repeating the attack in each sub-phase. One thing does not restart: a phase-level cadence attack with ordered `volleyOrigins` (no `selection`, no `randomSets`) keeps its place in the list across the stops, because a restart would fire every edge burst from the first corner (7, 7) and the sheet requires the four corners in order. Only the origin count carries over (`volleysFired`, with `volleysAtEpoch` set to the same number), so the times stay 4, 10, 16, 22 and 28 s; entering the phase afresh, looping a drill or any other attack starts as before. This mirrors how `marks` are carried at a sub-phase change. In a phase with sub-phases the attack clocks start from the sub-phase's own telegraph, which is 0, so the phase's 2 s telegraph does not delay them.

### Spawns

All use `offsets-from-owner`, `offsetTiles` (0, 0), `headingDegrees` 0 and `despawnOnExit: true`. Each minion appears on the Shunter and walks to its own place, because a spawn offset counts from the Shunter, which can be anywhere between the platforms when a phase ends.

| Phase | Archetype | Instances |
| ----- | --------- | --------- |
| 2 | `switchyard-signal` | 1, `startPhaseIndex` 0 |
| 2 | `switchyard-wagon` | 2, `orbitPhaseDegrees` 0 and 180 |
| 4 | `switchyard-signal` | 1, `startPhaseIndex` 1 |
| 4 | `switchyard-post` | 1 with `startPhaseIndex` 0 and 1 with `startPhaseIndex` 2, as two spawn entries |

### Phases Of The Minions

Every phase has `telegraphSeconds` 0 and `invulnerableOnEnterSeconds` 0, and so has every sub-phase. A phase with `enterAtHpFraction` 0.5 is reached only through `startPhaseIndex`, because a minion without health never falls to that fraction.

| Archetype | Phase | Enters at | Exit | Movement |
| --------- | ----- | --------- | ---- | -------- |
| `switchyard-signal` | 0 `circuit` | 1 | none | four sub-phases of 6 s, `move-to-point` at 2 tiles/s: `south` (0, 6), `west` (-6, 0), `north` (0, -6), `east` (6, 0). A side is 8.4853 tiles, so it walks 4.2 s and rests 1.8 s. |
| `switchyard-signal` | 1 `shuttle` | 0.5 | none | two sub-phases of 7.5 s, `move-to-point` at 2 tiles/s: `east` (6, 0), `west` (-6, 0). It walks 6 s and rests 1.5 s. |
| `switchyard-wagon` | 0 `sole` | 1 | none | `orbit`, radius 9, 15 deg/s, `ccw`, approach 5 tiles/s |
| `switchyard-post` | 0 `upper-run` | 1 | `exitAfterSeconds` 3 | `move-to-point` (-10.9, -5) at 8 tiles/s, no attacks |
| `switchyard-post` | 1 `upper` | 1 | none | two sub-phases of 5 s, `move-to-point` at 0.8 tiles/s: `south` (-10.9, -1), `north` (-10.9, -5) |
| `switchyard-post` | 2 `lower-run` | 0.5 | `exitAfterSeconds` 3 | `move-to-point` (-10.9, 1) at 8 tiles/s, no attacks |
| `switchyard-post` | 3 `lower` | 0.5 | none | two sub-phases of 5 s, `move-to-point` at 0.8 tiles/s: `south` (-10.9, 5), `north` (-10.9, 1) |

The farthest a post can start from its place is 16.1 tiles, which takes 2 s, so both lines begin together 3 s into phase 4. The band is 6 tiles high and its middle slides between -2 and 2, so the lamp's line at y 0 is always inside it.

### Attacks

All have `tuningSource: "trainer-authored"`. Times count from the end of the phase's telegraph in phases 2 and 4, from the start of each stop's sub-phase in phases 1 and 3, and from phase entry for marks. A single-shot burst uses `shotsPerBurst` 1 and `shotIntervalSeconds` 0.1. Every `volleyOrigins` has `jitterTiles` 0 and `jitterSteps` 1.

| Attack | Owner and phase | Projectile | Pattern | Timing |
| ------ | --------------- | ---------- | ------- | ------ |
| `turntable` | Shunter 1 | `switchyard-turntable` | ring, 24 arms, emitter radius 0, phase 0, no rotation, gap sector [-37.5, 22.5] (4 arms left out) | first at 2.5 s, cooldown 6 s |
| `marshal-fan` | Shunter 1 | `switchyard-bolt` | spread, 3 shots, arc 40, `aim: "player"`, emitter radius 0.9 | first at 1 s, every 2 s |
| `edge-burst` | Shunter 1 | `switchyard-peg` | ring, 8 arms, emitter radius 0.4, phase 22.5, no rotation | first at 4 s, cooldown 6 s; origins (7, 7), (-7, 7), (-7, -7), (7, -7) in order; `warningSeconds` 1.5 |
| `iris` | Shunter 2 | `switchyard-iris` | `one-of` three rings with phases 0, 120 and 240: 36 arms, emitter radius 8, no rotation, `shotHeadingOffsetDegrees` 100.043, gap sector [-25, 25] (5 arms left out) | first at 1 s, every 8 s |
| `spurs` | Shunter 2 | `switchyard-spur` | ring, 6 arms, emitter radius 0.9, phase 0, no rotation, `perBurstAdvanceDegrees` 25 | first at 2 s, every 1 s |
| `wall` | Shunter 2 | `switchyard-wagon-shot` | spread, 1 shot, arc 0, `aim: "fixed"`, bearing 90, emitter radius 0 | first at 5 s, every 8 s; 30 origins at y -11, x from -10.875 in steps of 0.75; `randomSets` of equal weight that leave out indices 5-8, 13-16 or 21-24 |
| `wagon-ring` | wagon | `switchyard-bolt` | ring, 6 arms, emitter radius 0.5, phase 0, no rotation, `perBurstAdvanceDegrees` 30 | first at 3 s, every 3 s |
| `points-left`, `points-right` | Shunter 3 | the projectile of the same name | each: spread, 3 shots, arc 30, `aim: "player"`, emitter radius 0.9 | both first at 1 s, every 2 s |
| `pegs` | Shunter 3 | `switchyard-peg` | spread, 1 shot, arc 0, `aim: "player"`, emitter radius 0 | first at 0.2 s, 7 shots 0.3 s apart, cooldown 6 s |
| `crates` | Shunter 3 | `switchyard-crate` | spread, 1 shot, arc 0, `aim: "fixed"`, bearing 0, emitter radius 0 | marks: one volley at 2 s, `periodSeconds` 0.8; 16 origins, x and y each in -6, -2, 2, 6, `selection: "random"` |
| `rail` | post, `upper` and `lower` | `switchyard-rail` | spread, 1 shot, arc 0, `aim: "fixed"`, bearing 0, emitter radius 0 | every 0.1 s from the phase's start |
| `freight-fan` | Shunter 4 | `switchyard-flare` | spread, 3 shots, arc 36, `aim: "player"`, emitter radius 0.9 | every 2.4 s; `cooldownRamp` start 10 s, 0.05 s shorter per second, at most 1.2 s shorter |
| `freight-blast` | Shunter 4 | `switchyard-crate` | as `crates` | every 1.5 s; origins y 0, x -8, -4, 0, 4, 8 in order |
| `freight-spray` | Shunter 4 | `switchyard-bolt` | ring, 4 arms, emitter radius 0, phase 45, no rotation | first at 1.2 s, every 1.5 s; the same origins in the same order |

`crates` uses marks because a phase-level cadence would restart at every stop. `freight-spray` starts one bomb flight (1.2 s) after `freight-blast`, so each blast releases its shots as it lands.

The gaps, for a player 0.556 tiles wide: the turntable ring has 0.34 tiles between bodies and an opening of 3.48; the iris has 0.55 between bodies at radius 6 and less as it closes, with an opening of 5.78 at radius 6 and 3.17 at radius 3.5; the wall has an opening of 3.15.

### Projectiles

Each has no conditions unless given, `armorPiercing: false`, `expiration: "lifetime-only"`, `hitPolicy: "once-per-shard"` and `source: "trainer-authored, plan V61"`. Damage is shown as authored and as the player receives it after 32 defence.

| Projectile | Damage | After defence | Speed | Motion | Body |
| ---------- | ------ | ------------- | ----- | ------ | ---- |
| `switchyard-bolt` | 90 | 58 | 6 | `linear`, range 18 | rectangle 0.6 x 0.3 |
| `switchyard-turntable` | 100 | 68 | 6 | `path`: 0.5 s straight; then 6 s with `turnDegrees` 90, speed 2.0944, 40 deg/s. It circles at radius 3. | shard-hexagon 0.45 x 0.45 |
| `switchyard-iris` | 90 | 58 | 8.2492 | `path`: 5 s at 60 deg/s, slowing to 0.6. It spirals from radius 8 to 1.5. | shard-hexagon 0.5 x 0.5 |
| `switchyard-spur` | 60 | 28 | 4.5 | `path`: 3 s at 35 deg/s, slowing to 1.2; then 3 s straight | shard-hexagon 0.4 x 0.4; condition `bleeding`, 3 s, `tickDamageHp` 20 |
| `switchyard-points-left` | 90 | 58 | 4 | `path`: 1.2 s straight; then 3 s with `turnDegrees` -60 | rectangle 0.6 x 0.3 |
| `switchyard-points-right` | 90 | 58 | 4 | `path`: the same with `turnDegrees` 60 | rectangle 0.6 x 0.3 |
| `switchyard-peg` | 80 | 48 | 0 | `accelerating`: `delaySeconds` 3, 5 tiles/s² to 5 tiles/s, range 12.5 | shard-hexagon 0.45 x 0.45 |
| `switchyard-wagon-shot` | 90 | 58 | 3.5 | `linear`, range 22 | shard-hexagon 0.6 x 0.6 |
| `switchyard-rail` | 100 | 68 | 6 | `linear`, range 22 | rectangle 0.6 x 0.3 |
| `switchyard-flare` | 80 | 48 | 5 | `wavy`, range 18, amplitude 0.6, 0.8 Hz | shard-hexagon 0.45 x 0.45 |
| `switchyard-crate` | 120 | 88 | - | bomb, `rangeTiles` 0, lands after 1.2 s, detonation radius 1.3 | - |

### Difficulties

The block of DC-V61-13: fire rate, damage and health 0.75 on easy, 1 on normal and 1.25 on hard, with `surviveSeconds` 30, 45 and 60, which the validator requires on an encounter whose boss has no health. Nothing reads it while no playlist lists Switchyard.

### Look

| Element | Design |
| ------- | ------ |
| Palette | ballast `#14171C`, steel `#6C7785`, pale steel `#DCE6EE`, signal teal `#6FE0C0`, lamp amber `#FFD27A`. A colour that fails the reserved-colour test is moved one step until it passes, and the change is recorded. Recorded in phase 178: backdrop ballast `#14171D`, teal `#6FE0C1`; look pale steel `#DCE6EF`, lamp amber `#FFD27B` (each equalled a shot colour); steel `#6C7785` unchanged. |
| Floor | The shared arena floor. Outside the arena only: faint pairs of parallel rails with sleepers that fork and merge, and a few small teal lights that pulse slowly. Still under reduced motion. |
| Shunter (`shunter` look) | A steel block inside the hull with three pale horizontal bars. |
| Lamp (`signal` look) | An amber ring crossed by one horizontal bar, so that it does not read as an eye. |
| Wagon (`wagon` look) | A steel block with one pale bar. |
| Home card | After Foundry, accent `#6FE0C0`. Emblem: one line that forks into two, with a dot on one branch. |
| Shots | `pixelsPerTile` 9. Bolts, points and rails pale steel with teal ends; turntable and iris teal with a pale centre; spurs and flares amber with a pale centre; pegs and the wall's shots pale steel with a teal centre; crates a bomb frame in amber. |

## Architecture

- `path` lives in one new pure module, `simulation/path-motion.ts`, used by `moveShard`, by `resolveShardLifetime` and by the tagger's preview. No other module computes a leg.
- The sword overlap test moves out of `applyWeaponDamage` into one function in `combat.ts`, used by weapon damage and by the clock.
- `survive-zone.ts` stays the only definition of "lit" and of the clock's ticks per step.
- `hasCondition` stays the only question the rest of the code asks about a condition, whatever its source.
- No encounter-specific branch enters the simulation.
- Hot-path modules change in phases 172 to 176 (`projectiles.ts`, `movement.ts`, `combat.ts`, `simulation.ts`, `state.ts`), so the benchmark is a gate.

## Target Data Shapes

```ts
// ProjectileMotion gains:
| Readonly<{
    kind: "path";
    /** Flown in order; the bullet expires when the last one ends. */
    legs: readonly PathLeg[];
  }>

export type PathLeg = Readonly<{
  /** A whole number of fixed steps. */
  seconds: number;
  /** Instant turn at the leg's start, clockwise. Not allowed on the first leg. */
  turnDegrees?: number;
  /** Constant turn during the leg, clockwise. Absent means 0. */
  turnRateDegreesPerSecond?: number;
  /** Speed at the leg's start. Absent means the speed the previous leg ended with. Not allowed on the first leg. */
  speedTilesPerSecond?: number;
  /** Speed at the leg's end, reached at a constant rate. Absent means no change. */
  endSpeedTilesPerSecond?: number;
}>;

// MovementSpec "move-to-point": the target may be a point, in tiles from the arena centre.
target: "arena-center" | Vector2;

// AuthoredPhase and PhaseSpec gain:
/** The survive clock adds this many ticks on a step in which the sword touches the primary enemy. An integer of at least 2. */
strikeClockMultiplier?: number;
/** Conditions the player has while the primary enemy is in this phase. */
playerConditions?: readonly ConditionKey[];

// SurviveZone gains:
/** Healing while the zone is lit. */
healHpPerSecond?: number;
/** Removes Bleeding on every step the zone is lit. */
curesBleeding?: true;
```

## Approved Scope And Review Gates

In scope: the five rules, the Switchyard data, its look, its tests, the medal rename, the itch.io description and a `docs/mechanics.md` section.

Out of scope: any change to another encounter's data or behaviour; rewriting existing motions as `path`; a rest time on `waypoint-loop`; random phase or attack order (D46); shots that fire shots (D47); Challenge; a bot profile; the other three bosses of the roadmap; tuning after the first playable build, which is the owner's.

Gates:

- No existing encounter's rules version or fingerprint changes in any phase.
- `npm run bench` against the base commit and the benchmark gate pass once, after phase 176. Repeat only if a hot-path module changes later.
- The running fight is captured in screenshots before phase 179's gates. The owner plays it before any value is tuned.
- The itch.io description changes in the same pull request. After merge the owner pastes it into the itch.io page.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 172 | Bullets That Fly In Legs | complete | none |
| 173 | Enemies That Walk To Any Point | complete | none |
| 174 | Striking Speeds The Survive Clock | complete | none |
| 175 | A Zone That Heals And Cures | complete | 174 |
| 176 | Conditions For One Phase | complete | 175 |
| 177 | Switchyard Data | complete | 172, 173, 176 |
| 178 | Switchyard Look | complete | 177 |
| 179 | Switchyard Acceptance And Handoff | complete | 178 |

## Phase 172: Bullets That Fly In Legs

Status: complete. Dependencies: none. [Phase 172 record](plan-archive/phase-172.md).

A projectile with the `path` motion flies an ordered list of straight or turning legs and expires when the last one ends; both validators share one rule list for the legs.

- 172.1 The `path` Motion - complete. Dependencies: none.

## Phase 173: Enemies That Walk To Any Point

Status: complete. Dependencies: none. [Phase 173 record](plan-archive/phase-173.md).

An enemy can walk to any point relative to the arena centre and stop there, and its attacks keep time with the stops.

- 173.1 A Point As The Target Of `move-to-point` - complete. Dependencies: none.

## Phase 174: Striking Speeds The Survive Clock

Status: complete. Dependencies: none. [Phase 174 record](plan-archive/phase-174.md).

While the sword touches the boss the survive clock runs at the phase's multiplier; a lit zone's multiplier never adds to it, the larger one applies.

- 174.1 The `strikeClockMultiplier` Field - complete. Dependencies: none.

## Phase 175: A Zone That Heals And Cures

Status: complete. Dependencies: 174. [Phase 175 record](plan-archive/phase-175.md).

A lit survive zone can heal the player each step, Sick or not, and end Bleeding.

- 175.1 `healHpPerSecond` And `curesBleeding` - complete. Dependencies: 174.1.

## Phase 176: Conditions For One Phase

Status: complete. Dependencies: 175. [Phase 176 record](plan-archive/phase-176.md).

A condition can belong to one phase of the boss and the HUD shows "This phase"; the benchmark gate passed against the base commit.

- 176.1 The `playerConditions` Field - complete. Dependencies: 175.1.
- 176.2 Benchmark - complete. Dependencies: 172.1, 173.1, 174.1, 175.1, 176.1.

## Phase 177: Switchyard Data

Status: complete. Dependencies: 172, 173, 176. [Phase 177 record](plan-archive/phase-177.md).

Switchyard can be played from start to clear in Training with the values of the sheet; the review found that ordered origins restarted at every stop, and they now keep their place.

- 177.1 Projectiles, Arena And Enemies - complete. Dependencies: 172.1, 173.1, 176.1.
- 177.2 Encounter Entry And The Fight Test - complete. Dependencies: 177.1.

## Phase 178: Switchyard Look

Status: complete. Dependencies: 177. [Phase 178 record](plan-archive/phase-178.md).

Switchyard has its own backdrop of rails and signal lights and its own drawings for the Shunter, the lamp and the wagons.

- 178.1 Backdrop And Enemy Looks - complete. Dependencies: 177.2.

## Phase 179: Switchyard Acceptance And Handoff

Status: complete. Dependencies: 178. [Phase 179 record](plan-archive/phase-179.md).

Switchyard has a browser spec and its documents; the two gate commands that still exit 1 fail the same way on the base commit, as the record shows.

- 179.1 Browser Acceptance - complete. Dependencies: 178.1.
- 179.2 Documentation Handoff - complete. Dependencies: 179.1.
