# Phase 148: Spawn Waves And Timed Hazards

> Step prompts and execution records for phase 148 of [plan V50](../plan-v50.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 148.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-148.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Celestial value sheet](../celestial-encounter.md) for concrete examples. Every capability here is generic; no encounter id may appear in simulation code.

### Step 148.1 - Add A Repeating Spawn Wave With Pattern Choice

Status: pending. Dependencies: 147.4.

**Implementation prompt**

Implement DC-V50-5's spawning half. Extend the authored archetype with optional `spawnWaves`: an `archetype`, `firstSpawnSeconds`, `everySeconds`, a non-empty list of position `patterns` (each a non-empty arena-relative position list) and `maxConcurrent`, reusing the encounter spawn vocabulary.

At each wave time, measured from the spawner's `spawnedAtSeconds`, draw one pattern with the seeded generator and spawn one minion per position. Do not allow more than `maxConcurrent` live wave minions from that spawner; skip excess positions rather than queueing them. Validation rejects an unknown archetype, nonpositive times, empty patterns and a live cap above the encounter's `maxConcurrentMinions`.

The wave timer advances from the authored interval, never from the current tick, so it cannot drift. No new clock, no Phaser timer, no per-encounter branch.

**Focused checks:** failing-first tests for the first wave time, exact interval, seeded pattern selection, one minion per position, the live cap, no drift over many waves, and validation failures. Verify an archetype without the field spawns exactly as today.

**Acceptance:** repeating waves are data-driven, seeded and bounded by the shared minion cap; existing spawning is unchanged; focused tests and typecheck pass.

### Step 148.2 - Add Age-Based Despawn And Per-Phase Contact Overrides

Status: pending. Dependencies: 148.1.

**Implementation prompt**

Add optional archetype `despawnAfterSeconds`, removing an enemy once its spawn age reaches the value, and optional per-phase `contactDamageHp` / `contactCooldownSeconds` that fall back to the archetype values.

Read contact values through one resolver used by the contact-damage path. That path currently early-outs when the archetype's `contactDamageHp` is zero; the resolver must run first so a harmless archetype with a damaging phase can still hit. Keep the existing archetype-level behaviour identical when no phase override exists. Validation rejects negative values.

No health, death event or owner-phase change is involved; despawn is age-based only.

**Focused checks:** failing-first tests for despawn on the exact age, no despawn without the field, a harmless phase dealing no damage, a damaging phase dealing its value once per cooldown, fallback to archetype values, and validation failures. Confirm every existing contact-damage test passes unchanged.

**Acceptance:** timed hazards can arm and vanish using existing phase durations plus two small generic fields; existing contact behaviour is unchanged; focused tests and typecheck pass. Phase-level `npm run verify`, benchmark and delegated mutation checks are required before completion.
