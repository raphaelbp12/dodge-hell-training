# Plan V47: Shatters Patience

Phases 141-144. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

Shatters: Patience is an endless, single-player dodge encounter built from typed data and pure simulation mechanics. A central non-attacking King owns 116 exact perimeter turrets and four chasing/returning Shades. The plan adds only generic fight-local primitives that cannot be expressed today. Every existing encounter remains unchanged.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [The Patience Encounter Value Sheet](patience-encounter.md): sole gameplay value authority for every phase.
- The owner's supplied phase description and answers to questions 1-14 in this brainstorm.
- [The Encounter Extraction Procedure](encounter-extraction-procedure.md): repeatable extraction and independent-checking process.
- Current code under `app/src/game/config`, `app/src/game/simulation`, and `app/src/game/data`: architectural precedent.

No external source, original object/code name, dump or asset is an implementation input. If this file and the owned value sheet disagree, stop and ask.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V45](plan-v45.md) | 134-136 | Miasma planning. V47 does not depend on V45 implementation and does not change its documents. |

The current game already provides square arenas, exact minion offsets/facings, stationary/chase/move-to-point movement, ring/spread/scatter/one-of patterns, fixed/list/ramped cadence, linear projectiles, persistent once-per-shard hits, conditions and seeded randomness.

## Confirmed Design

Stated as a delta against the current game:

- Add encounter id `patience`, display name `Shatters: Patience`, with one central unkillable King, 116 unkillable turrets and four unkillable Shades in a 30 x 30 square arena.
- The attempt is endless and ends only on death. All attacks continue indefinitely; elapsed seconds are the result. No 30-second clear or later phase is added.
- Sick, Silenced and Drought remain until death. Sick suppresses regeneration; Silenced and Drought are visible inert conditions. No initial Exposed is applied.
- Add generic permanent player conditions and a typed Bleeding damage-over-time condition with three non-stacking ticks before refresh; refreshing extends remaining duration without resetting the continuing tick phase.
- Add probabilistic delayed attacks: a 1/12 decision every 26 steps, emission 12 steps after success, and independent colour-then-speed draws at emission.
- Add attack-level projectile choices and speed choices. Reuse one turret archetype for all 116 instances and one fixed single-shot front pattern.
- Add a self-timed `chase-return-cycle` movement with a distinct lead-in, player-only chase, timed return home, snap and stop. Do not use subphases or reset Shade attack clocks.
- Reuse two ordinary 16-arm ring attacks for alternating blue/red Shade volleys. Blue Shade shots are armour-piercing; red Shade shots apply Bleeding (3 s, tick 20, owner decision 2026-12-10).
- Practice orbiters and their movement are omitted; Shades chase only the player.
- Blocker-tile player collision/wall sliding and projectile tile despawn are omitted. The player is contained by the 30 x 30 arena; turret and Shade shots use an approved 36-tile range cap (owner decision 2026-12-10, replacing 77).
- Keep current Paladin rules. Projectile damage values are real, with no 775/900 scale (owner decision 2026-12-10); all Patience projectiles are armour-piercing. All shots retain persistent once-per-shard hits.
- Add generic `encounter-sheet` provenance. No external fidelity claim, tagger controls, new art system or generalized extraction framework is included.

## Recorded User Decisions - 2026-12-09

