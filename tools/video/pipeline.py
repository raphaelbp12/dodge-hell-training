"""Runs the pixel stages over a range of frames and caches their result."""

import json
import os
from concurrent.futures import ProcessPoolExecutor
from dataclasses import astuple
from pathlib import Path

import cv2
import numpy as np

import camera
import detect
import sprites
from camera import Camera, Pose, moving_blobs, moving_pixels
from config import Config
from detect import MIN_SCORE, UNKNOWN, Detection, Detector, cache_key, colour_objects
import enemies
from enemies import ENEMY_MIN_SCORE
from tracks import Sighting, Track, link

ROOT = Path(__file__).parent
CACHE = ROOT / "local" / "cache"
# Frames handed to one worker at a time: long enough to hide the cost of seeking in the video.
CHUNK_FRAMES = 30
# Most worker processes: 14 ran out of memory on a 16-thread computer that was also running other programs.
MAX_WORKERS = 6
# A moving object this close to a detection, in tiles, is that detection.
KNOWN_RADIUS_TILES = 0.8


def read_frames(video: Path, first: int, last: int):
    """Frames `first` to `last`, both included."""
    capture = cv2.VideoCapture(str(video))
    try:
        capture.set(cv2.CAP_PROP_POS_FRAMES, first)
        for number in range(first, last + 1):
            ok, frame = capture.read()
            if not ok:
                raise ValueError(f"cannot read frame {number} of {video}")
            yield number, frame
    finally:
        capture.release()


def detection_settings(config: Config, first: int, last: int) -> tuple:
    """The configuration values detection reads for these frames. Only the sprite sets that overlap them count,
    so editing another phase's sprite list or the study keeps this range's cache."""
    rate = config.info.frame_rate
    sets = tuple(s for s in config.sprite_sets if s[0] <= last / rate and s[1] >= first / rate)
    return (config.play_area, config.ignore_areas, config.player_anchor, config.pixels_per_tile, sets, config.enemy_sprites)


def _inputs(config: Config, modules) -> list[Path]:
    return [*sorted(config.sprites.glob("*.png")), *(Path(m.__file__) for m in modules), Path(__file__)]


def _detect_chunk(config: Config, first: int, last: int) -> list[Detection]:
    cv2.setNumThreads(1)
    every = sprites.load_sprites(config.sprites)
    detectors = {}

    def detector(names):
        if names not in detectors:
            missing = sorted(set(names or ()) - set(every))
            if missing:
                raise ValueError(f"spriteSets: no sprite image for {missing}")
            chosen = every if names is None else {name: every[name] for name in names}
            detectors[names] = Detector(chosen, config.pixels_per_tile, config.play_area, config.ignore_areas)
        return detectors[names]

    return [
        d
        for number, frame in read_frames(config.video, first, last)
        for d in detector(config.sprites_at(number / config.info.frame_rate)).detect(frame, number, weak=True)
    ]


def _follow_camera(config: Config, first: int, last: int, detections) -> tuple[list[Pose], list[Detection]]:
    left, top, width, height = config.play_area
    size = (config.info.width, config.info.height)
    outside = [
        area
        for area in ((0, 0, left, size[1]), (left + width, 0, size[0] - left - width, size[1]),
                     (0, 0, size[0], top), (0, top + height, size[0], size[1] - top - height))
        if area[2] and area[3]
    ]
    follower = Camera(config.pixels_per_tile, config.player_anchor, size, [*config.ignore_areas, *outside])
    visible = np.ones(size[::-1], bool)
    for x, y, w, h in [*config.ignore_areas, *outside]:
        visible[y : y + h, x : x + w] = False
    places = {}
    for d in detections:
        if d.score >= MIN_SCORE:
            places.setdefault(d.frame, []).append((d.x, d.y))
    poses, unknowns, recent = [], [], []
    for number, frame in read_frames(config.video, first, last):
        poses.append(follower.update(frame, places.get(number, [])))
        recent = [*recent[-2:], frame]
        if len(recent) == 3:
            moving = moving_pixels(recent, poses[-3:], visible)
            names = config.sprites_at((number - 1) / config.info.frame_rate)
            # Sprites found by colour on moving pixels count as sure matches, and as known objects below.
            coloured = [] if moving is None else colour_objects(recent[1], moving, names)
            unknowns += [Detection(number - 1, name, x, y, 0.0, MIN_SCORE) for name, x, y in coloured]
            known = np.array(places.get(number - 1, []) + [(x, y) for _, x, y in coloured] or [(-1e6, -1e6)])
            for x, y in moving_blobs(recent, poses[-3:], config.pixels_per_tile, visible):
                if np.hypot(*(known - (x, y)).T).min() > KNOWN_RADIUS_TILES * config.pixels_per_tile:
                    unknowns.append(Detection(number - 1, UNKNOWN, x, y, 0.0, 0.0))
    return poses, unknowns


