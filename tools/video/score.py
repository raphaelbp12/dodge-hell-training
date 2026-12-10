"""Scores reported volleys against the approved Queen study (plan V52, Proof Target)."""

import json
import statistics
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.optimize import linear_sum_assignment

REPOSITORY = Path(__file__).resolve().parents[2]
STUDY = REPOSITORY / "docs" / "killer-bee-queen-study-TFclwuPtC94.json"
CATALOG = REPOSITORY / "app" / "src" / "game" / "data" / "projectiles.json"
# The plan's proof target. It is never changed to make a run pass.
TOLERANCE_FRAMES = 2
MIN_FOUND_PERCENT = 90
MAX_FALSE_PERCENT = 10
# The study stores times rounded to a microsecond, so an offset of exactly 2 frames can read up to this many seconds more.
STUDY_ROUNDING_SECONDS = 1e-6
# Cost in seconds of a forbidden match: more than all allowed offsets together, so the most events are matched first.
FORBIDDEN = 1e6

Event = tuple[str, float]  # Sprite family, video seconds.


@dataclass(frozen=True)
class Score:
    found: list[tuple[Event, float]]  # The event and the volley's offset from it, in seconds.
    missed: list[Event]
    false: list[Event]

    @property
    def passed(self) -> bool:
        events, reported = len(self.found) + len(self.missed), len(self.found) + len(self.false)
        return (
            events > 0
            and 100 * len(self.found) >= MIN_FOUND_PERCENT * events
            and 100 * len(self.false) <= MAX_FALSE_PERCENT * reported
        )


def answer_key(start: float, end: float, frame_rate: float = 30.0) -> list[Event]:
    """The study's distinct events from `start` to 2 frames after `end`; marks of one family and time are one event."""
    study = json.loads(STUDY.read_text(encoding="utf-8"))
    projectiles = json.loads(CATALOG.read_text(encoding="utf-8"))["projectiles"]
    return sorted(
        {
            (projectiles[track["attack"]["projectile"]]["appearance"], mark["timeSeconds"])
            for track in study["tracks"]
            for mark in track["marks"]
            if start <= mark["timeSeconds"] <= end + TOLERANCE_FRAMES / frame_rate
        },
        key=lambda event: (event[1], event[0]),
    )


def score(events: list[Event], volleys: list[Event], frame_rate: float) -> Score:
    found, used_events, used_volleys = [], set(), set()
    if events and volleys:
        offsets = np.array([[volley[1] - event[1] for volley in volleys] for event in events])
        same = np.array([[volley[0] == event[0] for volley in volleys] for event in events])
        allowed = same & (np.abs(offsets) <= TOLERANCE_FRAMES / frame_rate + STUDY_ROUNDING_SECONDS)
        for row, column in zip(*linear_sum_assignment(np.where(allowed, np.abs(offsets), FORBIDDEN))):
            if allowed[row, column]:
                found.append((events[row], float(offsets[row, column])))
                used_events.add(row)
                used_volleys.add(column)
    return Score(
        found,
        [event for i, event in enumerate(events) if i not in used_events],
        [volley for i, volley in enumerate(volleys) if i not in used_volleys],
    )


def describe(result: Score) -> str:
    found = Counter(event[0] for event, _ in result.found)
    missed = Counter(family for family, _ in result.missed)
    false = Counter(family for family, _ in result.false)
    lines = [f"{'family':<22}{'events':>7}{'found':>7}{'missed':>7}{'false':>7}"]
    for family in sorted(found | missed | false):
        counts = found[family], missed[family], false[family]
        lines.append(f"{family:<22}{counts[0] + counts[1]:>7}" + "".join(f"{count:>7}" for count in counts))
    counts = len(result.found), len(result.missed), len(result.false)
    lines.append(f"{'total':<22}{counts[0] + counts[1]:>7}" + "".join(f"{count:>7}" for count in counts))
    if result.found:
        lines.append(f"median offset: {1000 * statistics.median(o for _, o in result.found):+.1f} ms")
    found_share = 100 * counts[0] / max(1, counts[0] + counts[1])
    false_share = 100 * counts[2] / max(1, counts[0] + counts[2])
    lines.append(f"found {found_share:.1f}% (target at least {MIN_FOUND_PERCENT}%)")
    lines.append(f"false {false_share:.1f}% of reported volleys (target at most {MAX_FALSE_PERCENT}%)")
    for name, events in (("missed", result.missed), ("false", result.false)):
        lines += [f"{name}: {family} at {time:.3f} s" for family, time in events]
    lines.append("PASSED" if result.passed else "FAILED")
    return "\n".join(lines)