- **DC-V47-1. V47 is independent of V45.** Include every required primitive in this plan and do not require or modify V45 implementation/documents. (Question 1b and later V45-preservation instruction.)
- **DC-V47-2. The Accursed King is primary.** Add the central non-attacking unkillable King, whose role and name come from the owner-supplied phase description; do not make a turret primary or add a generic opening-group framework. (Question 11a, superseding question 2a.)
- **DC-V47-3. Endless room.** Surviving 30 seconds does not clear or transition the encounter. Attacks continue until death and elapsed seconds are the result. (Question 14b.)
- **DC-V47-4. Permanent phase debuffs.** Sick, Silenced and Drought remain until death; attack-applied Bleeding/Cursed still use three-second applications. No initial Exposed. (Questions 12a and 14b.)
- **DC-V47-5. Player-only chase.** Omit all 12 practice orbiters and their moving-anchor system. Shades chase only the player. (Question 13a, superseding question 3a.)
- **DC-V47-6. No blocker-tile system.** Omit player tile blocking/wall sliding and bullet tile despawn. Use square arena containment and ordinary range expiry. (Questions 4b and 10a.)
- **DC-V47-7. Playable arena is 30 x 30.** Use `halfWidthTiles: 15`, based on the closed inward-facing turret perimeter, not the 77 x 77 containing room. Player spawn is `(0.5,8.25)`. (Spatial review.)
- **DC-V47-8. Existing Paladin rules.** Use real, unscaled direct and bleed damage (blue 45, red 20, Bleeding tick 20; owner decision 2026-12-10, replacing the 775/900 scale); do not add a 900-HP encounter profile. (Question 7a.)
- **DC-V47-9. Persistent shots.** Every projectile uses existing `once-per-shard`; no blue-shot destroy-on-hit or other collision despawn is added. (Question 7a.)
- **DC-V47-10. Bounded turret range.** Use 36 tiles (owner decision 2026-12-10, replacing 77) instead of the raw 100,000-step lifetime to preserve in-room trajectories while deriving finite runtime bounds. (Question 8a.)
- **DC-V47-11. Exact probabilistic contract.** First decision step 26 and every 26; success chance 1/12; emission 12 steps later; colour then speed drawn only at emission. (Extraction and independent audit.)
- **DC-V47-12. Reuse fixed rings for alternation.** Blue starts at step 110 and red at 290; each repeats every 360 steps, producing a combined 180-step alternation without a new pattern. (Extracted behaviour.)
- **DC-V47-13. Movement is independent of attacks.** One compound movement kind holds/chases/returns/stops on the existing clock while top-level Shade ring clocks remain untouched. (Architecture review.)
- **DC-V47-14. Complete Bleeding.** Three ticks at effect updates 59/119/179 before refresh, normalized damage, no immediate tick and no stacking. Remaining duration governs expiry; refresh resets duration only, while the continuing update phase produces later ticks at 239/299/etc. until expiry. Ticks use shared damage interaction and do not increment projectile-hit count. (Question 6a and targeted extraction.)
- **DC-V47-15. Seeded determinism.** Use the existing generator with documented draw order; no cosmetic draws or existing-encounter RNG changes. (Standing extraction/implementation principles.)
- **DC-V47-16. Source-independent handoff.** `docs/patience-encounter.md` is self-contained and the only implementation value source. (Owner instruction.)
- **DC-V47-17. Explicit placeholders.** Entity/projectile bodies and simple appearances are authored and disclosed; no exact collision-mask claim. (Standing placeholder policy.)
- **DC-V47-18. Existing encounters are regression-protected.** Their data, behaviour, rules versions and fingerprints remain unchanged. Add only Patience's identity/fingerprint. (Standing principle.)
- **DC-V47-19. No new tagger or presentation system.** Mechanical type compatibility is allowed; new editors, fog/visibility, music, decorative animation and image assets are not. (Standing principle.)
- **DC-V47-20. Independent final review.** A fresh read-only agent checks builder readiness, internal consistency and source independence before handoff. (Standing review principle.)

## Architecture

### Probabilistic attacks and projectile variants

- Add a separate cadence union member in `config/validate/attack.ts` and runtime types: initial delay, attempt interval, success chance and shot delay.
- Extend attack configuration with independent projectile-id choices and speed choices. Keep the existing single-projectile/fixed-speed form valid for every current attack.
- Store at most one pending emission due time per attack clock. Draw colour then speed at emission, not at scheduling.
- Extend shard creation with an optional selected speed while preserving range-derived lifetime and existing projectile behaviour.
- Extend `config/encounter/bounds.ts` for worst-case all-success attempts, longest variant/speed lifetime, pending-shot bounds and existing conservative aggregation.

### Shade movement

- Capture exact spawn-home position in `EnemyState` when offset-spawned.
- Add `chase-return-cycle` in `simulation/movement.ts`: lead-in, player chase with distance threshold/speed, timed direct return, snap and stop.
- Derive every segment from `spawnedAtSeconds` and the existing simulation clock. Reuse point-travel/chase helpers; do not add Phaser timers, subphase transitions or a second clock.
- Keep ring attacks at phase level so movement never rebuilds their clocks.

### Conditions and damage over time

- Add generic permanent-condition state separate from decrementing `conditionSeconds`; do not use infinity or a huge duration.
- Include permanent entries in HUD/Controls display as `Until death`. Add inert Drought and active Bleeding to typed condition keys/labels/descriptions.
- Keep `conditionSeconds.bleeding` as the canonical remaining duration for ticking/visibility/expiry. Track only Bleeding's update phase and tick damage separately. Reapplication resets duration only; expiry never uses an absolute update-count cap.
- Factor shared player-damage application so direct hits and bleed ticks use the same defence/condition/death/in-combat rules while only direct hits increment `hitsTaken`.
- Do not create extra shards, encounter-specific damage branches or healing/potion systems.

### Data and presentation

- Add `patience-king`, `patience-turret` and `patience-shade` archetypes plus four projectiles, simple appearances, one arena and one encounter entry.
- King uses existing `arena-center`; turrets/Shades use existing exact offsets/headings. No opening-group or V45 schema dependency exists.
- React/session/results need no phase-complete or objective model. Phaser uses existing square/body/projectile drawing.
- No original assets, tagger controls, storage migration, difficulty presets or external systems.

## Target Data Shapes

Conceptual minimal shapes; existing validator naming/style may be followed without changing semantics.

