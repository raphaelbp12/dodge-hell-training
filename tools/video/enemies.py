"""Enemy paths, the recording player's path and each volley's shooter. Plain data: positions are arena tiles."""

from collections import defaultdict
from dataclasses import dataclass, field

import numpy as np

from tracks import Sighting

# Smallest score of an enemy sighting. The wiki image is one pose, so the Queen scores 0.19-0.41 (median 0.29) in phase 3.
# At 0.28 her path in phase 3 is one place (spread 0.18 tiles); at 0.25 stray sightings spread over the arena.
ENEMY_MIN_SCORE = 0.28
# Fewest sightings of an enemy that is reported: one second at 30 frames per second.
MIN_ENEMY_SIGHTINGS = 30
# Longest unseen stretch in frames of an `unknown` object: the same as a bullet's.
UNKNOWN_HIDDEN_FRAMES = 6
# Distance in tiles from an identified enemy within which an unknown moving object is a part of it: half the Queen image's diagonal.
OWN_BODY_TILES = 1.4
# Fastest enemy followed, in tiles per second.
MAX_SPEED = 12.0
# Longest time in frames that an enemy may be unseen and still be the same one: the Queen's score drops below the limit while she animates.
MAX_HIDDEN_FRAMES = 90
# Fewest unseen frames in a row that are reported as hidden.
MIN_HIDDEN_FRAMES = 5
# Longest gap in frames across which an enemy's position is interpolated for a spawn.
BRIDGE_FRAMES = 15
# Distance in tiles from the volley's origin to its nearest enemy at which the shooter is taken (DC-V52-11):
# in phase 3 every volley that has a Queen sighting at its spawn starts within 0.84 tiles of her (median 0.57),
# and 1.4 is her image's half diagonal.
SHOOTER_TILES = 1.4
# Sightings of one name closer than this in a frame are one enemy (the detector reports a size variant beside the best fit),
# and a sighting this much farther than the speed allows still follows (the Queen's position jitters by 0.6 tiles between frames).
DUPLICATE_TILES = 0.7
# Two enemies whose distances differ by less than this many tiles are equally near.
TIE_TILES = 0.25


@dataclass
class Enemy:
    name: str
    frames: list[int] = field(default_factory=list)
    points: list[tuple[float, float]] = field(default_factory=list)
    hidden: list[tuple[int, int]] = field(default_factory=list)  # First and last frame of each unseen stretch.

    @property
    def first_seen(self) -> int:
        return self.frames[0]

    @property
    def last_seen(self) -> int:
        return self.frames[-1]

    def at(self, frame: float) -> tuple[float, float] | None:
        """Position at a frame, or None when the enemy is unseen for more than BRIDGE_FRAMES around it."""
        after = int(np.searchsorted(self.frames, frame))
        if after < len(self.frames) and self.frames[after] == frame:
            return self.points[after]
        if after in (0, len(self.frames)) or self.frames[after] - self.frames[after - 1] > BRIDGE_FRAMES:
            return None
        before, until = self.frames[after - 1], self.frames[after]
        share = (frame - before) / (until - before)
        return tuple(np.add(self.points[after - 1], share * np.subtract(self.points[after], self.points[after - 1])))


def follow_enemies(sightings: list[Sighting], frame_rate: float, max_hidden: int = MAX_HIDDEN_FRAMES) -> list[Enemy]:
    """One path per enemy, by name: a sighting joins the enemy that was last seen nearest, within a speed limit."""
    by_name = defaultdict(lambda: defaultdict(list))
    for s in sightings:
        by_name[s.family][s.frame].append(s)
    for frames in by_name.values():
        for frame, seen in frames.items():
            seen.sort(key=lambda s: -s.score)
            frames[frame] = [
                s for i, s in enumerate(seen) if all(np.hypot(s.x - o.x, s.y - o.y) >= DUPLICATE_TILES for o in seen[:i])
            ]
    found = []
    for name, frames in by_name.items():
        enemies = []
        for frame in sorted(frames):
            taken = set()
            options = sorted(
                (np.hypot(s.x - e.points[-1][0], s.y - e.points[-1][1]), i, j)
                for i, e in enumerate(enemies)
                if 0 < frame - e.frames[-1] <= max_hidden
                for j, s in enumerate(frames[frame])
            )
            used = set()
            for distance, i, j in options:
                reach = MAX_SPEED / frame_rate * (frame - enemies[i].frames[-1]) + DUPLICATE_TILES
                if i in used or j in taken or distance > reach:
                    continue
                enemies[i].frames.append(frame)
                enemies[i].points.append((frames[frame][j].x, frames[frame][j].y))
                used.add(i)
                taken.add(j)
            enemies += [
                Enemy(name, [frame], [(s.x, s.y)]) for j, s in enumerate(frames[frame]) if j not in taken
            ]
        found += enemies
    for e in found:
        e.hidden = [(a + 1, b - 1) for a, b in zip(e.frames, e.frames[1:]) if b - a - 1 >= MIN_HIDDEN_FRAMES]
    return sorted(found, key=lambda e: (e.first_seen, e.name))


def link_shooter(volley, enemies: list[Enemy], max_tiles: float = SHOOTER_TILES) -> tuple[int | None, list[str]]:
    """Index of the enemy nearest the volley's origin at its spawn, within `max_tiles`, and the reasons for doubt."""
    near = []
    for i, e in enumerate(enemies):
        place = e.at(volley.frame)
        if place is not None and (d := float(np.hypot(place[0] - volley.origin[0], place[1] - volley.origin[1]))) <= max_tiles:
            near.append((d, i))
    near.sort()
    if not near:
        return None, []
    if len(near) > 1 and near[1][0] - near[0][0] < TIE_TILES:
        return near[0][1], [f"enemies {near[0][1]} and {near[1][1]} are equally near"]
    return near[0][1], []


def player_path(matrices, reliable, anchor, first: int, screen=None) -> list[tuple[int, float, float]]:
    """(frame, x, y) of the recording player in arena tiles. The player stands at `anchor` on the screen unless
    `screen` gives a frame's real position; frames without a reliable camera are left out."""
    path = []
    for i, (matrix, ok) in enumerate(zip(matrices, reliable)):
        if ok:
            x, y = np.asarray(matrix) @ [*(screen or {}).get(first + i, anchor), 1]
            path.append((first + i, float(x), float(y)))
    return path
