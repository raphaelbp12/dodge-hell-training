"""Read the native pixel grid of a RealmEye wiki sprite.

    python -P .claude/skills/wiki-sprites/read_sprite.py <image.png> [--cell 5]

Prints a template and a palette for app/src/game/data/projectile-appearances.json.
Needs numpy and opencv (tools/video/requirements.txt).
"""

import argparse
import json
import sys

import cv2
import numpy as np

PANEL = (84, 84, 84)  # the grey the wiki draws every sprite on
FRAME_PX = 3  # the panel's border and rounded corners, never art
MAX_UNCLEAR = 0.02  # share of art cells that may hold two colours before the reading is refused
EMPTY = -1


def load(path):
    """Colours as 0xRRGGBB, EMPTY where there is no art."""
    image = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if image is None:
        raise SystemExit(f"{path}: not a readable image")
    if image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    b, g, r = (image[..., k].astype(int) for k in range(3))
    codes = r << 16 | g << 8 | b
    empty = (b == PANEL[0]) & (g == PANEL[1]) & (r == PANEL[2])
    if image.shape[2] == 4:
        empty |= image[..., 3] == 0
    codes[empty] = EMPTY
    codes[:FRAME_PX] = codes[-FRAME_PX:] = EMPTY
    codes[:, :FRAME_PX] = codes[:, -FRAME_PX:] = EMPTY
    return codes


def sample(codes, degrees, cell, du, dv):
    """Five samples of every cell of a grid turned by `degrees`: its middle and near its corners."""
    h, w = codes.shape
    half = int(np.hypot(h, w) / 2 / cell) + 2
    index = np.arange(-half, half + 1)
    u, v = np.meshgrid(index * cell + du, index * cell + dv)
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    reach = cell * 0.25
    layers = []
    for a, b in ((0, 0), (reach, reach), (reach, -reach), (-reach, reach), (-reach, -reach)):
        x = np.rint((w - 1) / 2 + (u + a) * c - (v + b) * s).astype(int)
        y = np.rint((h - 1) / 2 + (u + a) * s + (v + b) * c).astype(int)
        inside = (x >= 0) & (x < w) & (y >= 0) & (y < h)
        layers.append(np.where(inside, codes[y.clip(0, h - 1), x.clip(0, w - 1)], EMPTY))
    return np.stack(layers)


def read(codes, cell=5):
    """(grid of colours trimmed to the art, turn in degrees, unclear cells, art cells)."""
    best = None
    for degrees in (0, 45):
        for du in np.arange(0, cell, 0.5):
            for dv in np.arange(0, cell, 0.5):
                layers = sample(codes, degrees, cell, du, dv)
                unclear = int((layers != layers[0]).any(axis=0).sum())
                if best is None or unclear < best[0]:
                    best = (unclear, degrees, layers[0])
    unclear, degrees, grid = best
    art = np.argwhere(grid != EMPTY)
    if not len(art):
        raise SystemExit("no art found")
    (top, left), (bottom, right) = art.min(axis=0), art.max(axis=0)
    return grid[top : bottom + 1, left : right + 1], degrees, unclear, len(art)


def template_of(grid):
    letters = {}
    rows = []
    for line in grid.tolist():
        row = ""
        for code in line:
            if code == EMPTY:
                row += "."
            else:
                row += letters.setdefault(code, chr(ord("A") + len(letters)))
        rows.append(row)
    if len(letters) > 26:
        raise SystemExit(f"{len(letters)} colours: this is a smoothed picture, not a pixel sprite")
    palette = {letter: f"#{code:06X}" for code, letter in letters.items()}
    return {"widthPixels": len(rows[0]), "heightPixels": len(rows), "rows": rows}, palette


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("image")
    parser.add_argument("--cell", type=int, default=5, help="image pixels per sprite pixel")
    options = parser.parse_args(argv)
    grid, degrees, unclear, cells = read(load(options.image), options.cell)
    print(f"turned {degrees} degrees, {cells} art cells, {unclear} unclear", file=sys.stderr)
    if unclear > cells * MAX_UNCLEAR:
        print(f"the cells do not line up at {options.cell} pixels each: try another --cell", file=sys.stderr)
        return 1
    template, palette = template_of(grid)
    print("\n".join(template["rows"]), file=sys.stderr)
    print(json.dumps({"template": template, "palette": palette}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
