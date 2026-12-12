"""Camera movement and rotation from the floor, at a fixed scale, and the objects that move against it."""

import math
from dataclasses import dataclass

import cv2
import numpy as np

# Corner points followed per frame: several per visible floor tile.
MAX_CORNERS = 600
# A corner's strength as a share of the strongest one; low, because the floor's contrast is low beside the arena's edge.
CORNER_QUALITY = 0.02
# Tiles between corners: about a quarter of a tile (9 px in the 720p Queen footage at 35.1 px/tile).
CORNER_SPACING_TILES = 9 / 35.1
# Optical-flow window in tiles: most of one floor tile, so that one repeated detail does not decide a match (25 px at
# 35.1 px/tile). In pixels it lost the 1080p Queen video's camera for 5 s while the player ran.
FLOW_WINDOW_TILES = 25 / 35.1
# Halvings of the image in the flow search: coarse levels see the arena's outline, which does not repeat.
FLOW_LEVELS = 3
# A point followed forwards and back must return within this many pixels.
ROUND_TRIP_PX = 0.5
# Largest error in pixels of a point that supports the fitted movement: the video's own position noise.
FIT_ERROR_PX = 1.5
# Fewest supporting points and smallest supporting share of a reliable fit. Sprites and text move some corners, never most.
MIN_POINTS = 60
MIN_SHARE = 0.3
# Largest scale error of a free fit. The scale is fixed, so a wrong match on the repeating floor shows up here.
MAX_SCALE_ERROR = 0.01
# Largest movement at the player between two frames, in tiles: less than half of the floor's one-tile period.
MAX_SHIFT_TILES = 0.49
# Largest correction that a key frame may make, in tiles: drift is slow, so a larger one is a match on the wrong tile.
MAX_CORRECTION_TILES = 0.25
# A new key frame is stored when none is within this turn and this movement of the current view.
KEY_TURN_DEGREES = 20.0
KEY_SHIFT_TILES = 3.0
# Radius in tiles hidden around each detection and around the player.
SPRITE_RADIUS_TILES = 0.6
PLAYER_RADIUS_TILES = 1.2
# Colour distance from both neighbouring frames that makes a pixel part of a moving object: above compression noise at edges.
MOVING_DISTANCE = 90.0
# A pixel whose brightest channel is below this is the void, which shows for a frame when the game skips a wall block.
VOID_CHANNEL = 30
# Area in square tiles of a moving object: smaller is noise; larger is text or a lighting change.
MOVING_AREA_TILES = (0.04, 3.0)


@dataclass(frozen=True)
class Pose:
    matrix: np.ndarray  # 2 x 3, from video pixels to arena tiles; the arena's axes are the first frame's.
    reliable: bool


def _square(matrix: np.ndarray) -> np.ndarray:
    return np.vstack([matrix, [0, 0, 1]])


def _rigid(source: np.ndarray, target: np.ndarray) -> np.ndarray:
    """The turn and movement, without scaling, that best carries one point set onto the other."""
    from_centre, to_centre = source.mean(axis=0), target.mean(axis=0)
    u, _, vt = np.linalg.svd((source - from_centre).T @ (target - to_centre))
    flip = np.diag([1.0, np.linalg.det(vt.T @ u.T)])
    turn = vt.T @ flip @ u.T
    return _square(np.column_stack([turn, to_centre - turn @ from_centre]))


def _turn_degrees(matrix: np.ndarray) -> float:
    return math.degrees(math.atan2(matrix[1, 0], matrix[0, 0]))


