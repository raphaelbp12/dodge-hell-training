# Phase 173: Archive Scaffold, Provenance And Deterministic Normalizer

> Part of [plan V62](../plan-v62.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V62 is the authority for what this phase builds. Decisions cited as `DC-V62-n` are in that file.

Outcome: added truthful provenance and license files, complete inventory/source manifest, and a deterministic stdlib normalizer/checker for the Exalted Sanctum archive.

### Step 173.1 - Archive Skeleton, Provenance, Inventory

Status: complete. Dependencies: none.

**Implementation prompt**

Create the top-level `exalted-sanctum-data/` archive skeleton per DC-V62-1/2/3. Do not edit `app/`.

- Add `README.md` describing neutral usage and folder layout, `PROVENANCE.md` recording the extract snapshot identity (tarball sha256 `9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55`, client build `4cacd81d3`), the scope, source/license facts and the permission note; copy the extract's AGPL `LICENSE` and `NOTICE.txt` verbatim into the archive. Never claim this project authored imported material or omit notices.
- Add `source-manifest.json` with snapshot identity, source-category counts and SHA-256/relative paths of the extract files used; use repo-relative/snapshot-relative paths only, never `C:\...` absolute paths.
- Add `inventory.json` classifying every file in the extract snapshot into `combat-xml`, `combat-script`, `fixed-room-data`, `presentation-only`, `world-flow`, `meta` or `excluded-prose` with a short machine-readable reason; include counts and the exact set of worlds.
- Add `scripts/normalize.py` (Python 3 standard library) with deterministic utilities, path handling, sorted-key JSON writing (2 spaces, LF, trailing newline) and argument parsing for `--extract <path>`/`--check`.
- `README.md` and provenance docs may mention factual source identifiers needed for license/provenance, but normalized data must not carry author commentary, dialogue, URLs, or machine-specific paths.

**Focused checks:** JSON files parse; `python exalted-sanctum-data/scripts/normalize.py --check` exits 0 for the scaffold; running it twice produces identical hashes; no file under `app/` changed; no binary files added; `LICENSE` and `NOTICE.txt` are present and non-empty.

**Acceptance:** the archive skeleton exists with truthful provenance/license files, complete file classification and a deterministic CLI skeleton; `app/` is untouched.

### Step 173.2 - Normalized Schema And `--check` Contract

Status: complete. Dependencies: 173.1.

**Implementation prompt**

Define and implement the deterministic normalizer/checker contract in `scripts/normalize.py` and `README.md` for the schemas in plan V62's Target Data Shapes. `normalize.py --extract <snapshot>` writes `source-manifest.json`, `inventory.json`, `data/objects.json`, `data/projectiles.json`, `data/textures.json`, `data/archetypes.json`, `data/behaviors/*.json`, `data/encounters/*.json`, `data/coverage.json`, `conflicts.json`, `CONFLICTS.md`, `transposition-gaps.json`; `--check` reads the committed archive and revalidates structure, stable ordering, cross-references and required files without needing the extract at runtime.

The script must fail clearly on malformed JSON, missing referenced ids, unsorted keys or nondeterministic output. No test files are added (DC-V62-8).

**Focused checks:** run `normalize.py --extract <extract>` into a temp directory, then run `--check` on both temp and committed scaffold; compare hashes of two runs (byte-identical); malformed fixture cases produce nonzero exit with a readable error.

**Acceptance:** the normalizer/checker contract is executable, documented and deterministic; `app/` remains untouched.

## Execution Record

Date: 2026-12-18. Implemented steps 173.1 and 173.2 only; status left pending.

### Changed files

- Added `exalted-sanctum-data/scripts/normalize.py` (Python 3 stdlib only; `--extract PATH [--out DIR]` and `--check [DIR]`).
- Added `exalted-sanctum-data/README.md`, `PROVENANCE.md`, `LICENSE` and `NOTICE.txt` (license and notice copied verbatim; SHA-256 checked).
- Added generated archive files: `source-manifest.json`, `inventory.json`, `conflicts.json`, `CONFLICTS.md`, `transposition-gaps.json`, `data/objects.json`, `data/projectiles.json`, `data/textures.json`, `data/archetypes.json`, `data/coverage.json`, and 55 `data/behaviors/<world>.json` plus 55 `data/encounters/<world>.json` scaffold files.
- Updated only this execution record; no file under `app/` changed and no test files were added.

### Checks run

- `python exalted-sanctum-data/scripts/normalize.py --check` passed on the committed archive.
- `--extract <snapshot> --out <temp>` ran twice into two temp dirs; both `--check` runs passed and all 120 generated files had identical SHA-256 hashes (and matched committed generated files).
- All 119 archive JSON files parsed; `inventory.json` classifies all 979 files under `extract/` with 55 world slugs and category counts summing to 979; `source-manifest.json` verifies the extract `MANIFEST.sha256`.
- Malformed fixtures rejected with nonzero exit and readable errors: truncated JSON, duplicate key, unsorted/non-canonical JSON, missing referenced object id, missing texture reference, missing required file, CRLF line endings, absolute machine path.
- `LICENSE` (34,520 bytes) and `NOTICE.txt` (1,168 bytes) match the snapshot hashes; no binary files under `exalted-sanctum-data/`; `git diff -- app/` empty.

### Choices made

- Inventory scope is the snapshot's sanitized `extract/` subtree (979 files); snapshot tooling (`assets-tool/`, `tools/`, `.claude/` skills, top-level docs) is outside the archive input and not inventoried.
- World set is the 55 sorted slugs from `extract/dungeons/*.md` excluding `INDEX.md` and `_framework-*.md`; scaffold per-world files have empty arrays and `null` for unknown `worldClass`/`combatRelevant`.
- `--check` validates generated archive files (`README.md`/`PROVENANCE.md`/`LICENSE`/`NOTICE.txt` are reviewed separately), so a temp `--out` build passes `--check` without needing hand-authored docs.
- Added `--out` to support deterministic temp rebuild checks; default output remains the archive root.

### Findings

- No blockers. `npm run verify` was not run because only non-app archive/docs files changed; per plan V62 review gate this is expected.
