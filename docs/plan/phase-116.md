# Phase 116: A Respawning Crystal Worm With Health In A Smaller Arena

> Step prompts and execution records for phase 116 of [plan v35](../plan-v35.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 116.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-116.md`.

### Step 116.1 - Write The Failing Behaviour Tests

Status: pending. Dependencies: none.

**Implementation prompt**

Express the new rules as Vitest tests before any data or code changes (DC-V35-10). Create `app/src/game/simulation/crystal-worm-respawn.test.ts` in the `node` project. Resolve the config with `encounterConfigOf("crystal-worm")`. Cover:

- **Health (DC-V35-1).** The primary archetype's `maxHealthHp` is 15000, and a fresh simulation's worm has `healthHp` 15000.
- **Arena (DC-V35-2).** The arena is a circle with `radiusTiles` equal to the literal 4.3225 and to `0.35 * (emitterRadiusTiles + speedTilesPerSecond * reversalAgeSeconds)` within `1e-9`.
- **Placement (DC-V35-3).** After `createSimulation`, the worm's centre is 3.647109375 tiles from the arena centre within `1e-9`, and the archetype's `spawnTiles` is (0, -3.647109375).
- **Respawn (DC-V35-4, DC-V35-7).** Drain the worm with the weapon (aim at it, step until its HP is 0). On the step it reaches 0, assert the simulation `phase` is still `playing`, exactly one worm exists, its HP is 15000, it sits on the spawn ring, and its attack delay is the authored initial delay. Repeat once to show it respawns more than once.
- **Shards survive (DC-V35-6).** Count shards in flight just before the kill and just after; none may be removed by the death itself.
- **Queen unchanged (DC-V35-5).** With the Queen's config, draining her still sets `cleared`.
- **Identity (DC-V35-9).** `rulesVersion` is `crystal-worm-child-solo-paladin-v2`.

Run the file alone. Every test that does not already hold must fail for its expected reason. Record the failing output in this step's execution record. These are intended TDD red tests: do not mark them `test.fails`.

**Focused checks:** `npx vitest run src/game/simulation/crystal-worm-respawn.test.ts` fails with messages that name the old values; `npx tsc -b` passes.

**Acceptance:** every bullet is covered, and the recorded red run shows only the expected failures.

### Step 116.2 - Add The Respawn Field And Rule

Status: pending. Dependencies: 116.1.

**Implementation prompt**

In `app/src/game/config/data.ts`, extend `validateHealth` and the `AuthoredHealth` type with an optional boolean `respawnOnDeath` (DC-V35-5), rejecting any non-boolean value with a path-bearing message, and carry it onto the loaded archetype. In `applyWeaponDamage` in `app/src/game/simulation/simulation.ts`, when the primary enemy reaches 0 HP and its archetype's `respawnOnDeath` is true, remove that enemy and call `spawnEnemy` on the same step instead of setting `cleared` (DC-V35-4); leave shards untouched (DC-V35-6). Minions keep today's behaviour. Make no data change in this step.

**Focused checks:** validator tests for true, false, absent and a non-boolean; a synthetic-fixture simulation test (not the shipped worm) that respawns on death and one that clears when the flag is absent.

**Acceptance:** the Queen's clear behaviour is unchanged; no gameplay data file changed; the synthetic-fixture tests pass.

### Step 116.3 - Apply The Data And Update Dependent Tests

Status: pending. Dependencies: 116.2.

**Implementation prompt**

Edit `crystal-worm-child-head.json`: add `health` with `maxHealthHp` 15000 and `respawnOnDeath` true, and set `spawnTiles` to (0, -3.647109375), rewriting its comment (DC-V35-1, DC-V35-3, DC-V35-5). Edit `arena.json`: `radiusTiles` 4.3225 with the comment updated to state DC-V34-1 and DC-V35-2. Edit `encounter.json`: `rulesVersion` `crystal-worm-child-solo-paladin-v2` and the spawn-comment values (DC-V35-9). Update `rules-fingerprint.json` in the same change (A12). Update `crystal-worm-solo.test.ts` and every other test that names 8.645, 7.29421875 or the v1 slug (`config.test.ts`, `simulation.test.ts`, `zoom.test.ts`), including the debug ring-radius clamp tests if they read the arena. Check that the single-phase worm's final-phase health-zero exit does not fire on respawn.

**Focused checks:** step 116.1's file passes; the fingerprint test passes; the debug ring slider still keeps the worm inside the 4.3225-tile arena.

**Acceptance:** `npm run verify` passes from `app/`; the benchmark gate and the mutation-diff gate pass; the non-soak browser suite passes before the pull request is pushed; only the files named in this plan changed.
