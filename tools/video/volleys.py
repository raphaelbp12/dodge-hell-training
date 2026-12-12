"""Groups tracks into volleys: bullets of one family whose paths, extended backwards, meet at one place and time."""

from collections import defaultdict
from dataclasses import dataclass, field

import numpy as np

from detect import COLOUR_SPRITES, UNKNOWN
from sprites import is_bomb
from tracks import MAX_SPEED, Sighting, Track, fit_line

# Fewest sightings of a path that is extended backwards: fewer leave the direction to position noise.
MIN_SIGHTINGS = 5
# Slowest path that is a bullet, in tiles per second: below the catalog's slowest Queen bullet (2.5), above a still object's noise.
MIN_SPEED = 1.0
# Sightings from the start of a path that are extended backwards, so that a later turn does not move the spawn.
PATH_SIGHTINGS = 15
# Largest distance in tiles between a path and the shared origin at the spawn time: about half a ball.
ORIGIN_TOLERANCE_TILES = 0.45
# The same for bombs, whose arc bends the line that the trail's start suggests: in phase 3 one bomb of the 342.4 s throw
# passes about 0.6 tiles off, and every throw keeps its 4 bombs for any value from 0.7 to 1.2 (user, 2026-12-11).
BOMB_ORIGIN_TOLERANCE_TILES = 0.9
# Longest time in frames between a spawn and the first sighting: a ball needs about this long to leave a crowded shooter.
MAX_HIDDEN_FRAMES = 25
# A path may be seen this many frames before the fitted spawn, because the fit has an error.
EARLY_FRAMES = 1.5
# Largest difference between two bullets' speeds in one volley, as a share of the faster: one attack has one speed.
# Bombs are exempt, because a trail's centre changes as the trail grows and the bomb's arc shifts it.
SPEED_SHARE = 0.2
# A volley of this many paths proves its origin by itself. Two paths always pass near each other somewhere.
PROVEN_PATHS = 3
# A sprite found by colour (detect.COLOUR_SPRITES) breaks into many short pieces, and any few of them meet somewhere by
# chance, so its volley needs this many paths and is never a pair or a lone path. Measured on the Queen's phase 4.
COLOUR_PROVEN_PATHS = 6
# Their pieces' noisy speeds also spread one wave's fitted time over about 0.4 s after it, so a smaller volley of the same
# colour sprite within this many frames of a larger one is that wave. The Queen's phase-4 waves are 1.4 s apart.
COLOUR_SAME_VOLLEY_FRAMES = 12
# A colour sprite's path timed by its distance from a known shooter joins that shooter's volley when its spawn is this
# many frames from it: the Queen's glaive colours fire together (user), and their distance fits spread by about 5 frames.
COLOUR_SPAWN_FRAMES = 6
# Fewest such paths that make a volley: one wave of red glaives shows about 4 to 8 (Queen phase 4, 4 arms of 5).
COLOUR_SHOOTER_PATHS = 4
# A pair is a volley only where a proven volley of any family had its origin, within this distance and time.
SHOOTER_TOLERANCE_TILES = 0.6
SHOOTER_FRAMES = 60
# Fewest sightings of each path in a pair: with only two paths, each needs a direction that noise does not decide.
PAIR_SIGHTINGS = 8
# One path alone is a volley only if it is long and passes this close to the known shooter. True paths in the proof window
# pass within 0.03 tile.
LONE_SIGHTINGS = 15
LONE_TOLERANCE_TILES = 0.15
# A path is the boss's volley when its line passes this close to the boss's tracked position: half the Queen image's
# diagonal (enemies.SHOOTER_TILES), as her tracked position jitters by 0.6 tiles. In the Queen's phase 1 her stinger and
# white bomb paths pass within 1.2 tiles of her.
BOSS_TOLERANCE_TILES = 1.4
# The boss rule applies only while the boss travels: her median positions in the BOSS_TRAVEL_FRAMES before and after a
# spawn lie more than BOSS_TRAVEL_TILES apart. A boss that stands still (Queen phase 3: at most 0.4) or circles in place
# (phase 4: at most 1.1) has a fixed origin, which the rules above time more exactly. Phase 1 measures 0.5 to 4.1.
BOSS_TRAVEL_FRAMES = 15
BOSS_TRAVEL_TILES = 1.2
# Two results of one family this close in time, in frames, are one volley: an arm that was hidden longer than the others.
SAME_VOLLEY_FRAMES = 3
# A throw is first visible at most this many frames after the time its trails suggest.
THROW_LATE_FRAMES = 2
# A dense wave: at least this many weak sightings, in this many of the 12 sectors of a circle, within this many tiles
# of one distance from the shooter, in at least this many frames.
WAVE_SIGHTINGS = 6
WAVE_SECTORS = 5
WAVE_WIDTH_TILES = 0.25
WAVE_FRAMES = 4
# Over all its frames, a wave holds at least this many times the sightings of an equally wide band beside it. Weak matches
# all over the floor always form some ring by chance, but not one that stands out: in the proof window the three glaive
# waves measure 29-81 and the best chance ring 4.
WAVE_CONTRAST = 10.0
# Longest time in frames that a wave is followed: the glaive wave leaves the Queen's arena in about 20.
WAVE_SPAN_FRAMES = 20


