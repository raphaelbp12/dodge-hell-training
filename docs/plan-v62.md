# Plan V62: Exalted Sanctum Combat Data Archive

Phases 173-176. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

This plan creates a top-level, build-independent archive of normalized combat data from the Exalted Sanctum extract: `exalted-sanctum-data/`. It does not change `app/`, the runtime game, or any encounter. It cleans source prose into structured JSON and records truthful provenance and license notices.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- User `/brainstorm` answers, 2026-12-18: **1.a** truthful provenance with neutral player-facing copy; **2.b** combat-relevant encounters/enemies/projectiles/sprites first, leaving loot, dialogue, map generation, world flow and audio for later; **3.a** scripts define behaviour/timing, XML defines stats/projectiles/textures, conflicts recorded; **4.a** add generic primitives only where needed later and record every adaptation; **5.a** transcribe fight-relevant fixed boss rooms into our arena model, simplifying procedural layouts; **6.b** direct extracted PNG assets only later, after licensing review; **7.a** replace existing approximations and add new encounter ids when transposed into the app; **8.a** vertical fight slices with parallel read-only extraction/drafting agents; **9** no new tests for this archive.
- User follow-up answers: **1.a** place the archive in a top-level folder such as `exalted-sanctum-data/` with `LICENSE`, `NOTICE` and `PROVENANCE.md`, separate from the app build; **2.a** first import combat-relevant encounter/code data and normalized JSON only, with sprites/audio later.
- The owner reports a message from RotMG Discord Staff ("Hi, I think this is really cool") and a non-commercial fan-tool purpose. That message is not a license or legal waiver. Repository provenance and license notices remain truthful; no document claims the imported material or sprites were authored by this project, and no existing attribution/license notice is removed. Any explicit written permission must be added to the archive before it is cited.
- The existing extract snapshot is `C:\code\extracted-exalted-sanctum` (tarball sha256 `9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55`); its own README records the AGPL-3.0 and DECA terms. The archive records the snapshot identity without machine-specific absolute paths.
- [The deferred register](deferred-work.md): D81 (sprites/audio/non-combat content) and D82 (runtime transposition) record what this plan leaves out.

## Completed Baseline

The Nest's main fight has already been transposed by plan V61 into `app/src/game/data/enemies/killer-bee-queen.json`, its minions/projectiles and `docs/nest-exalted-sanctum-source.md`, with original sprite grids in `app/src/game/data/enemy-sprites.json` and `projectile-appearances.json`. That is runtime encounter data, not a general archive. The remaining 54 dungeon worlds and their combat source data are still only in the extract.

## Confirmed Design

Carried forward unchanged: pure frontend app, deterministic fixed-step simulation, data-driven encounter/archetype/projectile schema, and the repo's validation and provenance discipline. This plan is an **archive and normalization effort only**:

- It adds `exalted-sanctum-data/` at the repository root and does not edit files under `app/`.
- It normalizes all combat-relevant worlds, enemies, minions, projectiles, behaviours, encryptions/triggers needed to understand combat, and fixed boss-room geometry from the extract into deterministic JSON.
- It drops non-combat prose, dialogue, loot, shops, quests, account/network code, procedural map generators and all non-combat text from the normalized outputs. No raw copied source files are placed in the archive; if an unnormalizable behaviour exists, only its factual parameters and a source reference are recorded in `conflicts.json`/`unparsed.json`.
- It keeps truthful `PROVENANCE.md`, `LICENSE` and `NOTICE.txt` alongside normalized data. Player-facing copy (if this data is later wired into the app) stays neutral; the archive never claims self-authorship and never removes notices.
- It records every script-vs-XML conflict and every combat mechanic that needs a future generic engine primitive in dedicated JSON reports.
- It adds no tests; acceptance is deterministic normalization (`--check` plus byte-identical rebuild) and coverage/reference validation.
- Sprites, audio and full non-combat dungeon content are deferred (D81), and runtime integration/engine transposition is deferred (D82).

### Archive Layout