def observe(config: Config, first: int, last: int) -> tuple[list[Detection], list[Pose], bool]:
    """Detections and camera poses of the frames, and whether they came from the cache."""
    key = cache_key(config.video, _inputs(config, (camera, detect, sprites)), (first, last, detection_settings(config, first, last)))
    path = CACHE / f"{config.video.stem}-{key}.json"
    if path.is_file():
        data = json.loads(path.read_text(encoding="utf-8"))
        poses = [Pose(np.array(matrix), reliable) for matrix, reliable in data["poses"]]
        return [Detection(*row) for row in data["detections"]], poses, True
    starts = range(first, last + 1, CHUNK_FRAMES)
    ends = [min(start + CHUNK_FRAMES - 1, last) for start in starts]
    with ProcessPoolExecutor(min(MAX_WORKERS, os.cpu_count() or 1)) as workers:
        chunks = list(workers.map(_detect_chunk, [config] * len(starts), starts, ends))
    detections = [d for chunk in chunks for d in chunk]
    poses, unknowns = _follow_camera(config, first, last, detections)
    detections = sorted(detections + unknowns, key=lambda d: (d.frame, d.family, d.x))
    CACHE.mkdir(parents=True, exist_ok=True)
    data = {"detections": [astuple(d) for d in detections], "poses": [(p.matrix.tolist(), p.reliable) for p in poses]}
    partial = path.with_suffix(".partial")
    partial.write_text(json.dumps(data), encoding="utf-8")
    partial.replace(path)
    return detections, poses, False


def follow(
    config: Config, first: int, detections: list[Detection], poses: list[Pose]
) -> tuple[list[Track], list[Sighting]]:
    """Tracks, and the weak sightings that no track uses, in arena tiles. Frames without a reliable camera are left out."""
    sightings, weak = [], []
    for d in detections:
        pose = poses[d.frame - first]
        if pose.reliable:
            x, y = pose.matrix @ [d.x, d.y, 1]
            strong = d.score >= MIN_SCORE or d.family == UNKNOWN
            (sightings if strong else weak).append(Sighting(d.frame, d.family, float(x), float(y), d.score))

    def inside(frame, x, y):
        matrix = poses[frame - first].matrix
        column, row = np.linalg.solve(matrix[:, :2], np.array([x, y]) - matrix[:, 2])
        left, top, width, height = config.play_area
        return left <= column < left + width and top <= row < top + height and not any(
            x0 <= column < x0 + w and y0 <= row < y0 + h for x0, y0, w, h in config.ignore_areas
        )

    return link(sightings, config.info.frame_rate, first + len(poses) - 1, inside), weak


def _detect_enemy_chunk(config: Config, first: int, last: int) -> list[Detection]:
    cv2.setNumThreads(1)
    every = sprites.load_sprites(config.sprites)
    detector = Detector({n: every[n] for n in config.enemy_sprites}, config.pixels_per_tile, config.play_area, config.ignore_areas)
    return [
        d
        for number, frame in read_frames(config.video, first, last)
        for d in detector.detect(frame, number, minimum=ENEMY_MIN_SCORE)
    ]


def observe_enemies(config: Config, first: int, last: int) -> list[Detection]:
    """Detections of the enemy sprites in video pixels, cached like `observe`."""
    key = cache_key(config.video, _inputs(config, (detect, sprites, enemies)), (first, last, detection_settings(config, first, last)))
    path = CACHE / f"{config.video.stem}-enemies-{key}.json"
    if path.is_file():
        return [Detection(*row) for row in json.loads(path.read_text(encoding="utf-8"))]
    starts = range(first, last + 1, CHUNK_FRAMES)
    ends = [min(start + CHUNK_FRAMES - 1, last) for start in starts]
    with ProcessPoolExecutor(min(MAX_WORKERS, os.cpu_count() or 1)) as workers:
        chunks = list(workers.map(_detect_enemy_chunk, [config] * len(starts), starts, ends))
    found = [d for chunk in chunks for d in chunk]
    CACHE.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(".partial")
    partial.write_text(json.dumps([astuple(d) for d in found]), encoding="utf-8")
    partial.replace(path)
    return found
