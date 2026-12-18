# Plan V60: Foundry - An Original Boss With Three Furnaces To Put Out

Phases 168-171. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

This plan adds one encounter, Foundry: a boss the player damages with the sword through four phases, the third of which asks the player to put out three furnaces. Each furnace still burning when that phase ends keeps firing in the last one. It adds one engine rule, a phase that ends early when everything it spawned has been destroyed, and builds everything else from features that already ship.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- The owner's messages of 2026-12-18. The owner approved an original clockwork foundry boss and the rule that ends the furnace phase early. Those two are DC-V60-1 and DC-V60-2.
- Every other decision below was proposed by the agent as a default. On 2026-12-18 the owner was shown the plan and its main defaults and replied "execute the whole plan you created", which this plan records as their confirmation. Every value stays the owner's to tune after playing.
- Plan V40 (Loom) and plan V59 (Orrery): the precedents for an original encounter with trainer-authored values.
- Plan V31: the sword hit zone, which damages every enemy with health that it overlaps.
- Plan V22 A12: a gameplay data edit changes its rules version and fingerprint in the same change.

Foundry is not a reproduction of any existing fight. Its name, look, layout, timings and attack shapes are original, and every value is trainer-authored (`tuningSource: "trainer-authored"`). No value, layout or code comes from the `extracted-exalted-sanctum` folder or from another game, and an implementer must not consult either for this encounter.

If this file and a recorded decision of an earlier plan disagree, stop and ask.

## Completed Baseline

Nine encounters ship. A phase ends on the boss's health, on elapsed time (`exitAfterSeconds`) or on the survive clock (`exitAfterClockSeconds`). Minions with health can already be destroyed by the sword and leave play at zero health, but nothing in the phase machine reacts to it.

## Confirmed Design

