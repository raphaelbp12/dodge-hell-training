"""The per-video configuration: one committed JSON file per video."""

import json
from dataclasses import dataclass
from pathlib import Path

import cv2

Rect = tuple[int, int, int, int]  # x, y, width, height in video pixels.


class ConfigError(ValueError):
    """An unusable configuration; the message names the field."""


@dataclass(frozen=True)
class VideoInfo:
    width: int
    height: int
    frame_rate: float
    frame_count: int


@dataclass(frozen=True)
class Config:
    video: Path
    source_url: str | None
    start_seconds: float
    end_seconds: float
    play_area: Rect
    ignore_areas: tuple[Rect, ...]
    player_anchor: tuple[float, float]
    health_text: Rect
    pixels_per_tile: float | None
    info: VideoInfo
    # The encounter's sprite images: one folder per encounter, so encounters never share sprites.
    sprites: Path
    # (start, end, sprite names): a person who watched the footage lists the sprites a phase can show.
    sprite_sets: tuple[tuple[float, float, tuple[str, ...]], ...] = ()
    # Sprites of enemies, not bullets: they are followed apart from the bullets (plan V52 step 153.3).
    enemy_sprites: tuple[str, ...] = ()
    # The hand-tagged study of this video, or None: `score` and the study's phase bands need it.
    study: Path | None = None
    # The encounter's key in the game's encounter.json, or None for an encounter the game does not have yet.
    encounter: str | None = None

    def sprites_at(self, seconds: float) -> tuple[str, ...] | None:
        """The sprites to search for at this video time, or None for every sprite."""
        return next((names for start, end, names in self.sprite_sets if start <= seconds <= end), None)


def probe_video(path: Path) -> VideoInfo:
    capture = cv2.VideoCapture(str(path))
    try:
        if not capture.isOpened():
            raise ConfigError(f"video: cannot open {path}")
        return VideoInfo(
            int(capture.get(cv2.CAP_PROP_FRAME_WIDTH)),
            int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT)),
            capture.get(cv2.CAP_PROP_FPS),
            int(capture.get(cv2.CAP_PROP_FRAME_COUNT)),
        )
    finally:
        capture.release()


def _numbers(value, count: int, field: str) -> tuple:
    if not isinstance(value, list) or len(value) != count or any(type(v) not in (int, float) for v in value):
        raise ConfigError(f"{field}: expected {count} numbers, got {value!r}")
    return tuple(value)


def _rect(value, field: str, info: VideoInfo) -> Rect:
    x, y, width, height = rect = _numbers(value, 4, field)
    if any(type(v) is not int for v in rect):
        raise ConfigError(f"{field}: expected whole pixels, got {value!r}")
    if x < 0 or y < 0 or width <= 0 or height <= 0 or x + width > info.width or y + height > info.height:
        raise ConfigError(f"{field}: {value!r} is outside the {info.width} x {info.height} frame")
    return rect


def _sprite_sets(values) -> tuple:
    sets = []
    for index, value in enumerate(values):
        field = f"spriteSets[{index}]"
        start, end = _numbers([value["startSeconds"], value["endSeconds"]], 2, field)
        names = value["sprites"]
        if end <= start:
            raise ConfigError(f"{field}: endSeconds {end} is not after startSeconds {start}")
        if sets and start <= sets[-1][1]:
            raise ConfigError(f"{field}: starts at {start}, before the previous set ends")
        if not isinstance(names, list) or not names or not all(isinstance(n, str) for n in names):
            raise ConfigError(f"{field}: sprites must be a non-empty list of names, got {names!r}")
        sets.append((start, end, tuple(names)))
    return tuple(sets)


def load_config(path: Path, probe=probe_video) -> Config:
    path = Path(path)
    if not path.is_file():
        raise ConfigError(f"configuration file not found: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    try:
        video = path.parent / data["video"]
        if not video.is_file():
            raise ConfigError(f"video: file not found: {video}")
        info = probe(video)
        start, end = _numbers([data["startSeconds"], data["endSeconds"]], 2, "startSeconds, endSeconds")
        if start < 0:
            raise ConfigError(f"startSeconds: {start} is negative")
        if end <= start:
            raise ConfigError(f"endSeconds: {end} is not after startSeconds {start}")
        if end > info.frame_count / info.frame_rate:
            raise ConfigError(f"endSeconds: {end} is after the end of the video")
        anchor = _numbers(data["playerAnchor"], 2, "playerAnchor")
        if not (0 <= anchor[0] < info.width and 0 <= anchor[1] < info.height):
            raise ConfigError(f"playerAnchor: {anchor} is outside the {info.width} x {info.height} frame")
        study = path.parent / data["study"] if data.get("study") else None
        if study and not study.is_file():
            raise ConfigError(f"study: file not found: {study}")
        sprites = path.parent / data["sprites"]
        if not sprites.is_dir():
            raise ConfigError(f"sprites: folder not found: {sprites}")
        scale = data["pixelsPerTile"]
        if scale is not None and _numbers([scale], 1, "pixelsPerTile")[0] <= 0:
            raise ConfigError(f"pixelsPerTile: {scale} is not positive")
        return Config(
            video=video,
            source_url=data["sourceUrl"],
            start_seconds=start,
            end_seconds=end,
            play_area=_rect(data["playArea"], "playArea", info),
            ignore_areas=tuple(_rect(r, f"ignoreAreas[{i}]", info) for i, r in enumerate(data["ignoreAreas"])),
            player_anchor=anchor,
            health_text=_rect(data["healthText"], "healthText", info),
            pixels_per_tile=scale,
            info=info,
            sprites=sprites,
            sprite_sets=_sprite_sets(data.get("spriteSets", [])),
            enemy_sprites=tuple(data.get("enemySprites", [])),
            study=study,
            encounter=data.get("encounter"),
        )
    except KeyError as missing:
        raise ConfigError(f"{missing.args[0]}: field is missing") from None
