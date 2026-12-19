"""Check a house-style sprite and draw it on the game's floor.

    python -P .claude/skills/house-sprite/preview_sprite.py <sprite> [--keep-shape <original>] [--beside <sprite> ...]

A sprite is a JSON file, a grid id from pixel-art.json or a shot id from projectile-appearances.json.
The file holds {"palette": ["#rrggbb", ...], "rows": ["..01..", ...]}, as in app/src/ui/art/pixel-art.json.
--keep-shape fails unless the sprite fills exactly the cells the original fills.
Writes app/sprites.local/<name>.png: each sprite large, and at game size. Exits 1 when a rule is broken.
Needs numpy and opencv (tools/video/requirements.txt).
"""

import argparse
import json
import re
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
GRIDS = ROOT / "app/src/ui/art/pixel-art.json"
SHOTS = ROOT / "app/src/game/data/projectile-appearances.json"
COLOURS = ROOT / "app/src/game/config/palette.ts"
OUT = ROOT / "app/sprites.local"

MAX_COLOURS = 9
MIN_CONTRAST = 1.5  # below this a colour melts into the floor
MAX_FADED_EDGE = 0.25  # share of the silhouette that may do so before it is worth a warning
LARGE = 16  # screen pixels per cell in the large view
CELLS_PER_TILE = 7.27  # Miko's scale
SCREEN_PIXELS_PER_TILE = 32


def load(name):
    grids = json.loads(GRIDS.read_text(encoding="utf8"))
    if name in grids:
        return grids[name]
    shots = json.loads(SHOTS.read_text(encoding="utf8"))
    if name not in shots["appearances"]:
        return json.loads(Path(name).read_text(encoding="utf8"))
    shot = shots["appearances"][name]
    rows = shots["templates"][shot["template"]]["rows"]
    letters = sorted(set("".join(rows)) - {"."})
    index = {letter: np.base_repr(i, 36).lower() for i, letter in enumerate(letters)} | {".": "."}
    return {
        "palette": [shot["palette"][letter].lower() for letter in letters],
        "rows": ["".join(index[cell] for cell in row) for row in rows],
    }


def floor_colour():
    return re.search(r'\bground:\s*"(#[0-9A-Fa-f]{6})"', COLOURS.read_text(encoding="utf8")).group(1)


def rgb(colour):
    return [int(colour[i : i + 2], 16) for i in (1, 3, 5)]


def contrast(a, b):
    """WCAG contrast ratio of two colours."""

    def light(colour):
        parts = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in (v / 255 for v in rgb(colour))]
        return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2] + 0.05

    return max(light(a), light(b)) / min(light(a), light(b))


def edge_cells(rows):
    """Colour index of every cell with empty space on one of its four sides."""

    def filled(x, y):
        return 0 <= y < len(rows) and 0 <= x < len(rows[y]) and rows[y][x] != "."

    return [
        int(cell, 36)
        for y, row in enumerate(rows)
        for x, cell in enumerate(row)
        if cell != "." and not all(filled(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    ]


def check(sprite, floor):
    """(broken rules, warnings)."""
    palette, rows = sprite["palette"], sprite["rows"]
    if len({len(row) for row in rows}) != 1:
        return ["the rows differ in length"], []
    broken, warnings = [], []
    used = {int(cell, 36) for row in rows for cell in row if cell != "."}
    if used != set(range(len(palette))):
        return [f"the cells use colours {sorted(used)}, the palette has {len(palette)}"], []
    if any(not re.fullmatch("#[0-9a-f]{6}", colour) for colour in palette):
        return ["a colour is not lower-case #rrggbb"], []
    # An empty side column is fine: it keeps the body centred when a prop sticks out on one side.
    if any(set(row) == {"."} for row in (rows[0], rows[-1])):
        broken.append("the top or bottom row is empty: trim it")
    if len(palette) > MAX_COLOURS:
        broken.append(f"{len(palette)} colours, more than {MAX_COLOURS}")
    edge = edge_cells(rows)
    faded = [i for i in edge if contrast(palette[i], floor) < MIN_CONTRAST]
    if len(faded) > MAX_FADED_EDGE * len(edge):
        names = ", ".join(sorted({palette[i] for i in faded}))
        warnings.append(f"{len(faded)} of {len(edge)} edge cells melt into the floor ({names})")
    return broken, warnings


def shape_changes(rows, original):
    """Cells filled in only one of the two sprites, or None when their sizes differ."""
    if [len(row) for row in rows] != [len(row) for row in original]:
        return None
    return sum((a == ".") != (b == ".") for new, old in zip(rows, original) for a, b in zip(new, old))


def draw(sprite, floor, scale):
    """The sprite on the floor colour, `scale` screen pixels per cell."""
    colours = np.array([rgb(c)[::-1] for c in sprite["palette"]] + [rgb(floor)[::-1]], np.uint8)
    cells = np.array([[-1 if c == "." else int(c, 36) for c in row] for row in sprite["rows"]])
    image = colours[np.pad(cells, 1, constant_values=-1)]
    h, w = image.shape[:2]
    return cv2.resize(image, (max(1, round(w * scale)), max(1, round(h * scale))), interpolation=cv2.INTER_NEAREST)


def sheet(sprites, floor):
    """Every sprite large in one row, and at game size in the row below."""
    rows = []
    for scale in (LARGE, SCREEN_PIXELS_PER_TILE / CELLS_PER_TILE):
        images = [draw(sprite, floor, scale) for sprite in sprites]
        height = max(image.shape[0] for image in images)
        fill = rgb(floor)[::-1]
        rows.append(np.hstack([cv2.copyMakeBorder(i, height - i.shape[0], 0, 0, 0, cv2.BORDER_CONSTANT, value=fill) for i in images]))
    width = max(row.shape[1] for row in rows)
    return np.vstack([cv2.copyMakeBorder(r, 0, 0, 0, width - r.shape[1], cv2.BORDER_CONSTANT, value=rgb(floor)[::-1]) for r in rows])


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("sprite")
    parser.add_argument("--keep-shape", metavar="ORIGINAL")
    parser.add_argument("--beside", nargs="*", default=[])
    options = parser.parse_args(argv)
    floor = floor_colour()
    sprite = load(options.sprite)
    broken, warnings = check(sprite, floor)
    if options.keep_shape:
        original = load(options.keep_shape)
        options.beside.insert(0, options.keep_shape)
        changes = shape_changes(sprite["rows"], original["rows"])
        if changes is None:
            broken.append("the shape was to be kept, but the grid's size differs from the original's")
        elif changes:
            broken.append(f"the shape was to be kept, but {changes} cells differ from the original's")
    for line in broken:
        print(f"BROKEN: {line}")
    for line in warnings:
        print(f"WARNING: {line}")
    if len({len(row) for row in sprite["rows"]}) == 1:
        OUT.mkdir(exist_ok=True)
        target = OUT / f"{Path(options.sprite).stem}.png"
        cv2.imwrite(str(target), sheet([sprite, *map(load, options.beside)], floor))
        print(f"{len(sprite['rows'][0])} x {len(sprite['rows'])}, {len(sprite['palette'])} colours: {target}")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