```text
exalted-sanctum-data/
  README.md                 neutral technical description and usage
  PROVENANCE.md             source snapshot hash, scope, file/rule references, permission notes
  LICENSE                   AGPL-3.0 text from the extract/repo requirements
  NOTICE.txt                required notice/credits retained verbatim
  source-manifest.json      snapshot identity and source-file hashes (no local absolute paths)
  inventory.json            every extract file classified with a reason
  conflicts.json            script vs XML / missing data / ambiguity records
  CONFLICTS.md              human-readable index of conflicts
  transposition-gaps.json   combat mechanics needing future generic engine primitives
  data/
    objects.json            combat object definitions and stats
    projectiles.json        projectile definitions and exact fields
    textures.json           texture sheet/cell references only (no images)
    archetypes.json         behavior registrations and normalized archetype metadata
    behaviors/<world>.json  normalized state/rhythm/attack/movement/spawn data
    encounters/<world>.json world combat encounters and fixed boss-room records
    coverage.json           per-world counts and completeness status
  scripts/
    normalize.py            deterministic normalizer/checker (Python 3 stdlib)
```

### Normalized Data Rules

- Every JSON file uses stable key ordering, two-space indentation, LF line endings and a trailing newline, so rebuilding from the same snapshot is byte-identical.
- Object and projectile stats come from the client/server XML (which are byte-identical in the extract); `Defense`, `Size`, conditions, speeds, lifetimes, multi-hit, armour-piercing and special motion tags are preserved as data. Missing fields stay explicitly omitted or `null`, never guessed.
- Behaviour behaviour/timing comes from `source-text` scripts; each normalized attack records its rhythm/period/offset, count/gap/centre formula, aim rule, projectile slot/object id, spawn/despawn/movement rule and source file + line reference.
- Conflict records have `kind`, `sourceA`, `sourceB`, `chosen`, and a factual `note`; no silent overrides.
- Fixed boss rooms become `encounters/<world>.json` records with shape, dimensions, hazards/ground regions, object placements and spawn/portal references in tiles and degrees. Procedural generators are recorded only as `{ "layoutKind": "procedural", "generator": "..." }`, not ported.
- No file contains author commentary, prose dialogue, external URLs beyond source/license references, machine-specific paths, or unsanitized extract instructions.

## Recorded User Decisions

- **DC-V62-1.** The archive lives at `exalted-sanctum-data/` and is independent of the app build; no runtime/app changes.
- **DC-V62-2.** Truthful repository provenance and license notices are preserved; no false authorship claims or notice removal. Player-facing copy remains neutral.
- **DC-V62-3.** First delivery is combat-relevant encounters, enemies, projectiles, behaviours and fixed boss-room records only; sprites/audio, loot, dialogue, map generators, world flow are deferred to D81.
- **DC-V62-4.** Script authority for mechanics/timing; XML authority for stats/projectiles/textures; disagreements recorded in `conflicts.json`/`CONFLICTS.md`.
- **DC-V62-5.** Unknown or unnormalizable mechanics are recorded in `transposition-gaps.json`/`unparsed.json` rather than guessed; no app engine edits in this plan.
- **DC-V62-6.** Fixed boss rooms are transcribed into our arena/placement model; procedural dungeon generators are not ported.
- **DC-V62-7.** Direct PNG/audio assets are not part of this archive delivery; any later import needs the explicit permission record and license review (D81).
- **DC-V62-8.** No new tests are written for the archive; each phase is accepted with deterministic script checks, JSON/reference validation and a clean rebuild hash comparison.
- **DC-V62-9.** Parallelisation uses vertical slices: shared schema/normalizer first, then disjoint world batches with one writer per file; no two agents edit a shared file at once.
- **DC-V62-10.** Runtime transposition of the archive into app encounters (and any new generic engine primitives) is a later plan (D82).

## Architecture

No `app/src` boundary changes. The archive is a top-level data/tooling folder:

