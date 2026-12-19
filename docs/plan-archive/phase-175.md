# Phase 175: Behaviour, Encounter And Fixed-Room Transposition

> Part of [plan V62](../plan-v62.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V62 is the authority for what this phase builds. Decisions cited as `DC-V62-n` are in that file.

Outcome: normalized per-world encounters, fixed-room or procedural layout records, structured behaviors and conflict, transposition-gap and unparsed reports for all combat-relevant worlds.

### Step 175.1 - Fixed Boss Rooms And Encounter Records

Status: complete. Dependencies: 174.2.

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

Status: complete. Dependencies: 175.1.

**Implementation prompt**

Finish `conflicts.json`, `CONFLICTS.md`, `transposition-gaps.json` and `unparsed.json` across all worlds. `conflicts.json` entries must state `world`, `objectId`, `kind`, `sourceA`, `sourceB`, `chosen`, and factual `note`. `transposition-gaps.json` lists each mechanic that would need a future generic app primitive (with source reference and why), per DC-V62-5; do not implement primitives. `unparsed.json` lists any behavior not fully structured, with exact source path/line and minimal factual parameter summary.

Update `COVERAGE.md`/README if needed with counts by world and category.

**Focused checks:** `--check` verifies conflict/gap references point to existing worlds/objects and every excluded/unparsed item has a reason; no guessed numeric values; no app changes; deterministic rebuild matches committed files.

**Acceptance:** all conflicts, gaps and unparsed behaviors are accounted for in deterministic reports with truthful source references.

## Execution Record

Date: 2026-12-19. Implemented steps 175.1 and 175.2 only; statuses left pending.

### Changed files

- Extended `exalted-sanctum-data/scripts/normalize.py` with deterministic world normalization: source-table token resolution with path disambiguation, world object/behavior selection, recursive behaviour flattening into `phases`, `rhythms`, `attacks`, `movements`, `spawns`, `heals`, `transitions`, `customBehaviors` and `unparsed`, fallback extraction from unparsed fragments, fixed map summarization (dimensions, arena, ground regions, hazards, regions, spawn tiles, object and portal placements), scripted placement extraction (spawn tables, tuples, `Add`, `Resolve`/`Move`, position dictionaries, coordinate arrays), embedded ASCII grid parsing (`MarbleColossusRoom`), procedural generator and unused-map records, boss/combatant classification, world-scoped conflicts/gaps, enriched conflict `world`/`objectId`, gap `why`/`source`/`sources`, and `unparsed.json` minimal parameter summaries; expanded `--check` validation for all new encounter, behavior, fixed-room, conflict, gap and unparsed fields.
- Regenerated with the script: all 55 `data/encounters/<world>.json`, all 55 `data/behaviors/<world>.json`, `conflicts.json`, `CONFLICTS.md`, `transposition-gaps.json`, `unparsed.json`, `data/coverage.json`; updated `exalted-sanctum-data/README.md` schema contract. No generated JSON/Markdown was hand-edited.
- Added this execution record only; no file under `app/` changed and no test files or binary assets were added.

### Checks run

- Fresh `--extract` rebuilds in two independent temp directories produced 121 byte-identical generated files (0 CRLF files); a fresh rebuild matched the committed archive files byte for byte (121/121).
- `python exalted-sanctum-data/scripts/normalize.py --check` passed on both the temp rebuild and the committed archive.
- All 55 inventory worlds have encounter and behavior files; all 54 combat-relevant worlds have non-empty behavior records and fixed-room/procedural records; `beachzone` is recorded as non-combat dummy-only; coverage counts match array lengths and totals; no world is `scaffold`.
- Fixed-room checks verified map/embedded dimensions, tile bounds, region/placement tile pairs, plan units (`tiles`, `degrees`, `milliseconds`), placement counts, extract-relative source paths, and object/projectile references resolving through the catalogues or recorded conflicts/unparsed entries.
- Audits found no binary files, no URLs/absolute machine paths in generated JSON, no dialogue/prose strings in world behavior/encounter data (only legitimate state names such as `Support Exist?`), and `git diff -- app/` was empty.
- `npm run verify`, Playwright and mutation commands were not run because only non-app archive/docs files changed.

### Choices made

- Source-document source tables are used to map world classes, generators/prefabs, behavior DB files and helper files; path-folder disambiguation prevents same-basename world/helper files from being conflated.
- Behavior timing/mechanics are script-authoritative; XML remains authoritative for stats/textures; custom helper classes are kept as `customBehaviors` with source references plus `custom-behavior-class` gaps, and unparsed root/fragment bodies are mined for factual state/transition/behavior parameters rather than dropped.
- Fixed maps are transcribed with full smart tile/object placements; scripted code placements use `world-units` with source line references and explicit offset metadata where world code adds a constant centre; coordinate arrays such as Cnidarian Reef vents are extracted from source.
- Procedural and unknown layouts contain only `layoutKind` and a generator path; shared infested/normal Oryx map branches, decoded `.jm` vs missing `.wmap` (`tutorial-and-kitchen`), and unused legacy maps (`pirate-cave`) are recorded as conflicts instead of silently choosing or porting generators.
- `conflicts.json` always carries `world` and `objectId` keys; they are `null` only for global/non-object-specific records (for example overworld/event DB conflicts outside the 55 archive worlds and map-branch ambiguity records). `transposition-gaps.json` carries `why`, `source` and sorted `sources`; `unparsed.json` replaces raw snippets with minimal `parameters` summaries (constructors, named scalars, called methods, loop/conditional flags).
- Coverage completeness stays `partial` in phase 175; the final audit and human-readable index/handoff remain for phase 176.

### Findings

- 55 encounter files and 55 behavior files now contain deterministic data; totals in `data/coverage.json`: 1,629 archetypes/behaviors, 1,838 objects, 1,598 projectiles, 202 textures, 78 fixed-room/procedural records (all fixed rooms have tile geometry; procedural entries have generator references).
- `conflicts.json` contains 5,612 records including 1,551 world-object unresolved map/script references and new world map-branch/decoded-map/unused-map conflicts; `transposition-gaps.json` includes custom-behavior, unparsed-fragment, procedural-generator and runtime-layout-mutation entries; `unparsed.json` contains 578 parameter-summarized records with exact source path/line.
- Some dungeon-specific helper worlds (Shaitan, Marble Colossus, Moonlight Village, etc.) register only imperative custom behavior classes; their phase/attack internals remain recorded as custom-behavior gaps with source references rather than guessed, per DC-V62-5.
- No blockers. `npm run verify` and mutation gates were intentionally skipped per plan V62 review gate.
