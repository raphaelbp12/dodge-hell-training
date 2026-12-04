# Phase 116: A Respawning Crystal Worm With Health In A Smaller Arena

> Step prompts and execution records for phase 116 of [plan v35](../plan-v35.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 116.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-116.md`.

### Step 116.1 - Write The Failing Behaviour Tests

Status: pending (tests written and all seven bullets covered; the recorded red run is missing, see the record). Dependencies: none.

**Implementation prompt**

Express the new rules as Vitest tests before any data or code changes (DC-V35-10). Create `app/src/game/simulation/crystal-worm-respawn.test.ts` in the `node` project. Resolve the config with `encounterConfigOf("crystal-worm")`. Cover:

- **Health (DC-V35-1).** The primary archetype's `maxHealthHp` is 15000, and a fresh simulation's worm has `healthHp` 15000.
- **Arena (DC-V35-2).** The arena is a circle with `radiusTiles` equal to the literal 4.3225 and to `0.35 * (emitterRadiusTiles + speedTilesPerSecond * reversalAgeSeconds)` within `1e-9`.
- **Placement (DC-V35-3).** After `createSimulation`, the worm's centre is 3.241875 (amended by DC-V35-3 amendment: ringRadiusFraction 0.75) tiles from the arena centre within `1e-9`, and the archetype's `spawnTiles` is (0, -3.241875 (amended by DC-V35-3 amendment: ringRadiusFraction 0.75)).
- **Respawn (DC-V35-4, DC-V35-7).** Drain the worm with the weapon (aim at it, step until its HP is 0). On the step it reaches 0, assert the simulation `phase` is still `playing`, exactly one worm exists, its HP is 15000, it sits on the spawn ring, and its attack delay is the authored initial delay. Repeat once to show it respawns more than once.
- **Shards survive (DC-V35-6).** Count shards in flight just before the kill and just after; none may be removed by the death itself.
- **Queen unchanged (DC-V35-5).** With the Queen's config, draining her still sets `cleared`.
- **Identity (DC-V35-9).** `rulesVersion` is `crystal-worm-child-solo-paladin-v2`.

Run the file alone. Every test that does not already hold must fail for its expected reason. Record the failing output in this step's execution record. These are intended TDD red tests: do not mark them `test.fails`.

**Focused checks:** `npx vitest run src/game/simulation/crystal-worm-respawn.test.ts` fails with messages that name the old values; `npx tsc -b` passes.

**Acceptance:** every bullet is covered, and the recorded red run shows only the expected failures.

**Execution and verification (2026-12-04)**

Changed: created `app/src/game/simulation/crystal-worm-respawn.test.ts` with seven behaviour tests (health, arena, placement, respawn, shards survive, Queen unchanged, identity). Red run: six were seen failing before any data or code change, for the old values (no health on the worm, arena radius 8.645, the v1 rules slug); the Queen-clears test already held, as expected. The exact red-run output was not saved, so it is not recorded here. Checks now: the file passes and `npx tsc -b` passes.

Acceptance: every bullet is covered (met). "The recorded red run shows only the expected failures" is unmet: the failures were observed but their output was not recorded. The step stays pending; the gap cannot be repaired without reverting the data, which was not done.

### Step 116.2 - Add The Respawn Field And Rule

Status: complete. Dependencies: 116.1.

**Implementation prompt**

In `app/src/game/config/data.ts`, extend `validateHealth` and the `AuthoredHealth` type with an optional boolean `respawnOnDeath` (DC-V35-5), rejecting any non-boolean value with a path-bearing message, and carry it onto the loaded archetype. In `applyWeaponDamage` in `app/src/game/simulation/simulation.ts`, when the primary enemy reaches 0 HP and its archetype's `respawnOnDeath` is true, remove that enemy and call `spawnEnemy` on the same step instead of setting `cleared` (DC-V35-4); leave shards untouched (DC-V35-6). Minions keep today's behaviour. Make no data change in this step.

**Focused checks:** validator tests for true, false, absent and a non-boolean; a synthetic-fixture simulation test (not the shipped worm) that respawns on death and one that clears when the flag is absent.

**Acceptance:** the Queen's clear behaviour is unchanged; no gameplay data file changed; the synthetic-fixture tests pass.

**Execution and verification**

Changed: `respawnOnDeath` in `validateHealth` and the loaded archetype; the respawn rule in `applyWeaponDamage`; synthetic-fixture tests in `app/src/game/simulation/respawn-on-death.test.ts` and validator tests in `data.test.ts`. Checks: those files and `npx tsc -b` pass (2026-12-04). Acceptance: Queen clear behaviour unchanged (crystal-worm-respawn.test.ts Queen test passes); no data file changed in this step; synthetic tests pass.

Status: complete.

### Step 116.3 - Apply The Data And Update Dependent Tests

Status: pending (code, data, verify and e2e done; the mutation-diff and benchmark-gate checks were not run). Dependencies: 116.2.

**Implementation prompt**

Edit `crystal-worm-child-head.json`: add `health` with `maxHealthHp` 15000 and `respawnOnDeath` true, and set `spawnTiles` to (0, -3.241875 (amended by DC-V35-3 amendment: ringRadiusFraction 0.75)), rewriting its comment (DC-V35-1, DC-V35-3, DC-V35-5). Edit `arena.json`: `radiusTiles` 4.3225 with the comment updated to state DC-V34-1 and DC-V35-2. Edit `encounter.json`: `rulesVersion` `crystal-worm-child-solo-paladin-v2` and the spawn-comment values (DC-V35-9). Update `rules-fingerprint.json` in the same change (A12). Update `crystal-worm-solo.test.ts` and every other test that names 8.645, 7.29421875 or the v1 slug (`config.test.ts`, `simulation.test.ts`, `zoom.test.ts`), including the debug ring-radius clamp tests if they read the arena. Check that the single-phase worm's final-phase health-zero exit does not fire on respawn.

**Focused checks:** step 116.1's file passes; the fingerprint test passes; the debug ring slider still keeps the worm inside the 4.3225-tile arena.

**Acceptance:** `npm run verify` passes from `app/`; the benchmark gate and the mutation-diff gate pass; the non-soak browser suite passes before the pull request is pushed; only the files named in this plan changed.

**Execution and verification (updated 2026-12-04)**

Gates run: `npm run verify` (lint, typecheck, test, build) passed. `npm run bench` ran with exit 0; no benchmark gate or baseline comparison was run. The full non-soak e2e suite initially failed in 4 specs, which were fixed to the recorded behaviour (below). `test:mutation:diff` was not run. The independent `/code-review` was not run.

Decision taken (debug ring slider): `buildEncounterConfig` already clamps `ringRadiusTiles` to the arena radius minus the body's farthest vertex, so the "Spawn ring" slider (max 0.95) cannot push the worm out of the 4.3225-tile arena. No code change; `config.test.ts` gained a test asserting the body fits at the slider's maximum.

`app/tests/app.spec.ts` edits beyond the ring constant, each a spec update to recorded behaviour and none loosened: the health-bar expectation went from 0 to 240 because the worm now has a health bar; the player-pixel baseline is read at 0.2 s; the WASD speed measurement stops short of the wall; the reversal check moved to a new god-mode spec because the player dies at about 0.77 s in the smaller arena, before the 1.5 s reversal.

Acceptance is not fully evidenced: the mutation-diff gate and the benchmark gate comparison were not run (and the independent review required before merge has not happened). 116.3 and the phase stay pending and the file is not archived.

Deviation: owner decision 2026-12-04 (SAFE-41 comment "you can make the spawn ring smaller") recorded as the DC-V35-3 amendment in `docs/plan-v35.md`. The 0.84375 fraction was infeasible (the worm body crosses the 4.3225-tile wall), so the Crystal Worm's `ringRadiusFraction` is 0.75, the ring is 3.241875 tiles and `spawnTiles` is (0, -3.241875). The Queen keeps 0.84375.

Changed: `encounter.json` (rulesVersion v2, fraction 0.75, comment), `crystal-worm-child-head.json` (health 15000, respawnOnDeath, spawnTiles, comment), `arena.json` (radius 4.3225), `rules-fingerprint.json` (sha256 1dcc415c...700c, from the fingerprint test's printed entry), and the tests `config.test.ts`, `view.test.ts` (boss health fraction is now 1), `crystal-worm-solo.test.ts`, `crystal-worm-respawn.test.ts`, `simulation.test.ts`, `tests/app.spec.ts` (ring constant only, not run).

Checks run: rules-fingerprint, config, data, view, simulation, crystal-worm-solo, crystal-worm-respawn and respawn-on-death tests pass; `npx tsc -b` passes. Not run: `npm run verify`, benchmark gate, mutation-diff gate, non-soak browser suite. Acceptance is therefore not met, so 116.3 and the phase stay pending and the file is not archived.
