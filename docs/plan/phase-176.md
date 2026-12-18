# Phase 176: Coverage Audit, Conflict Reports And Deterministic Rebuild

> Part of [plan V62](../plan-v62.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V62 is the authority for what this phase builds. Decisions cited as `DC-V62-n` are in that file.

### Step 176.1 - Completeness Audit And Archive Index

Status: pending. Dependencies: 175.2.

**Implementation prompt**

Produce the final completeness audit for the archive:

- `data/coverage.json`: per-world status (`normalized`, `fixed-room-only`, `procedural-only`, `no-combat`, `excluded`), counts of objects/projectiles/archetypes/behaviors/attacks/rooms, and explicit counts of conflicts/gaps/unparsed entries.
- `INDEX.md`: neutral human-readable navigation of the archive, folder tree and how to run `normalize.py --extract`/`--check`; no author commentary or unsupported ownership claims.
- Audit every file in `source-manifest.json`/`inventory.json` against the generated archive; ensure every combat-relevant source is represented or has an explicit exclusion/conflict reason.
- Confirm `PROVENANCE.md`, `LICENSE`, `NOTICE.txt` are present/accurate and no machine-specific paths or binary assets exist anywhere in `exalted-sanctum-data/`.
- Confirm no `app/` file changed and no test files added per DC-V62-8.

**Focused checks:** run `python exalted-sanctum-data/scripts/normalize.py --check`; run a fresh normalize into a temp copy and compare every generated file byte-for-byte with the committed archive; verify JSON validity/cross-references; `git diff --name-only` only archive files (plus plan docs from brainstorm); no absolute path grep hits; no PNG/audio files.

**Acceptance:** the archive passes `--check`, rebuilds byte-identically from the snapshot, has no unresolved coverage gaps without reports, and leaves `app/` untouched; `npm run verify` is explicitly reported as skipped because only non-app data/docs changed.

### Step 176.2 - Handoff And Deferred Register

Status: pending. Dependencies: 176.1.

**Implementation prompt**

Write the final handoff record under `exalted-sanctum-data/HANDOFF.md`: scope delivered, counts by world/category, how to regenerate/validate, known conflicts/gaps/unparsed, provenance/license constraints, and what was deliberately deferred (`D81` sprites/audio/non-combat content, `D82` runtime transposition). Do not modify `app/` or existing deferred entries; do not commit/push from the phase.

**Focused checks:** `--check` still passes; no files outside `exalted-sanctum-data/` changed by this phase except plan execution records; handoff references valid files/ids.

**Acceptance:** handoff accurately documents the archive, provenance constraints, validation commands and deferred items; no app or runtime changes occur.
