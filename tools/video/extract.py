"""Command line of the video extraction tool (plan V52).

    python tools/video/extract.py sprites tools/video/queen.json
    python tools/video/extract.py detect tools/video/queen.json --start 340.833 --end 358.833 --review 352.167
    python tools/video/extract.py score tools/video/queen.json --start 340.833 --end 358.833
    python tools/video/extract.py attacks tools/video/queen.json --start 340.833 --end 358.833
    python tools/video/extract.py enemies tools/video/queen.json --start 340.833 --end 358.833
    python tools/video/extract.py digits tools/video/queen.json
    python tools/video/extract.py health tools/video/queen.json --start 340.833 --end 358.833
    python tools/video/extract.py fight tools/video/queen.json
    python tools/video/extract.py run tools/video/queen.json
"""

import argparse
import json
import statistics
import sys
import time
from dataclasses import asdict
from collections import Counter
from pathlib import Path

import cv2
import numpy as np

from attacks import describe_volley, group_attacks
from config import Config, ConfigError, load_config
from detect import MIN_SCORE, UNKNOWN
import health
from enemies import (MIN_ENEMY_SIGHTINGS, OWN_BODY_TILES, UNKNOWN_HIDDEN_FRAMES, follow_enemies, link_shooter,
                     player_path)
from pipeline import ROOT, follow, observe, observe_enemies, read_frames
from tracks import Sighting
from report import build_report, contact_sheet, render_summary, render_timeline, review_split, study_phases
from phases import attack_changes, colour_changes, match_boundaries, one_phase, propose_phases, stalls
from game_data import encounter_names, sprite_mismatches
from score import TOLERANCE_FRAMES, answer_key, describe, score
from sprites import sprite_name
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


def report_attacks(config: Config, volleys, first: int, poses) -> int:
    rate = config.info.frame_rate
    unreliable = {first + i for i, p in enumerate(poses) if not p.reliable}
    reports = [describe_volley(v, unreliable) for v in volleys]
    path = ROOT / "local" / "reports" / f"{config.video.stem}-volleys.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps([asdict(r) for r in reports], indent=1), encoding="utf-8")
    print(f"{len(reports)} volleys, full report: {path}")
    for a in group_attacks(reports, rate):
        speeds = [b.speed for r in a.volleys for b in r.bullets]
        interval = "-" if a.interval is None else f"{a.interval:.2f} s"
        rotation = "-" if a.rotation is None else f"{a.rotation:+.1f} deg/s"
        speed = f"{statistics.median(speeds):.1f} tiles/s" if speeds else "-"
        print(f"{a.family:<14} arms {a.arms:>2}{f'x{a.per_arm}' if a.per_arm > 1 else '':<3}  interval {interval:>7}  rotation {rotation:>12}  speed {speed:>12}  "
              f"volleys {len(a.volleys):>2}  from {a.volleys[0].frame / rate:.2f} s")
        for reason in a.low_confidence:
            print(f"    low confidence: {reason}")
    return 0


def to_arena(poses, first, detections, family=None):
    """Sightings in arena tiles of the detections, from frames with a reliable camera."""
    return [
        Sighting(d.frame, d.family, *(float(v) for v in poses[d.frame - first].matrix @ [d.x, d.y, 1]), d.score)
        for d in detections
        if poses[d.frame - first].reliable
    ]


def crop_at(config: Config, poses, first, number: int, point):
    """The video frame `number`, cropped around the arena point, with a small magenta cross on the point:
    a crop holds several objects, and the person naming it must know which one is meant."""
    matrix = poses[number - first].matrix
    x, y = np.linalg.solve(matrix[:, :2], np.array(point) - matrix[:, 2])
    half = round(2 * config.pixels_per_tile)
    _, image = next(read_frames(config.video, number, number))
    x, y = int(x), int(y)
    top, left = max(0, y - half), max(0, x - half)
    crop = np.ascontiguousarray(image[top : y + half, left : x + half])
    cv2.drawMarker(crop, (x - left, y - top), (255, 0, 255), cv2.MARKER_TILTED_CROSS, round(0.4 * config.pixels_per_tile), 1)
    return crop


