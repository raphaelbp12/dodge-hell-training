"""Reads the boss's health text and bar colour from a frame (plan V52 step 153.4). No OCR package: digit images cut from the video."""

import re
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

# Weakest correlation of a digit image with the text for the digit to count (checked on phase 3 footage).
MIN_GLYPH_SCORE = 0.5
# Brightness of the grey strip that counts as text, and the offsets from the expected place at which the next glyph is searched.
INK_LEVEL = 170
SEARCH = range(-1, 4)
# A reading that differs by more than this from both neighbours' level is a one-frame jump: above the 1,000 a `K` reading rounds to.
MAX_JUMP = 2000
# Rows and columns of the health rectangle that hold the text strip and the bar fill left of the text, as offsets in pixels.
TEXT_ROWS = (7, 26)
TEXT_COLUMNS = (5, 145)
FILL_ROWS = (8, 25)
FILL_COLUMNS = (8, 28)
# Hue bounds (OpenCV degrees halved, 0-179) of the colour names: the ordinary colour wheel, not tuned on footage.
HUES = ((6, "red"), (18, "orange"), (35, "yellow"), (85, "green"), (100, "cyan"), (130, "blue"), (170, "purple"), (180, "red"))
MIN_SATURATION, MIN_VALUE = 80, 60
_TEXT = re.compile(r"(\d+)(K?)/(\d+)(K?)")


@dataclass(frozen=True)
class Reading:
    value: int
    maximum: int
    exact: bool  # False when the value was printed with `K`: right to 1,000 only.


def parse_health(text: str) -> Reading | None:
    match = _TEXT.fullmatch(text)
    if not match:
        return None
    value, value_k, maximum, maximum_k = match.groups()
    return Reading(int(value) * (1000 if value_k else 1), int(maximum) * (1000 if maximum_k else 1), not value_k)


def read_text(strip: np.ndarray, templates: dict[str, list[np.ndarray]]) -> str:
    """The glyphs of `templates` read left to right from the grey strip: each next glyph is the best match just after the last."""
    strip = strip.astype(np.float32)
    ink = np.nonzero(strip.max(axis=0) >= INK_LEVEL)[0]
    if not len(ink):
        return ""
    # Every variant of a glyph (cut at another sub-pixel position and background) is matched; (score at each column, glyph, width).
    scores = [
        (cv2.matchTemplate(strip, image.astype(np.float32), cv2.TM_CCOEFF_NORMED).max(axis=0), glyph, image.shape[1])
        for glyph, images in templates.items()
        for image in images
    ]
    text, x = "", int(ink[0]) - 1
    while x < ink[-1] - 2:
        best = max(
            ((s[x + dx], glyph, x + dx, width) for s, glyph, width in scores for dx in SEARCH if 0 <= x + dx < len(s)),
            default=(0, "", x, 0),
        )
        if best[0] < MIN_GLYPH_SCORE:
            break
        text += best[1]
        x = best[2] + best[3] - 1
    return text


def clean(readings: list[tuple[float, Reading | None]]) -> list[tuple[float, Reading]]:
    """Unreadable frames and one-frame jumps removed; a change that lasts is kept."""
    parsed = [(t, r) for t, r in readings if r is not None]
    kept = []
    for i, (t, r) in enumerate(parsed):
        before = kept[-1][1].value if kept else None
        after = parsed[i + 1][1].value if i + 1 < len(parsed) else None
        if before is not None and after is not None and abs(r.value - before) > MAX_JUMP and abs(after - before) <= MAX_JUMP:
            continue
        kept.append((t, r))
    return kept


def colour_name(bgr) -> str | None:
    hue, saturation, value = cv2.cvtColor(np.uint8([[np.round(bgr)]]), cv2.COLOR_BGR2HSV)[0, 0]
    if saturation < MIN_SATURATION or value < MIN_VALUE:
        return None
    return next(name for limit, name in HUES if hue < limit)


def text_strip(frame: np.ndarray, rect) -> np.ndarray:
    """The grey image the digits are matched on: the lower of red and green, high only in the yellow text."""
    x, y, _, _ = rect
    part = frame[y + TEXT_ROWS[0] : y + TEXT_ROWS[1], x + TEXT_COLUMNS[0] : x + TEXT_COLUMNS[1]]
    return np.minimum(part[..., 1], part[..., 2])


def bar_colour(frame: np.ndarray, rect) -> str | None:
    x, y, _, _ = rect
    fill = frame[y + FILL_ROWS[0] : y + FILL_ROWS[1], x + FILL_COLUMNS[0] : x + FILL_COLUMNS[1]]
    return colour_name(fill.reshape(-1, 3).mean(axis=0))


# Digit images are cut from phase 3 footage (340.833-358.833 s): (video second, the text shown then). All ten digits, `/` and `K` appear.
CUT_FRAMES = ((340.9, "84098/113K"), (348.0, "80928/113K"), (352.0, "76627/113K"), (356.0, "72583/113K"), (358.8, "68025/113K"))
# First column and width in the text strip of each character of a ten-character text, and the rows kept.
CUT_BOXES = ((29, 10), (37, 10), (47, 10), (57, 10), (66, 10), (75, 8), (84, 6), (90, 6), (95, 9), (103, 11))
CUT_ROWS = (1, 18)


def cut_templates(strips: list[tuple[np.ndarray, str]]) -> dict[str, list[np.ndarray]]:
    """Every cut of every character from texts of ten characters: one text's cut is not the others' sub-pixel position."""
    cuts = {}
    for strip, text in strips:
        for char, (x, width) in zip(text, CUT_BOXES):
            cuts.setdefault(char, []).append(strip[CUT_ROWS[0] : CUT_ROWS[1], x : x + width].copy())
    return cuts


DIGITS = Path(__file__).parent / "local" / "digits"


def _file(char: str) -> str:
    return "slash.png" if char == "/" else f"{char}.png"


def save_templates(templates: dict[str, list[np.ndarray]]) -> None:
    DIGITS.mkdir(parents=True, exist_ok=True)
    for old in DIGITS.glob("*.png"):
        old.unlink()
    for char, images in templates.items():
        for n, image in enumerate(images):
            cv2.imwrite(str(DIGITS / f"{'slash' if char == '/' else char}-{n}.png"), image)


def load_templates() -> dict[str, list[np.ndarray]]:
    found = {
        char: [cv2.imread(str(f), cv2.IMREAD_GRAYSCALE) for f in sorted(DIGITS.glob(f"{'slash' if char == '/' else char}-*.png"))]
        for char in "0123456789K/"
    }
    missing = [char for char, images in found.items() if not images]
    if missing:
        raise FileNotFoundError(f"no digit images for {missing} in {DIGITS}: run `extract.py digits`")
    return found
