# Plan V45: The Miasma Fight

Phases 134-136. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

Miasma is a fourth endless dodge encounter built from the same typed-data and pure-simulation philosophy as the existing encounters. It reuses the current ring, spread, scatter, boomerang, exact-spawn and seeded-cadence systems. The only new engine work is generic fight-local behaviour required by the owned value sheet. Loom remains playable and unchanged.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [The Miasma Encounter Value Sheet](miasma-encounter.md): the sole gameplay value authority for every phase.
- [The Encounter Extraction Procedure](encounter-extraction-procedure.md): the repeatable extraction/checking process and future value-sheet template.
- The owner's answers to questions 1-20 in this brainstorm, including the final decision to preserve Loom and retain persistent projectiles.
- Current code under `app/src/game/config`, `app/src/game/simulation`, and `app/src/game/data`: the architectural precedent. Implementers do not need any external source, dump, asset, or product reference.

No external fidelity claim is made and no external research is needed. If this file and the value sheet disagree, stop and ask rather than guessing.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V44](plan-v44.md) | 133 | Plain square-floor drawing; the last plan before this one. |

The current game already provides square arenas, exact minion offsets/facings, stationary and square-orbit movement, ring/spread/scatter/one-of patterns, player/arena-centre/fixed/front aim, linear and boomerang projectiles, fixed/list/linear-ramp cadence, and seeded randomness.

## Confirmed Design

Stated as a delta against the current game:

- Add `miasma` as a fourth encounter beside the Killer Bee Queen, Crystal Worm and Loom. It has one unkillable cube, 24 unkillable portals and 9 unkillable guns in a 60 x 60 square arena.
- Miasma is endless and ends only on player death. The result is elapsed seconds. Attempt start is the single timing origin.
- Add an exact arena-offset opening placement, owner-derived instance headings and speeds, per-instance initial attack-delay overrides, and spawn-time owner-distance attack gates.
- Add generic `square-loop` movement with delayed start and scheduled sharp turns. Existing `square-orbit` remains unchanged.
- Add owner aim to aimed patterns, front orientation to rings, and discrete offset choices to scatter. Existing aim and continuous-scatter behaviour remains unchanged.
- Add a stepped cooldown ramp beside the existing linear ramp. It changes future rearms only and leaves Loom's ramp untouched.
- Author four projectile profiles with existing linear/boomerang motion and `once-per-shard` hits. Shots persist after an accepted hit; no destroy-on-hit rule is added.
- Reuse existing body outlines and simple project-owned appearances. Body dimensions identified in the value sheet are authored placeholders.
- Keep all existing encounter data, behaviour, rules versions and fingerprints unchanged. Add only Miasma's rules identity and fingerprint.
- Keep the tagger UI unchanged except for mechanical compatibility required by wider typed unions. Document unsupported new capabilities; do not build editors for them.

## Recorded User Decisions - 2026-12-09

