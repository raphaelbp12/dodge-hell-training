# Phase 156: Survive Goal And Difficulty Transform

> Step prompts and execution records for phase 156 of [plan V54](../plan-v54.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 156.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-156.md` and replace the plan's step lines with one-sentence outcomes.

This phase is pure configuration and simulation work. It adds no screen and no playlist. Nothing in it may change a Training configuration, an authored data file other than the new difficulty file, a baseline rules version or an existing fingerprint entry.

### Step 156.1 - Survive Goal In The Simulation

Status: pending. Dependencies: none.

**Implementation prompt**

Add one optional field to `EncounterConfig` in `app/src/game/config/encounter/types.ts`:

```ts
/** Plan V54: clears the attempt once elapsed time reaches it. Absent in Training. */
surviveSeconds?: number;
```

`validateEncounterConfig` accepts it when absent and requires a finite number above 0 when present.

In the fixed-step simulation, when the configuration has `surviveSeconds`, the player is alive and `state.elapsedSeconds` has reached it, set `state.phase` to `"cleared"`. Use the same field and the same end-of-attempt path the Queen's kill uses, so the session reports `outcome: "cleared"` with no session change. A death on the same step as the goal is a death: the existing health check wins. No built or shipped configuration sets the field in this step; only tests do.

Traces to DC-V54-1, DC-V54-2 and DC-V54-12. This is the plan's only hot-path change: keep it to one comparison per step and no allocation.

**Focused checks:** a failing test first, against a real shipped survive encounter's configuration with `surviveSeconds` added in the test: the attempt is `playing` on the step before the goal and `cleared` on the step that reaches it; the session's `AttemptResult` is `cleared` with the elapsed time at the goal; a player who dies before the goal gets `death`; the same configuration without the field never clears; same seed and inputs reproduce the run. While iterating run only this suite and the directly affected simulation suites, then `npx tsc -b`.

**Acceptance:** a configuration with `surviveSeconds` clears at that time and no other configuration's behaviour changes; the existing encounter, golden and determinism suites pass without edits; `npm run bench` against `main` passes the benchmark gate.

### Step 156.2 - Difficulty Data, Validation And Version

Status: pending. Dependencies: none.

**Implementation prompt**

Create `app/src/game/data/difficulties.json` in the shape given under "Target Data Shapes" in plan V54, with all six encounters and the placeholder row from the plan's "Placeholder Values" table for each. Its comment states that every value is a trainer-authored placeholder, user approval pending tuning (DC-V54-11).

Add a validator and typed accessor under `app/src/game/config/`, validated at module load like the encounter data. Name the multipliers with their meaning: `fireRateMultiplier`, `damageMultiplier`, `healthMultiplier`, and `surviveSeconds` in seconds. Export the level ids as one constant, `["easy", "normal", "hard"]`, and a `Difficulty` type. Rules, each rejected with the path of the offending value:

- Every encounter id in `encounter.json` has an entry, and no unknown encounter id appears (DC-V54-5).
- Each entry has exactly `easy`, `normal` and `hard`.
- Every multiplier is a finite number above 0. `normal`'s three multipliers equal 1 (DC-V54-5).
- An encounter is a defeat encounter when its primary archetype has health and `respawnOnDeath` is not true; otherwise it is a survive encounter (DC-V54-12, DC-V54-13). Export this classification as one function; later steps reuse it.
- A survive encounter's three difficulties each have a finite `surviveSeconds` above 0. A defeat encounter's difficulties have none (DC-V54-14).
- `difficultiesVersion` is a positive integer.

Record the file's version and a sha256 of its content beside the existing fingerprints and add a test that fails when the content changes without `difficultiesVersion`, or the reverse, in the manner of `rules-fingerprint.test.ts` (DC-V54-23, plan V22 A12). Do not change an existing entry of `rules-fingerprint.json` or the existing per-encounter fingerprint test; if adding a key to that file would disturb the test's iteration, store the new record in its own file.

**Focused checks:** failing tests first for each rejection rule above, for the shipped file passing, for the defeat/survive classification of all six encounters (only `killer-bee-queen` is defeat), and for the fingerprint test detecting a changed value without a version bump. Then `npx tsc -b`.

**Acceptance:** the shipped file validates; each rule rejects its counterexample with a path; the classification is exported once; every existing fingerprint entry is byte-identical; no encounter data file changed.

### Step 156.3 - Difficulty Transform: Damage, Health And Cooldown Fire Rate

Status: pending. Dependencies: 156.2.

**Implementation prompt**

Add a pure function under `app/src/game/config/`, for example `applyDifficulty(config, difficulty)`, that returns a new `EncounterConfig` and never mutates its input. It is the only place a multiplier is applied; the simulation does not read multipliers. It ends by calling `validateEncounterConfig` on its result, as `debugEncounterConfig` does. It does not set `rulesVersion` or `surviveSeconds`; step 157.2 does.

- **Damage** (DC-V54-8): multiply every projectile's `damageHp` (bullets and bombs), every archetype's `contactDamageHp` and every phase-level contact damage override, each rounded to the nearest whole HP. Conditions and armour piercing are unchanged.
- **Health** (DC-V54-9): multiply `maxHealthHp` of every archetype that has health, rounded to the nearest whole HP. Phase thresholds stay fractions.
- **Fire rate on a fixed cadence** (DC-V54-6): divide `cooldownAfterLastShotSeconds`, each entry of `cooldownChoicesSeconds`, and each cooldown duration inside `cooldownRamp` and `cooldownStepRamp` by the multiplier. Read those two ramp types before deciding which of their fields are cooldown durations and which are the ramp's own timing; only the former scale. `shotsPerBurst`, `shotIntervalSeconds` and `initialDelaySeconds` are unchanged.
- **Fire rate on a probabilistic cadence** (DC-V54-6): divide `attemptEverySeconds`. `successChance` and `shotDelaySeconds` are unchanged.
- **Unchanged**: patterns and arm counts, bullet speeds (DC-V54-3), spawn-wave timing and counts (question 31a), movement, phase and sub-phase durations, telegraphs, and marked attacks, which step 156.4 handles.

Apply the transform to attacks wherever an archetype authors them: phases and sub-phases of every archetype, the primary and the minions alike.

**Focused checks:** failing tests first on small hand-built configurations and on one shipped configuration: with all multipliers 1 the result deep-equals the input; each multiplier changes exactly its listed fields and nothing else; rounding to whole HP; a cooldown ramp's timing is unchanged while its cooldowns scale; the input object is not mutated; an invalid result (for example a probabilistic `shotDelaySeconds` no longer below the attempt interval) throws from validation instead of returning. Then `npx tsc -b`.

**Acceptance:** identity at multiplier 1 for all six shipped configurations; each lever touches only the fields DC-V54-6, DC-V54-8 and DC-V54-9 name; the function is pure and validated; no simulation module changed.

### Step 156.4 - Difficulty Transform: Marked Attacks

Status: pending. Dependencies: 156.3.

**Implementation prompt**

Extend the transform of step 156.3 to marked attacks (DC-V54-7). Work per segment, where a segment is one phase's own attack list or one sub-phase's attack list, the same unit `derivedMarkPeriod` receives:

- The anchor is the earliest marked offset among the segment's marked attacks.
- Every marked offset becomes `anchor + (offset - anchor) / fireRateMultiplier`. Burst grouping and order are preserved.
- An authored `periodSeconds` is divided by the multiplier. An authored `stopAfterSeconds` is moved like an offset.
- Do not write a derived period into the data. The existing `derivedMarkPeriod` computes it from the scaled offsets at run time, which is what makes the gaps scale while the lead-in before the first volley stays put.
- Segment durations, telegraph and invulnerability times do not change.

No shipped data authors `periodSeconds` on a mark today; cover that branch with a hand-built fixture.

**Focused checks:** failing tests first: at multiplier 1 the marks are unchanged; on the Queen's `phase-3-pond-barrage` at multiplier 1.25 the earliest offset (1.467 s) is unchanged, every gap between consecutive marks of one attack is the baseline gap divided by 1.25, and the derived period of the scaled segment is below the baseline's; at 0.75 the gaps grow; offsets stay in time order and at or above 0; a segment with an authored `periodSeconds` and `stopAfterSeconds` scales both as specified; a sub-phase is scaled against its own anchor, not its phase's. Then `npx tsc -b`.

**Acceptance:** marked attacks are time-scaled exactly as DC-V54-7 states for every Queen phase and sub-phase; identity at multiplier 1 still holds for all six shipped configurations; the study-game parity tests and the baseline Queen suites pass without edits.

### Step 156.5 - Every Difficulty Inside The Bounds

Status: pending. Dependencies: 156.1, 156.4.

**Implementation prompt**

Add one test that builds all eighteen combinations (six encounters, three difficulties) with the transform and asserts, for each (DC-V54-31):

- `validateEncounterConfig` accepts it.
- Its live shard bound and live collision-part bound, from the existing functions in `app/src/game/config/encounter/bounds.ts`, stay within the limits the existing cap and bounds tests enforce for a shipped encounter. Reuse those tests' limits by importing them; do not copy a literal.
- A short fixed-step run of each combination with a fixed seed stays within the runtime bounds the existing encounter suites assert and is reproducible.

If a placeholder multiplier breaks a bound, lower that encounter's multiplier in `difficulties.json` until it passes, raise `difficultiesVersion` with the fingerprint, and note the change and its reason in the file's comment. Never raise a bound or weaken an existing test to make a difficulty fit. If `hard` cannot exceed 1 for an encounter without breaking a bound, record that as a finding and stop for a user decision.

**Focused checks:** the new test, written to fail first against a deliberately oversized multiplier in a fixture, then passing on the shipped file. Then `npx tsc -b`.

**Acceptance:** all eighteen combinations validate and stay inside the existing bounds; any lowered placeholder is recorded in the data file's comment; phase-level `npm run verify` passes; `npm run bench` against `main` passes the benchmark gate; the `verifier` has run `npm run test:mutation:diff` for the changed modules.
