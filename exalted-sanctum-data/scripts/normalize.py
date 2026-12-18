#!/usr/bin/env python3
"""Deterministic normalizer/checker for the Exalted Sanctum combat data archive.

Usage:
  python script.py --extract <snapshot> [--out <archive-dir>]
  python script.py --check [<archive-dir>]

The build mode reads the sanitized text-only extract snapshot and writes the
generated archive files. The check mode validates the committed archive without
needing the extract. Python 3 standard library only.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path, PurePosixPath

ARCHIVE_ROOT = Path(__file__).resolve().parent.parent

ALLOWED_CATEGORIES = (
    "combat-script",
    "combat-xml",
    "excluded-prose",
    "fixed-room-data",
    "meta",
    "presentation-only",
    "world-flow",
)

SNAPSHOT_IDENTITY = {
    "branch": "main",
    "clientBuild": "4cacd81d3",
    "license": "AGPL-3.0",
    "notice": "NOTICE.txt",
    "snapshotDate": "2026-12-18",
    "sourceRepository": "raymondbweaver/exalted-sanctum",
    "tarballSha256": "9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55",
}

REQUIRED_JSON_FILES = (
    "source-manifest.json",
    "inventory.json",
    "data/objects.json",
    "data/projectiles.json",
    "data/textures.json",
    "data/archetypes.json",
    "data/coverage.json",
    "conflicts.json",
    "transposition-gaps.json",
)

COUNT_KEYS = (
    "archetypes",
    "behaviors",
    "fixedRooms",
    "objects",
    "projectiles",
    "textures",
)

COMPLETENESS_VALUES = ("scaffold", "partial", "complete")

HEX64 = re.compile(r"^[0-9a-f]{64}$")
REASON = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
FORBIDDEN_TEXT = re.compile(r"://|[A-Za-z]:[\\/]|\\\\")


class ArchiveError(Exception):
    """A deterministic, user-readable archive error."""


# ---------------------------------------------------------------------------
# Classification and extract reading
# ---------------------------------------------------------------------------


def _classify_source_text(rel: str) -> tuple[str, str]:
    p = rel[len("source-text/") :]
    name = p.rsplit("/", 1)[-1]

    if p.startswith("client/"):
        return "world-flow", "client-protocol-definition"
    if p.startswith("server/db/"):
        return "world-flow", "dungeon-modifier-rule"
    if p.startswith("server/wServer/logic/loot/"):
        return "world-flow", "non-combat-loot-rule"
    if p.startswith("server/wServer/logic/behaviors/"):
        return "combat-script", "behavior-implementation-script"
    if p.startswith("server/wServer/logic/db/"):
        return "combat-script", "behavior-definition-script"
    if p.startswith("server/wServer/logic/transitions/"):
        return "combat-script", "transition-rule-script"
    if p.startswith("server/wServer/logic/"):
        if name == "FameCounter.cs.txt":
            return "world-flow", "non-combat-fame-rule"
        return "combat-script", "behavior-runtime-script"
    if p.startswith("server/wServer/realm/entities/"):
        return "combat-script", "combat-entity-rule"
    if p.startswith("server/wServer/realm/setpieces/"):
        return "world-flow", "setpiece-layout-script"
    if p.startswith("server/wServer/realm/worlds/"):
        if name == "RealmEyeLore.cs.txt":
            return "excluded-prose", "lore-prose"
        if name == "InnerWorkings.Chatter.cs.txt":
            return "excluded-prose", "dialogue-prose"
        if "MapGenerator" in name:
            return "world-flow", "procedural-map-generator"
        if "Prefabs" in name:
            return "world-flow", "room-prefab-layout"
        if "Spots" in name:
            return "world-flow", "spawn-spot-data"
        return "world-flow", "world-definition-script"
    if p.startswith("server/wServer/realm/"):
        if name in ("World.cs.txt", "Oryx.Events.cs.txt"):
            return "world-flow", "world-runtime-script"
        return "combat-script", "combat-runtime-rule"
    raise ArchiveError(f"unclassified source-text file: {rel}")


def _classify_exalt_template(name: str) -> tuple[str, str]:
    suffix = ".xml.tpl.json"
    if not name.endswith(suffix):
        raise ArchiveError(f"unexpected template file name: {name}")
    stem = name[: -len(suffix)]

    if stem.endswith("_ground") or "_ground_" in stem:
        return "presentation-only", "ground-texture-template"
    if stem.endswith("_objects") or "_objects_" in stem:
        return "combat-xml", "xml-object-template"
    if "shots" in stem or stem.startswith("exalt_shot_"):
        return "combat-xml", "xml-shot-template"
    if stem in ("exalt_creeps", "exalt_boss_marks") or stem.endswith("_barriers"):
        return "combat-xml", "xml-object-template"
    if stem == "exalt_realm_encounters" or stem.startswith("exalt_encounters_"):
        return "combat-xml", "xml-encounter-template"
    if stem in ("exalt_dungeon_credits", "exalt_dungeon_modifier_text"):
        return "excluded-prose", "localized-text-template"
    if stem.startswith("exalt_realm_"):
        return "world-flow", "realm-world-template"
    if stem == "exalt_special_spawns":
        return "world-flow", "spawn-table-template"
    if stem in (
        "exalt_chest_contents",
        "exalt_dungeon_mod_effects",
        "exalt_dungeon_mod_rolls",
        "exalt_dungeon_modifiers",
        "exalt_dungeon_portals",
        "exalt_enemy_exp",
        "exalt_enemy_realmscore",
        "exalt_entrances",
        "exalt_key_fairies",
        "exalt_quest_chests",
    ):
        return "world-flow", "dungeon-flow-template"
    raise ArchiveError(f"unclassified exalt template: {name}")


def _classify_realm_text(name: str) -> tuple[str, str]:
    if name == "innerworkings.chatter.txt.txt":
        return "excluded-prose", "dialogue-prose"
    if name in ("kogbold-solo.show.txt.txt", "kogbold.show.txt.txt"):
        return "presentation-only", "scripted-show-text"
    if name == "moonlightvillage.floor.txt.txt":
        return "presentation-only", "layout-text"
    if name in (
        "sanctuary_south_chaos.txt.txt",
        "shaitan.floor.txt.txt",
        "tomb.fight.txt.txt",
    ):
        return "combat-script", "scripted-fight-text"
    raise ArchiveError(f"unclassified realm text file: {name}")


def classify_extract_file(rel: str) -> tuple[str, str]:
    """Classify one extract-relative POSIX path into category and reason."""
    parts = rel.split("/")
    top = parts[0]

    if top == "dungeons":
        return "excluded-prose", "study-document-prose"
    if top == "maps":
        return "fixed-room-data", "decoded-fixed-map"
    if top == "source-text":
        return _classify_source_text(rel)
    if top == "data":
        if rel.startswith("data/exalt-templates/data/"):
            return _classify_exalt_template(parts[-1])
        if rel.startswith("data/server/db/data/"):
            name = parts[-1]
            if name in ("floors.xml.json", "Shtrs tiles.xml.json"):
                return "presentation-only", "ground-tile-data"
            return "combat-xml", "xml-game-data"
        if rel.startswith("data/server/maps/"):
            return "world-flow", "realm-map-data"
        if rel.startswith("data/server/wServer/realm/worlds/"):
            return _classify_realm_text(parts[-1])
        raise ArchiveError(f"unclassified data file: {rel}")

    top_level = {
        "MANIFEST.sha256": ("meta", "manifest-checksums"),
        "NOTICE.txt": ("meta", "extract-notice"),
        "README.txt": ("meta", "extract-documentation"),
        "SANITIZER_REPORT.json": ("meta", "sanitizer-report"),
        "extract.py.txt": ("meta", "extract-tool-text"),
        "index.json": ("meta", "extract-index"),
        "sanitize.py.txt": ("meta", "extract-tool-text"),
        "verify.py.txt": ("meta", "extract-tool-text"),
    }
    if rel in top_level:
        return top_level[rel]
    raise ArchiveError(f"unclassified extract file: {rel}")


def locate_extract(path: Path) -> Path:
    """Return the sanitized extract directory for a snapshot path."""
    path = path.resolve()
    if not path.is_dir():
        raise ArchiveError(f"extract snapshot path is not a directory: {path}")
    nested = path / "extract"
    if nested.is_dir() and (nested / "index.json").is_file():
        return nested
    if path.is_dir() and (path / "index.json").is_file():
        return path
    raise ArchiveError(
        f"cannot find extract snapshot at {path} (expected extract/index.json)"
    )


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify_extract_manifest(extract_root: Path, hashes: dict[str, str]) -> None:
    manifest_path = extract_root / "MANIFEST.sha256"
    if not manifest_path.is_file():
        return
    listed: dict[str, str] = {}
    for number, line in enumerate(
        manifest_path.read_text(encoding="utf-8").splitlines(), start=1
    ):
        if not line.strip():
            continue
        match = re.match(r"^([0-9a-fA-F]{64})  (.+)$", line)
        if not match:
            raise ArchiveError(
                f"{manifest_path}: malformed MANIFEST.sha256 line {number}"
            )
        expected, rel = match.group(1).lower(), match.group(2)
        listed[rel] = expected
    for rel, expected in sorted(listed.items()):
        actual = hashes.get(rel)
        if actual is None:
            raise ArchiveError(
                f"{manifest_path}: listed file missing from extract: {rel}"
            )
        if actual != expected:
            raise ArchiveError(
                f"extract checksum mismatch for {rel}: expected {expected}, got {actual}"
            )


def read_extract(extract_root: Path) -> tuple[list[str], dict[str, str], list[str]]:
    """Read extract files, verify checksums, return paths, hashes and world slugs."""
    extract_root = extract_root.resolve()
    all_files = [p for p in extract_root.rglob("*") if p.is_file()]
    if not all_files:
        raise ArchiveError(f"extract snapshot has no files: {extract_root}")

    rel_paths = sorted(
        path.relative_to(extract_root).as_posix() for path in all_files
    )
    hashes: dict[str, str] = {}
    for rel in rel_paths:
        hashes[rel] = sha256_file(extract_root / rel)

    verify_extract_manifest(extract_root, hashes)

    dungeons_dir = extract_root / "dungeons"
    if not dungeons_dir.is_dir():
        raise ArchiveError(f"extract snapshot has no dungeons directory: {dungeons_dir}")
    worlds = sorted(
        p.stem
        for p in dungeons_dir.glob("*.md")
        if p.is_file() and p.stem != "INDEX" and not p.stem.startswith("_framework-")
    )
    if not worlds:
        raise ArchiveError(f"extract snapshot has no world documents: {dungeons_dir}")
    return rel_paths, hashes, worlds


# ---------------------------------------------------------------------------
# Canonical JSON and archive building
# ---------------------------------------------------------------------------


def canonical_json(value: object) -> str:
    return (
        json.dumps(
            value,
            sort_keys=True,
            indent=2,
            ensure_ascii=True,
            allow_nan=False,
        )
        + "\n"
    )


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))


def build_archive_files(extract_root: Path) -> dict[str, str]:
    rel_paths, hashes, worlds = read_extract(extract_root)

    inventory_files: dict[str, dict[str, str]] = {}
    counts = {category: 0 for category in ALLOWED_CATEGORIES}
    for rel in rel_paths:
        category, reason = classify_extract_file(rel)
        if category not in counts:
            raise ArchiveError(f"unknown category {category} for {rel}")
        counts[category] += 1
        inventory_files[f"extract/{rel}"] = {
            "category": category,
            "reason": reason,
        }

    inventory = {
        "scope": "extract/",
        "files": inventory_files,
        "counts": {key: counts[key] for key in sorted(counts)},
        "totalFiles": len(inventory_files),
        "worlds": {"count": len(worlds), "names": worlds},
    }

    manifest_files = [
        {
            "path": f"extract/{rel}",
            "sha256": hashes[rel],
            "category": inventory_files[f"extract/{rel}"]["category"],
        }
        for rel in rel_paths
    ]
    manifest = {
        "snapshot": SNAPSHOT_IDENTITY,
        "sourceCategories": {key: counts[key] for key in sorted(counts)},
        "fileCount": len(manifest_files),
        "files": manifest_files,
    }

    objects = {"objects": {}}
    projectiles = {"projectiles": {}}
    textures = {"textures": {}}
    archetypes = {"archetypes": {}}
    conflicts = {"conflicts": []}
    gaps = {"gaps": []}

    coverage_worlds: dict[str, dict[str, object]] = {}
    behavior_files: dict[str, str] = {}
    encounter_files: dict[str, str] = {}
    total_counts = {key: 0 for key in COUNT_KEYS}

    for slug in worlds:
        behavior_file = f"behaviors/{slug}.json"
        behavior_files[f"data/{behavior_file}"] = canonical_json(
            {"world": slug, "behaviors": []}
        )
        encounter_files[f"data/encounters/{slug}.json"] = canonical_json(
            {
                "world": slug,
                "worldClass": None,
                "combatRelevant": None,
                "bosses": [],
                "fixedRooms": [],
                "behaviorFile": behavior_file,
                "sourceFiles": [],
            }
        )
        world_counts = {key: 0 for key in COUNT_KEYS}
        for key in total_counts:
            total_counts[key] += world_counts[key]
        coverage_worlds[slug] = {
            "completeness": "scaffold",
            "counts": world_counts,
        }

    coverage = {"worlds": coverage_worlds, "totals": total_counts}
    conflicts_md = (
        "# Exalted Sanctum Combat Data Conflicts\n\n"
        "Generated index of script-vs-XML conflicts and ambiguities.\n\n"
        "No conflicts recorded yet.\n"
    )

    generated: dict[str, str] = {
        "source-manifest.json": canonical_json(manifest),
        "inventory.json": canonical_json(inventory),
        "data/objects.json": canonical_json(objects),
        "data/projectiles.json": canonical_json(projectiles),
        "data/textures.json": canonical_json(textures),
        "data/archetypes.json": canonical_json(archetypes),
        "data/coverage.json": canonical_json(coverage),
        "conflicts.json": canonical_json(conflicts),
        "CONFLICTS.md": conflicts_md,
        "transposition-gaps.json": canonical_json(gaps),
    }
    generated.update(behavior_files)
    generated.update(encounter_files)
    return generated


def write_archive(extract_root: Path, out_dir: Path) -> None:
    generated = build_archive_files(extract_root)
    out_dir = out_dir.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    for rel in ("data/behaviors", "data/encounters"):
        directory = out_dir / rel
        if directory.is_dir():
            for stale in sorted(directory.glob("*.json")):
                stale.unlink()

    for rel in sorted(generated):
        write_text(out_dir / rel, generated[rel])


# ---------------------------------------------------------------------------
# Archive validation (--check)
# ---------------------------------------------------------------------------


def _reject_duplicate_keys(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate key {key!r}")
        result[key] = value
    return result


def _reject_constant(value: str) -> None:
    raise ValueError(f"invalid JSON constant {value}")


def scan_forbidden_strings(value: object, pointer: str, rel: str) -> None:
    if isinstance(value, dict):
        for key in sorted(value):
            if FORBIDDEN_TEXT.search(key):
                raise ArchiveError(
                    f"{rel}: forbidden key at {pointer}: {key!r}"
                )
            scan_forbidden_strings(value[key], f"{pointer}.{key}", rel)
    elif isinstance(value, list):
        for index, item in enumerate(value):
            scan_forbidden_strings(item, f"{pointer}[{index}]", rel)
    elif isinstance(value, str):
        if FORBIDDEN_TEXT.search(value):
            raise ArchiveError(
                f"{rel}: forbidden URL or machine path at {pointer}: {value!r}"
            )


def load_canonical_json(path: Path) -> object:
    try:
        raw = path.read_bytes()
    except OSError as exc:
        raise ArchiveError(f"cannot read {path}: {exc}") from exc
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise ArchiveError(f"{path}: not valid UTF-8: {exc}") from exc
    if "\r" in text:
        raise ArchiveError(f"{path}: must use LF line endings, found CR")
    if not text.endswith("\n"):
        raise ArchiveError(f"{path}: missing trailing newline")
    try:
        value = json.loads(
            text,
            object_pairs_hook=_reject_duplicate_keys,
            parse_constant=_reject_constant,
        )
    except json.JSONDecodeError as exc:
        raise ArchiveError(
            f"{path}: malformed JSON at line {exc.lineno} column {exc.colno}: {exc.msg}"
        ) from exc
    except ValueError as exc:
        raise ArchiveError(f"{path}: malformed JSON: {exc}") from exc
    try:
        expected = canonical_json(value)
    except (TypeError, ValueError) as exc:
        raise ArchiveError(f"{path}: cannot serialize canonical JSON: {exc}") from exc
    if expected != text:
        raise ArchiveError(
            f"{path}: not canonical JSON (sorted keys, two-space indent, LF, trailing newline required)"
        )
    scan_forbidden_strings(value, "$", str(path))
    return value


def require_dict(value: object, where: str) -> dict[str, object]:
    if not isinstance(value, dict):
        raise ArchiveError(f"{where}: expected object")
    return value


def require_list(value: object, where: str) -> list[object]:
    if not isinstance(value, list):
        raise ArchiveError(f"{where}: expected array")
    return value


def require_str(value: object, where: str, non_empty: bool = True) -> str:
    if not isinstance(value, str):
        raise ArchiveError(f"{where}: expected string")
    if non_empty and not value:
        raise ArchiveError(f"{where}: expected non-empty string")
    return value


def require_relative_path(value: object, where: str) -> str:
    text = require_str(value, where)
    if "\\" in text or text.startswith("/"):
        raise ArchiveError(f"{where}: path must be relative POSIX path: {text!r}")
    pure = PurePosixPath(text)
    if pure.is_absolute() or ".." in pure.parts:
        raise ArchiveError(f"{where}: path escapes archive: {text!r}")
    return text


def require_nonneg_int(value: object, where: str) -> int:
    if not isinstance(value, int) or isinstance(value, bool) or value < 0:
        raise ArchiveError(f"{where}: expected non-negative integer")
    return value


def check_references(
    node: object,
    pointer: str,
    archive: Path,
    objects: dict[str, object],
    projectiles: dict[str, object],
    archetypes: dict[str, object],
) -> None:
    if isinstance(node, dict):
        for key in sorted(node):
            child = node[key]
            child_pointer = f"{pointer}.{key}"
            if key == "objectId":
                ident = require_str(child, child_pointer)
                if ident not in objects:
                    raise ArchiveError(
                        f"{pointer}.objectId references missing object id {ident!r}"
                    )
            elif key == "projectileId":
                ident = require_str(child, child_pointer)
                if ident not in projectiles:
                    raise ArchiveError(
                        f"{pointer}.projectileId references missing projectile id {ident!r}"
                    )
            elif key == "archetypeId":
                ident = require_str(child, child_pointer)
                if ident not in archetypes:
                    raise ArchiveError(
                        f"{pointer}.archetypeId references missing archetype id {ident!r}"
                    )
            elif key == "behaviorFile":
                rel = require_relative_path(child, child_pointer)
                target = archive / "data" / rel
                if not target.is_file():
                    raise ArchiveError(
                        f"{pointer}.behaviorFile references missing file {rel!r}"
                    )
            check_references(
                child,
                child_pointer,
                archive,
                objects,
                projectiles,
                archetypes,
            )
    elif isinstance(node, list):
        for index, item in enumerate(node):
            check_references(
                item,
                f"{pointer}[{index}]",
                archive,
                objects,
                projectiles,
                archetypes,
            )


def check_archive(archive: Path) -> None:
    archive = archive.resolve()
    if not archive.is_dir():
        raise ArchiveError(f"archive directory not found: {archive}")

    for rel in REQUIRED_JSON_FILES:
        path = archive / rel
        if not path.is_file():
            raise ArchiveError(f"missing required archive file: {rel}")

    conflicts_md_path = archive / "CONFLICTS.md"
    if not conflicts_md_path.is_file():
        raise ArchiveError("missing required archive file: CONFLICTS.md")
    conflicts_md_bytes = conflicts_md_path.read_bytes()
    if not conflicts_md_bytes:
        raise ArchiveError("CONFLICTS.md is empty")
    try:
        conflicts_md = conflicts_md_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise ArchiveError(f"CONFLICTS.md: not valid UTF-8: {exc}") from exc
    if "\r" in conflicts_md:
        raise ArchiveError("CONFLICTS.md: must use LF line endings")
    if not conflicts_md.endswith("\n"):
        raise ArchiveError("CONFLICTS.md: missing trailing newline")

    # Every JSON file in the archive must be canonical and parseable.
    json_paths = sorted(
        p for p in archive.rglob("*.json") if p.is_file() and "scripts" not in p.parts
    )
    loaded: dict[str, object] = {}
    for path in json_paths:
        rel = path.relative_to(archive).as_posix()
        loaded[rel] = load_canonical_json(path)

    manifest = require_dict(loaded["source-manifest.json"], "source-manifest.json")
    inventory = require_dict(loaded["inventory.json"], "inventory.json")
    objects_doc = require_dict(loaded["data/objects.json"], "data/objects.json")
    projectiles_doc = require_dict(
        loaded["data/projectiles.json"], "data/projectiles.json"
    )
    textures_doc = require_dict(loaded["data/textures.json"], "data/textures.json")
    archetypes_doc = require_dict(
        loaded["data/archetypes.json"], "data/archetypes.json"
    )
    coverage_doc = require_dict(loaded["data/coverage.json"], "data/coverage.json")
    conflicts_doc = require_dict(loaded["conflicts.json"], "conflicts.json")
    gaps_doc = require_dict(
        loaded["transposition-gaps.json"], "transposition-gaps.json"
    )

    # --- inventory ---
    if inventory.get("scope") != "extract/":
        raise ArchiveError("inventory.json: scope must be 'extract/'")
    inv_files = require_dict(inventory.get("files"), "inventory.json:files")
    inv_counts = require_dict(inventory.get("counts"), "inventory.json:counts")
    if set(inv_counts) != set(ALLOWED_CATEGORIES):
        raise ArchiveError(
            "inventory.json: counts must contain exactly the allowed categories"
        )
    computed_counts = {category: 0 for category in ALLOWED_CATEGORIES}
    for rel, entry in inv_files.items():
        where = f"inventory.json:files[{rel!r}]"
        require_relative_path(rel, where)
        if not rel.startswith("extract/"):
            raise ArchiveError(f"{where}: path must start with 'extract/'")
        entry_dict = require_dict(entry, where)
        if set(entry_dict) != {"category", "reason"}:
            raise ArchiveError(f"{where}: expected only category and reason")
        category = require_str(entry_dict["category"], f"{where}.category")
        reason = require_str(entry_dict["reason"], f"{where}.reason")
        if category not in ALLOWED_CATEGORIES:
            raise ArchiveError(f"{where}: unknown category {category!r}")
        if not REASON.match(reason):
            raise ArchiveError(f"{where}: reason must be a short kebab-case code")
        computed_counts[category] += 1
    for category in ALLOWED_CATEGORIES:
        require_nonneg_int(inv_counts[category], f"inventory.json:counts.{category}")
        if inv_counts[category] != computed_counts[category]:
            raise ArchiveError(
                f"inventory.json: count for {category} is {inv_counts[category]}, "
                f"expected {computed_counts[category]}"
            )
    if require_nonneg_int(inventory.get("totalFiles"), "inventory.json:totalFiles") != len(
        inv_files
    ):
        raise ArchiveError("inventory.json: totalFiles does not match files count")
    worlds_doc = require_dict(inventory.get("worlds"), "inventory.json:worlds")
    world_names_raw = require_list(
        worlds_doc.get("names"), "inventory.json:worlds.names"
    )
    world_names = [
        require_str(name, f"inventory.json:worlds.names[{i}]")
        for i, name in enumerate(world_names_raw)
    ]
    if world_names != sorted(set(world_names)) or not world_names:
        raise ArchiveError("inventory.json: worlds.names must be sorted unique slugs")
    if require_nonneg_int(
        worlds_doc.get("count"), "inventory.json:worlds.count"
    ) != len(world_names):
        raise ArchiveError("inventory.json: worlds.count does not match names length")
    world_set = set(world_names)

    # --- source manifest ---
    snapshot = require_dict(manifest.get("snapshot"), "source-manifest.json:snapshot")
    for key in sorted(SNAPSHOT_IDENTITY):
        if snapshot.get(key) != SNAPSHOT_IDENTITY[key]:
            raise ArchiveError(
                f"source-manifest.json: snapshot.{key} must be {SNAPSHOT_IDENTITY[key]!r}"
            )
    if set(snapshot) != set(SNAPSHOT_IDENTITY):
        raise ArchiveError("source-manifest.json: unexpected snapshot keys")
    source_categories = require_dict(
        manifest.get("sourceCategories"), "source-manifest.json:sourceCategories"
    )
    if source_categories != inv_counts:
        raise ArchiveError(
            "source-manifest.json: sourceCategories must match inventory.json counts"
        )
    manifest_files = require_list(
        manifest.get("files"), "source-manifest.json:files"
    )
    if require_nonneg_int(
        manifest.get("fileCount"), "source-manifest.json:fileCount"
    ) != len(manifest_files):
        raise ArchiveError("source-manifest.json: fileCount does not match files length")
    if len(manifest_files) != len(inv_files):
        raise ArchiveError(
            "source-manifest.json: files must cover every inventory file"
        )
    seen_manifest_paths: list[str] = []
    for index, entry in enumerate(manifest_files):
        where = f"source-manifest.json:files[{index}]"
        entry_dict = require_dict(entry, where)
        if set(entry_dict) != {"category", "path", "sha256"}:
            raise ArchiveError(f"{where}: expected category, path and sha256")
        rel = require_relative_path(entry_dict["path"], f"{where}.path")
        seen_manifest_paths.append(rel)
        digest = require_str(entry_dict["sha256"], f"{where}.sha256")
        if not HEX64.match(digest):
            raise ArchiveError(f"{where}.sha256: expected 64 lowercase hex digits")
        inv_entry = inv_files.get(rel)
        if not isinstance(inv_entry, dict):
            raise ArchiveError(f"{where}: path not listed in inventory.json")
        if entry_dict["category"] != inv_entry["category"]:
            raise ArchiveError(
                f"{where}: category disagrees with inventory.json for {rel}"
            )
    if seen_manifest_paths != sorted(seen_manifest_paths):
        raise ArchiveError("source-manifest.json: files must be sorted by path")

    # --- catalogues ---
    for doc, doc_key, name in (
        (objects_doc, "objects", "data/objects.json"),
        (projectiles_doc, "projectiles", "data/projectiles.json"),
        (textures_doc, "textures", "data/textures.json"),
        (archetypes_doc, "archetypes", "data/archetypes.json"),
    ):
        if set(doc) != {doc_key}:
            raise ArchiveError(f"{name}: expected top-level key {doc_key!r}")
    objects = require_dict(objects_doc["objects"], "data/objects.json:objects")
    projectiles = require_dict(
        projectiles_doc["projectiles"], "data/projectiles.json:projectiles"
    )
    textures = require_dict(textures_doc["textures"], "data/textures.json:textures")
    archetypes = require_dict(
        archetypes_doc["archetypes"], "data/archetypes.json:archetypes"
    )

    for ident, entry in objects.items():
        where = f"data/objects.json:objects[{ident!r}]"
        entry_dict = require_dict(entry, where)
        for key in ("stats", "texture"):
            if key in entry_dict and entry_dict[key] is not None:
                require_dict(entry_dict[key], f"{where}.{key}")
        for key in ("labels", "flags"):
            if key in entry_dict and entry_dict[key] is not None:
                require_list(entry_dict[key], f"{where}.{key}")
        for key in ("type", "class", "displayId", "source"):
            if key in entry_dict and entry_dict[key] is not None:
                require_str(entry_dict[key], f"{where}.{key}")
        texture = entry_dict.get("texture")
        if isinstance(texture, dict):
            texture_file = texture.get("file")
            if texture_file is not None:
                texture_file = require_str(texture_file, f"{where}.texture.file")
                if texture_file not in textures:
                    raise ArchiveError(
                        f"{where}.texture.file references missing texture {texture_file!r}"
                    )
            if "index" in texture and texture["index"] is not None:
                if not isinstance(texture["index"], int) or isinstance(
                    texture["index"], bool
                ):
                    raise ArchiveError(f"{where}.texture.index: expected integer")

    for ident, entry in projectiles.items():
        where = f"data/projectiles.json:projectiles[{ident!r}]"
        entry_dict = require_dict(entry, where)
        if "objectId" not in entry_dict:
            raise ArchiveError(f"{where}: missing objectId")
        object_id = require_str(entry_dict["objectId"], f"{where}.objectId")
        if object_id not in objects:
            raise ArchiveError(
                f"{where}.objectId references missing object id {object_id!r}"
            )
        for key in ("damage", "speed", "lifetimeMs", "size"):
            if key in entry_dict and entry_dict[key] is not None:
                if not isinstance(entry_dict[key], (int, float)) or isinstance(
                    entry_dict[key], bool
                ):
                    raise ArchiveError(f"{where}.{key}: expected number")
        for key in ("armorPiercing", "multiHit"):
            if key in entry_dict and entry_dict[key] is not None:
                if not isinstance(entry_dict[key], bool):
                    raise ArchiveError(f"{where}.{key}: expected boolean")
        if "conditions" in entry_dict and entry_dict["conditions"] is not None:
            require_list(entry_dict["conditions"], f"{where}.conditions")
        if "source" in entry_dict and entry_dict["source"] is not None:
            require_str(entry_dict["source"], f"{where}.source")

    for ident, entry in textures.items():
        require_dict(entry, f"data/textures.json:textures[{ident!r}]")
    for ident, entry in archetypes.items():
        require_dict(entry, f"data/archetypes.json:archetypes[{ident!r}]")

    # --- per-world behavior and encounter files ---
    behavior_dir = archive / "data" / "behaviors"
    encounter_dir = archive / "data" / "encounters"
    for directory, label in (
        (behavior_dir, "data/behaviors"),
        (encounter_dir, "data/encounters"),
    ):
        if not directory.is_dir():
            raise ArchiveError(f"missing required directory: {label}")
    behavior_stems = sorted(p.stem for p in behavior_dir.glob("*.json"))
    encounter_stems = sorted(p.stem for p in encounter_dir.glob("*.json"))
    if behavior_stems != world_names:
        raise ArchiveError(
            "data/behaviors/*.json files must exactly match inventory worlds"
        )
    if encounter_stems != world_names:
        raise ArchiveError(
            "data/encounters/*.json files must exactly match inventory worlds"
        )

    for slug in world_names:
        behavior_rel = f"data/behaviors/{slug}.json"
        encounter_rel = f"data/encounters/{slug}.json"
        behavior = require_dict(loaded.get(behavior_rel), behavior_rel)
        encounter = require_dict(loaded.get(encounter_rel), encounter_rel)
        if behavior.get("world") != slug:
            raise ArchiveError(f"{behavior_rel}: world must be {slug!r}")
        behaviors_list = require_list(behavior.get("behaviors"), f"{behavior_rel}:behaviors")
        if encounter.get("world") != slug:
            raise ArchiveError(f"{encounter_rel}: world must be {slug!r}")
        expected_behavior = f"behaviors/{slug}.json"
        if encounter.get("behaviorFile") != expected_behavior:
            raise ArchiveError(
                f"{encounter_rel}: behaviorFile must be {expected_behavior!r}"
            )
        if encounter.get("worldClass") is not None:
            require_str(encounter["worldClass"], f"{encounter_rel}:worldClass")
        if encounter.get("combatRelevant") is not None and not isinstance(
            encounter["combatRelevant"], bool
        ):
            raise ArchiveError(f"{encounter_rel}: combatRelevant must be boolean or null")
        bosses = require_list(encounter.get("bosses"), f"{encounter_rel}:bosses")
        for index, boss in enumerate(bosses):
            boss_id = require_str(boss, f"{encounter_rel}:bosses[{index}]")
            if boss_id not in objects:
                raise ArchiveError(
                    f"{encounter_rel}: bosses[{index}] references missing object {boss_id!r}"
                )
        source_files = require_list(
            encounter.get("sourceFiles"), f"{encounter_rel}:sourceFiles"
        )
        for index, source_file in enumerate(source_files):
            require_relative_path(
                source_file, f"{encounter_rel}:sourceFiles[{index}]"
            )
        fixed_rooms = require_list(
            encounter.get("fixedRooms"), f"{encounter_rel}:fixedRooms"
        )
        for index, room in enumerate(fixed_rooms):
            room_where = f"{encounter_rel}:fixedRooms[{index}]"
            room_dict = require_dict(room, room_where)
            require_str(room_dict.get("kind"), f"{room_where}.kind")
            if room_dict.get("layoutKind") == "procedural":
                if set(room_dict) != {"layoutKind", "generator"}:
                    raise ArchiveError(
                        f"{room_where}: procedural rooms may record only layoutKind and generator"
                    )
                require_str(room_dict.get("generator"), f"{room_where}.generator")

    # --- coverage ---
    cov_worlds = require_dict(coverage_doc.get("worlds"), "data/coverage.json:worlds")
    if sorted(cov_worlds) != world_names:
        raise ArchiveError(
            "data/coverage.json: worlds must exactly match inventory worlds"
        )
    totals = require_dict(coverage_doc.get("totals"), "data/coverage.json:totals")
    computed_totals = {key: 0 for key in COUNT_KEYS}
    for slug in world_names:
        where = f"data/coverage.json:worlds[{slug!r}]"
        entry = require_dict(cov_worlds[slug], where)
        completeness = require_str(entry.get("completeness"), f"{where}.completeness")
        if completeness not in COMPLETENESS_VALUES:
            raise ArchiveError(
                f"{where}.completeness: expected one of {', '.join(COMPLETENESS_VALUES)}"
            )
        world_counts = require_dict(entry.get("counts"), f"{where}.counts")
        if set(world_counts) != set(COUNT_KEYS):
            raise ArchiveError(
                f"{where}.counts: expected keys {', '.join(COUNT_KEYS)}"
            )
        for key in COUNT_KEYS:
            value = require_nonneg_int(world_counts[key], f"{where}.counts.{key}")
            computed_totals[key] += value
        encounter = require_dict(
            loaded[f"data/encounters/{slug}.json"], f"data/encounters/{slug}.json"
        )
        behavior = require_dict(
            loaded[f"data/behaviors/{slug}.json"], f"data/behaviors/{slug}.json"
        )
        if world_counts["fixedRooms"] != len(encounter["fixedRooms"]):
            raise ArchiveError(
                f"{where}.counts.fixedRooms does not match encounter fixedRooms length"
            )
        if world_counts["behaviors"] != len(behavior["behaviors"]):
            raise ArchiveError(
                f"{where}.counts.behaviors does not match behavior list length"
            )
    if set(totals) != set(COUNT_KEYS):
        raise ArchiveError(
            "data/coverage.json: totals must contain exactly the count keys"
        )
    for key in COUNT_KEYS:
        value = require_nonneg_int(totals[key], f"data/coverage.json:totals.{key}")
        if value != computed_totals[key]:
            raise ArchiveError(
                f"data/coverage.json: totals.{key} is {value}, expected {computed_totals[key]}"
            )

    # --- conflicts and transposition gaps ---
    if set(conflicts_doc) != {"conflicts"}:
        raise ArchiveError("conflicts.json: expected top-level key 'conflicts'")
    conflicts = require_list(conflicts_doc["conflicts"], "conflicts.json:conflicts")
    for index, entry in enumerate(conflicts):
        where = f"conflicts.json:conflicts[{index}]"
        entry_dict = require_dict(entry, where)
        for key in ("kind", "sourceA", "sourceB", "chosen", "note"):
            if key not in entry_dict:
                raise ArchiveError(f"{where}: missing required field {key!r}")
        for key in ("kind", "sourceA", "sourceB", "note"):
            require_str(entry_dict[key], f"{where}.{key}")

    if set(gaps_doc) != {"gaps"}:
        raise ArchiveError("transposition-gaps.json: expected top-level key 'gaps'")
    gaps = require_list(gaps_doc["gaps"], "transposition-gaps.json:gaps")
    for index, entry in enumerate(gaps):
        where = f"transposition-gaps.json:gaps[{index}]"
        entry_dict = require_dict(entry, where)
        for key in ("kind", "description"):
            require_str(entry_dict.get(key), f"{where}.{key}")

    # --- cross references across every generated JSON document ---
    for rel in sorted(loaded):
        check_references(
            loaded[rel],
            rel,
            archive,
            objects,
            projectiles,
            archetypes,
        )


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Deterministic normalizer/checker for the Exalted Sanctum combat data archive."
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument(
        "--extract",
        metavar="PATH",
        help="rebuild generated archive files from an extract snapshot directory",
    )
    group.add_argument(
        "--check",
        nargs="?",
        const=str(ARCHIVE_ROOT),
        metavar="ARCHIVE_PATH",
        help="validate an archive directory (default: this archive)",
    )
    parser.add_argument(
        "--out",
        metavar="PATH",
        help="output archive directory for --extract (default: this archive)",
    )
    args = parser.parse_args(argv)
    if args.out and not args.extract:
        parser.error("--out may only be used with --extract")
    return args


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        if args.extract:
            extract_root = locate_extract(Path(args.extract))
            out_dir = Path(args.out) if args.out else ARCHIVE_ROOT
            write_archive(extract_root, out_dir)
            print(f"rewrote archive files in {out_dir}")
        else:
            check_archive(Path(args.check))
            print(f"archive check passed: {Path(args.check)}")
    except ArchiveError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