| Path | Responsibility |
| --- | --- |
| `exalted-sanctum-data/data/*.json` | Normalized combat catalogues independent of runtime |
| `exalted-sanctum-data/data/behaviors/<world>.json` | Per-world normalized script behaviour records |
| `exalted-sanctum-data/data/encounters/<world>.json` | Per-world combat encounters and fixed boss-room geometry |
| `exalted-sanctum-data/scripts/normalize.py` | Deterministic extract -> archive converter and `--check` validator |
| `exalted-sanctum-data/{README,PROVENANCE,CONFLICTS}.md`, `LICENSE`, `NOTICE.txt` | Truthful technical/provenance documentation |

The app never imports or reads this folder. At most, a future plan may copy/transpose records into `app/src/game/data` and add engine primitives; that is D82.

## Target Data Shapes

```jsonc
// exalted-sanctum-data/data/objects.json
{
  "objects": {
    "EH King Bee": {
      "type": "0x1093",
      "class": "Character",
      "displayId": "Killer Bee Queen",
      "stats": { "maxHitPoints": 112500, "defense": 50, "size": 120 },
      "texture": { "file": "epicHiveChars16x16", "index": 0 },
      "labels": ["ENEMY", "BOSS"],
      "flags": ["Flying", "StasisImmune"],
      "source": "exalt_the_nest_objects.xml:487"
    }
  }
}

// exalted-sanctum-data/data/projectiles.json
{
  "projectiles": {
    "EH King Bee#0": {
      "objectId": "EH Queen Red Stinger Small",
      "damage": 100,
      "speed": 85,
      "lifetimeMs": 1118,
      "size": 120,
      "conditions": [],
      "armorPiercing": true,
      "multiHit": true,
      "source": "exalt_the_nest_objects.xml:513"
    }
  }
}

// exalted-sanctum-data/data/encounters/the-nest.json
{
  "world": "The Nest",
  "worldClass": "TheNest",
  "combatRelevant": true,
  "bosses": ["EH King Bee"],
  "fixedRooms": [
    { "kind": "boss", "objectPlacements": [], "arena": { "shape": "unknown-or-polygon", "tiles": [] } }
  ],
  "behaviorFile": "behaviors/the-nest.json",
  "sourceFiles": ["server/wServer/realm/worlds/TheNest.cs"]
}
```

Exact intermediate fields are settled by the phase prompts; no runtime schema in `app/src` is changed.

## Approved Scope And Review Gates

Scope is in: normalized combat data/code inventory for all worlds in the extract, fixed boss-room records, conflict/gap reports, deterministic normalizer, truthful provenance/license files.

Out of scope: app/runtime/UI/study changes, tests, sprites/audio binaries, loot/dialogue/quest/shop/account/network code, procedural map generators/world flow, new engine primitives, and removal of attribution/license notices.

Review gate: after each phase, `python scripts/normalize.py --check` passes from a clean run, generated JSON parses and all cross-references resolve, no `app/` files changed, no binary files added, and `git status` shows only the phase's declared archive/doc files. `npm run verify` is skipped per AGENTS because only non-app data/docs change; report that explicitly.

## Phase Index

| Phase | Title | Status | Dependencies | Outcome |
| --- | --- | --- | --- | --- |
| 173 | Archive Scaffold, Provenance And Deterministic Normalizer | complete | — | Added the archive scaffold, provenance and license files, complete inventory/manifest, and deterministic normalizer/checker. |
| 174 | Core Combat Catalogues | complete | 173 | Normalized combat objects, projectiles, texture references, archetypes and behavior registrations for all 55 extract worlds. |
| 175 | Behaviour, Encounter And Fixed-Room Transposition | complete | 174 | Normalized per-world encounters, fixed-room or procedural layouts, structured behaviors and conflict, gap and unparsed reports. |
| 176 | Coverage Audit, Conflict Reports And Deterministic Rebuild | complete | 175 | Completed the coverage and source audit, generated INDEX.md and HANDOFF.md, and verified byte-identical deterministic rebuilds. |

Phase prompts and execution records live in `docs/plan-archive/phase-173.md` through `docs/plan-archive/phase-176.md`.
