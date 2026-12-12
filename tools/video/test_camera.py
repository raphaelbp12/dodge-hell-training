import math
import unittest

import cv2
import numpy as np

from camera import Camera, Pose, moving_blobs

SCALE = 35.0  # Pixels per tile.
SIZE = (480, 400)  # Width, height.
ANCHOR = (240.0, 200.0)
ANGLE_TOLERANCE_DEGREES = 0.1
SHIFT_TOLERANCE_PX = 0.5


def floor_texture():
    """A pattern that repeats every tile, with the large uneven patches a real arena has."""
    generator = np.random.default_rng(52)
    tile = generator.integers(60, 200, (7, 7), np.uint8)
    pattern = np.tile(cv2.resize(tile, (35, 35), interpolation=cv2.INTER_NEAREST), (30, 30)).astype(np.float32)
    patches = cv2.resize(generator.uniform(0.6, 1.2, (12, 12)).astype(np.float32), (1050, 1050))
    return cv2.cvtColor(np.clip(pattern * patches, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)


def arena_texture():
    """A floor that never repeats. On a repeating one, a movement of 0.75 tile looks exactly like one of -0.25."""
    cells = np.random.default_rng(53).integers(60, 200, (150, 150), np.uint8)
    return cv2.cvtColor(cv2.resize(cells, (1050, 1050), interpolation=cv2.INTER_NEAREST), cv2.COLOR_GRAY2BGR)


def view(texture, angle, shift):
    """The floor seen after the camera turned it by `angle` about the anchor and moved it by `shift` pixels."""
    matrix = cv2.getRotationMatrix2D(ANCHOR, -angle, 1.0)
    matrix[:, 2] += shift
    matrix[:, 2] -= matrix[:, :2] @ [280.0, 320.0]
    return cv2.warpAffine(texture, matrix, SIZE)


def to_video(angle, shift, point):
    cos, sin = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    x, y = point[0] - ANCHOR[0], point[1] - ANCHOR[1]
    return np.array([x * cos - y * sin, x * sin + y * cos]) + ANCHOR + shift


class CameraTest(unittest.TestCase):
    def setUp(self):
        self.texture = floor_texture()

    def test_returns_known_turns_and_movements_without_drift(self):
        camera = Camera(SCALE, ANCHOR, SIZE)
        for step in range(40):
            angle, shift = 2.0 * min(step, 20), np.array([1.5 * step, -0.8 * step])
            pose = camera.update(view(self.texture, angle, shift), [])
            self.assertTrue(pose.reliable, step)
            turned = math.degrees(math.atan2(pose.matrix[1, 0], pose.matrix[0, 0]))
            self.assertAlmostEqual(turned, -angle, delta=ANGLE_TOLERANCE_DEGREES)
            # A floor point keeps its arena position.
            point = np.array([260.0, 180.0])
            found = pose.matrix @ [*to_video(angle, shift, point), 1]
            np.testing.assert_allclose(found[:2] * SCALE, point, atol=SHIFT_TOLERANCE_PX)

    def test_marks_a_frame_without_a_floor_and_recovers(self):
        camera = Camera(SCALE, ANCHOR, SIZE)
        camera.update(view(self.texture, 0, (0, 0)), [])
        lost = camera.update(np.zeros((SIZE[1], SIZE[0], 3), np.uint8), [])
        self.assertFalse(lost.reliable)
        back = camera.update(view(self.texture, 1, (3, 0)), [])
        self.assertTrue(back.reliable)
        self.assertAlmostEqual(math.degrees(math.atan2(back.matrix[1, 0], back.matrix[0, 0])), -1, delta=0.1)

    def test_catches_up_after_lost_frames_while_the_player_moved(self):
        arena = arena_texture()
        camera = Camera(SCALE, ANCHOR, SIZE)
        camera.update(view(arena, 0, (0, 0)), [])
        for _ in range(2):
            self.assertFalse(camera.update(np.zeros((SIZE[1], SIZE[0], 3), np.uint8), []).reliable)
        # Three frames of 0.25 tile: more than one frame may move, less than three may.
        pose = camera.update(view(arena, 0, (0.75 * SCALE, 0)), [])
        self.assertTrue(pose.reliable)
        self.assertAlmostEqual(pose.matrix[0, 2], -0.75, delta=SHIFT_TOLERANCE_PX / SCALE)

    def test_rejects_a_movement_of_more_than_half_a_tile_in_one_frame(self):
        arena = arena_texture()
        camera = Camera(SCALE, ANCHOR, SIZE)
        camera.update(view(arena, 0, (0, 0)), [])
        self.assertFalse(camera.update(view(arena, 0, (0.6 * SCALE, 0)), []).reliable)

    def test_flow_window_and_corner_spacing_follow_the_scale(self):
        # The 1080p Queen video (58.4 px/tile) lost the camera for 5 s with the 720p video's pixel sizes.
        for scale, window, spacing in ((35.1, 25, 9), (58.4, 42, 15)):
            camera = Camera(scale, ANCHOR, SIZE)
            self.assertEqual((camera.flow_window_px, camera.corner_spacing_px), (window, spacing), scale)

    def test_ignores_moving_sprites(self):
        camera = Camera(SCALE, ANCHOR, SIZE)
        for step in range(6):
            frame = view(self.texture, 0, (0, 0))
            spots = [(100 + 5 * step + 60 * i, 80 + 50 * j) for i in range(5) for j in range(5)]
            for x, y in spots:
                cv2.circle(frame, (x, y), 13, (255, 0, 0), -1)
                cv2.circle(frame, (x, y), 6, (255, 255, 255), -1)
            pose = camera.update(frame, spots)
        np.testing.assert_allclose(pose.matrix[:, 2] * SCALE, 0, atol=SHIFT_TOLERANCE_PX)


class MovingBlobTest(unittest.TestCase):
    def test_finds_a_moving_object_once_and_no_still_one(self):
        texture = floor_texture()
        camera = Camera(SCALE, ANCHOR, SIZE)
        frames, poses = [], []
        for step in range(3):
            frame = view(texture, step, (2 * step, 0))
            x, y = to_video(step, np.array([2 * step, 0]), (300, 120)).round().astype(int)
            cv2.circle(frame, (int(x), int(y)), 8, (255, 0, 255), -1)
            cv2.circle(frame, (150 + 20 * step, 250), 8, (0, 255, 0), -1)
            frames.append(frame)
            poses.append(camera.update(frame, []))
        blobs = moving_blobs(frames, poses, SCALE)
        self.assertEqual(len(blobs), 1)
        np.testing.assert_allclose(blobs[0], (170, 250), atol=2)

    def test_void_shown_for_one_frame_is_not_a_moving_object(self):
        floor = np.full((SIZE[1], SIZE[0], 3), 140, np.uint8)
        hole = floor.copy()
        hole[200:230, 100:130] = 0
        still = Pose(np.array([[1 / SCALE, 0, 0], [0, 1 / SCALE, 0]]), True)
        self.assertEqual(moving_blobs([floor, hole, floor], [still] * 3, SCALE), [])


if __name__ == "__main__":
    unittest.main()
