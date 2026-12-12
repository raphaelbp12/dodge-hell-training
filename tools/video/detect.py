"""Sprite detection in single frames: candidates by palette colour, confirmed by shape over rotation."""

import hashlib
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

from sprites import Sprite, render

UNKNOWN = "unknown"

# Colour distances are Euclidean in 8-bit BGR.
# Largest distance from a palette colour that still makes a pixel a candidate: video compression moves the balls' colours by about 50.
PALETTE_DISTANCE = 60.0
# Distance at which a pixel stops supporting a sprite: twice the compression error, below the distance between two families' colours.
MATCH_DISTANCE = 120.0
# A palette colour darker than this (its brightest channel) also matches outlines and the void, so it selects no candidate.
DARK_CHANNEL = 70
# Bits kept per channel in the palette lookup table: steps of 8, far below PALETTE_DISTANCE.
LOOKUP_BITS = 5
# A palette colour whose pixels cover more than this share of the play area is the floor's colour, so it selects no candidate:
# 5% of the Queen's play area is 60 balls of one colour.
BACKGROUND_SHARE = 0.05
# Share of a sprite's selectable pixels that must be present: an overlapped sprite shows about half.
CANDIDATE_SHARE = 0.4
# Degrees between drawn rotations: steps of 15 missed bee shots, whose cells are 4 px wide.
ANGLE_STEP_DEGREES = 10
# Drawn sizes as shares of the sprite's nominal size: the Queen footage fits its yellow balls at 0.81-0.85 and red and blue at 1.
SIZE_FACTORS = (1.0, 0.84)
# Standard deviation in pixels of the video's blur: the fits of red and blue balls preferred 1 and of yellow balls 1.8.
VIDEO_BLUR_PX = 1.2
# Sample points per template: about 3 points in each native pixel of a ball.
TEMPLATE_POINTS = 160
# The first pass over all rotations uses every second sample point: every fourth chose wrong places between close bee shots.
COARSE_STRIDE = 2
# Best rotations of the first pass searched closely at each candidate: one candidate can cover two bee shots of a fan.
REFINED_TURNS = 3
# Distance in pixels outside the sprite's edge where the background is sampled: beyond the blur of compression.
OUTLINE_GAP_PX = 3
# Weight of background points that still look like the sprite, so a large area of one colour is not a sprite.
OUTLINE_WEIGHT = 0.3
# Pixels searched around a candidate in each direction: the palette centre of an overlapped sprite is off by a few pixels.
SHIFT_PX = 6
# Channel value of a pixel outside the play area or in an ignore area: farther than MATCH_DISTANCE from every colour.
HIDDEN_VALUE = 1e4
# Smallest accepted score, from 0 to 1.
MIN_SCORE = 0.5
# Measured scores that count as MIN_SCORE for sprites whose small black and white cells the video blurs into each other.
# In the proof window real bee shots score 0.42-0.59, and nothing in 67 frames without bee shots scores above 0.38.
FINE_SPRITE_SCORES = {"bee-shot": 0.42}
# Smallest score of a weak detection. It proves nothing alone; many of them on one growing ring are a dense wave.
# The overlapping bullets of the Queen's glaive waves score 0.3-0.4.
WEAK_SCORE = 0.3
# Smallest area in pixels of a weak bomb detection: the first visible part of a throw, above single-pixel noise.
SPECK_AREA_PX = 4
# A bomb is drawn as a trail of outlined squares in one pure colour, not as its wiki icon, so it is found by its trail.
# Largest distance from the bomb's pure colour: white bombs measure at least 225 in every channel.
BOMB_DISTANCE = 55.0
# When another sprite has the bomb's colour, the smallest share of a trail's pixels within BOMB_PURE_STEP per channel of it.
# Merged bee wings (242 in every channel) reach 0.12 and 90% of white trails exceed 0.11; missing one frame does not end a track.
BOMB_PURE_STEP = 10
BOMB_PURE_SHARE = 0.1
# Pixels closed between two squares of a trail: wider than the dark outline between them.
BOMB_CLOSE_PX = 5
# Limits of a trail's area in square tiles and of its width and length in tiles. Measured on trails in the proof window:
# 0.10-0.31 square tiles, 0.23-0.34 wide, 0.54-0.97 long, and up to 1.43 long late in a throw (frame 10379).
# The Queen's wings are narrower and bee wings have less area.
BOMB_AREA_TILES = (0.10, 0.37)
BOMB_WIDTH_TILES = (0.2, 0.45)
BOMB_LENGTH_TILES = (0.45, 1.6)
# Sprites found by colour on a moving object instead of by shape: video compression breaks each of these glaives into a
# few scattered squares of its colour (Queen phase 4, 362.967 s), so its shape never matches. The test of a BGR pixel:
# blue glaives measure blue above both other channels by 40 or more; red glaives red above 2 x green + blue by 60 or
# more. The orange floor passes neither test for blue, and passes the red one only where it does not move.
# Purple player shots also have blue above both other channels, but red far above green: their pixels measure red - green
# of 80-100 in frame 10896 of the Queen, the blue glaives' 90th percentile 22-25 and 97th 33-64.
BLUE_MAX_RED_OVER_GREEN = 50
COLOUR_SPRITES = {
    "blue-glaive": lambda b, g, r: (b - np.maximum(g, r) >= 40) & (r - g < BLUE_MAX_RED_OVER_GREEN),
    "red-glaive": lambda b, g, r: r - 2 * g - b >= 60,
}
# Moving specks of one colour this close in pixels are one object: a red glaive's specks are about 2-6 pixels apart.
COLOUR_CLOSE_PX = 7
# Fewest moving pixels of the colour in one object: fewer is compression noise.
COLOUR_PIXELS = 10
# Objects of one colour whose centres are closer than this in pixels are one glaive (about 0.7 tile, below a glaive's
# 0.78-tile width): frame 10896 of the Queen marked each blue glaive about 3 times, 13-17 pixels apart. A red object this
# close to a blue one is compression's red fringe on the blue glaive's specks.
COLOUR_MERGE_PX = 24
# Two detections closer than this share of the smaller sprite's width are one object.
SAME_OBJECT_SHARE = 0.4
# A smaller sprite whose centre is within this share of a larger sprite's width is a part of it: a ball's corners reach 0.63.
PART_SHARE = 0.65
# A sprite is clearly smaller below this share of the other's width: a small stinger is 0.37 of a ball, a glaive 0.78.
SMALLER_SHARE = 0.7


