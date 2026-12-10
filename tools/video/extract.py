"""Command line of the video extraction tool (plan V52).

    python tools/video/extract.py detect tools/video/queen.json --start 340.833 --end 358.833 --review 352.167
    python tools/video/extract.py score tools/video/queen.json --start 340.833 --end 358.833
"""

import argparse
import statistics
import sys
import time
from collections import Counter
from pathlib import Path

import cv2

from config import Config, ConfigError, load_config
from detect import MIN_SCORE, UNKNOWN
from pipeline import ROOT, follow, observe, read_frames
from score import TOLERANCE_FRAMES, answer_key, describe, score
from volleys import MIN_SIGHTINGS, find_volleys

REVIEW_SIZE = (1280, 720)  # The largest review image, in pixels.
REVIEW_COLOURS = {"blue": (255, 120, 0), "red": (0, 0, 255), "yellow": (0, 255, 255), "unknown": (255, 0, 255)}


def write_review(config: Config, detections, seconds: float) -> Path:
    number = round(seconds * config.info.frame_rate)
    _, image = next(read_frames(config.video, number, number))
    for d in detections:
        if d.frame == number:
            half = round(0.5 * config.pixels_per_tile)
            x, y = round(d.x), round(d.y)
            colour = REVIEW_COLOURS.get(d.family.split("-")[0], (255, 255, 255))
            cv2.rectangle(image, (x - half, y - half), (x + half, y + half), colour, 1)
            cv2.putText(image, d.family, (x - half, y - half - 2), cv2.FONT_HERSHEY_SIMPLEX, 0.35, colour, 1)
    shrink = min(1.0, REVIEW_SIZE[0] / image.shape[1], REVIEW_SIZE[1] / image.shape[0])
    if shrink < 1:
        image = cv2.resize(image, None, fx=shrink, fy=shrink, interpolation=cv2.INTER_AREA)
    path = ROOT / "local" / "reports" / f"{config.video.stem}-{number}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(path), image):
        raise OSError(f"cannot write {path}")
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["detect", "score"])
    parser.add_argument("config", type=Path)
    parser.add_argument("--start", type=float, help="video seconds; the configuration's start by default")
    parser.add_argument("--end", type=float, help="video seconds; the configuration's end by default")
    parser.add_argument("--review", type=float, help="draw the detections of the frame at this video second")
    options = parser.parse_args()
    try:
        config = load_config(options.config)
    except ConfigError as error:
        parser.error(str(error))
    if config.pixels_per_tile is None:
        parser.error("pixelsPerTile: not measured yet")
    start = config.start_seconds if options.start is None else options.start
    end = config.end_seconds if options.end is None else options.end
    if not 0 <= start < end:
        parser.error("--end is not after --start")
    rate = config.info.frame_rate
    first = round(start * rate)
    last = min(round(end * rate) + TOLERANCE_FRAMES, config.info.frame_count - 1)

    began = time.perf_counter()
    detections, poses, cached = observe(options.config, config, first, last)
    print(f"frames {first}-{last}: {time.perf_counter() - began:.1f} s{' from the cache' if cached else ''}")
    print(f"reliable camera: {sum(p.reliable for p in poses)} of {len(poses)} frames")
    tracks, weak = follow(config, first, detections, poses)
    if options.command == "detect":
        tracks = [t for t in tracks if len(t.frames) >= MIN_SIGHTINGS]
        detections = [d for d in detections if d.score >= MIN_SCORE or d.family == UNKNOWN]
        for family, count in Counter(d.family for d in detections).most_common():
            speeds = [t.speed for t in tracks if t.family == family]
            speed = f", {len(speeds)} tracks, median {statistics.median(speeds):.2f} tiles/s" if speeds else ""
            print(f"{family}: {count} detections{speed}")
        if options.review is not None:
            print(f"review image: {write_review(config, detections, options.review)}")
        return 0
    # The spawn is drawn on whole frames, so a volley's time is the nearest frame's.
    volleys = [(v.family, round(v.frame) / rate) for v in find_volleys(tracks, weak)]
    limit = end + TOLERANCE_FRAMES / rate
    result = score(answer_key(start, end, rate), [v for v in volleys if start <= v[1] <= limit], rate)
    print(describe(result))
    return 0 if result.passed else 1


if __name__ == "__main__":
    sys.exit(main())
