# Plan V35: A Respawning Crystal Worm With Health In A Smaller Arena

Phase 116. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work; this file is the authority for what phase 116 builds and why. It is not authorization to implement any phase by itself.

Multica issue SAFE-40. The Crystal Worm has no health today, so the player's weapon (plan V31) cannot hurt it. This plan gives it 15,000 HP, makes it respawn at full HP the moment it dies, and halves the radius of its arena. Development starts with failing behaviour tests (TDD).

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- This file: the decisions and approved approach for phase 116. Later explicit user decisions override older statements; record changes here.
- The user's request on 2026-12-04 via `/brainstorm` (SAFE-40): "make the arena even smaller, maybe half of the size", "add some life to the worm", "if it dies, it should respawn", "HP: 15,000". The user answered questions 1-9 over three batches; DC-V35-1 to DC-V35-9 record those answers.
- A code audit on 2026-12-04 of `origin/main`. Its findings:
  - `app/src/game/data/enemies/crystal-worm-child-head.json` has no `health` block, so `healthHp` is `null` (`simulation.ts:200`) and `applyWeaponDamage` skips it.
  - `applyWeaponDamage` (`simulation.ts`, around line 833) sets `state.phase = "cleared"` when the primary archetype reaches 0 HP. The Queen relies on that.
  - `updateSpawns` returns at once when `everySeconds` is `null`, and `spawnEnemy` places a worm by the encounter's placement rule.
  - `arena.json`, `crystal-worm-circle`: `radiusTiles` 8.645, authored as 0.7 x the shard's 12.35-tile reach (DC-V34-1, DC-V34-2, DC-V34-4). The worm's `spawnTiles` is (0, -7.29421875), the ring point at 0.84375 of that radius.
  - The weapon deals 375 HP/s (placeholder, V31 D-31-10), so 15,000 HP is 40 seconds of continuous contact.
  - The V31 weapon hit zone and the enemy health bar (`enemyHealthBarLayout`) are merged in code. The V31 row in `implementation-plan.md` still reads `drafted`; this plan does not change it.
- [The project instructions](../AGENTS.md): ownership, scope, TDD and verification.
- [The deferred register](deferred-work.md): nothing is promoted or added. D04 stays narrowly promoted to the weapon zone and D14 stays deferred.

No value in this plan is a ROTMG fidelity claim. The 15,000 HP and the arena radius are user-approved trainer tuning.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V31](plan-v31.md) | 110-112 | The weapon hit zone and enemy health bars |
| [V34](plan-v34.md) | 115 | The solo Crystal Worm in an 8.645-tile arena |

## Confirmed Design

Carried forward unchanged: the Killer Bee Queen in every respect, including that her death ends the run as `cleared`; the Crystal Worm's body, chase speed, `spiral-shards` attack, cadence and shard projectile (P11, D14); the single opening spawn with `everySeconds: null` (DC-V34-5); the weapon, its damage rate and the enemy health bar; the encounter id `crystal-worm` and arena id `crystal-worm-circle`; the player spawn at (0, 0); every quality gate from V22.

This plan adds, as a delta:

- **The worm has health (DC-V35-1).** 15,000 HP, drained by the existing weapon.
- **The worm respawns mid-run (DC-V35-4 to DC-V35-7).** At 0 HP it is removed and a new worm spawns on the same step at full HP. The run never ends as `cleared`.
- **The arena radius halves (DC-V35-2, DC-V35-3).** 4.3225 tiles, with the spawn ring and `spawnTiles` rescaled.
- **The encounter is re-versioned (DC-V35-9).**

## Recorded User Decisions - 2026-12-04

