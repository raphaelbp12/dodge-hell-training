# Plan V51: The O3: Celestial Encounter

Phases 148-151. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

Celestial is a fifth endless dodge encounter: four orbit gunners, an orbiting prism that fires large ring volleys, and a passive spawner that lays down patterned portal hazards. It reuses the existing arena, movement, pattern, cadence and projectile systems. The only new engine work is three generic fight-local capabilities.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [The Celestial Encounter Value Sheet](celestial-encounter.md): sole gameplay value authority for every phase.
- The owner's answers to questions 1-11 in this brainstorm.
- Current code under `app/src/game/config`, `app/src/game/simulation`, and `app/src/game/data`: the architectural precedent.

No external source, dump, asset or original object/code name is an implementation input. If this file and the value sheet disagree, stop and ask.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V49](plan-v49.md) | 146 | The last plan before this one. |
| [V47](plan-v47.md) | 141-144 | Patience: probabilistic fire, chase-return movement, permanent conditions and Bleeding. |

The game already provides octagon arenas, exact minion offsets and per-instance headings, orbit movement, ring/spread patterns with per-burst advance, fixed and burst cadences, linear projectiles, persistent once-per-shard hits, and seeded randomness.

## Confirmed Design

Stated as a delta against the current game:

- Add encounter id `celestial`, display name `O3: Celestial`, with a central unkillable prism, four unkillable orbit gunners and one unkillable portal spawner in the measured octagon arena.
- The attempt is endless and ends only on death; elapsed seconds are the result. Emitters have no health, contact damage or player blocking, and there is no win state.
- Add a generic **per-volley origin sequence** with discrete seeded jitter, so an attack can fire from a cycling list of arena positions instead of from its own body.
- Add optional **orbit start delay** and **orbit initial phase**, with a per-instance phase override, so one gunner archetype serves four differently phased instances and the prism can begin orbiting on its activation step.
- Add a generic **repeating spawn wave** with a seeded choice among authored position patterns, plus an optional **enemy despawn age** and a per-phase contact-damage override, so timed damaging hazards can appear, arm and vanish.
- Remove the orbit tangential-speed guard entirely. Speed is authored by data; an orbit that travels faster than the player is allowed.
- Add four projectiles with the sheet's speeds, ranges and 775/20-normalized damage. All use persistent once-per-shard hits.
- Keep the existing arena, movement, pattern and projectile code and every other encounter unchanged. Add only Celestial's rules identity and fingerprint.
- Keep the tagger UI unchanged apart from mechanical type compatibility; the new fields are documented as data-only.

## Recorded User Decisions - 2026-12-10

- **DC-V51-1. Use the measured source arena.** The playable floor is an octagon with `flatHalfWidthTiles: 18.5` and `cornerSumTiles: 25`, matching the measured floor area within 0.5 percent. It is centred on the orbit centre; the measured floor centre differs by about 0.125 tile, within the measurement's cell resolution. The 60 x 60 room and the 0.8 starting zoom are not the arena. (Question 1.)
- **DC-V51-2. Emitters are inert bodies.** The prism, gunners and spawner have no health, no contact damage and no player blocking, and the attempt is endless with elapsed seconds as its result. (Questions 2a and 10a.)
- **DC-V51-3. Volley origins are generic data.** An attack may author a cycling list of arena-relative origins with discrete seeded jitter; the prism's 11 positions are authored, not special-cased. (Question 3a.)
- **DC-V51-4. No new bullet-bearing pattern.** The gunner's five bearings are expressed with two existing front spreads: a four-shot 48-degree arc at −90 degrees and one shot at +90 degrees. (Question 4b.)
- **DC-V51-5. Portal hazards are implemented.** Add a repeating spawn wave with a seeded pattern choice, an optional despawn age, and a per-phase contact-damage override for the harmless/arming/fading lifetime. (Question 5a.)
- **DC-V51-6. One gunner archetype, per-instance phase.** Add an optional orbit initial phase with a per-instance override instead of four near-duplicate archetypes. (Question 6a.)
- **DC-V51-7. Existing Paladin rules.** Normalize raw damage with `raw * 775 / 20`; do not add an encounter-specific player profile. (Question 7a.)
- **DC-V51-8. No fog or camera work.** The visibility complicator, tile rendering and starting zoom are omitted. (Question 8a.)
- **DC-V51-9. No new tagger controls.** The new fields are data-only; mechanical type compatibility is allowed. (Question 9a.)
- **DC-V51-10. Endless model.** Death ends the attempt; there is no health bar, win state or phase boundary. (Question 10a.)
- **DC-V51-11. Remove the orbit speed guard.** Any authored orbit speed is valid, including one faster than the Paladin. Data decides speed. (Question 11, owner: "we should not have this rule".)
- **DC-V51-12. Persistent shots.** Every projectile uses the existing once-per-shard policy and remains after its accepted hit; no destroy-on-hit path is added.
- **DC-V51-13. Seeded determinism.** Prism jitter draws two values per ring attack per volley; one draw selects each portal pattern. Same seed reproduces the run, and existing encounters' draw order is unchanged.
- **DC-V51-14. Placeholders are disclosed.** Entity and projectile body sizes and appearances are authored, not measured masks.
- **DC-V51-15. Independent final review.** A fresh read-only agent checks builder readiness, consistency and source independence.

## Architecture

### Movement and instance overrides