@dataclass(frozen=True)
class Volley:
    family: str
    frame: float  # Fractional video frame of the spawn.
    origin: tuple[float, float]  # Arena tiles.
    tracks: list[Track] = field(default_factory=list)  # Empty for a dense wave, whose bullets are not told apart.


@dataclass(frozen=True)
class _Path:
    track: Track
    start: np.ndarray  # Position at frame 0, in tiles.
    velocity: np.ndarray  # Tiles per frame.


def _paths(tracks: list[Track]) -> list[_Path]:
    paths = []
    for track in tracks:
        if len(track.frames) >= MIN_SIGHTINGS and track.family != UNKNOWN:
            path = _Path(track, *fit_line(track.frames[:PATH_SIGHTINGS], track.points[:PATH_SIGHTINGS]))
            if np.hypot(*path.velocity) * track.frame_rate >= MIN_SPEED:
                paths.append(path)
    return paths


def _meeting(starts: np.ndarray, velocities: np.ndarray) -> float | None:
    """The frame at which the paths are closest together."""
    starts, velocities = starts - starts.mean(axis=0), velocities - velocities.mean(axis=0)
    spread = (velocities**2).sum()
    return None if spread < 1e-6 else float(-(starts * velocities).sum() / spread)


class _Group:
    """The paths of one family that can still join a volley."""

    def __init__(self, paths: list[_Path]):
        self.paths = paths
        self.starts = np.array([p.start for p in paths])
        self.velocities = np.array([p.velocity for p in paths])
        self.speeds = np.linalg.norm(self.velocities, axis=1)
        self.first = np.array([p.track.first_frame for p in paths])
        self.any_speed = is_bomb(paths[0].track.family)

    def same_speed(self, speed: float) -> np.ndarray:
        return self.any_speed | (np.abs(self.speeds - speed) <= SPEED_SHARE * np.maximum(self.speeds, speed))

    def members(self, frame: float, origin: np.ndarray, speed: float) -> tuple[np.ndarray, float]:
        distance = np.linalg.norm(self.starts + self.velocities * frame - origin, axis=1)
        waited = self.first - frame
        tolerance = BOMB_ORIGIN_TOLERANCE_TILES if self.any_speed else ORIGIN_TOLERANCE_TILES
        chosen = (distance <= tolerance) & (waited >= -EARLY_FRAMES) & (waited <= MAX_HIDDEN_FRAMES)
        chosen &= self.same_speed(speed)
        return np.flatnonzero(chosen), float(distance[chosen].sum())

    def meetings(self):
        """Every volley that two of the paths suggest: its size, its error, its frame, its origin and its members."""
        for i in range(len(self.paths)):
            alike = self.same_speed(self.speeds[i])
            for j in range(i + 1, len(self.paths)):
                if abs(self.first[i] - self.first[j]) > MAX_HIDDEN_FRAMES or not alike[j]:
                    continue
                chosen = np.array([i, j])
                for _ in range(2):  # Once from the pair, once refined with every member.
                    frame = _meeting(self.starts[chosen], self.velocities[chosen])
                    if frame is None:
                        break
                    origin = (self.starts[chosen] + self.velocities[chosen] * frame).mean(axis=0)
                    members, error = self.members(frame, origin, float(np.median(self.speeds[chosen])))
                    if len(members) < 2:
                        break
                    chosen = members
                else:
                    yield len(chosen), error / len(chosen), frame, origin, chosen


