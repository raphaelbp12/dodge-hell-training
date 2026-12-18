# Phase 175: Behaviour, Encounter And Fixed-Room Transposition

> Part of [plan V62](../plan-v62.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V62 is the authority for what this phase builds. Decisions cited as `DC-V62-n` are in that file.

### Step 175.1 - Fixed Boss Rooms And Encounter Records

Status: pending. Dependencies: 174.2.

**Implementation prompt**

Normalize every combat-relevant world into `exalted-sanctum-data/data/encounters/<world>.json` and `data/behaviors/<world>.json` per DC-V62-3/6. Work in parallel batches (DC-V62-9): share one schema first, then assign disjoint world files to agents; no two writers touch the same file.

For each world record:

- identify boss/primary enemies, minions, projectiles and fixed room pieces from the XML/map/prefab/source data;
- record fixed boss-room geometry, hazards/ground regions, object placements and spawn/portal points in tiles/degrees where static data gives them;
- mark procedural or unknown layouts with `layoutKind: "procedural"` or `"unknown"` and generator references only, without porting generators/world flow;
- normalize each combat behavior into structured phases/rhythms/attacks/movements/spawns/heals/transitions, with source file:line references and conflict entries where script/XML differ;
- strip all non-combat prose, dialogue, loot tables, shop/quest/account/network code, URLs and presentation-only fields.

Do not edit `app/`; do not add tests (DC-V62-8).

**Focused checks:** all combat-relevant worlds from `inventory.json` have encounter + behavior files; every referenced enemy/projectile/object id resolves or has a conflict; fixed-room coordinates are in the stated units; no raw prose/dialogue/URLs; two-run determinism; `--check` passes.

**Acceptance:** every combat-relevant world has deterministic normalized encounter/behavior data and fixed-room records, with no app changes or binary assets.

### Step 175.2 - Conflict, Gap And Unparsed Reporting

Status: pending. Dependencies: 175.1.

**Implementation prompt**

Finish `conflicts.json`, `CONFLICTS.md`, `transposition-gaps.json` and `unparsed.json` across all worlds. `conflicts.json` entries must state `world`, `objectId`, `kind`, `sourceA`, `sourceB`, `chosen`, and factual `note`. `transposition-gaps.json` lists each mechanic that would need a future generic app primitive (with source reference and why), per DC-V62-5; do not implement primitives. `unparsed.json` lists any behavior not fully structured, with exact source path/line and minimal factual parameter summary.

Update `COVERAGE.md`/README if needed with counts by world and category.

**Focused checks:** `--check` verifies conflict/gap references point to existing worlds/objects and every excluded/unparsed item has a reason; no guessed numeric values; no app changes; deterministic rebuild matches committed files.

**Acceptance:** all conflicts, gaps and unparsed behaviors are accounted for in deterministic reports with truthful source references.