- Extend `config/validate/movement.ts` and runtime movement types with optional `startAfterSeconds` and `initialPhaseDegrees` on `orbit`.
- Extend `offsets-from-owner` instances with an optional orbit-phase override, resolved once at spawn into `EnemyState.movementPhaseRadians`.
- Remove the tangential-speed rejection and its two tests; a data-authored orbit is valid at any speed.
- Resolve the orbit start delay from `spawnedAtSeconds` and the existing simulation clock. No new clock or Phaser timer.

### Attack volley origins

- Extend authored and runtime attack configuration with an optional `volleyOrigins` block: a non-empty arena-relative position list plus a jitter radius and jitter step count.
- Derive the current origin index from the attack clock's existing `volleysFired` counter, wrapped by the list length. Do not add new clock state; this also keeps the three prism rings in lockstep.
- In `simulation/attacks.ts`, draw the jitter before creating the volley's projectiles and use the resulting origin for every shot in that volley. `patterns.ts` stays pure.
- Do not add a second random source or a per-encounter branch.

### Spawn waves and timed hazards

- Extend the authored archetype with optional `spawnWaves`: an `archetype`, a first-spawn time, an interval, a `patterns` list of position lists and `maxConcurrent`, reusing the encounter spawn vocabulary.
- Extend the archetype with optional `despawnAfterSeconds`, evaluated from spawn age, so a hazard leaves without health or an owner phase change.
- Extend phase validation and combat with an optional per-phase contact-damage/cooldown override that falls back to the archetype values. The contact-damage path must consult the phase override before its archetype-level zero early-out, otherwise a harmless archetype with a damaging phase can never hit.
- Spawned hazards still count against the shared minion cap and the encounter's own capacity.

### Data and presentation

- Add `celestial-prism`, `celestial-gunner`, `celestial-spawner` and `celestial-portal` archetypes, four projectiles, simple appearances, one arena and one encounter entry.
- Reuse existing square/octagon drawing, body outlines and projectile drawing. No image assets, fog, zoom or new tagger editors.
- React, session and results need no change; the encounter is endless and reports elapsed seconds.

## Target Data Shapes

Conceptual minimal shapes; existing validator style may be followed without changing semantics.

```ts
// Orbit additions, with a per-instance phase override at placement level.
{ kind: "orbit"; startAfterSeconds?: number; initialPhaseDegrees?: number; /* existing fields, approach speed still required */ }
{ kind: "offsets-from-owner"; instances: readonly { offsetTiles: Vector2; orbitPhaseDegrees?: number; /* existing fields */ }[] }

// Attack-level cycling origin with discrete seeded jitter.
{
  volleyOrigins?: {
    positionsTiles: readonly Vector2[];
    jitterTiles: number;
    jitterSteps: number;
  };
}

// Repeating waves of one minion archetype at authored position patterns.
{
  spawnWaves?: {
    archetype: string;
    firstSpawnSeconds: number;
    everySeconds: number;
    patterns: readonly (readonly Vector2[])[];
    maxConcurrent: number;
  };
}

// Age-based removal and a per-phase contact override.
{ despawnAfterSeconds?: number }
{ contactDamageHp?: number; contactCooldownSeconds?: number } // on a phase, falls back to the archetype
```

Validation rejects empty origin or pattern lists, nonpositive intervals, jitter steps below 1, an unknown hazard archetype, a live cap above the encounter's minion cap, and a phase contact override that is negative.

## Approved Scope And Review Gates

In scope: DC-V51-1 through DC-V51-15 and the values in `docs/celestial-encounter.md`.

Out of scope: changing any existing encounter's data, rules version or fingerprint; fog/visibility; tile collision; camera zoom; destroy-on-hit projectiles; encounter-specific player stats; new tagger controls; new art; a backend or storage change; an extraction toolchain.

Review gates:

- A focused failing test precedes each new mechanic and each Celestial integration behaviour.
- Existing encounter tests, data, rules versions and fingerprints remain unchanged; additive catalogue counts may include Celestial.
- `rules-fingerprint.json` gains `celestial` in the same change as its data.
- Determinism tests cover the volley-origin jitter order, portal pattern choice and unchanged existing RNG streams.
- Run `npm run bench` against `main` and the benchmark gate after changes to simulation hot-path modules listed in AGENTS.md.
- Delegate changed-module `npm run test:mutation:diff` coverage to the verifier; make no edits while Stryker runs.
- Run `npm run verify` from `app/` at the end of every phase and record the result.
- At phase 151, delegate the full non-soak browser suite; new/changed specs follow source-import, no-fixed-sleep, repeat-each-10 and CPU-load rules. Add a Celestial runtime-bound soak.
- A fresh read-only reviewer checks the completed planning set before handoff.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 148 | Orbit Start Phase, Delay And Origin Sequences | pending | none |
| 149 | Spawn Waves And Timed Hazards | pending | 148 |
| 150 | Celestial Encounter Data | pending | 148, 149 |
| 151 | Celestial Acceptance And Handoff | pending | 150 |

## Phase 148: Orbit Start Phase, Delay And Origin Sequences

Status: pending. Dependencies: none. [Phase 148 prompt](plan/phase-148.md).

## Phase 149: Spawn Waves And Timed Hazards

Status: pending. Dependencies: 148. [Phase 149 prompt](plan/phase-149.md).

## Phase 150: Celestial Encounter Data

Status: pending. Dependencies: 148, 149. [Phase 150 prompt](plan/phase-150.md).

## Phase 151: Celestial Acceptance And Handoff

Status: pending. Dependencies: 150. [Phase 151 prompt](plan/phase-151.md).