def _take(paths: list[_Path], accept) -> tuple[list[Volley], list[_Path]]:
    """Removes volleys from the paths, the largest and then the most exact first."""
    volleys = []
    while len(paths) >= 2:
        options = [m for m in _Group(paths).meetings() if accept(m)]
        if not options:
            break
        _, _, frame, origin, chosen = min(options, key=lambda m: (-m[0], m[1]))
        members = [paths[i].track for i in chosen]
        volleys.append(Volley(members[0].family, frame, (float(origin[0]), float(origin[1])), members))
        paths = [p for i, p in enumerate(paths) if i not in set(chosen.tolist())]
    return volleys, paths


def _shooter(proven: list[Volley], frame: float, near) -> np.ndarray | None:
    """The middle origin of the proven volleys around a time whose origins are near a place."""
    origins = [
        v.origin
        for v in proven
        if abs(v.frame - frame) <= SHOOTER_FRAMES and np.hypot(*np.subtract(v.origin, near)) <= SHOOTER_TOLERANCE_TILES
    ]
    return np.median(origins, axis=0) if origins else None


def _lone(path: _Path, proven: list[Volley]) -> Volley | None:
    """The volley of a single visible bullet, if its path starts at a known shooter."""
    if len(path.track.frames) < LONE_SIGHTINGS or is_bomb(path.track.family):
        return None
    best = None
    for volley in proven:
        shooter = _shooter(proven, volley.frame, volley.origin)
        frame = float((shooter - path.start) @ path.velocity / (path.velocity @ path.velocity))
        waited = path.track.first_frame - frame
        miss = float(np.hypot(*(path.start + path.velocity * frame - shooter)))
        if (
            abs(volley.frame - frame) <= SHOOTER_FRAMES
            and -EARLY_FRAMES <= waited <= MAX_HIDDEN_FRAMES
            and miss <= LONE_TOLERANCE_TILES
            and (best is None or miss < best[0])
        ):
            best = miss, Volley(path.track.family, frame, (float(shooter[0]), float(shooter[1])), [path.track])
    return best and best[1]


def _first_visible(throw: Volley, weak: list[Sighting], proven: list[Volley]) -> Volley:
    """Times a bomb throw from the first frame that shows the bomb's colour at the shooter without a break."""
    # The bullets' origin is more exact than the trails', which the bombs' arc shifts.
    shooter = _shooter([v for v in proven if not is_bomb(v.family)], throw.frame, throw.origin)
    origin = throw.origin if shooter is None else shooter
    seen = {
        s.frame
        for s in [*weak, *(Sighting(f, t.family, *p, 1.0) for t in throw.tracks for f, p in zip(t.frames, t.points))]
        if s.family == throw.family and np.hypot(s.x - origin[0], s.y - origin[1]) <= ORIGIN_TOLERANCE_TILES
    }
    frame = int(np.floor(throw.frame)) + THROW_LATE_FRAMES
    while frame not in seen and frame > throw.frame - THROW_LATE_FRAMES:
        frame -= 1
    if frame not in seen:
        return throw
    while frame - 1 in seen:
        frame -= 1
    # Other objects of the colour may have been there long before; then the trails' own time is the better one.
    return throw if throw.frame - frame > MAX_HIDDEN_FRAMES else Volley(throw.family, frame, throw.origin, throw.tracks)


def _from_shooter(paths: list[_Path], proven: list[Volley]) -> list[Volley]:
    """Volleys of a colour sprite timed by each path's distance from the shooter of a proven volley of another glaive
    family (yellow glaives are found by shape), because the Queen's glaive colours fire together (user); other shooters' volleys are often without glaives.
    A colour glaive's position is the centre of its specks, which drifts sideways, so its line misses the shooter by up
    to about a tile (Queen phase 4); its distance from the shooter still grows from the spawn."""
    found = []
    for volley in proven:
        if volley.family == paths[0].track.family or not volley.family.endswith("-glaive"):
            continue
        shooter = _shooter(proven, volley.frame, volley.origin)
        spawns, members = [], []
        for path in paths:
            track = path.track
            if not -EARLY_FRAMES <= track.first_frame - volley.frame <= MAX_HIDDEN_FRAMES:
                continue
            frames = np.array(track.frames[:PATH_SIGHTINGS], float)
            distances = np.hypot(*(np.array(track.points[:PATH_SIGHTINGS]) - shooter).T)
            pace, start = np.polyfit(frames, distances, 1)
            if pace > 0 and abs(-start / pace - volley.frame) <= COLOUR_SPAWN_FRAMES:
                spawns.append(-start / pace)
                members.append(track)
        if len(members) >= COLOUR_SHOOTER_PATHS:
            found.append(Volley(members[0].family, float(np.median(spawns)), (float(shooter[0]), float(shooter[1])), members))
    return found


