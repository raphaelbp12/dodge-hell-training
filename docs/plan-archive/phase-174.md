# Phase 174: Core Combat Catalogues

> Part of [plan V62](../plan-v62.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V62 is the authority for what this phase builds. Decisions cited as `DC-V62-n` are in that file.

Outcome: normalized the combat object, projectile and texture catalogues plus behavior registrations and archetypes for all 55 extract worlds, with conflicts and unparsed records.

### Step 174.1 - Objects, Projectiles And Texture References

Status: complete. Dependencies: 173.2.

**Implementation prompt**

Implement normalization of the shared combat catalogues into `exalted-sanctum-data/data/`:

- `objects.json`: every combat-relevant object from the extract XML (enemies, bosses, minions, hives/corpses, fixed boss-room objects and projectiles needed by them): `type`, `class`, `displayId`, exact `stats` (`MaxHitPoints`, `Defense`, `Size`, `ShadowSize`, `Exp`, `BXP`, etc. only when present), `texture {file,index}` or `null`, `labels`, immunities/flags, `customHitbox`, and a snapshot-relative source file/line reference.
- `projectiles.json`: every projectile object entry for combat entities with exact `damage`, `speed`, `lifetimeMs`, `size` (or explicit `null` when omitted), `conditions` (effect, duration seconds, target pet/player), `armorPiercing`, `multiHit`, `faceDir`, `turnRate`, `amplitude`, `frequency`, `angleCorrection`, `rotation`, texture reference and source path/line. Preserve the XML distinction between omitted fields and zero.
- `textures.json`: sheet name -> `{file, index}` references only; never copy PNGs/audio. Sheet dimensions/hashes from the snapshot manifest are allowed as metadata.
- Keep stats from XML only per DC-V62-4; any script/XML disagreement belongs in `conflicts.json` with `kind`, both values, chosen authority and note.

Implement the parsing in `scripts/normalize.py`; no hand-edited generated JSON. No app changes and no test files (DC-V62-8).

**Focused checks:** `normalize.py --extract` writes the three catalogues; `--check` resolves every object texture and every referenced projectile object id; counts match `inventory.json` source counts; omitted vs zero fields match XML; two runs byte-identical; no absolute paths/binary files; `git diff -- app/` empty.

**Acceptance:** all combat objects, projectiles and texture references are normalized deterministically with exact values and source references; conflicts are recorded, not silently resolved.

### Step 174.2 - Behavior Registrations And Normalized Archetypes

Status: complete. Dependencies: 174.1.

**Implementation prompt**

Normalize behavior registrations (`BehaviorDb.*` plus shared behavior helpers) into `data/archetypes.json` and the per-world behavior skeleton:

- `archetypes.json`: object id -> behavior registration stanza(s) (phases/states, transitions, shoot/rhythm entries, movement, spawn/despawn, heal/threshold, boss metadata), preserving ids, slots, counts, angles, periods, offsets, conditions and raw numeric units with explicit field naming and snapshot-relative source path/line. Keep unparseable fragments as structured `unparsed` records with the exact source snippet in `unparsed.json`, not silently dropped.
- Establish the per-world behavior file path (`data/behaviors/<world>.json`) and schema; populate at least the shared behavior vocabulary (Nest/King helpers and other shared helpers) plus the registration index for all worlds.
- Script timing/mechanics outrank XML per DC-V62-4; missing stats/projectiles or ambiguous formulas go into `conflicts.json`/`transposition-gaps.json`.

No app changes; no test files (DC-V62-8).

**Focused checks:** all 55 extract worlds appear in the behavior index; every registration's object/projectile/behavior id resolves or has a conflict/unparsed record; `--check` passes; deterministic two-run hash comparison; no prose/dialogue/URLs/binary files.

**Acceptance:** behavior registrations and shared behavior schema are normalized across all worlds with explicit gaps/conflicts and deterministic output.

## Execution Record

Date: 2026-12-18. Implemented steps 174.1 and 174.2 only; statuses left pending.

### Changed files

- Extended `exalted-sanctum-data/scripts/normalize.py`: XML catalogue normalization (`--extract` writes `data/objects.json`, `data/projectiles.json`, `data/textures.json`, `conflicts.json`, `CONFLICTS.md`), C# behavior registration parser/normalizer (`data/archetypes.json`, `unparsed.json`, `transposition-gaps.json`), shared helper vocabulary, 55-world index and per-world `data/behaviors/<world>.json` schema; expanded `--check` validation to the new schemas, references and unresolved-conflict records.
- Regenerated archive data with the script: `data/objects.json`, `data/projectiles.json`, `data/textures.json`, `data/archetypes.json`, all 55 `data/behaviors/<world>.json`, `conflicts.json`, `CONFLICTS.md`, `transposition-gaps.json`, and new `unparsed.json`; no hand edits to generated JSON.
- Updated only this execution record; no file under `app/` changed and no test files were added.

### Checks run

- `python exalted-sanctum-data/scripts/normalize.py --extract <snapshot>` (fresh temp output) and `--check` passed; two fresh runs produced 121 byte-identical generated files each, matching the committed generated files.
- `python exalted-sanctum-data/scripts/normalize.py --check` passed on the committed archive.
- All generated JSON parses canonically; all 118 texture sheets and object texture indices resolve; 0 unreported projectile ObjectId references; 1,244 unparsed references resolve; all 55 worlds appear in `worldIndex`, inventory, coverage and behavior files.
- Source counts verified: 979 inventory files / category sum 979 / 55 worlds; 1,157 XML projectile slots normalized; 1,381 inline XML objects scanned (1,334 combat-class objects retained, non-combat Player/Container/merchant/item classes excluded, plus external/behavior stubs).
- Audits found no binary files, no absolute paths/URLs in generated data, no dialogue/prose strings in behavior arguments or unparsed snippets, and `git diff -- app/` was empty.
- `npm run verify` and mutation commands were not run because only non-app archive files and this execution record changed.

### Choices made

- XML objects use snapshot-relative JSON path + `#<id>` anchors (the sanitized XML JSON has no line metadata); script references use `extract/source-text/...:line`.
- XML `Object` classes are filtered to combat classes; external marker stubs retain `type`/marker metadata and leave stats/texture `null`, with conflicts. Projectile slots missing `@id` are keyed as `#0` (descriptor default) while recording `projectileId: null` and a conflict.
- `textures.json` is keyed by sheet file with sorted referenced indices; object `texture` is the primary Texture/AnimatedTexture (or `null`), while all nested texture references are still collected.
- Behavior registrations preserve nested State/behavior/transition/call structures with constructor parameter names, raw numeric units, source lines, script helper inlining for simple expression/return methods, shared helper vocabulary, and structured `unparsed` records for imperative/block-lambda fragments. `AddLoot` loot arguments are omitted per DC-V62-3.
- Dialogue arguments and dialogue-bearing fragments are redacted/truncated from normalized outputs while preserving source references; per-world behavior files carry the established schema/skeleton and global registration/world indexes live in `data/archetypes.json`.

### Findings

- 1,157 projectile slots normalized; 110 projectile ObjectId references have no inline or external marker and are explicitly recorded as `projectile-object-unresolved`; 25 slots omit `Projectile/@id` and are recorded in conflicts.
- 1,864 objects are minimal external/behavior stubs because the extract contains only `@exalt` markers without client stats; 2,179 object ids have behavior registrations; 578 unparsed source fragments and 3,976 conflicts/gaps records document remaining non-normalizable/imperative helpers and unresolved references.
- No blockers. `npm run verify` was intentionally skipped per plan V62 review gate.
