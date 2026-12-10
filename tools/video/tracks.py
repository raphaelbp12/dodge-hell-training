"""Links camera-corrected detections into tracks. Plain data: positions are arena tiles and no pixels are read."""

import math
from collections import defaultdict
from dataclasses import dataclass, field

import numpy as np
from scipy.optimize import linear_sum_assignment

# Fastest object followed, in tiles per second: above the catalog's fastest Queen bullet (the red glaive, 14).
MAX_SPEED = 17.0
# Largest distance in tiles from a moving track's predicted position: half a ball, more than the position noise.
PREDICTION_GATE_TILES = 0.4
# Extra distance per hidden frame, because the prediction gets worse.
GATE_GROWTH_TILES = 0.03
# Longest gap that is bridged: about the time one ball needs to cross another at a relative speed of 6 tiles/s.
MAX_GAP_FRAMES = 6
# Sightings used to predict the next position, so a turning bullet is followed along its present direction.
PREDICTION_SIGHTINGS = 6
# Distance in tiles to another object at which an ended track may be covered by it: one ball's width.
COVER_TILES = 0.9
# Cost that no accepted link reaches; costs of accepted links are at most 2.
FORBIDDEN = 1e6


@dataclass(frozen=True)
class Sighting:
    frame: int
    family: str
    x: float  # Arena tiles.
    y: float
    score: float


@dataclass
class Track:
    family: str
    frames: list[int] = field(default_factory=list)
    points: list[tuple[float, float]] = field(default_factory=list)
    end: str = "seen"  # "seen", "hidden" or "outside"
    origin: np.ndarray = None  # Fitted position at frame 0 of the video, in tiles.
    velocity: np.ndarray = None  # Fitted, in tiles per frame.
    frame_rate: float = 30.0

    @property
    def first_frame(self) -> int:
        return self.frames[0]

    @property
    def last_frame(self) -> int:
        return self.frames[-1]

    @property
    def speed(self) -> float:
        """Tiles per second."""
        return float(np.hypot(*self.velocity)) * self.frame_rate

    @property
    def direction_degrees(self) -> float:
        return math.degrees(math.atan2(self.velocity[1], self.velocity[0])) % 360

    def at(self, frame: float) -> np.ndarray:
        return self.origin + self.velocity * frame

    def fit(self) -> None:
        self.origin, self.velocity = fit_line(self.frames, self.points)


def fit_line(frames, points) -> tuple[np.ndarray, np.ndarray]:
    frames, points = np.asarray(frames, float), np.asarray(points, float)
    centre, middle = frames.mean(), points.mean(axis=0)
    spread = ((frames - centre) ** 2).sum()
    velocity = (frames - centre) @ (points - middle) / spread if spread else np.zeros(2)
    return middle - velocity * centre, velocity


def _link_cost(track: Track, frame: int, places: np.ndarray, frame_rate: float) -> np.ndarray:
    gap = frame - track.last_frame
    if len(track.frames) == 1:
        # No direction yet: any reachable place, at a higher cost than a predicted one.
        distance = np.linalg.norm(places - track.points[0], axis=1)
        reach = MAX_SPEED / frame_rate * gap
        return np.where(distance <= reach, 1 + distance / reach, FORBIDDEN)
    origin, velocity = fit_line(track.frames[-PREDICTION_SIGHTINGS:], track.points[-PREDICTION_SIGHTINGS:])
    distance = np.linalg.norm(places - (origin + velocity * frame), axis=1)
    gate = PREDICTION_GATE_TILES + GATE_GROWTH_TILES * (gap - 1)
    return np.where(distance <= gate, distance / gate, FORBIDDEN)


def _ending(track: Track, last_frame: int, inside, others: dict[int, list[Sighting]]) -> str:
    """How the track ended, from where it would have been next."""
    following = track.last_frame + 1
    origin, velocity = fit_line(track.frames[-PREDICTION_SIGHTINGS:], track.points[-PREDICTION_SIGHTINGS:])
    place = origin + velocity * following
    if following > last_frame or not inside(following, *place):
        return "outside"
    covered = any(math.hypot(o.x - place[0], o.y - place[1]) < COVER_TILES for o in others.get(following, ()))
    return "hidden" if covered else "seen"


def link(sightings: list[Sighting], frame_rate: float, last_frame: int, inside) -> list[Track]:
    """`inside(frame, x, y)` tells whether an arena position is in the visible play area at a frame."""
    by_family = defaultdict(lambda: defaultdict(list))
    by_frame = defaultdict(list)
    for sighting in sightings:
        by_family[sighting.family][sighting.frame].append(sighting)
        by_frame[sighting.frame].append(sighting)
    finished = []
    for family, frames in by_family.items():
        active = []
        for frame in sorted(frames):
            active_now = [t for t in active if frame - t.last_frame <= MAX_GAP_FRAMES + 1]
            finished += [t for t in active if frame - t.last_frame > MAX_GAP_FRAMES + 1]
            places = np.array([(s.x, s.y) for s in frames[frame]])
            taken = set()
            if active_now:
                costs = np.stack([_link_cost(t, frame, places, frame_rate) for t in active_now])
                for row, column in zip(*linear_sum_assignment(costs)):
                    if costs[row, column] < FORBIDDEN:
                        active_now[row].frames.append(frame)
                        active_now[row].points.append(tuple(places[column]))
                        taken.add(column)
            active = active_now + [
                Track(family, [frame], [tuple(place)], frame_rate=frame_rate)
                for column, place in enumerate(places)
                if column not in taken
            ]
        finished += active
    for track in finished:
        track.fit()
        track.end = _ending(track, last_frame, inside, by_frame)
    return sorted(finished, key=lambda t: (t.first_frame, t.family))
