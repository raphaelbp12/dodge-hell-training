"""Describes volleys by their bullets' angles, speed, lifetime and path, and groups repeated volleys into attacks.

Angles are degrees of atan2(y, x) in arena tiles, so they grow clockwise when the arena's y axis points down.
"""

import itertools
import math
import statistics
from collections import defaultdict
from dataclasses import dataclass, field

import numpy as np

from tracks import fit_line
from volleys import PATH_SIGHTINGS, Volley

# Largest difference in degrees between a measured gap and an exact multiple of the pattern's spacing.
SPACING_TOLERANCE = 6.0
# A volley whose widest gap exceeds this many degrees is a cone, not a ring: it has an opening.
OPENING_DEGREES = 180.0
# Sightings in each window that gives one heading of a path, and fewest windows needed to tell a path from a line.
WINDOW_SIGHTINGS = 5
MIN_WINDOWS = 3
# A path whose last heading differs from its first by more than this reverses (boomerang); by more than TURN_DEGREES it turns.
REVERSE_DEGREES = 150.0
TURN_DEGREES = 20.0
# A path is wavy when its heading swings by at least this much both ways; heading noise of a straight path is under 10.
WAVE_SWING_DEGREES = 20.0
# Rotation rates differing by one spacing per interval fit equally: the slowest is ambiguous when the next one is under
# this many times as fast.
AMBIGUOUS_RATE_RATIO = 1.5
# Fewest volleys that establish an interval; with fewer the attack is low confidence.
MIN_VOLLEYS = 3
# A gap over this many times the median gap separates two arms whose bullets fly as a fan; in phase 3 the bee shots'
# 3-bullet fans have gaps of about 8 degrees inside an arm and about 75 between arms (user, 2026-12-11).
FAN_GAP_RATIO = 3.0
# Volleys of one sprite whose gaps all lie within this share of their median gap fire on one beat. In phase 3 the blue
# volleys come every 0.41 s, one gap is 0.32 s (user, 2026-12-11: two 3-arm spirals that sometimes overlap).
CADENCE_TOLERANCE = 0.25


@dataclass(frozen=True)
class Bullet:
    angle: float  # Degrees at the start of the path.
    speed: float  # Tiles per second.
    lifetime: float | None  # Seconds from the spawn; None unless the end was seen inside the play area.
    motion: str  # "linear", "boomerang", "turning" or "wavy".


@dataclass(frozen=True)
class VolleyReport:
    family: str
    frame: float
    origin: tuple[float, float]
    bullets: list[Bullet]
    arms: int  # Bullets seen plus bullets missing from an even pattern.
    ring: bool  # Evenly spaced around the whole circle.
    spacing: float | None  # Degrees between neighbours (arm centres for fans), for a cone or an even ring.
    low_confidence: list[str] = field(default_factory=list)
    per_arm: int = 1  # Bullets each arm fires as a fan.
    arm_angles: list[float] = field(default_factory=list)  # Each fan's centre; empty when every bullet is an arm.

    def angles(self) -> list[float]:
        return self.arm_angles or [b.angle for b in self.bullets]


@dataclass(frozen=True)
class Attack:
    family: str
    arms: int
    interval: float | None  # Seconds between volleys.
    rotation: float | None  # Degrees per second, increasing angle positive; the slowest solution.
    volleys: list[VolleyReport]
    low_confidence: list[str] = field(default_factory=list)
    per_arm: int = 1


def _wrap(degrees, period=360.0):
    """Into [-period / 2, period / 2)."""
    return (degrees + period / 2) % period - period / 2


def _heading(frames, points) -> float:
    _, velocity = fit_line(frames, points)
    return math.degrees(math.atan2(velocity[1], velocity[0]))


def _motion(frames, points) -> str:
    windows = [
        _heading(frames[i : i + WINDOW_SIGHTINGS], points[i : i + WINDOW_SIGHTINGS])
        for i in range(0, len(frames) - WINDOW_SIGHTINGS + 1, WINDOW_SIGHTINGS)
    ]
    if len(windows) < MIN_WINDOWS:
        return "linear"
    steps = [_wrap(b - a) for a, b in zip(windows, windows[1:])]
    if abs(_wrap(windows[-1] - windows[0])) > REVERSE_DEGREES:
        return "boomerang"
    if sum(s for s in steps if s > 0) >= WAVE_SWING_DEGREES and -sum(s for s in steps if s < 0) >= WAVE_SWING_DEGREES:
        return "wavy"
    return "turning" if abs(sum(steps)) > TURN_DEGREES else "linear"