- **DC-V35-1 - The worm has 15,000 HP, drained by the existing weapon.** `crystal-worm-child-head.json` gains `health.maxHealthHp: 15000`. No simulated-DPS rule and no new damage code. The existing enemy health bar shows it. (Questions 1a, 6a.)
- **DC-V35-2 - The arena radius is halved.** `radiusTiles` becomes 8.645 / 2 = **4.3225 tiles**, which is 0.35 x the shard's 12.35-tile reach. The area drops to a quarter. The arena stays fixed during play. (Question 5a.)
- **DC-V35-3 - The spawn ring scales with the arena.** `ringRadiusFraction` stays 0.84375, which now resolves to 0.84375 x 4.3225 = **3.647109375 tiles**. The archetype's `spawnTiles` becomes (0, -3.647109375). Placement stays `farthest-from-player`. (Question 4a.)
- **DC-V35-3 amendment (owner decision 2026-12-04, SAFE-41 comment "you can make the spawn ring smaller").** 0.84375 is infeasible: the worm body would cross the 4.3225-tile wall. `ringRadiusFraction` becomes **0.75** for the Crystal Worm only, so the ring is 0.75 x 4.3225 = **3.241875 tiles** and `spawnTiles` is (0, -3.241875). The arena radius, worm body and fit rule are unchanged. The Queen keeps 0.84375. Every earlier mention of 3.647109375 in this plan and in phase 116 is superseded.
- **DC-V35-4 - Death respawns the worm in the same run.** When the worm's HP reaches 0 it is removed and a new worm spawns on that step, at full 15,000 HP, using the same placement rule as the opening spawn. The run does not become `cleared`; only the player's death ends it. (Questions 2, 3a, 4a, 7b.)
- **DC-V35-5 - Respawn is an authored flag, and the Queen is unaffected.** `health` gains an optional `respawnOnDeath` boolean, `true` only for the worm. Without it the primary enemy at 0 HP still sets `cleared`. The validator rejects a non-boolean value.
- **DC-V35-6 - The dead worm's shards keep flying.** They expire by their own lifetime and per-shard rules; nothing despawns on death. (Question 8a.)
- **DC-V35-7 - The new worm has no protected start.** It uses its normal initial attack delay of 2 seconds and no invulnerability. (Question 9a.)
- **DC-V35-8 - No new counters or UI.** No kill count, no result field, no new bar and no debug slider for the HP or the respawn. The simulation does not record respawns.
- **DC-V35-9 - New `rulesVersion`.** `crystal-worm-child-solo-paladin-v1` becomes `crystal-worm-child-solo-paladin-v2`, and `rules-fingerprint.json` is updated in the same change (A12). Attempts recorded under v1 stay in history and are not comparable.
- **DC-V35-10 - Tests first.** The new rules are first expressed as failing Vitest tests. No new Playwright test; existing ones change only where they name the old arena values.

## Architecture

No new module. The respawn rule lives in `applyWeaponDamage` in `simulation.ts`: at 0 HP, if the archetype's `health.respawnOnDeath` is true, it removes the enemy and calls `spawnEnemy`; otherwise it sets `cleared` as before. The loader and validator in `config/data.ts` accept the new optional field. `simulation.ts` is a hot-path module, so the plan runs the benchmark gate.

## Target Data Shapes

```ts
interface AuthoredHealth {
  maxHealthHp: number;
  progression?: ...;       // unchanged
  respawnOnDeath?: boolean; // new; default false
}
```

## Approved Scope And Review Gates

In scope: DC-V35-1 to DC-V35-10.

Out of scope: any Queen change; any other Crystal Worm value (D14); a respawn delay, invulnerability, kill counter, result field or new bar; despawning shards on death; an arena that shrinks during play; a debug control for the HP or respawn; the V31 row status in `implementation-plan.md`.

Review gates:

- Step 116.1's new test file run alone with `npx vitest run <path>`, with its failures recorded before any change;
- `npx tsc -b` before reporting any test change;
- `npm run verify` from `app/`, run once at the end by the `verifier` subagent;
- `npm run test:mutation:diff` by the `verifier` subagent for the changed mutated modules, with no edits under `app/` while it runs;
- `npm run bench` against `main` and the benchmark gate, because `simulation.ts` changes;
- `CI=true npm run test:e2e -- --grep-invert @soak` by the `verifier` before the pull request is pushed;
- an independent `/code-review high <number> --comment` before merge, because the change touches `app/`.

## Phase Index

- [Phase 116 - A Respawning Crystal Worm With Health In A Smaller Arena](plan/phase-116.md). Status: pending. Dependencies: none.

## Phase 116 - A Respawning Crystal Worm With Health In A Smaller Arena

- Step 116.1 - pending (red-run output not saved): failing behaviour tests define the new worm. Dependencies: none.
- Step 116.2 - complete: the `respawnOnDeath` field and the respawn rule. Dependencies: 116.1.
- Step 116.3 - pending: data, fingerprint and the tests that name the old values. Dependencies: 116.2.