- **DC-V45-1. Add Miasma and preserve Loom.** Miasma is a new encounter with its own id and rules version. Loom's data, behaviour, tests, links, rules version and fingerprint are not changed. This supersedes the earlier replacement decision. (Initial question 1a; final change request.)
- **DC-V45-2. Fight-only scope.** Implement entities, movement, attacks, cadence and projectile behaviour only. No start-line trigger, survival milestones, exits, timed clear, camera event, score, external upgrades, decorative parallax or music. (Questions 2a, 14, 15a and 16b.)
- **DC-V45-3. Endless attempt model.** Attempt start is time zero; death ends the attempt and only elapsed seconds are reported, following the existing Loom model without changing Loom. (Questions 14 and 16b.)
- **DC-V45-4. Owned neutral source.** `docs/miasma-encounter.md` is the only implementation value source. Plan and phase prompts are independent of external products and original object/code names. `tuningSource` uses the generic `encounter-sheet` value. (Post-16 source-independence request.)
- **DC-V45-5. Repeatable documented extraction.** Use a checklist/template plus independent cross-check, with runtime observation only for unresolved gameplay ambiguities. Do not build a generalized extractor now. (Questions 17a, 18a and 19a.)
- **DC-V45-6. Spatial conversion.** Use 64 source pixels = 1 tile and 60 source steps = 1 second. The arena is 60 x 60 tiles; the conversion assumption is recorded in the value sheet. (Question 4a.)
- **DC-V45-7. Existing Paladin rules.** Preserve player HP, defence, regeneration and movement. Normalize raw projectile damage by `rawDamage * 775 / 20`; do not add an encounter-specific player profile. (Question 3a.)
- **DC-V45-8. One fixed baseline.** Author one unscaled set of values and no difficulty-preset system; D53 remains deferred. (Question 5a.)
- **DC-V45-9. Seeded determinism.** All gameplay random choices use the existing seeded generator and documented draw order. Existing encounters' draw order does not change. (Question 6a.)
- **DC-V45-10. No new tagger workflow.** Do not add movement/spawn/arena/objective editors. The value sheet and mechanics documentation record the new data capabilities for later compatibility work; D39 remains deferred. (Question 7a.)
- **DC-V45-11. Explicit placeholders.** Where collision geometry or another specific was not extracted, use the approved authored placeholders listed in the value sheet and disclose them there. (Question 8a.)
- **DC-V45-12. Existing encounters are regression-protected.** Reuse existing shared outlines so no Queen, Worm or Loom version/fingerprint change is needed. If a shared edit would force one, stop and report instead of silently changing it. (Question 9a as narrowed by the final preserve-Loom request.)
- **DC-V45-13. Derive portal setup once.** Resolve each portal's heading and speed from its exact initial position relative to the cube; one portal archetype serves all 24 instances. (Question 11a.)
- **DC-V45-14. Front-oriented rings.** Reopen D29 narrowly for front-aimed rings. Blue volleys use the portal's current movement heading; player-aimed rings remain unimplemented. (Question 12a.)
- **DC-V45-15. Discrete scatter offsets.** Add discrete angle choices to the existing scatter pattern; do not add nested `one-of` wrappers. (Question 13a.)
- **DC-V45-16. Persistent accepted-hit projectiles.** Use the existing `once-per-shard` policy for every Miasma shot. Do not add collision despawn or destroy-on-hit behaviour. (Question 20b.)
- **DC-V45-17. Independent plan review.** A fresh read-only agent reviews the completed plan set for builder readiness and source independence before handoff. (Final review request.)

## Architecture

### Configuration and spawning

- Extend `config/validate/encounter-data.ts` and `config/encounter/types.ts` with an `arena-offset` primary placement.
- Extend `config/validate/monster.ts`'s `offsets-from-owner` placement with optional owner-radial heading derivation and optional per-instance initial attack delay. `square-loop` declares its initial-owner-distance speed factor in movement configuration.
- Resolve derived heading, speed, delay and attack eligibility once in `simulation/phases.ts`/`enemies.ts`. Store resolved per-enemy values in `models.ts`; never recompute speed or distance gates every tick.
- Represent a distance-disabled attack without filtering the attack/clock arrays: their authored indices must stay aligned. A disabled clock simply never fires.
- Add generic `encounter-sheet` to the tuning-source union. No encounter id may appear in simulation or Phaser conditionals.

### Movement

- Add `square-loop` to `MovementSpec` and `simulation/movement.ts`: resolved speed, delayed movement start, first turn time, fixed turn interval, and +90-degree turns.
- Derive all timing from the existing simulation clock and `spawnedAtSeconds`. Do not add a Phaser timer or a second simulation clock.
- Preserve residual travel across a turn and update the heading used by front-aimed attacks. Existing `square-orbit` code and tests stay intact.

### Patterns and cadence

- Extend `PatternContext` with the owner position and `simulation/attacks.ts` to supply it. Keep `patterns.ts` pure.
- Add owner as an aim target, optional front orientation for rings, and a discrete-offset form of scatter. Preserve all existing forms and RNG behaviour.
- Add a separate stepped-ramp shape and evaluation path beside `cooldownRamp`. Apply it only when choosing a future rearm; do not rewrite pending shot times.
- Preserve green-shot draw order: `one-of`, selected discrete offset if any, then cooldown choice.

### Data and presentation