def _bullet(track, frame: float) -> Bullet:
    origin, velocity = fit_line(track.frames[:PATH_SIGHTINGS], track.points[:PATH_SIGHTINGS])
    angle = math.degrees(math.atan2(velocity[1], velocity[0])) % 360
    lifetime = (track.last_frame - frame) / track.frame_rate if track.end == "seen" else None
    return Bullet(angle, float(np.hypot(*velocity)) * track.frame_rate, lifetime, _motion(track.frames, track.points))


def _pattern(angles: list[float]) -> tuple[int, bool, float | None, int]:
    """Arms, whether it is a ring, the spacing and the bullets missing from an even pattern."""
    if len(angles) < 2:
        return len(angles), False, None, 0
    angles = sorted(angles)
    gaps = [b - a for a, b in zip(angles, angles[1:])] + [angles[0] + 360 - angles[-1]]
    cone = max(gaps) > OPENING_DEGREES + SPACING_TOLERANCE
    inside = gaps if not cone else [g for g in gaps if g != max(gaps)]
    spacing = min(inside) if inside else None
    if spacing is None or spacing < SPACING_TOLERANCE:
        return len(angles), False, None, 0
    steps = [g / spacing for g in inside]
    if any(abs(s - round(s)) * spacing > SPACING_TOLERANCE for s in steps):
        return len(angles), False, None, 0
    missing = sum(round(s) - 1 for s in steps)
    if missing >= len(angles):
        # As many bullets missing as seen is two patterns at once (the blue spirals' rings 30 degrees apart), not holes.
        return len(angles), False, None, 0
    if cone:
        return len(angles) + missing, False, spacing, missing
    arms = len(angles) + missing
    return arms, abs(360 / arms - spacing) <= SPACING_TOLERANCE, spacing, missing


def _fans(angles: list[float]) -> tuple[list[float], int] | None:
    """Each arm's centre and the bullets per arm when the bullets gather in at least two separate fans, else None."""
    if len(angles) < 4:
        return None
    angles = sorted(a % 360 for a in angles)
    gaps = [b - a for a, b in zip(angles, angles[1:])] + [angles[0] + 360 - angles[-1]]
    limit = FAN_GAP_RATIO * statistics.median(gaps)
    cuts = [i for i, g in enumerate(gaps) if g > limit]
    if len(cuts) < 2:
        return None
    # Each fan runs from the bullet after one wide gap to the bullet before the next.
    fans = [[angles[(j + 1 + k) % len(angles)] for k in range((i - j) % len(angles))] for j, i in zip(cuts, cuts[1:] + cuts[:1])]
    per_arm = max(len(f) for f in fans)
    if per_arm < 2:
        return None
    return [(f[0] + statistics.fmean(_wrap(a - f[0]) for a in f)) % 360 for f in fans], per_arm


def describe_volley(volley: Volley, unreliable_frames=frozenset()) -> VolleyReport:
    bullets = [_bullet(t, volley.frame) for t in volley.tracks]
    fans = _fans([b.angle for b in bullets])
    centres, per_arm = fans if fans else ([], 1)
    arms, ring, spacing, missing = _pattern(centres or [b.angle for b in bullets])
    if fans:
        missing = arms * per_arm - len(bullets)
    reasons = []
    if not volley.tracks:
        reasons.append("bullets are not told apart (dense wave)")
    if missing:
        reasons.append(f"{missing} bullet(s) missing from an even pattern")
    start = round(volley.frame)
    if any(f in unreliable_frames for f in range(start, start + PATH_SIGHTINGS)):
        reasons.append("camera estimate unreliable near the spawn")
    return VolleyReport(volley.family, volley.frame, volley.origin, bullets, arms, ring, spacing, reasons, per_arm, centres)


def _phases(angles: list[float], period: float, count: int) -> list[float] | None:
    """The `count` places (modulo `period`) that the angles gather in, or None when they gather in more."""
    places = []
    for angle in sorted(a % period for a in angles):
        if places and abs(_wrap(angle - places[-1], period)) <= SPACING_TOLERANCE:
            continue
        places.append(angle)
    if len(places) > 1 and abs(_wrap(places[0] - places[-1], period)) <= SPACING_TOLERANCE:
        places.pop()
    if len(places) > count:
        return None
    return places + places[: count - len(places)] if places else None


