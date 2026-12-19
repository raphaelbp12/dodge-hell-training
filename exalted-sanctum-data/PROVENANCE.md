# Provenance

This archive is a normalized, text-and-JSON-only derivative of a sanitized study extract. It is not authored from scratch by this project, and no document here claims ownership of the imported material or game content.

## Source snapshot identity

- Original project: `raymondbweaver/exalted-sanctum` on GitHub, branch `main`
- Snapshot date: `2026-12-18`
- Source tarball SHA-256: `9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55`
- Client build referenced by the extract's asset recipes: `4cacd81d3`
- Extract subtree used: `extract/` (sanitized, text-only dungeon material)
- Extract file count inventoried: `979` files
- Snapshot paths in this archive are relative to the snapshot root (for example `extract/data/...`); no machine-specific absolute path is recorded in generated JSON.

The snapshot's own `extract/README.txt` describes the extract as plain ASCII text (`.txt`, `.md`, `.json`) containing study documents, inert source text with sanitizer markers, decoded fixed maps, and converted XML/JSON data. The archive does not copy or execute the snapshot's `assets-tool/`, `tools/`, `.claude/` skills, or top-level documentation; those are outside the archive's input scope. `inventory.json` and `source-manifest.json` cover the `extract/` subtree and list each file's SHA-256 and category. During `--extract`, the script verifies the extract's `MANIFEST.sha256` against the computed hashes.

## License and required notices

- `LICENSE` is the GNU Affero General Public License v3 text, copied verbatim from the extract snapshot (`LICENSE` at the snapshot root). Its SHA-256 is `76a97c878c9c7a8321bb395c2b44d3fe2f8d81314d219b20138ed0e2dddd5182`.
- `NOTICE.txt` is copied verbatim from the extract snapshot (`NOTICE.txt`). Its SHA-256 is `07362022b5a5eabe0a191e99db3481d5e16093a291c0d331d748c4c652954bec`. It retains the notice, license statement and required credits for Project B and Exalted Sanctum (Raymond / `raymondbweaver`).
- Files derived from `extract/source-text`, `extract/maps` and `extract/data` are modified copies (sanitized, converted, with some lines removed by the extract's sanitizer) of AGPL-3.0 source and remain under AGPL-3.0. Anyone sharing them must keep `NOTICE.txt` and `LICENSE`.
- Realm of the Mad God and Exalt belong to DECA Games. The dungeon designs, names and numbers described in the extract are DECA's game content as re-implemented by the original project, and the AGPL does not grant rights to that content.
- This archive contains no game art, audio, images or original client data files. `data/textures.json` records texture sheet and cell references only, never image bytes.

## Permission note

The owner reported a message from RotMG Discord Staff ("Hi, I think this is really cool") and described a non-commercial fan-tool purpose. That message is not a license, legal waiver or explicit written permission. No explicit written permission is recorded in this archive and none is cited or relied on here. Any later permission claim must be added in writing to this archive before it is cited. Attribution, license terms and notices remain in place and are not removed or weakened.

## Scope and transformation rules

- Scope is normalized combat-relevant data only: files are classified by `scripts/normalize.py` into `combat-xml`, `combat-script`, `fixed-room-data`, `presentation-only`, `world-flow`, `meta` and `excluded-prose` with short reason codes in `inventory.json`.
- No raw copied source files are stored in the archive; only deterministic normalized JSON, reports and documentation.
- XML is authoritative for object/projectile stats, textures and ids; scripts are authoritative for behaviour and timing. Disagreements are recorded in `conflicts.json` and `CONFLICTS.md`.
- Unnormalizable or unknown mechanics are recorded in `transposition-gaps.json` or `conflicts.json`, never guessed.
- Normalized JSON excludes author commentary, dialogue, URLs and machine-specific paths. Source references name relative files and line numbers.
- Sprites, audio, loot, dialogue, map generators and non-combat world flow are deferred (deferred register D81). Runtime transposition and new engine primitives are deferred (D82).

## Plan and rule references

- Plan: `docs/plan-v62.md` (Plan V62: Exalted Sanctum Combat Data Archive), decisions DC-V62-1 through DC-V62-10.
- Phase 173 prompt: `docs/plan/phase-173.md`; phase 176 prompt: `docs/plan/phase-176.md`.
- Deterministic rebuild and check commands are documented in [README.md](README.md) and [INDEX.md](INDEX.md); the final handoff summary is in [HANDOFF.md](HANDOFF.md). No new test files are added for this archive (DC-V62-8); acceptance uses `--check`, reference validation and byte-identical rebuild comparison.