- Add three enemy JSON files, four projectile/appearance entries, one arena and one encounter entry. Use one portal archetype and one gun archetype.
- React/session/results code needs no new objective or score model. Phaser uses existing body/projectile drawing and the plain square arena renderer.
- No tagger controls, storage migration, difficulty system, asset import, goal/exit/camera system or destroy-on-hit path.

## Target Data Shapes

These are minimal conceptual shapes; names may be adjusted only where the existing validator style requires it, without changing semantics.

```ts
// Opening primary placement.
{ rule: "arena-offset"; offsetTiles: Vector2 }

// Additive fields on offsets-from-owner.
{
  kind: "offsets-from-owner";
  headingFromOwnerBearingOffsetDegrees?: number;
  instances: readonly {
    offsetTiles: Vector2;
    headingDegrees?: number;
    initialAttackDelaySeconds?: number;
  }[];
}

// New movement kind; resolve speed once as initialOwnerDistance * factor.
{
  kind: "square-loop";
  speedFromInitialOwnerDistancePerSecond: number;
  startAfterSeconds: number;
  firstTurnAfterSeconds: number;
  turnIntervalSeconds: number;
}

// Attack-level gate, evaluated strictly as initialDistance > threshold.
{ minimumOwnerDistanceTiles?: number }

// Additive cadence form; mutually exclusive with the existing linear ramp.
{
  cooldownStepRamp?: {
    startSeconds: number;
    everySeconds: number;
    shortenSeconds: number;
    maxShortenSeconds: number;
  };
}

// Scatter authors exactly one of continuous coneDegrees or discrete choices.
{ kind: "scatter"; offsetChoicesDegrees: readonly number[]; /* aim fields */ }

// Ring without aim keeps absolute phase. Front aim uses current enemy heading.
{ kind: "ring"; aim?: "front"; offsetDegrees?: number; /* existing fields */ }
```

Validation must reject ambiguous angle/cadence forms, negative timings/speeds, a per-instance delay on a non-offset placement, and a distance gate that cannot be resolved. Miasma's exact values come only from the value sheet.

## Approved Scope And Review Gates

In scope: DC-V45-1 through DC-V45-17 and the fight-local values in `docs/miasma-encounter.md`.

Out of scope: changing or removing Loom; any Queen/Worm gameplay change; survival goals, exits, start triggers, clear conditions, score or camera events; difficulty presets; external progression; decorative presentation; new enemy art; destroy-on-hit projectiles; new tagger controls; general extraction automation; a backend or storage migration.

Review gates:

- A focused failing test precedes each new generic mechanic and each Miasma integration behaviour.
- Existing Loom tests and data remain behaviourally unchanged; catalog-count assertions may change only to include additive Miasma entries.
- `rules-fingerprint.json` gains `miasma` in the same change as its data. Existing entries and rules versions remain unchanged.
- Determinism tests cover the documented green draw order and prove existing encounters' seeded sequences are unaffected.
- Run `npm run bench` against `main` and the benchmark gate after phases changing `movement.ts`, `attacks.ts`, `phases.ts`, `spawning.ts`, `enemies.ts`, `state.ts`, `simulation.ts` or `projectiles.ts`.
- Delegate `npm run test:mutation:diff` for changed Stryker modules to the verifier, in compliant batches. Make no edits while Stryker is running.
- Run `npm run verify` from `app/` at the end of every phase and record the result in the phase file.
- At the end of phase 136, delegate the full non-soak browser suite. New/changed browser specs follow the source-import, no-fixed-sleep, repeat-each-10 and CPU-load rules.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 134 | Owner-Derived Spawns And Square Loops | complete | none |
| 135 | Owner Aim, Front Rings And Stepped Cadence | complete | 134 |
| 136 | Miasma Encounter Data And Acceptance | complete | 134, 135 |

## Phase 134: Owner-Derived Spawns And Square Loops

Status: complete. Dependencies: none. [Phase 134 prompt](plan/phase-134.md).

## Phase 135: Owner Aim, Front Rings And Stepped Cadence

Status: complete. Dependencies: 134. [Phase 135 prompt](plan/phase-135.md).

## Phase 136: Miasma Encounter Data And Acceptance

Status: complete. Dependencies: 134, 135. [Phase 136 prompt](plan/phase-136.md).
