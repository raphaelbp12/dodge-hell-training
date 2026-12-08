# Phase 122: Square Arena And Exact Spawns

> Step prompts for phase 122 of [plan v40](../plan-v40.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 122.` for it.

Every step in this phase adds a mechanic no existing encounter uses. The Killer Bee Queen and Crystal Worm data, behaviour, `rulesVersion` values and fingerprints must not change; a step that cannot keep them stops and reports.

### Step 122.1 - A Square Arena Kind

Status: pending. Dependencies: none.

**Implementation prompt**

Add the arena kind `square` (DC-V40-6): `{ "kind": "square", "centerTiles", "halfWidthTiles", "hazards" }`, as shown in plan V40's Target Data Shapes. Query the graphify graph for `validateArenaMap`, `constrainBodyToArena`, `arenaInradiusTiles`, `ArenaRenderer` and `ArenaPlate`, and extend each place that already switches on the arena kind: the authored shape and its validator in `config/data.ts` (`halfWidthTiles` positive and finite), the runtime shape in `config/encounter.ts`, the body constraint and inradius in `simulation/geometry.ts`, the Phaser arena drawing and the arena plate in the interface. A square is the octagon's limit with no cut corners, so reuse the octagon's code path wherever a shared helper can serve both; do not write a second constraint routine if one can be parameterised. Add no arena to `arena.json` in this step; Loom's arena arrives in step 124.2.

**Focused checks:** a failing-first test that a body pushed past a wall of a square arena is held with its outline inside, on each of the four walls and in a corner; the inradius of a square is its half-width; the validator rejects a zero, negative or non-finite half-width; an exhaustive-switch compile error appears nowhere.

**Acceptance:** focused tests and `npx tsc -b` pass; circle and octagon arena tests pass unchanged; the square draws in the game and on the arena plate.

### Step 122.2 - Spawns At Exact Offsets With A Facing

Status: pending. Dependencies: none.

**Implementation prompt**

Add the spawn placement `offsets-from-owner` (DC-V40-7, DC-V40-8): a list of instances, each an offset in tiles from the owner's position and an optional `headingDegrees`. Extend `AuthoredSpawnPlacement` and its validator in `config/data.ts`, the runtime spawn spec in `config/encounter.ts`, and `resolveSpawn` in `simulation/phases.ts`. The validator rejects an empty list, a non-finite offset or heading, and a spawn entry whose `count` differs from the number of instances. `resolveSpawn` places instance *i* at the owner's position plus its offset, with no golden-angle rotation, and sets the new enemy's `headingRadians` from `headingDegrees` when present; without it the archetype's `initialHeadingDegrees` applies as today. The cap behaviour is unchanged: when fewer instances fit under the cap, the first ones in list order spawn. Add no start delay per instance.

**Focused checks:** a failing-first test that three instances spawn at exactly the owner's position plus their offsets, in list order; an instance with `headingDegrees` starts with that heading and one without keeps the archetype's; a stationary enemy with a set heading fires an `aim: "front"` attack along it; the validator rejects each invalid case above; existing ring placements resolve to the same positions as before.

**Acceptance:** focused tests and `npx tsc -b` pass; the existing spawn tests in `phases.test.ts` pass unchanged.

### Step 122.3 - A Minion Cap Per Encounter

Status: pending. Dependencies: none.

**Implementation prompt**

Let one encounter set its own minion cap (DC-V40-9). An encounter entry in `encounter.json` may carry an optional `maxConcurrentMinions`; `encounterConfigOf` uses it when present and the shared top-level value otherwise. Validate it the same way as the shared value, and keep the load-time rejection of a spawn `count` above the cap that applies to that encounter. Do not remove or change the shared value, and add the field to no existing encounter.

**Focused checks:** a failing-first test that an encounter with its own cap spawns up to that cap while another encounter still stops at the shared one; a spawn `count` above the encounter's own cap is rejected at load; the validator rejects a zero, negative or non-integer override.

**Acceptance:** focused tests and `npx tsc -b` pass; the Killer Bee Queen and Crystal Worm fingerprints and `rulesVersion` values are unchanged; `npm run verify` from `app/` passes and is recorded here, with the mutation diff for the changed mutated modules delegated to the `verifier`.

## Execution record (steps 122.1 to 122.3, status unchanged)

- 122.1: `square` arena kind in `models.ts`, `config/data.ts`, `geometry.ts`, `arena-plate.ts`, `arena-renderer.ts`, `ArenaPlate.tsx`, the tagger preview. A square reuses the octagon routines through `squareAsOctagon` (corner sum 8 epsilon under the exclusive limit; `shortcut` comment in `models.ts`). Tests: `simulation/square-arena.test.ts`. The unknown-arena-kind case in `data.test.ts` used "square" and now uses "hexagon".
- 122.2: `offsets-from-owner` placement in `data.ts`, `encounter.ts`, `phases.ts`; tests in `phases.test.ts` and `data.test.ts`. Also tested (critic fix): a stationary spawned enemy with `headingDegrees` fires an `aim: "front"` attack along it (`phases.test.ts`).
- 122.3: optional `maxConcurrentMinions` per encounter entry; `validateArchetypes` gets the largest cap, the per-encounter count check stays in `validateSpawnSpec`. Tests: `config/encounter-cap.test.ts` (validator, plus a mocked-data test that an encounter with its own cap gets it in its runtime config while another keeps the shared cap).
- Checks run: focused vitest files and `npx tsc -b` (only the missing `fast-check` errors, present before this change). Known failure before and after: `data.test.ts` canonical-text test (CRLF). `npm run verify`, mutation diff and bench not run.
