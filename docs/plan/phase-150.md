# Phase 150: Celestial Encounter Data

> Step prompts and execution records for phase 150 of [plan V51](../plan-v51.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 150.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-150.md` and replace the plan's step lines with one-sentence outcomes.

Every value comes from [the owned Celestial value sheet](../celestial-encounter.md). Do not consult another source or add encounter-external behaviour.

### Step 150.1 - Author The Complete Celestial Encounter

Status: pending. Dependencies: 149.2.

**Implementation prompt**

Add the whole encounter in one change, because the configuration loader rejects an encounter whose primary archetype does not exist and the fingerprint gate requires an entry for every encounter. A split would leave the config suite red between steps.

Arena and catalogue:

- Arena `celestial-octagon`: `octagon`, `flatHalfWidthTiles: 18.5`, `cornerSumTiles: 25`, `centerTiles: { x: 0, y: 0 }`, no hazards.
- Projectiles `celestial-prism-large`, `celestial-prism-medium`, `celestial-prism-small`, `celestial-gunner` with the tabled speeds, 5-second ranges, normalized `damageHp` 232.5/155/77.5/77.5, `expiration: "lifetime-only"` and `hitPolicy: "once-per-shard"`.
- Simple project-owned appearances and the authored body placeholders from the sheet.

Archetypes and behaviour:

- `celestial-prism`: unkillable primary; orbit radius 6.5625, 81.8182 deg/s `ccw`, initial phase 270 degrees, start delay 91/60, approach speed 3; three eight-arm rings (large, medium, small) with initial phase 337.5 degrees, per-burst advance -130.909088, `shotsPerBurst: 1`, `shotIntervalSeconds: 0.1`, first volley 193/60 and cooldown 0.4; each ring authors the 11-entry origin list with jitter ±0.25 tiles in 0.0625 steps. Its single phase carries the opening spawns.
- `celestial-gunner`: four instances placed by one `offsets-from-owner` entry at the tabled on-ring offsets with `orbitPhaseDegrees` 89.4231/179.4231/269.4231/359.4231; orbit radius 16, 34.6154 deg/s `ccw`, approach speed 3; two front spreads (four shots, 48-degree arc, -90 offset; one shot, +90 offset) on one cadence of 23/60 first delay, 13 shots at 0.2 s, then 37/60.
- `celestial-spawner`: one instance at `(0,0)`, stationary and harmless; `spawnWaves` with the four tabled `patterns`, `firstSpawnSeconds: 26/60`, `everySeconds: 3.2`, `maxConcurrent: 31`.
- `celestial-portal`: phases `idle` 1 s / `damaging` 10/60 with contact 155 HP / `fading` 37/60, contact cooldown 0.25, `despawnAfterSeconds: 107/60`.
- Opening spawns: the prism's phase spawns the gunner offsets entry and the spawner, following the existing primary-owns-its-minions pattern.

Encounter entry:

- Id `celestial`, display name `O3: Celestial`, rules version `celestial-paladin-v1`, `arenaId: celestial-octagon`, `playerSpawnTiles: { x: 0, y: 11.3125 }`, `maxConcurrentMinions: 36`, standard session values.
- `tuningSource: "encounter-sheet"` and projectile source `docs/celestial-encounter.md v1`; add the `celestial` fingerprint entry in the same edit.

Do not add health, contact damage or blocking to the prism, gunners or spawner; do not change any existing arena, projectile, appearance, encounter entry or fingerprint.

**Focused checks:** failing-first data/config tests for the arena shape and centre, spawn point, every projectile value, all four archetypes' fields, exact gunner offsets and phases, the prism origin list and jitter, the 13-shot burst, all four portal patterns and counts, the portal phases and contact override, `despawnAfterSeconds`, capacity 36, the spawn list, and the encounter entry. Existing encounter data and fingerprints must be unchanged.

**Acceptance:** the encounter is fully authored in data on the generic mechanics; every value matches the sheet; loaded configuration builds; existing encounter identities are unchanged; focused tests and `npx tsc -b` pass. Phase-level `npm run verify`, benchmark and delegated mutation checks are required before completion.

**Execution and verification**

Authored the whole encounter as data: arena `celestial-octagon`, four projectiles with four placeholder appearances (the appearance count guard moves from 31 to 35), four archetype files (`celestial-prism`, `-gunner`, `-spawner`, `-portal`), the `celestial` entry and its fingerprint. The entry places the prism with `arena-offset` `(0, -6.5625)`, so it starts on its ring. Gunner and spawner offsets are relative to the prism (the owner), so each is the sheet's absolute position minus `(0, -6.5625)`; the sheet coordinates are kept to their five decimals. The portal's per-phase 155 HP override sits on `damaging` only; the archetype keeps 0 damage and the 0.25 s cooldown. New `config/celestial-data.test.ts` was seen failing first (eight of eight) and now passes. Existing tests updated for additions only: the data-contract cap grouping, the appearance, projectile and encounter-list counts, and the recorded derived shard bounds, which sum the shared catalog and so rose for every encounter (the same cause as the Phase 144 note); no existing data or fingerprint entry changed. Checks: `npx vitest run src/game/config` (955 passed), the simulation spawn-wave, timed-hazard and orbit-start suites, `lint/test-presence.test.ts`, the rules-fingerprint test, `npx tsc -b` and `npx oxlint --deny-warnings` pass. Left `pending`: `npm run verify`, the benchmark and delegated mutation checks were not run.

Finding for phase 151: the sheet's gunner spawns sit 9.6e-7 tiles off the 16-tile ring (rounded to five decimals), beyond the orbit's 1e-9 ring tolerance, so each gunner spends its first step on the approach branch, orbits one step late and resets its phase to the spawn bearing (89.42313 instead of 89.4231 degrees). Resolved in the phase 151 repair by authoring exact on-ring offsets (`16 * (cos, sin)` of the sheet phase, less the prism origin) instead of the sheet's five-decimal digits: a recorded deviation of under 1e-5 tiles per coordinate from the sheet, chosen over widening the engine's ring tolerance. The sentence earlier in this record that keeps the sheet coordinates to five decimals no longer holds for the four gunner offsets.

Decision taken (orchestrated run): the tagger's study export (`app/src/research/studyExport.ts`) followed only phase `spawns` when finding a monster's minion cap and spawn closure, so the new `spawnWaves` spawner was checked against the wrong cap and the export contract tests failed. It now also follows `spawnWaves`. This is the "mechanical type compatibility" that DC-V51-9 allows; no tagger control was added. The critic flagged it as outside a data-only phase; it is kept because the alternative is a red export-contract suite.
