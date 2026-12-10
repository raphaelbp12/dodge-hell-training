# Phase 149: Spawn Waves And Timed Hazards

> Step prompts and execution records for phase 149 of [plan V51](../plan-v51.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 149.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-149.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Celestial value sheet](../celestial-encounter.md) for concrete examples. Every capability here is generic; no encounter id may appear in simulation code.

### Step 149.1 - Add A Repeating Spawn Wave With Pattern Choice

Status: complete. Dependencies: 148.4.

**Implementation prompt**

Implement DC-V51-5's spawning half. Extend the authored archetype with optional `spawnWaves`: an `archetype`, `firstSpawnSeconds`, `everySeconds`, a non-empty list of position `patterns` (each a non-empty arena-relative position list) and `maxConcurrent`, reusing the encounter spawn vocabulary.

At each wave time, measured from the spawner's `spawnedAtSeconds`, draw one pattern with the seeded generator and spawn one minion per position. Do not allow more than `maxConcurrent` live wave minions from that spawner; skip excess positions rather than queueing them. Validation rejects an unknown archetype, nonpositive times, empty patterns and a live cap above the encounter's `maxConcurrentMinions`.

The wave timer advances from the authored interval, never from the current tick, so it cannot drift. No new clock, no Phaser timer, no per-encounter branch.

**Focused checks:** failing-first tests for the first wave time, exact interval, seeded pattern selection, one minion per position, the live cap, no drift over many waves, and validation failures. Verify an archetype without the field spawns exactly as today.

**Acceptance:** repeating waves are data-driven, seeded and bounded by the shared minion cap; existing spawning is unchanged; focused tests and typecheck pass.

**Execution and verification**

Added optional archetype `spawnWaves` (authored `archetype`, `firstSpawnSeconds`, `everySeconds`, `patterns`, `maxConcurrent`; a non-empty list, my smaller reading of "optional `spawnWaves`") in `config/validate/spawn-wave.ts`, mapped to runtime `SpawnWaveSpec` in `config/encounter/authored.ts`. `updateSpawnWaves` in `simulation/spawning.ts` fires wave k at `spawnedAtSeconds + first + k * every` (closed form, no drift), draws one pattern per wave with the seeded generator, spawns one minion per arena-relative position, and skips positions past the wave's live cap or the shared `maxConcurrentMinions`. The per-owner wave counter is optional `EnemyState.spawnWavesFired`. Validation rejects an unknown archetype, nonpositive times, empty lists and patterns, and a cap above `maxConcurrentMinions`. New `simulation/spawn-waves.test.ts` and `config/validate/spawn-waves.test.ts` were seen failing before the code (six of seven and twelve of twelve); the "without the field" test passed before and after by design. Focused suites for `config`, `simulation/simulation`, `simulation/phases` and `npx tsc -b` pass, as does `npx oxlint --deny-warnings`.

### Step 149.2 - Add Age-Based Despawn And Per-Phase Contact Overrides

Status: pending. Dependencies: 149.1.

**Implementation prompt**

Add optional archetype `despawnAfterSeconds`, removing an enemy once its spawn age reaches the value, and optional per-phase `contactDamageHp` / `contactCooldownSeconds` that fall back to the archetype values.

Read contact values through one resolver used by the contact-damage path. That path currently early-outs when the archetype's `contactDamageHp` is zero; the resolver must run first so a harmless archetype with a damaging phase can still hit. Keep the existing archetype-level behaviour identical when no phase override exists. Validation rejects negative values.

No health, death event or owner-phase change is involved; despawn is age-based only.

**Focused checks:** failing-first tests for despawn on the exact age, no despawn without the field, a harmless phase dealing no damage, a damaging phase dealing its value once per cooldown, fallback to archetype values, and validation failures. Confirm every existing contact-damage test passes unchanged.

**Acceptance:** timed hazards can arm and vanish using existing phase durations plus two small generic fields; existing contact behaviour is unchanged; focused tests and typecheck pass. Phase-level `npm run verify`, benchmark and delegated mutation checks are required before completion.

**Execution and verification**

Added optional archetype `despawnAfterSeconds` (positive) and optional per-phase `contactDamageHp` / `contactCooldownSeconds` (nonnegative). `despawnAgedEnemies` runs right after the clock advances each step. `resolveContact` in `simulation/combat.ts` reads the current phase's override before the zero early-out. New `simulation/timed-hazards.test.ts` and the 149.2 cases of `config/validate/spawn-waves.test.ts` were seen failing first (five of six, and the carry-through cases); the existing contact tests pass unchanged. Focused suites and `npx tsc -b` pass. Left `pending`: the acceptance requires phase-level `npm run verify`, the benchmark (`spawning.ts`, `combat.ts` and `simulation.ts` are hot-path modules) and delegated mutation checks, which were not run here.