def _rotation(group: list[VolleyReport], times: list[float], arms: int | None = None) -> tuple[list[float | None], int, list[str]]:
    """One rotation rate per attack in a group of volleys with one arm count, the attacks' arm count, and reasons."""
    arms = arms or group[0].arms
    if group[0].spacing is not None and not group[0].ring and all(not r.ring and r.spacing for r in group):
        # A cone has one orientation, so its centre's turn is unambiguous.
        centres = [r.bullets[0].angle + statistics.fmean(_wrap(x.angle - r.bullets[0].angle) for x in r.bullets) for r in group]
        steps = [_wrap(b - a) for a, b in zip(centres, centres[1:])]
        return [_slope(np.cumsum([0, *steps]), times)], arms, []
    for s in (d for d in range(1, arms // 2 + 1) if arms % d == 0):
        period = 360.0 * s / arms
        placed = [_phases(r.angles(), period, s) for r in group]
        if None in placed:
            continue
        chains = [[p] for p in placed[0]]
        steps = []
        for after in placed[1:]:
            # Each arm is expected one more of its last step on, so two spirals that cross keep their own arms.
            last = steps[-1] if steps else [0.0] * len(chains)
            before = [chain[-1] + step for chain, step in zip(chains, last)]
            best = min(
                itertools.permutations(after),
                key=lambda order: sum(abs(_wrap(b - a, period)) for a, b in zip(before, order)),
            )
            # The prediction only chooses which place is whose; the step is measured from the arm's last place.
            steps.append([_wrap(b - chain[-1], period) for chain, b in zip(chains, best)])
            for chain, step in zip(chains, steps[-1]):
                chain.append(chain[-1] + step)
        rates = [_slope(chain, times) for chain in chains]
        reasons = []
        if steps:
            gap = statistics.median(b - a for a, b in zip(times, times[1:]))
            for i in range(s):
                slow = abs(statistics.median(abs(step[i]) for step in steps))
                if slow > 0 and (period - slow) / slow < AMBIGUOUS_RATE_RATIO:
                    reasons.append(f"rotation {rates[i]:.1f} deg/s fits as well as {rates[i] - math.copysign(period / gap, rates[i]):.1f}")
        return rates, arms // s, reasons
    return [None], arms, ["angles follow no rotation rate"]


def _slope(values, times) -> float | None:
    return float(fit_line(times, [(v, 0.0) for v in values])[1][0]) if len(times) > 1 else None


def _merge_beats(groups: dict, frame_rate: float) -> dict:
    """Joins the groups of one sprite whose volleys together fire on one beat, when their angles then fit rotation rates:
    spirals that overlap at times give volleys of different bullet counts but are one attack."""
    families = defaultdict(list)
    for key in groups:
        families[key[0]].append(key)
    for family, keys in families.items():
        merged = sorted((r for k in keys for r in groups[k]), key=lambda r: r.frame)
        times = [r.frame / frame_rate for r in merged]
        gaps = [b - a for a, b in zip(times, times[1:])]
        if len(keys) < 2 or len(merged) < MIN_VOLLEYS:
            continue
        beat = statistics.median(gaps)
        if any(abs(g - beat) > CADENCE_TOLERANCE * beat for g in gaps):
            continue
        arms = max(len(r.angles()) for r in merged)
        if arms < 2 or _rotation(merged, times, arms)[0][0] is None:
            continue
        for k in keys:
            del groups[k]
        groups[(family, arms, 1, 0)] = merged
    return groups


def group_attacks(reports: list[VolleyReport], frame_rate: float) -> list[Attack]:
    groups = defaultdict(list)
    for report in sorted(reports, key=lambda r: r.frame):
        cone = report.spacing is not None and not report.ring and report.arms == len(report.bullets) and report.spacing
        groups[(report.family, report.arms, report.per_arm, round(cone / 5) if cone else 0)].append(report)
    groups = _merge_beats(groups, frame_rate)
    attacks = []
    for (family, arms, per_arm, _), group in groups.items():
        times = [r.frame / frame_rate for r in group]
        interval = statistics.median(b - a for a, b in zip(times, times[1:])) if len(group) > 1 else None
        reasons = [f"{len(group)} volley(s): too few to establish an interval"] if len(group) < MIN_VOLLEYS else []
        if sum(1 for r in group if r.low_confidence):
            reasons.append(f"{sum(1 for r in group if r.low_confidence)} volley(s) are low confidence")
        if len(group) > 1 and arms > 1:
            rates, each, more = _rotation(group, times, arms)
        else:
            rates, each, more = [None], arms, []
        attacks += [Attack(family, each, interval, rate, group, reasons + more, per_arm) for rate in rates]
    return sorted(attacks, key=lambda a: (a.volleys[0].frame, a.family))