@dataclass(frozen=True)
class Detection:
    frame: int
    family: str
    x: float  # Video pixels.
    y: float
    angle: float  # Clockwise video degrees; a symmetric sprite reports its smallest equivalent angle.
    score: float


@dataclass(frozen=True)
class _Template:
    angle: float
    offsets: np.ndarray  # Points x (row, column).
    colours: np.ndarray  # Points x BGR.
    outline: np.ndarray  # Points x (row, column), just outside the sprite.
    outline_colours: np.ndarray  # The nearest sprite colour of each outline point.


def _spread(points: np.ndarray, count: int) -> np.ndarray:
    return points[np.linspace(0, len(points) - 1, min(count, len(points))).astype(int)]


def _template(sprite: Sprite, scale: float, angle: float) -> _Template:
    colour, alpha = render(sprite, scale, angle)
    soft = np.maximum(cv2.GaussianBlur(alpha, (0, 0), VIDEO_BLUR_PX), 1e-6)
    colour = cv2.GaussianBlur(colour * alpha[..., None], (0, 0), VIDEO_BLUR_PX) / soft[..., None]
    colour = np.pad(colour, ((OUTLINE_GAP_PX,) * 2, (OUTLINE_GAP_PX,) * 2, (0, 0)))
    solid = np.pad(alpha, OUTLINE_GAP_PX) > 0.5
    half = solid.shape[0] // 2
    distance, labels = cv2.distanceTransformWithLabels(
        (~solid).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL
    )
    inside = _spread(np.argwhere(solid), TEMPLATE_POINTS)
    outside = _spread(np.argwhere((distance > OUTLINE_GAP_PX - 1) & (distance <= OUTLINE_GAP_PX)), TEMPLATE_POINTS // 2)
    nearest = np.zeros((labels.max() + 1, 3), np.float32)
    nearest[labels[solid]] = colour[solid]
    return _Template(
        angle, inside - half, colour[tuple(inside.T)], outside - half, nearest[labels[tuple(outside.T)]]
    )


def _period(sprite: Sprite) -> int:
    """Degrees after which the sprite's outline repeats."""
    mask = sprite.mask
    if mask.shape[0] == mask.shape[1] and np.array_equal(mask, np.rot90(mask)):
        return 90
    return 180 if np.array_equal(sprite.art * mask[..., None], (sprite.art * mask[..., None])[::-1, ::-1]) else 360


class _Family:
    def __init__(self, sprite: Sprite, scale: float):
        self.name = sprite.name
        self.min_score = FINE_SPRITE_SCORES.get(sprite.name, MIN_SCORE)
        self.templates = [
            _template(sprite, scale * factor, angle)
            for factor in SIZE_FACTORS
            for angle in range(0, _period(sprite), ANGLE_STEP_DEGREES)
        ]
        _, alpha = render(sprite, scale, 0)
        self.width = 2 * np.sqrt((alpha > 0.5).sum() / np.pi)
        palette, counts = np.unique(sprite.art[sprite.mask], axis=0, return_counts=True)
        bright = palette.max(axis=1) >= DARK_CHANNEL
        palette = palette[bright].astype(np.float32)
        self.colour_areas = (counts / counts.sum())[bright] * (alpha > 0.5).sum()
        # The nearest palette colour of every coarse colour, or the number of palette colours when none is near.
        step = 256 >> LOOKUP_BITS
        axis = np.arange(step // 2, 256, step, dtype=np.float32)
        coarse = np.stack(np.meshgrid(axis, axis, axis, indexing="ij"), axis=-1).reshape(-1, 1, 3)
        distance = np.linalg.norm(coarse - palette[None], axis=2)
        self.lookup = np.where(distance.min(axis=1) <= PALETTE_DISTANCE, distance.argmin(axis=1), len(palette)).astype(np.uint8)


class Detector:
    def __init__(self, sprites: dict[str, Sprite], pixels_per_tile: float, play_area=None, ignore_areas=()):
        self.play_area = play_area
        self.ignore_areas = ignore_areas
        self.scale = pixels_per_tile
        self.families = [_Family(s, pixels_per_tile) for s in sprites.values() if not s.is_bomb]
        reach = [np.abs(t.outline).max() for family in self.families for t in family.templates]
        self.margin = int(max(reach, default=0)) + SHIFT_PX + 3
        self.bombs = {}
        for sprite in sprites.values():
            if sprite.is_bomb:
                colours = np.unique(sprite.art[sprite.mask], axis=0)
                colour = colours[colours.max(axis=1).argmax()].astype(np.float32)
                shared = any(
                    np.linalg.norm(other.art[other.mask] - colour, axis=1).min() <= BOMB_DISTANCE
                    for other in sprites.values()
                    if not other.is_bomb
                )
                self.bombs[sprite.name] = (colour, BOMB_PURE_SHARE if shared else 0.0)

    def detect(self, frame: np.ndarray, number: int, weak: bool = False, minimum: float | None = None) -> list[Detection]:
        """The frame's sprites. With `weak`, also those scoring below MIN_SCORE, for the search of dense waves.
        `minimum` replaces both limits for the sprites (an enemy's one pose scores low while it animates)."""
        left, top, width, height = self.play_area or (0, 0, frame.shape[1], frame.shape[0])
        area = frame[top : top + height, left : left + width]
        visible = np.ones((height, width), bool)
        for x, y, w, h in self.ignore_areas:
            visible[max(0, y - top) : max(0, y + h - top), max(0, x - left) : max(0, x + w - left)] = False
        coarse = area.astype(np.int32) >> (8 - LOOKUP_BITS)
        coarse = (coarse[..., 0] << 2 * LOOKUP_BITS) | (coarse[..., 1] << LOOKUP_BITS) | coarse[..., 2]
        padded = self._padded(area, visible)
        found = []
        for family in self.families:
            nearest = family.lookup[coarse]
            shares = np.bincount(nearest[visible], minlength=len(family.colour_areas) + 1)[:-1] / visible.size
            selects = shares <= BACKGROUND_SHARE
            if not selects.any():
                continue
            chosen = (np.append(selects, False)[nearest] & visible).astype(np.float32)
            places = self._candidates(chosen, family, family.colour_areas[selects].sum())
            if len(places):
                found += self._confirm(padded, places, family, minimum or (WEAK_SCORE if weak else MIN_SCORE))
        return [
            Detection(number, family.name, float(x + left), float(y + top), float(angle), float(score))
            for score, y, x, angle, family in self._distinct(found)
        ] + [
            Detection(number, name, x + left, y + top, angle, score)
            for name, (colour, pure_share) in self.bombs.items()
            for x, y, angle, score in self._trails(area, visible, colour, pure_share)
            if weak or score >= MIN_SCORE
        ]

    def _trails(self, area, visible, colour, pure_share):
        """Trails of a bomb's colour, scored from MIN_SCORE to 1, and every other speck of it with a score of 0."""
        chosen = (np.linalg.norm(area.astype(np.float32) - colour, axis=2) <= BOMB_DISTANCE) & visible
        closed = cv2.morphologyEx(
            chosen.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((BOMB_CLOSE_PX, BOMB_CLOSE_PX), np.uint8)
        )
        _, labels, stats, centres = cv2.connectedComponentsWithStats(closed, connectivity=8)
        low, high = (limit * self.scale**2 for limit in BOMB_AREA_TILES)
        for label in range(1, len(stats)):
            size = stats[label, cv2.CC_STAT_AREA]
            if size < SPECK_AREA_PX:
                continue
            angle = score = 0.0
            if low <= size <= high:
                rows, columns = np.nonzero(labels == label)
                variances, axes = np.linalg.eigh(np.cov(np.stack([columns, rows])))
                width, length = np.sqrt(12 * variances) / self.scale  # Sides of a rectangle with these variances.
                own = area[rows, columns][chosen[rows, columns]]
                if (
                    BOMB_WIDTH_TILES[0] <= width <= BOMB_WIDTH_TILES[1]
                    and BOMB_LENGTH_TILES[0] <= length <= BOMB_LENGTH_TILES[1]
                    and (np.abs(own - colour).max(axis=1) <= BOMB_PURE_STEP).mean() >= pure_share
                ):
                    angle = float(np.degrees(np.arctan2(axes[1, 1], axes[0, 1])) % 180)
                    score = float(MIN_SCORE + (1 - MIN_SCORE) * chosen[rows, columns].mean())
            yield float(centres[label][0]), float(centres[label][1]), angle, score

    @staticmethod
    def _candidates(chosen: np.ndarray, family: _Family, area: float) -> np.ndarray:
        size = max(3, int(round(family.width)) | 1)
        count = cv2.boxFilter(chosen, -1, (size, size), normalize=False, borderType=cv2.BORDER_CONSTANT)
        count = cv2.GaussianBlur(count, (0, 0), 1.5)
        # Peaks a quarter of a sprite apart: half a sprite merged the three bee shots of a fan, 0.8 of a sprite apart.
        reach = max(3, size // 4 | 1)
        peak = (count >= cv2.dilate(count, np.ones((reach, reach)))) & (count >= CANDIDATE_SHARE * area)
        _, _, _, centres = cv2.connectedComponentsWithStats(peak.astype(np.uint8), connectivity=8)
        return np.round(centres[1:, ::-1]).astype(int)

    def _padded(self, area, visible) -> np.ndarray:
        """The area with a margin, so that no template needs a bounds check; hidden pixels support no colour."""
        margin = self.margin
        padded = np.full((area.shape[0] + 2 * margin, area.shape[1] + 2 * margin, 3), HIDDEN_VALUE, np.float32)
        padded[margin:-margin, margin:-margin][visible] = area[visible]
        return padded

    def _score(self, padded, places, template, stride=1) -> np.ndarray:
        row_size = padded.shape[1]
        pixels = padded.reshape(-1, 3)
        starts = (places[:, 0] + self.margin) * row_size + places[:, 1] + self.margin

        def support(offsets, colours):
            offsets, colours = offsets[::stride], colours[::stride]
            values = pixels.take(starts[:, None] + offsets[:, 0] * row_size + offsets[:, 1], axis=0)
            values -= colours
            distance = np.sqrt(np.einsum("spc,spc->sp", values, values))
            return np.maximum(0, 1 - distance / MATCH_DISTANCE).mean(axis=1)

        return support(template.offsets, template.colours) - OUTLINE_WEIGHT * support(
            template.outline, template.outline_colours
        )

    def _confirm(self, padded, places, family, min_score) -> list[tuple]:
        # Coarse: every rotation on a 3 px grid; fine: the best rotation's neighbouring pixels.
        steps = np.arange(-SHIFT_PX, SHIFT_PX + 1, 3)
        grid = np.stack(np.meshgrid(steps, steps, indexing="ij"), axis=-1).reshape(-1, 2)
        spots = (places[:, None] + grid[None]).reshape(-1, 2)
        scores = np.stack([self._score(padded, spots, t, COARSE_STRIDE) for t in family.templates])
        scores = scores.reshape(len(family.templates), len(places), len(grid))
        near = np.stack(np.meshgrid(*[np.arange(-2, 3)] * 2, indexing="ij"), axis=-1).reshape(-1, 2)
        found = []
        for index, place in enumerate(places):
            coarse = scores[:, index]
            for turn in np.argsort(-coarse.max(axis=1))[:REFINED_TURNS]:
                shift = coarse[turn].argmax()
                if coarse[turn, shift] < MIN_SCORE / 2:
                    break
                template = family.templates[turn]
                options = place + grid[shift] + near
                fine = self._score(padded, options, template)
                best = fine.argmax()
                if fine[best] >= min(min_score, family.min_score):
                    score = min(1.0, fine[best] * MIN_SCORE / family.min_score)
                    found.append((score, *options[best], template.angle, family))
        return found

    @staticmethod
    def _distinct(found: list[tuple]) -> list[tuple]:
        """The best detection of each object. A weak one rules out only weaker ones of its own family."""

        def reach(family, other):
            same = SAME_OBJECT_SHARE * min(family.width, other.width)
            # Sprites of nearly one size can overlap; only a clearly smaller one can be a part.
            return max(same, PART_SHARE * other.width) if family.width < SMALLER_SHARE * other.width else same

        kept = []
        # Strong before weak; then the sprite that explains more of the picture.
        for item in sorted(found, key=lambda item: (item[0] < MIN_SCORE, -item[0] * item[4].width)):
            _, y, x, _, family = item
            if all(
                np.hypot(x - other[2], y - other[1]) > reach(family, other[4])
                for other in kept
                if other[0] >= MIN_SCORE or other[4] is family
            ):
                kept.append(item)
        return kept


def colour_objects(frame: np.ndarray, moving: np.ndarray, names) -> list[tuple[str, float, float]]:
    """Name and centre of every group of moving pixels with the colour of a colour sprite among `names`, the sprites
    this phase can show. Only moving pixels count, because the floor shares the red glaive's colour."""
    b, g, r = (frame[..., i].astype(np.int32) for i in range(3))
    found = []
    for name, test in COLOUR_SPRITES.items():
        if name not in (names or ()):
            continue
        chosen = (test(b, g, r) & moving).astype(np.uint8)
        closed = cv2.morphologyEx(chosen, cv2.MORPH_CLOSE, np.ones((COLOUR_CLOSE_PX, COLOUR_CLOSE_PX), np.uint8))
        count, labels = cv2.connectedComponents(closed, connectivity=8)
        parts = []
        for label in range(1, count):
            rows, columns = np.nonzero((labels == label) & (chosen > 0))
            parts.append((len(rows), columns.sum(), rows.sum()))
        # The largest part takes every part whose centre is near its own, without chaining, so a fan's glaives stay apart.
        parts.sort(key=lambda part: -part[0])
        while parts:
            size, xs, ys = parts.pop(0)
            near = [i for i, p in enumerate(parts) if np.hypot(p[1] / p[0] - xs / size, p[2] / p[0] - ys / size) < COLOUR_MERGE_PX]
            joined = [parts[i] for i in near]
            parts = [p for i, p in enumerate(parts) if i not in near]
            size, xs, ys = size + sum(p[0] for p in joined), xs + sum(p[1] for p in joined), ys + sum(p[2] for p in joined)
            # shortcut: the Queen's red damage numbers pass as red glaives (their green, 16-18, is as low as the
            # glaives' at spawn, so a colour limit loses red waves); tell them apart by their slow upward motion if needed.
            if size >= COLOUR_PIXELS:
                found.append((name, float(xs / size), float(ys / size)))
    blues = [(x, y) for name, x, y in found if name == "blue-glaive"]
    return [
        (name, x, y)
        for name, x, y in found
        if name != "red-glaive" or all(np.hypot(x - bx, y - by) >= COLOUR_MERGE_PX for bx, by in blues)
    ]


def cache_key(video: Path, inputs: list[Path], frames: tuple) -> str:
    """Every byte that can change a detection. The settings are constants, so the modules' sources are inputs."""
    digest = hashlib.sha256(repr(frames).encode())
    for path in [video, *inputs]:
        digest.update(path.name.encode())
        with path.open("rb") as file:
            digest.update(hashlib.file_digest(file, "sha256").digest())
    return digest.hexdigest()[:16]