Carried forward unchanged: the fixed-step deterministic simulation, the once-only hit rule per projectile, lifetime-only expiry, no collision despawn, no enemy that blocks the player, the Paladin player and its stats, and the art direction (abstract, sober shapes; no faces or eyes; nothing sharp outside an enemy's hull; small emblems).

Added by this plan:

- An optional phase field, `exitWhenSpawnsDestroyed`.
- The encounter Foundry, with its own arena, enemies, projectiles, backdrop and home card.

### The Fight

The arena is an octagon. The boss, the Crucible, stands at its centre and never moves.

1. **Bellows.** Four spiral arms turn clockwise at a steady rate while short fans are aimed at the player. The player learns to walk with the wheel and sidestep.
2. **Pendulum.** Five arms swing one way, rest for a second, then swing back. Slag is lobbed at the player's position throughout, so standing still in the rest is not safe. The rest is the best time to move in and strike.
3. **Furnaces.** The Crucible cannot be hurt. Three furnaces light up round it and each breathes rings of embers. The phase ends as soon as all three are out, or after 36 seconds.
4. **Last Heat.** Two wheels of arms turn in opposite directions with slag between them. Every furnace still burning adds its own aimed fan from its own side of the arena. It can still be put out.

The choice in phase 3 is the fight's idea: clearing the furnaces quickly shortens the phase and makes the finale easier.

## Recorded Decisions - 2026-12-18

Approved by the owner:

- **DC-V60-1.** The encounter is an original clockwork foundry boss with its own name, patterns, arena and numbers, added beside the current encounters. No existing encounter changes.
- **DC-V60-2.** A phase can end early when the enemies it spawned have all been destroyed.

Defaults proposed by the agent, confirmed by the owner's instruction to execute the plan:

- **DC-V60-3.** Name and identity: "Foundry", id `foundry`, boss archetype `foundry-crucible`, rules version `foundry-paladin-v1`.
- **DC-V60-4.** Foundry is a Training encounter only. It joins no Challenge playlist, as Orrery does not. `difficulties.json` gets a block with the standing multipliers because the validator requires one; nothing reads it.
- **DC-V60-5.** It is cleared by reducing the Crucible to zero health. It has no survive goal.
- **DC-V60-6.** A furnace left burning stays in the finale. This needs no new rule: the furnaces are spawned with `despawnOnExit: false` and carry their own second phase, timed to begin when the Crucible's phase 3 times out.
- **DC-V60-7.** `exitWhenSpawnsDestroyed: true` is allowed only on a phase that also has `exitAfterSeconds`, has at least one phase-level spawn, spawns only archetypes with `health`, and is not the last phase. The time limit stays as a fallback, so a player who ignores the furnaces is never stuck.
- **DC-V60-8.** Only the phase's own `spawns` count. Sub-phase spawns, wave spawns and minions of earlier phases do not, and neither does anything a spawned enemy creates. Added after review: the check matches owner and archetype only, so both validators reject the field when the same boss also spawns that archetype from a sub-phase of the same phase, from a spawn wave, or from an earlier phase with `despawnOnExit: false`.
- **DC-V60-9.** The early exit overrides the minimum dwell time that `exitAfterSeconds` otherwise imposes. In a drill it follows the same path as every other exit.
- **DC-V60-10.** The reversing arms of Pendulum are two cycling sub-phases whose rings turn at opposite rates, the second starting at the angle where the first ends. No reversing ring pattern is built.
- **DC-V60-11.** A drill of Last Heat alone starts with no furnaces, the easiest version. A drill of phases 3 and 4 together plays the choice in full.
- **DC-V60-12.** No HUD element for the furnaces is added. They are visible in the arena and show damage numbers as every enemy with health does.
- **DC-V60-13.** No bot profile, house replay, landing-page showcase or music theme is added.
- **DC-V60-14.** The medal "Nine Crowns" asks for every shipped encounter, so it becomes "Ten Crowns". Its stored id, `clear-every-boss`, stays. A player who earned it must also clear Foundry to hold it again, as happened with every earlier addition.

## Value Sheet

Every value is a first build, not a balance claim. Bearings are in degrees with 0 pointing east and angles growing clockwise on screen (y points south).

The player moves at 7.06 tiles/s and has 775 HP and 32 defence. The sword does 375 damage per second within 3.778 tiles of the player's centre.

### Arena And Encounter

| Item | Value |
| ---- | ----- |
| Arena `foundry-octagon` | octagon, centre (0, 0), `flatHalfWidthTiles` 12.5, `cornerSumTiles` 17, no hazards. The first draft said 12; the floor is drawn in whole tiles centred on the arena, so only a half-tile value ends where the player's walkable area does (`arena-staircase.test.ts`). |
| Player spawn | (0, 9) |
| Primary archetype | `foundry-crucible`, placed by `arena-center`, never repeated |
| `maxConcurrentMinions` | 3 |
| Session | countdown 3 s, retry countdown 0, history limit 100 |

### Enemies

Both have `contactDamageHp` 0, no contact conditions, `blocksPlayer: false` and `stationary` movement.

| Archetype | Body | Health | Placement |
| --------- | ---- | ------ | --------- |
| `foundry-crucible` | beveled-octagon 2.4 x 2.4 | 36,000 | arena centre |
| `foundry-furnace` x 3 | beveled-octagon 1.6 x 1.6 | 3,000 | offsets (0, 7.5), (-6.4952, -3.75), (6.4952, -3.75): radius 7.5 at bearings 90, 210 and 330 |

### Phases Of The Crucible

| Phase id | Enters at | Exit | Telegraph | Invulnerable on entry | Colour |
| -------- | --------- | ---- | --------- | --------------------- | ------ |
| `phase-1-bellows` | 1 | health | 2 s | 2 s | amber |
| `phase-2-pendulum` | 0.65 | health | set by its sub-phases | 0 | cyan |
| `phase-3-furnaces` | 0.35 | all furnaces destroyed, or `exitAfterSeconds` 36 | 2 s | 36 s | red |
| `phase-4-last-heat` | 0.35 | zero health | 2 s | 2 s | white |

Entering a phase replaces the invulnerability window, so an early exit from phase 3 does not carry the 36 seconds into phase 4. Phase 4 may repeat the 0.35 threshold because phase 3 has `exitAfterSeconds`.

Phase 2 has two sub-phases of 5 s each, `swing-out` and `swing-back`, both with `telegraphSeconds` 1 and `invulnerableOnEnterSeconds` 0. A sub-phase's ring starts turning when its telegraph ends, so each swing is 4 s at 32 deg/s, or 128 degrees. An invulnerability window is left out on purpose: it would repeat at every swing.

Uninterrupted sword time is 33.6 s for phase 1, 28.8 s for phase 2, 8 s for each furnace and 33.6 s for phase 4. All three furnaces take 24 s plus two crossings of 13 tiles, so a player can clear them inside the 36 s only by staying on target for most of it.

### Phases Of A Furnace

| Phase id | Enters at | Exit | Telegraph | Invulnerable on entry | Colour |
| -------- | --------- | ---- | --------- | --------------------- | ------ |
| `stoking` | 1 | `exitAfterSeconds` 36 | 2 s | 2 s | amber |
| `roaring` | 1 | zero health | 2 s | 0 | red |

`stoking` is entered on the same step as the Crucible's phase 3 and has the same length, so a furnace reaches `roaring` on the step the Crucible reaches Last Heat. If phase 3 ends early there is no furnace left to reach it.

### Attacks

| Attack | Owner and phase | Projectile | Pattern | Timing |
| ------ | --------------- | ---------- | ------- | ------ |
| `bellows-wheel` | Crucible 1 | `foundry-cog` | ring, 4 arms, emitter radius 1.2, phase 0, 30 deg/s | one volley every 0.25 s |
| `bellows-fan` | Crucible 1 | `foundry-rivet` | spread, 3 shots, arc 40, `aim: "player"`, emitter radius 1.2 | every 2 s, first at 1 s |
| `swing-out-wheel` | Crucible 2, `swing-out` | `foundry-cog` | ring, 5 arms, emitter radius 1.2, phase 0, 32 deg/s | one volley every 0.25 s |
| `swing-back-wheel` | Crucible 2, `swing-back` | `foundry-cog` | ring, 5 arms, emitter radius 1.2, phase 128, -32 deg/s | one volley every 0.25 s |
| `pendulum-slag` | Crucible 2, phase level | `foundry-slag` | spread, 1 shot, arc 0, `aim: "player"`, `target: "player"`, emitter radius 0 | marks: one volley at 2 s, `periodSeconds` 2.5 |
| `furnace-guard` | Crucible 3 | `foundry-rivet` | spread, 5 shots, arc 60, `aim: "player"`, emitter radius 1.2 | every 2.4 s, first at 1 s |
| `furnace-breath` | furnace `stoking` | `foundry-ember` | ring, 8 arms, emitter radius 0.8, phase 0, no rotation, `perBurstAdvanceDegrees` 22.5 | one volley every 1.6 s |
| `furnace-roar` | furnace `roaring` | `foundry-rivet` | spread, 3 shots, arc 30, `aim: "player"`, emitter radius 0.8 | every 2 s, first at 1 s |
| `heat-wheel` | Crucible 4 | `foundry-cog` | ring, 3 arms, emitter radius 1.2, phase 0, 40 deg/s | one volley every 0.25 s |
| `heat-counter-wheel` | Crucible 4 | `foundry-ember` | ring, 3 arms, emitter radius 1.2, phase 60, -25 deg/s | one volley every 0.6 s |
| `heat-slag` | Crucible 4 | `foundry-slag` | as `pendulum-slag` | every 3 s, first at 2 s |

`pendulum-slag` uses marks and not a cadence because a phase-level cadence restarts at every sub-phase change, while phase-level marks keep counting from the phase's entry.

The counter wheel is deliberately sparse. Its shots travel 3 tiles/s and are 1.8 tiles apart along an arm, which leaves 1.35 tiles between bodies for a player 0.556 tiles wide to cross.

### Projectiles

Each has `armorPiercing: false`, no conditions, `expiration: "lifetime-only"` and `hitPolicy: "once-per-shard"`. Damage is shown as authored and as the player receives it after 32 defence.

| Projectile | Type | Damage | After defence | Speed | Range | Body |
| ---------- | ---- | ------ | ------------- | ----- | ----- | ---- |
| `foundry-cog` | bullet, `linear` | 90 | 58 | 4 tiles/s | 11 | shard-hexagon 0.45 x 0.45 |
| `foundry-rivet` | bullet, `linear` | 100 | 68 | 6 tiles/s | 14 | rectangle 0.6 x 0.3 |
| `foundry-ember` | bullet, `linear` | 80 | 48 | 3 tiles/s | 8 | shard-hexagon 0.45 x 0.45 |
| `foundry-slag` | bomb | 120 | 88 | lands after 1.2 s | `rangeTiles` 0, always targeted | detonation radius 1.5 |

### Difficulties

The unused block of DC-V60-4: fire rate, damage and health 0.75 on easy, 1 on normal and 1.25 on hard. No `surviveSeconds`.

### Look

| Element | Design |
| ------- | ------ |
| Palette | soot `#17120F`, iron `#4A4540`, copper `#B4633A`, heat `#F0A04B`, pale heat `#FFE2B0`. A colour that fails the reserved-colour test is moved one step until it passes, and the change is recorded. |
| Floor | The shared arena floor. Outside the arena: faint iron plates and four large, slowly drifting gear outlines with blunt teeth. Still under reduced motion. The first draft put three sockets under the furnaces and turned the gears; the arena floor is opaque and hides anything drawn under it, and the backdrop has no rotating animation, so neither was kept. |
| Crucible (`crucible` look) | A copper ring round a heat-coloured disc, all inside the hull. |
| Furnace (`furnace` look) | An iron disc with a grate of three heat-coloured slots, because one bright centre reads as an eye. |
| Nudged colours | Copper `0xb4633b`, iron `0x4a4541`, soot `0x16120e` on bodies and `0x17120e` in the backdrop, each one step off the sheet. Copper and soot are shot colours; iron was one until the review changed the rivet. Heat is `0xf0c04c` on bodies, because the sheet's tone blended over the floor is counted as an enemy colour. |
| Home card | Accent `#E58B4A`. Emblem: one ring with three filled dots round it. |

Projectile appearances (`pixelsPerTile` 9, `source: "trainer-authored, plan V60"`): `foundry-cog` copper with a pale centre, `foundry-rivet` a pale heat body with copper ends (changed after review: the first draft's iron body vanished on the dark floor), `foundry-ember` heat with a pale centre, and `foundry-slag` as a bomb frame in copper. The implementer draws symmetrical rows that match each body's size.

## Architecture

- `exitWhenSpawnsDestroyed` is authored on a phase, validated in both validators, carried by `phaseSpecFromAuthored`, and read only by `tryAdvancePhase` in `simulation/phases.ts`. The scan over enemies runs only for a phase that carries the field.
- No encounter-specific branch enters the simulation.
- `phases.ts` is not on the benchmark's hot-path list in `AGENTS.md`, so the benchmark is not a required gate. It is in the mutation globs.

## Target Data Shapes

```ts
// AuthoredPhase and PhaseSpec gain:
/**
 * Ends the phase as soon as no live enemy remains of those its own `spawns` created.
 * Requires `exitAfterSeconds`, which stays the latest the phase can end.
 */
exitWhenSpawnsDestroyed?: true;
```

## Approved Scope And Review Gates

In scope: the phase field, the Foundry data, its look, its tests, the medal rename, the itch.io description and a `docs/mechanics.md` section.

Out of scope: any change to another encounter's data or behaviour; a reversing ring pattern; a changing floor; random phase order; Challenge; a furnace counter in the HUD; a bot profile; tuning after the first playable build, which is the owner's.

Gates:

- The owner confirms or changes DC-V60-3 to DC-V60-14 before phase 168 starts. Met on 2026-12-18.
- No existing encounter's rules version or fingerprint changes.
- The owner sees the fight running before phase 171's gates, and plays it before any value is tuned.
- The itch.io description changes in the same pull request. After merge the owner pastes it into the itch.io page.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 168 | Phases That End When Their Spawns Are Destroyed | complete | none |
| 169 | Foundry Data | implemented; the owner's look is pending | 168 |
| 170 | Foundry Look | implemented; the owner's look is pending | 169 |
| 171 | Foundry Acceptance And Handoff | implemented; `npm run verify` exits 1 on the development PC | 170 |

## Phase 168: Phases That End When Their Spawns Are Destroyed

Status: complete. Dependencies: none. [Phase 168 record](plan-archive/phase-168.md).

A phase can end on the step its last spawned enemy is destroyed, and both validators refuse every configuration in which that count would be ambiguous.

- 168.1 The `exitWhenSpawnsDestroyed` Field - complete. Dependencies: none.

## Phase 169: Foundry Data

Status: implemented; the owner's look is pending. Dependencies: 168. [Phase 169](plan/phase-169.md).

- 169.1 Projectiles, Arena And Enemies - complete. Dependencies: 168.1.
- 169.2 Encounter Entry And The Fight Test - implemented; the owner's look is pending. Dependencies: 169.1.

## Phase 170: Foundry Look

Status: implemented; the owner's look is pending. Dependencies: 169. [Phase 170](plan/phase-170.md).

- 170.1 Backdrop, Enemy Looks And The Home Emblem - implemented; the owner's look is pending. Dependencies: 169.2.

## Phase 171: Foundry Acceptance And Handoff

Status: implemented; `npm run verify` exits 1 on the development PC. Dependencies: 170. [Phase 171](plan/phase-171.md).

- 171.1 Browser Acceptance - implemented; `npm run verify` exits 1 on the development PC. Dependencies: 170.1.
- 171.2 Documentation Handoff - complete. Dependencies: 171.1.