```ts
// New cadence alternative; existing cadence forms remain valid.
{
  kind: "probabilistic";
  initialDelaySeconds: number;
  attemptEverySeconds: number;
  successChance: number;
  shotDelaySeconds: number;
}

// Author exactly one of singular projectile or plural projectileChoices.
// Speed choices, when present, override each selected projectile's catalog speed.
{
  projectileChoices?: readonly string[];
  speedChoicesTilesPerSecond?: readonly number[];
}

// Timed Bleeding application; other condition keys reject tickDamageHp.
{ key: "bleeding"; seconds: 3; tickDamageHp: number }

// One perpetual movement behaviour, not a phase/subphase sequence.
{
  kind: "chase-return-cycle";
  leadInSeconds: number;
  chaseSeconds: number;
  returnSeconds: number;
  stopSeconds: number;
  chaseSpeedTilesPerSecond: number;
  chaseWithinTiles: number;
}

// Encounter-authored permanent conditions, distinct from timed applications.
{ permanentConditions?: readonly ConditionKey[] }

// Player state keeps permanent keys and bleed update phase explicitly.
{
  permanentConditionKeys: readonly ConditionKey[];
  // conditionSeconds.bleeding remains the canonical remaining duration.
  bleeding?: {
    updatesProcessed: number;
    tickDamageHp: number;
  };
}
```

Validation rejects probabilities outside `(0,1)`, nonpositive intervals/speeds, pending delay at or above the attempt interval, empty/duplicate choices, unknown projectiles/conditions, and any attack that authors both or neither of singular `projectile` and plural `projectileChoices`. Selected speeds override catalog speed only when a speed-choice list is present; otherwise catalog speed applies. Bleeding alone requires `tickDamageHp`, and every other condition rejects it. Miasma and all current data remain valid without the new fields.

## Approved Scope And Review Gates

In scope: DC-V47-1 through DC-V47-20 and the fight-local values in `docs/patience-encounter.md`.

Out of scope: any V45 document/code change; existing-encounter gameplay changes; practice orbiters; blocker-tile collision/wall sliding; a 30-second clear or following King phase; encounter-specific player stats; blue-shot destroy-on-hit; exact collision-mask claims; new tagger controls; fog/music/decorative presentation; general extraction automation; backend/storage migration.

Review gates:

- Focused failing tests precede every new mechanic and Patience integration behaviour.
- Existing encounter tests, data, rules versions and fingerprints remain unchanged; additive catalog counts may include Patience.
- `rules-fingerprint.json` gains `patience` in the same change as its data.
- Determinism tests cover decision/emission draw order, permanent conditions, Bleeding refresh/ticks and unchanged existing RNG streams.
- Run `npm run bench` against `main` and the benchmark gate after changes to simulation hot-path modules listed in AGENTS.md.
- Delegate changed-module `npm run test:mutation:diff` coverage to the verifier in compliant batches; make no edits while Stryker runs.
- Run `npm run verify` from `app/` at the end of each phase and record the result.
- At phase 144, delegate the full non-soak browser suite. New/changed specs follow source-import, no-fixed-sleep, repeat-each-10 and CPU-load rules. Add a Patience runtime-bound soak under the existing soak policy.
- A fresh read-only reviewer checks the completed planning set before handoff.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 141 | Probabilistic Attacks And Projectile Choices | complete | none |
| 142 | Shade Chase/Return Movement | complete | 141 |
| 143 | Permanent Conditions And Bleeding | complete | 141 |
| 144 | Patience Encounter Data And Acceptance | complete | 141, 142, 143 |

## Phase 141: Probabilistic Attacks And Projectile Choices

Status: complete. Outcome: probabilistic delayed attacks, projectile/speed choices and bounds are implemented. Dependencies: none. [Phase 141 prompt](plan/phase-141.md).

## Phase 142: Shade Chase/Return Movement

Status: complete. Outcome: a generic `chase-return-cycle` movement with spawn-home capture holds, chases the player, returns home on time and stops without touching attack clocks. Dependencies: 141. [Phase 142 prompt](plan/phase-142.md).

## Phase 143: Permanent Conditions And Bleeding

Status: complete. Outcome: generic permanent conditions (Sick, Silenced, Drought) and non-stacking Bleeding damage over time run through shared player-damage rules. Dependencies: 141. [Phase 143 prompt](plan/phase-143.md).

## Phase 144: Patience Encounter Data And Acceptance

Status: complete. Outcome: `Shatters: Patience` ships as typed data on the generic mechanics (116 turrets, 4 Shades, King, permanent conditions, Bleeding), with sheet-exact tests, a soak and browser specs; the arena-containment shift of the perimeter turrets was resolved by a 3e-13-tile rectangle turret body (owner decision 2026-12-10). Dependencies: 141, 142, 143. [Phase 144 prompt](plan/phase-144.md).