def _travels(boss, frame: float) -> bool:
    """Whether the boss's median positions before and after a frame are more than BOSS_TRAVEL_TILES apart."""
    frames, points = np.array(boss.frames), np.array(boss.points)
    before = points[(frames >= frame - BOSS_TRAVEL_FRAMES) & (frames < frame)]
    after = points[(frames > frame) & (frames <= frame + BOSS_TRAVEL_FRAMES)]
    return len(before) > 0 and len(after) > 0 and np.hypot(*(np.median(after, 0) - np.median(before, 0))) > BOSS_TRAVEL_TILES


def _from_boss(paths: list[_Path], bosses) -> list[Volley]:
    """Volleys of paths whose lines start at the boss's tracked position, even one path alone: the Queen circles her pond
    at about 6 tiles per second in phase 1, so her volleys share no fixed origin for the rules above to prove."""
    spawns = []
    for path in paths:
        best = None
        for frame in np.arange(path.track.first_frame - MAX_HIDDEN_FRAMES, path.track.first_frame + EARLY_FRAMES, 0.5):
            for boss in bosses:
                if (at := boss.at(frame)) is not None and _travels(boss, frame):
                    miss = float(np.hypot(*(path.start + path.velocity * frame - at)))
                    if miss <= BOSS_TOLERANCE_TILES and (best is None or miss < best[0]):
                        best = miss, float(frame), path.track, at
        if best:
            spawns.append(best[1:])
    volleys, group = [], []
    for spawn in sorted(spawns, key=lambda s: (s[1].family, s[0])) + [(np.inf, None, None)]:
        if group and (spawn[1] is None or spawn[1].family != group[0][1].family or spawn[0] - group[-1][0] > SAME_VOLLEY_FRAMES):
            at = group[len(group) // 2][2]
            frame = float(np.median([f for f, _, _ in group]))
            volleys.append(Volley(group[0][1].family, frame, (float(at[0]), float(at[1])), [t for _, t, _ in group]))
            group = []
        group.append(spawn)
    return volleys


def _rings(sightings: list[Sighting], shooter) -> list[tuple[int, float, float]]:
    """Frame, distance and summed score of every ring of sightings around the shooter."""
    by_frame = defaultdict(list)
    for s in sightings:
        by_frame[s.frame].append((np.hypot(s.x - shooter[0], s.y - shooter[1]), s))
    rings = []
    for frame, items in by_frame.items():
        distances = np.array([d for d, _ in items])
        best = None
        for distance in distances:
            chosen = np.flatnonzero(np.abs(distances - distance) <= WAVE_WIDTH_TILES)
            sectors = {
                int(np.degrees(np.arctan2(items[i][1].y - shooter[1], items[i][1].x - shooter[0])) // 30) for i in chosen
            }
            if len(chosen) >= WAVE_SIGHTINGS and len(sectors) >= WAVE_SECTORS:
                total = sum(items[i][1].score for i in chosen)
                if best is None or total > best[2]:
                    best = frame, float(np.median(distances[chosen])), total
        if best:
            rings.append(best)
    return sorted(rings)


def _stands_out(sightings: list[Sighting], shooter, spawn: float, speed: float) -> bool:
    frames = np.array([s.frame for s in sightings])
    distances = np.hypot(*(np.array([(s.x, s.y) for s in sightings]) - shooter).T)
    during = (frames > spawn) & (frames <= spawn + WAVE_SPAN_FRAMES)
    error = np.abs(distances - speed * (frames - spawn))[during]
    on = (error <= WAVE_WIDTH_TILES).sum()
    beside = ((error > WAVE_WIDTH_TILES) & (error <= 3 * WAVE_WIDTH_TILES)).sum() / 2  # Two bands of the same width.
    return on >= WAVE_CONTRAST * beside


def _waves(weak: list[Sighting], proven: list[Volley], frame_rate: float) -> list[Volley]:
    """Dense waves: weak sightings on a ring that grows at one speed from a known shooter."""
    families = defaultdict(list)
    for s in weak:
        if s.family != UNKNOWN and not is_bomb(s.family):
            families[s.family].append(s)
    options = []
    for volley in proven:
        shooter = _shooter(proven, volley.frame, volley.origin)
        for family, sightings in families.items():
            near = [s for s in sightings if abs(s.frame - volley.frame) <= SHOOTER_FRAMES]
            rings = _rings(near, shooter)
            for i, (frame, distance, _) in enumerate(rings):
                for later, farther, _ in rings[i + 1 :]:
                    speed = (farther - distance) / (later - frame)
                    if later - frame > WAVE_SPAN_FRAMES or not MIN_SPEED <= speed * frame_rate <= MAX_SPEED:
                        continue
                    spawn = frame - distance / speed
                    on = [
                        r for r in rings
                        if 0 <= r[0] - spawn <= WAVE_SPAN_FRAMES
                        and abs(r[1] - speed * (r[0] - spawn)) <= WAVE_WIDTH_TILES
                    ]
                    if len(on) >= WAVE_FRAMES:
                        start, pace = fit_line([r[0] for r in on], [(r[1], 0.0) for r in on])
                        if pace[0] * frame_rate < MIN_SPEED:
                            continue
                        spawn = float(-start[0] / pace[0])
                        if _stands_out(near, shooter, spawn, pace[0]):
                            origin = (float(shooter[0]), float(shooter[1]))
                            options.append((sum(r[2] for r in on), Volley(family, spawn, origin), pace[0]))
    waves = []
    # A dense wave also resembles other families weakly; the best total score names it. Waves of one time but different
    # speeds are separate: in the Queen's phase 4 the three glaive colours fire together at three speeds (user).
    for _, wave, speed in sorted(options, key=lambda option: -option[0]):
        if all(abs(wave.frame - other.frame) > WAVE_SPAN_FRAMES or abs(speed - pace) > SPEED_SHARE * max(speed, pace)
               for other, pace in waves):
            waves.append((wave, speed))
    return [wave for wave, _ in waves]


def find_volleys(tracks: list[Track], weak: list[Sighting] = (), bosses=()) -> list[Volley]:
    """`weak` are sightings below the detection score, used only for dense waves and the start of bomb throws.
    `bosses` are the boss's tracked paths (enemies.Enemy), whose positions are known shooters."""
    families = {}
    for path in _paths(tracks):
        families.setdefault(path.track.family, []).append(path)
    proven, rest = [], []
    for paths in families.values():
        family = paths[0].track.family
        least = COLOUR_PROVEN_PATHS if family in COLOUR_SPRITES else PROVEN_PATHS
        volleys, left = _take(paths, lambda m: m[0] >= least)
        proven += volleys
        if not is_bomb(family) and family not in COLOUR_SPRITES:
            rest.append([path for path in left if len(path.track.frames) >= PAIR_SIGHTINGS])

    def from_known_shooter(meeting) -> bool:
        return _shooter(proven, meeting[2], meeting[3]) is not None

    volleys = list(proven)
    lone = []
    for left in rest:
        pairs, left = _take(left, from_known_shooter)
        volleys += pairs
        lone += [volley for path in left if (volley := _lone(path, proven))]
    frame_rate = tracks[0].frame_rate if tracks else 30.0
    used = {id(t) for v in volleys for t in v.tracks}
    free = [p for paths in families.values() if paths[0].track.family not in COLOUR_SPRITES for p in paths
            if id(p.track) not in used]
    boss = [v for family in {p.track.family for p in free} for v in _from_boss([p for p in free if p.track.family == family], bosses)]
    for volley in lone + _waves(weak, [v for v in proven if not is_bomb(v.family)], frame_rate) + boss:
        if all(v.family != volley.family or abs(v.frame - volley.frame) > SAME_VOLLEY_FRAMES for v in volleys):
            volleys.append(volley)
    volleys = [_first_visible(v, weak, proven) if is_bomb(v.family) else v for v in volleys]
    # A colour sprite's volley timed from a known shooter goes first: its own paths' meeting runs up to 3 frames late
    # (blue at 363.3 s), because a glaive's position is the centre of drifting specks.
    timed = [v for paths in families.values() if paths[0].track.family in COLOUR_SPRITES for v in _from_shooter(paths, proven)]
    kept = []
    for volley in timed + sorted(volleys, key=lambda v: -len(v.tracks)):
        if volley.family not in COLOUR_SPRITES or all(
            v.family != volley.family or abs(v.frame - volley.frame) > COLOUR_SAME_VOLLEY_FRAMES for v in kept
        ):
            kept.append(volley)
    return sorted(kept, key=lambda v: (v.frame, v.family))
