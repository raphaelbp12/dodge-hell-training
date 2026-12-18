# Phase 174: Core Combat Catalogues

> Part of [plan V62](../plan-v62.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V62 is the authority for what this phase builds. Decisions cited as `DC-V62-n` are in that file.

### Step 174.1 - Objects, Projectiles And Texture References

Status: pending. Dependencies: 173.2.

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

Status: pending. Dependencies: 174.1.

**Implementation prompt**

Normalize behavior registrations (`BehaviorDb.*` plus shared behavior helpers) into `data/archetypes.json` and the per-world behavior skeleton:

- `archetypes.json`: object id -> behavior registration stanza(s) (phases/states, transitions, shoot/rhythm entries, movement, spawn/despawn, heal/threshold, boss metadata), preserving ids, slots, counts, angles, periods, offsets, conditions and raw numeric units with explicit field naming and snapshot-relative source path/line. Keep unparseable fragments as structured `unparsed` records with the exact source snippet in `unparsed.json`, not silently dropped.
- Establish the per-world behavior file path (`data/behaviors/<world>.json`) and schema; populate at least the shared behavior vocabulary (Nest/King helpers and other shared helpers) plus the registration index for all worlds.
- Script timing/mechanics outrank XML per DC-V62-4; missing stats/projectiles or ambiguous formulas go into `conflicts.json`/`transposition-gaps.json`.

No app changes; no test files (DC-V62-8).

**Focused checks:** all 55 extract worlds appear in the behavior index; every registration's object/projectile/behavior id resolves or has a conflict/unparsed record; `--check` passes; deterministic two-run hash comparison; no prose/dialogue/URLs/binary files.

**Acceptance:** behavior registrations and shared behavior schema are normalized across all worlds with explicit gaps/conflicts and deterministic output.