def write_closeup(config: Config, poses, first, enemy, index: int, folder: Path | None = None) -> Path:
    """The video frame in the middle of an unknown enemy's sightings, cropped around it."""
    number = enemy.frames[len(enemy.frames) // 2]
    crop = crop_at(config, poses, first, number, enemy.points[len(enemy.frames) // 2])
    path = (folder or ROOT / "local" / "reports") / f"{config.video.stem}-unknown-{index}-{number}.png"
    cv2.imwrite(str(path), cv2.resize(crop, None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST))
    return path


def write_paths(config: Config, queens, player) -> Path:
    """The Queen's and the player's paths over the fight, in arena tiles, one drawing."""
    points = np.array([p for e in queens for p in e.points] + [(x, y) for _, x, y in player])
    low, high = points.min(axis=0) - 2, points.max(axis=0) + 2
    scale = min(900 / (high - low).max(), 40)
    image = np.zeros((round((high[1] - low[1]) * scale), round((high[0] - low[0]) * scale), 3), np.uint8)
    for colour, line in (((0, 0, 255), [p for e in queens for p in e.points]), ((255, 160, 0), [(x, y) for _, x, y in player])):
        for a, b in zip(line, line[1:]):
            cv2.line(image, tuple(int(v) for v in (np.array(a) - low) * scale), tuple(int(v) for v in (np.array(b) - low) * scale), colour, 1)
    path = ROOT / "local" / "reports" / f"{config.video.stem}-paths.png"
    cv2.imwrite(str(path), image)
    return path


def find_enemies(config: Config, first, last, detections, poses):
    """The enemies with an image, and the groups of moving objects that match none (`unknown`)."""
    rate = config.info.frame_rate
    seen = [e for e in follow_enemies(to_arena(poses, first, observe_enemies(config, first, last)), rate)
            if len(e.frames) >= MIN_ENEMY_SIGHTINGS]
    unknown = [
        d for d in detections
        if d.family == UNKNOWN and not any(
            (p := e.at(d.frame)) and np.hypot(*(np.array(p) - (poses[d.frame - first].matrix @ [d.x, d.y, 1]))) < OWN_BODY_TILES
            for e in seen
        )
    ]
    strangers = [e for e in follow_enemies(to_arena(poses, first, unknown), rate, UNKNOWN_HIDDEN_FRAMES)
                 if len(e.frames) >= MIN_ENEMY_SIGHTINGS]
    return seen, strangers


def bosses_of(config: Config, seen) -> list:
    """The boss's paths, whose positions are known shooters: the configuration names the boss first among the enemy sprites."""
    return [e for e in seen if config.enemy_sprites and e.name == config.enemy_sprites[0]]


def study_boundaries(config: Config) -> list[tuple[float, str]]:
    """The study's (time, segment id) boundaries in order; none without a study."""
    if not config.study:
        return []
    return sorted((b["timeSeconds"], b["segmentId"]) for b in json.loads(config.study.read_text(encoding="utf-8"))["boundaries"])


def report_enemies(config: Config, first, last, detections, poses, tracks, weak) -> int:
    rate = config.info.frame_rate
    seen, strangers = find_enemies(config, first, last, detections, poses)
    everyone = seen + strangers
    for e in everyone:
        print(f"{e.name:<18} first {e.first_seen / rate:7.2f} s  last {e.last_seen / rate:7.2f} s  sightings {len(e.frames)}  hidden {len(e.hidden)}  mean {np.mean(e.points, axis=0).round(1)}")
    for i, e in enumerate(strangers):
        print(f"    unknown close-up: {write_closeup(config, poses, first, e, i)}")
    matrices = [p.matrix for p in poses]
    player = player_path(matrices, [p.reliable for p in poses], config.player_anchor, first)
    print(f"player path: {len(player)} points; review image: {write_paths(config, seen, player)}")
    bounds = study_boundaries(config)
    shooters, gaps = Counter(), []
    for v in find_volleys(tracks, weak, bosses_of(config, seen)):
        near = [np.hypot(*(np.array(p) - v.origin)) for e in seen if (p := e.at(v.frame))]
        gaps += [min(near)] if near else []
        segment = next((s.split("/")[0] for t, s in reversed(bounds) if t <= v.frame / rate), "before")
        index, doubt = link_shooter(v, everyone)
        shooters[(segment, "none" if index is None else "tied" if doubt else everyone[index].name)] += 1
    if gaps:
        print("origin to nearest enemy in tiles, percentiles 0/10/50/90/100:", np.percentile(gaps, [0, 10, 50, 90, 100]).round(2))
    for (segment, who), count in sorted(shooters.items()):
        print(f"study {segment}: {count} volleys, shooter {who}")
    return 0


def cut_digits(config: Config) -> int:
    strips = []
    for seconds, text in health.CUT_FRAMES:
        number = round(seconds * config.info.frame_rate)
        _, frame = next(read_frames(config.video, number, number))
        strips.append((health.text_strip(frame, config.health_text), text))
    templates = health.cut_templates(strips)
    health.save_templates(templates)
    print(f"digit images {''.join(sorted(templates))} written to {health.DIGITS}")
    return 0


def read_health(config: Config, first: int, last: int):
    """(video seconds, reading or None, bar colour) of every frame."""
    templates = health.load_templates()
    return [
        (number / config.info.frame_rate, health.parse_health(health.read_text(health.text_strip(frame, config.health_text), templates)),
         health.bar_colour(frame, config.health_text))
        for number, frame in read_frames(config.video, first, last)
    ]


def report_health(config: Config, first: int, last: int) -> int:
    rows = read_health(config, first, last)
    kept = health.clean([(t, r) for t, r, _ in rows])
    print(f"{len(rows)} frames: {sum(r is None for _, r, _ in rows)} unreadable, {len(rows) - len(kept) - sum(r is None for _, r, _ in rows)} jumps dropped, {len(kept)} kept")
    print("bar colours:", dict(Counter(c for _, _, c in rows)))
    if kept:
        print(f"first {kept[0][0]:.2f} s {kept[0][1]}; last {kept[-1][0]:.2f} s {kept[-1][1]}")
    rises = [(round(t, 2), r.value) for (_, a), (t, r) in zip(kept, kept[1:]) if r.value > a.value + health.MAX_JUMP]
    print("rises:", rises[:10])
    return 0


def read_phases(config: Config, first, last, volleys):
    """Health readings of every frame, the ones kept, and the phases proposed from attacks, health and bar colour."""
    rows = read_health(config, first, last)
    kept = health.clean([(t, r) for t, r, _ in rows])
    evidence = {
        "attacks": attack_changes(volleys),
        "health": stalls(kept),
        "colour": colour_changes([(t, c) for t, _, c in rows]),
    }
    return rows, kept, propose_phases(config.start_seconds, config.end_seconds, evidence)


def report_fight(config: Config, first, last, detections, poses, tracks, weak) -> int:
    """Everything over a whole fight: the enemy report of step 153.3, then health, proposed phases and the scores."""
    rate = config.info.frame_rate
    report_enemies(config, first, last, detections, poses, tracks, weak)
    bosses = bosses_of(config, find_enemies(config, first, last, detections, poses)[0])
    volleys = [(v.family, round(v.frame) / rate) for v in find_volleys(tracks, weak, bosses)]
    boundaries = study_boundaries(config)
    starts = {}
    for t, name in boundaries:
        starts.setdefault(name.split("/")[0], t)
    ordered = sorted(starts.items(), key=lambda item: item[1])
    for (name, begin), following in zip(ordered, [*ordered[1:], (None, config.end_seconds)]):
        end = following[1]
        events = answer_key(config.study, begin, end, rate)
        result = score(events, [v for v in volleys if begin <= v[1] <= end + TOLERANCE_FRAMES / rate], rate)
        found, false, reported = len(result.found), len(result.false), len(result.found) + len(result.false)
        print(f"volleys {name} ({begin:.1f}-{end:.1f} s): events {len(events)} found {found} missed {len(result.missed)} false {false} "
              f"of {reported} reported" + (f"; found {100 * found / len(events):.1f}%, false {100 * false / max(1, reported):.1f}%" if events else "; no marks"))
    rows, kept, phases = read_phases(config, first, last, volleys)
    print(f"health: {len(kept)} of {len(rows)} frames kept, first {kept[0][1]}, last {kept[-1][1]}")
    for p in phases:
        print(f"phase {p.start:7.2f}-{p.end:7.2f} s {p.confidence:<5} {'; '.join(p.evidence[:3])}")
    print("boundary (study time, segment) -> proposed change, difference in seconds:")
    for (t, name), (_, found) in zip(boundaries, match_boundaries([t for t, _ in boundaries], [p.start for p in phases[1:]])):
        print(f"  {t:7.2f} {name:<34} " + ("no change within the limit" if found is None else f"{found:7.2f} {found - t:+.2f}"))
    path = ROOT / "local" / "reports" / f"{config.video.stem}-fight.json"
    path.write_text(json.dumps({
        "health": [{"timeSeconds": t, "value": r.value, "max": r.maximum} for t, r in kept],
        "phases": [{"startSeconds": p.start, "endSeconds": p.end, "evidence": p.evidence, "confidence": p.confidence} for p in phases],
    }), encoding="utf-8")
    print(f"full report: {path}")
    return 0


def run_report(config: Config, first, last, detections, poses, tracks, weak, name=None) -> int:
    """Every stage, written to `reports/<name>/` (the video's name by default): fight.json, summary.md, review.png and timeline.html.
    A named run covers one phase the user chose, so its range is reported as one phase."""
    rate = config.info.frame_rate
    out = ROOT / "local" / "reports" / (name or config.video.stem)
    out.mkdir(parents=True, exist_ok=True)
    seen, strangers = find_enemies(config, first, last, detections, poses)
    found = find_volleys(tracks, weak, bosses_of(config, seen))
    unreliable = {first + i for i, p in enumerate(poses) if not p.reliable}
    reports = [describe_volley(v, unreliable) for v in found]
    shooters = [link_shooter(v, seen + strangers) for v in found]
    _, kept, phases = read_phases(config, first, last, [(v.family, round(v.frame) / rate) for v in found])
    if name:
        phases = one_phase(first / rate, last / rate, phases)
    # Attacks are grouped within each phase, so an interval or a rotation never mixes two phases.
    attacks = [a for p in phases for a in group_attacks([r for r in reports if p.start <= r.frame / rate < p.end], rate)]
    player = player_path([p.matrix for p in poses], [p.reliable for p in poses], config.player_anchor, first)
    shooters = [(None if i is None or i >= len(seen) else i, doubt) for i, doubt in shooters]
    source = {"video": config.video.name, "sourceUrl": config.source_url, "frameRate": rate,
              "pixelsPerTile": config.pixels_per_tile}
    data = build_report(source, phases, kept, seen, player, reports, shooters, attacks, strangers, rate, config.enemy_sprites[0] if config.enemy_sprites else None)
    # Display only: the timeline bands are the approved study's phases; detection never reads them (step 153.4).
    if config.study:
        data["studyPhases"] = study_phases(json.loads(config.study.read_text(encoding="utf-8"))["boundaries"], last / rate)
    capacity = (REVIEW_SIZE[0] // 80) * (REVIEW_SIZE[1] // 94)  # report.TILE, TILE + LABEL
    # Unknown groups and the earliest low-confidence volleys share the sheet; see review_split.
    # Every unknown group gets a close-up beside the report, for a person to name; old close-ups of this range go first.
    closeups = out / "unknowns"
    closeups.mkdir(exist_ok=True)
    for old in closeups.glob("*.png"):
        old.unlink()
    for i, e in enumerate(strangers):
        write_closeup(config, poses, first, e, i, closeups)
    unknown = [(u, e) for u, e in zip(data["unknowns"], strangers)]
    uncertain = [v for v in data["volleys"] if v["confidence"] == "low"]
    unknown, uncertain = review_split(unknown, uncertain, capacity)
    crops = [(u["id"], crop_at(config, poses, first, e.frames[len(e.frames) // 2], e.points[len(e.frames) // 2]))
             for u, e in unknown]
    crops += [(v["id"], crop_at(config, poses, first, round(v["timeSeconds"] * rate), v["origin"])) for v in uncertain]
    sheet, shown = contact_sheet(crops, REVIEW_SIZE)
    cv2.imwrite(str(out / "review.png"), sheet)
    (out / "fight.json").write_text(json.dumps(data), encoding="utf-8")
    text = render_summary(data, review=(shown, len(data["unknowns"]) + sum(v["confidence"] == "low" for v in data["volleys"])))
    # "\n" endings on every system, so the summary's size on disk is the size its limit checks.
    (out / "summary.md").write_text(text, encoding="utf-8", newline="\n")
    (out / "timeline.html").write_text(render_timeline(data), encoding="utf-8", newline="\n")
    print(f"{len(data['volleys'])} volleys, {len(attacks)} attacks, {len(data['entities'])} entities, "
          f"{len(data['unknowns'])} unknown; summary {len(text)} characters; written to {out}")
    return 0


def check_sprites(config: Config) -> int:
    """Compares the sprite images with the game's encounter; a person resolves each mismatch (exit code 1)."""
    names = {sprite_name(p.name) for p in config.sprites.glob("*.png")}
    print(f"{len(names)} sprite images in {config.sprites}")
    if not config.encounter:
        print("no game encounter named: a new encounter has no game data to compare")
        return 0
    mismatches = sprite_mismatches(names, *encounter_names(config.encounter))
    for kind, items in mismatches.items():
        print(f"{kind}: {', '.join(items)}")
    print("sprite images match the game's encounter" if not mismatches else "resolve each mismatch: rename, add or remove an image, or confirm it")
    return 1 if mismatches else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["sprites", "detect", "score", "attacks", "enemies", "digits", "health", "fight", "run"])
    parser.add_argument("config", type=Path)
    parser.add_argument("--start", type=float, help="video seconds; the configuration's start by default")
    parser.add_argument("--end", type=float, help="video seconds; the configuration's end by default")
    parser.add_argument("--review", type=float, help="draw the detections of the frame at this video second")
    options = parser.parse_args()
    try:
        config = load_config(options.config)
    except ConfigError as error:
        parser.error(str(error))
    if options.command == "sprites":
        return check_sprites(config)
    if config.pixels_per_tile is None:
        parser.error("pixelsPerTile: not measured yet")
    start = config.start_seconds if options.start is None else options.start
    end = config.end_seconds if options.end is None else options.end
    if not 0 <= start < end:
        parser.error("--end is not after --start")
    rate = config.info.frame_rate
    first = round(start * rate)
    last = min(round(end * rate) + TOLERANCE_FRAMES, config.info.frame_count - 1)
    if options.command == "digits":
        return cut_digits(config)
    if options.command == "health":
        return report_health(config, first, last)

    began = time.perf_counter()
    detections, poses, cached = observe(config, first, last)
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
    if options.command == "run":
        # A part of the fight gets its own folder, so it never overwrites the whole-fight report.
        part = options.start is not None or options.end is not None
        name = f"{config.video.stem}-{start:g}-{end:g}s" if part else None
        return run_report(config, first, last, detections, poses, tracks, weak, name)
    if options.command == "fight":
        return report_fight(config, first, last, detections, poses, tracks, weak)
    if options.command == "enemies":
        return report_enemies(config, first, last, detections, poses, tracks, weak)
    bosses = bosses_of(config, find_enemies(config, first, last, detections, poses)[0])
    if options.command == "attacks":
        return report_attacks(config, find_volleys(tracks, weak, bosses), first, poses)
    # The spawn is drawn on whole frames, so a volley's time is the nearest frame's.
    volleys = [(v.family, round(v.frame) / rate) for v in find_volleys(tracks, weak, bosses)]
    if not config.study:
        print("score: the configuration names no study to compare with", file=sys.stderr)
        return 2
    limit = end + TOLERANCE_FRAMES / rate
    result = score(answer_key(config.study, start, end, rate), [v for v in volleys if start <= v[1] <= limit], rate)
    print(describe(result))
    return 0 if result.passed else 1


if __name__ == "__main__":
    sys.exit(main())