class Camera:
    def __init__(self, pixels_per_tile: float, player_anchor, size: tuple[int, int], ignore_areas=()):
        self.scale = pixels_per_tile
        self.flow_window_px = int(round(FLOW_WINDOW_TILES * pixels_per_tile))
        self.corner_spacing_px = int(round(CORNER_SPACING_TILES * pixels_per_tile))
        self.anchor = np.array([*player_anchor, 1.0])
        self.size = size
        self.fixed_mask = np.full(size[::-1], 255, np.uint8)
        for x, y, w, h in ignore_areas:
            self.fixed_mask[y : y + h, x : x + w] = 0
        centre = tuple(int(round(v)) for v in player_anchor)
        cv2.circle(self.fixed_mask, centre, int(PLAYER_RADIUS_TILES * pixels_per_tile), 0, -1)
        self.keys = []  # (image, mask, arena-from-video in pixels)
        self.previous = None  # (image, mask, arena-from-video in pixels) of the last reliable frame
        self.motion = np.eye(3)
        self.lost = 0  # Frames since the last reliable one.

    def update(self, frame: np.ndarray, sprites) -> Pose:
        """`sprites` are the (x, y) video positions to leave out of the floor."""
        image = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        mask = self.fixed_mask.copy()
        for x, y in sprites:
            cv2.circle(mask, (int(x), int(y)), int(SPRITE_RADIUS_TILES * self.scale), 0, -1)
        if self.previous is None:
            self.previous = (image, mask, np.eye(3))
            self.keys.append(self.previous)
            return self._pose(np.eye(3), True)
        before = self.previous[2]
        # After lost frames the last reliable one is older, so the player may have moved farther since.
        max_shift = MAX_SHIFT_TILES * (self.lost + 1)
        motion = self._motion(self.previous, image, mask, self.motion, max_shift)
        if motion is None:
            motion = self._motion(self.previous, image, mask, np.eye(3), max_shift)
        if motion is None:
            self.lost += 1
            self.motion = np.eye(3)
            return self._pose(before, False)
        arena = self._correct(image, mask, before @ np.linalg.inv(motion))
        self.motion = np.eye(3) if self.lost else motion
        self.lost = 0
        self.previous = (image, mask, arena)
        return self._pose(arena, True)

    def _pose(self, arena: np.ndarray, reliable: bool) -> Pose:
        return Pose(arena[:2] / self.scale, reliable)

    def _shift_tiles(self, matrix: np.ndarray) -> float:
        return float(np.hypot(*(matrix @ self.anchor - self.anchor)[:2])) / self.scale

    def _correct(self, image, mask, arena) -> np.ndarray:
        """Replaces the summed movement with one measured directly against the nearest key frame."""
        near = []
        for key in self.keys:
            guess = np.linalg.inv(arena) @ key[2]
            turn, shift = abs(_turn_degrees(guess)), self._shift_tiles(guess)
            if turn <= KEY_TURN_DEGREES and shift <= KEY_SHIFT_TILES:
                near.append((turn / KEY_TURN_DEGREES + shift / KEY_SHIFT_TILES, guess, key))
        if not near:
            self.keys.append((image, mask, arena))
            return arena
        _, guess, key = min(near, key=lambda item: item[0])
        measured = self._motion(key, image, mask, guess, None)
        if measured is None or self._shift_tiles(measured @ np.linalg.inv(guess)) > MAX_CORRECTION_TILES:
            return arena
        return key[2] @ np.linalg.inv(measured)

    def _motion(self, source, image, mask, guess, max_shift) -> np.ndarray | None:
        """The movement in video pixels from a stored frame to `image`, or None when the floor does not show it."""
        old_image, old_mask, _ = source
        warped = cv2.warpAffine(old_image, guess[:2], self.size)
        usable = cv2.min(cv2.warpAffine(old_mask, guess[:2], self.size, flags=cv2.INTER_NEAREST), mask)
        usable = cv2.erode(usable, np.ones((self.flow_window_px // 2,) * 2, np.uint8), borderValue=0)
        start = cv2.goodFeaturesToTrack(warped, MAX_CORNERS, CORNER_QUALITY, self.corner_spacing_px, mask=usable)
        if start is None or len(start) < MIN_POINTS:
            return None
        flow = {"winSize": (self.flow_window_px,) * 2, "maxLevel": FLOW_LEVELS}
        end, went, _ = cv2.calcOpticalFlowPyrLK(warped, image, start, None, **flow)
        back, came, _ = cv2.calcOpticalFlowPyrLK(image, warped, end, None, **flow)
        good = (went & came).ravel().astype(bool) & (np.linalg.norm(start - back, axis=2).ravel() < ROUND_TRIP_PX)
        start, end = start[good, 0].astype(np.float64), end[good, 0].astype(np.float64)
        if len(start) < MIN_POINTS:
            return None
        free, support = cv2.estimateAffinePartial2D(
            start, end, method=cv2.RANSAC, ransacReprojThreshold=FIT_ERROR_PX
        )
        if free is None or abs(math.hypot(free[0, 0], free[1, 0]) - 1) > MAX_SCALE_ERROR:
            return None
        support = support.ravel().astype(bool)
        if support.sum() < MIN_POINTS or support.mean() < MIN_SHARE:
            return None
        motion = _rigid(start[support], end[support]) @ guess
        return None if max_shift is not None and self._shift_tiles(motion) > max_shift else motion


def moving_blobs(frames, poses, pixels_per_tile: float, visible=None) -> list[tuple[float, float]]:
    """Centres, in the middle of three frames, of objects that are at no nearby frame's floor position."""
    moving = moving_pixels(frames, poses, visible)
    if moving is None:
        return []
    closed = cv2.morphologyEx(moving.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    closed = cv2.morphologyEx(closed, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    _, _, stats, centres = cv2.connectedComponentsWithStats(closed, connectivity=8)
    low, high = (area * pixels_per_tile**2 for area in MOVING_AREA_TILES)
    return [
        (float(x), float(y))
        for (x, y), area in zip(centres[1:], stats[1:, cv2.CC_STAT_AREA])
        if low <= area <= high
    ]


def moving_pixels(frames, poses, visible=None) -> np.ndarray | None:
    """The pixels of the middle of three frames that are at no nearby frame's floor position; None without a reliable
    camera in all three."""
    before, frame, after = (f.astype(np.float32) for f in frames)
    if not all(pose.reliable for pose in poses):
        return None
    size = frame.shape[1::-1]
    moving = frame.max(axis=2) >= VOID_CHANNEL
    if visible is not None:
        moving &= visible
    to_middle = np.linalg.inv(_square(poses[1].matrix))
    for other, pose in ((before, poses[0]), (after, poses[2])):
        matrix = (to_middle @ _square(pose.matrix))[:2]
        floor = cv2.warpAffine(other, matrix, size)
        known = cv2.warpAffine(np.ones(size[::-1], np.uint8), matrix, size, flags=cv2.INTER_NEAREST)
        moving &= (np.linalg.norm(frame - floor, axis=2) > MOVING_DISTANCE) & (known > 0)
    return moving
