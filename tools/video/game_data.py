"""What the game's data says an encounter contains, to compare with the sprite images collected from the wiki."""

import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "app" / "src" / "game" / "data"


def _read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def _strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from _strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _strings(item)


def encounter_names(encounter: str) -> tuple[set[str], set[str]]:
    """The enemies an encounter spawns, its minions included, and the appearances of every bullet they fire.
    An enemy or projectile is found wherever its id appears as a whole string value in the data."""
    encounters = _read(DATA / "encounter.json")["encounters"]
    if encounter not in encounters:
        raise ValueError(f"encounter: {encounter!r} is not in the game's encounter.json")
    files = {path.stem: path for path in (DATA / "enemies").glob("*.json")}
    catalog = _read(DATA / "projectiles.json")["projectiles"]
    enemies, todo, used = set(), {s for s in _strings(encounters[encounter]["spawns"]) if s in files}, set()
    while todo:
        enemy = todo.pop()
        enemies.add(enemy)
        strings = set(_strings(_read(files[enemy])))
        todo |= {s for s in strings if s in files} - enemies
        used |= strings & catalog.keys()
    return enemies, {catalog[p]["appearance"] for p in used if "appearance" in catalog[p]}


def sprite_mismatches(sprites: set[str], enemies: set[str], appearances: set[str]) -> dict[str, list[str]]:
    """Each kind of mismatch between the sprite images and the game's encounter, leaving out the empty ones."""
    found = {
        "bullet in the game with no sprite image": sorted(appearances - sprites),
        "enemy in the game with no sprite image": sorted(enemies - sprites),
        "sprite image the game does not have": sorted(sprites - appearances - enemies),
    }
    return {kind: names for kind, names in found.items() if names}
