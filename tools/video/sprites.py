"""Named sprite images, reduced to their native grid and drawn at the video's scale."""

import math
import re
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

# Native sprite pixels per tile: an 8 x 8 ball is 0.889 tile wide (docs/killer-bee-queen-geometry-source.md).
NATIVE_PIXELS_PER_TILE = 9.0
# Upscale of wiki art drawn on a 45-degree grid, which has no square cells to reduce
# (the hive shots: 49 x 28 = 4 x (12.25 x 7), docs/killer-bee-queen-geometry-source.md).
ROTATED_ART_UPSCALE = 4
# The wiki draws sprites on this grey (BGR); it is not part of the sprite.
WIKI_BACKGROUND = (84, 84, 84)
# Smallest connected area, in image pixels, that is art and not a leftover of the rounded cell corner.
MIN_ART_AREA_PX = 9
# Samples per video pixel along each axis when drawing, so rotated edges are anti-aliased.
SUPERSAMPLE = 4


@dataclass(frozen=True)
class Sprite:
    name: str
    art: np.ndarray  # Height x width x BGR.
    mask: np.ndarray  # Height x width, True where the sprite is drawn.
    upscale: int  # Image pixels per native sprite pixel.

    @property
    def is_bomb(self) -> bool:
        return is_bomb(self.name)


def is_bomb(family: str) -> bool:
    return family.endswith("-bomb")


def sprite_name(file_name: str) -> str:
    """`EH-Queen-Blue-Stinger-Large_1kpmZbT.png` -> `blue-stinger-large`, the catalog's appearance name."""
    stem = Path(file_name).stem.rsplit("_", 1)[0].lower()
    return re.sub(r"^(eh-)?(queen-)?", "", stem)


# Greatest native-pixel size the outline-tolerant grid search tries, in image pixels.
MAX_CELL_PX = 16
# Share of colour edges that must sit on one grid line phase for a cell size to count.
GRID_EDGE_SHARE = 0.6


def _edges(art: np.ndarray, mask: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Positions of every colour edge along the columns and along the rows."""
    labels = np.where(mask, art.astype(np.int64) @ [1, 256, 65536], -1)
    return tuple(np.nonzero(np.diff(grid, axis=1))[1] + 1 for grid in (labels, labels.T))


def _grid(art: np.ndarray, mask: np.ndarray) -> tuple[int, int, int]:
    """Native pixel size and the first cell's offset along rows and columns, in image pixels."""
    by_column, by_row = _edges(art, mask)
    cell = math.gcd(*by_column.tolist(), *by_row.tolist(), *mask.shape)
    if cell > 1:
        return cell, 0, 0
    # Thin outlines put edges off the grid, so the gcd is 1: take the smallest size whose lines hold most edges.
    for cell in range(2, MAX_CELL_PX + 1):
        phases = [np.bincount(edges % cell, minlength=cell) for edges in (by_row, by_column)]
        if sum(p.max() for p in phases) >= GRID_EDGE_SHARE * (len(by_row) + len(by_column)):
            return cell, int(phases[0].argmax()), int(phases[1].argmax())
    return 1, 0, 0


def load_sprite(path: Path) -> Sprite:
    image = cv2.imdecode(np.frombuffer(path.read_bytes(), np.uint8), cv2.IMREAD_UNCHANGED)
    if image is None:
        raise ValueError(f"cannot read sprite {path}")
    if image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGRA)
    mask = np.abs(image[..., :3].astype(int) - WIKI_BACKGROUND).max(axis=2) > 2
    if image.shape[2] == 4:
        mask &= image[..., 3] > 0
    _, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    mask &= stats[labels, cv2.CC_STAT_AREA] >= MIN_ART_AREA_PX
    rows, columns = np.nonzero(mask)
    crop = slice(rows.min(), rows.max() + 1), slice(columns.min(), columns.max() + 1)
    art, mask = image[crop][..., :3], mask[crop]
    cell, top, left = _grid(art, mask)
    if cell == 1:
        return Sprite(sprite_name(path.name), art, mask, ROTATED_ART_UPSCALE)
    rows, columns = slice(top + cell // 2, None, cell), slice(left + cell // 2, None, cell)
    return Sprite(sprite_name(path.name), art[rows, columns], mask[rows, columns], 1)


def load_sprites(folder: Path) -> dict[str, Sprite]:
    sprites = {sprite.name: sprite for sprite in map(load_sprite, sorted(folder.glob("*.png")))}
    if not sprites:
        raise ValueError(f"no sprite images in {folder}")
    return sprites


def render(sprite: Sprite, pixels_per_tile: float, angle: float) -> tuple[np.ndarray, np.ndarray]:
    """Colour and opacity of the sprite turned clockwise by `angle` degrees, centred in an odd square."""
    height, width = sprite.mask.shape
    scale = pixels_per_tile / NATIVE_PIXELS_PER_TILE / sprite.upscale
    half = math.ceil(math.hypot(height, width) * scale / 2) + 1
    size = 2 * half + 1
    cos, sin = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    # Maps each supersampled output pixel back to a sprite cell; y points down, so a positive angle is clockwise.
    grid = (np.arange(size * SUPERSAMPLE) + 0.5) / SUPERSAMPLE - size / 2
    x, y = np.meshgrid(grid, grid)
    column = np.floor((x * cos + y * sin) / scale + width / 2).astype(int)
    row = np.floor((y * cos - x * sin) / scale + height / 2).astype(int)
    inside = (row >= 0) & (row < height) & (column >= 0) & (column < width)
    row, column = np.where(inside, row, 0), np.where(inside, column, 0)
    opaque = (inside & sprite.mask[row, column]).astype(np.float32)
    colour = sprite.art[row, column].astype(np.float32) * opaque[..., None]
    alpha = cv2.resize(opaque, (size, size), interpolation=cv2.INTER_AREA)
    colour = cv2.resize(colour, (size, size), interpolation=cv2.INTER_AREA)
    return colour / np.maximum(alpha, 1e-6)[..., None], alpha
