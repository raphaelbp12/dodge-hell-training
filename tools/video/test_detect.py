import math
import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

from detect import MIN_SCORE, Detector, cache_key, colour_objects
from sprites import Sprite, load_sprites, render, sprite_name

SCALE = 35.0  # Pixels per tile, close to the Queen footage.
FLOOR = (20, 110, 225)  # Orange, BGR.
BALL_ROWS = ["...AA...", "..ABBA..", ".ABCCBA.", "ABCDDCBA", "ABCDDCBA", ".ABCCBA.", "..ABBA..", "...AA..."]
DART_ROWS = ["AA......", ".BBBA...", "..BBBCCC", ".BBBA...", "AA......"]


def sprite(name, rows, colours):
    mask = np.array([[cell != "." for cell in row] for row in rows])
    art = np.array([[colours.get(cell, (0, 0, 0)) for cell in row] for row in rows], np.uint8)
    return Sprite(name, art, mask, 1)


BLUE = sprite("blue-ball", BALL_ROWS, {"A": (60, 20, 0), "B": (180, 37, 0), "C": (162, 126, 21), "D": (161, 170, 30)})
RED = sprite("red-ball", BALL_ROWS, {"A": (11, 0, 132), "B": (14, 0, 190), "C": (46, 68, 241), "D": (61, 119, 238)})
YELLOW = sprite("yellow-ball", BALL_ROWS, {"A": (127, 233, 255), "B": (170, 233, 255), "C": (32, 186, 255), "D": (255, 255, 255)})
DART = sprite("green-dart", DART_ROWS, {"A": (28, 122, 51), "B": (53, 165, 81), "C": (133, 219, 155)})
BEE = sprite(
    "bee-shot",
    ["WW.WW...", "WWKOW...", ".OKO....", "...WW.WW", "...WWKOW", "....OKO."],
    {"W": (242, 242, 242), "K": (12, 12, 12), "O": (20, 130, 240)},
)
SPRITES = {s.name: s for s in (BLUE, RED, YELLOW, DART)}


def floor():
    return np.full((200, 300, 3), FLOOR, np.uint8)


def draw(frame, item, x, y, angle=0.0):
    colour, alpha = render(item, SCALE, angle)
    half = alpha.shape[0] // 2
    area = frame[y - half : y + half + 1, x - half : x + half + 1]
    area[:] = np.round(colour * alpha[..., None] + area * (1 - alpha[..., None]))


class DetectorTest(unittest.TestCase):
    def setUp(self):
        self.detector = Detector(SPRITES, SCALE)

    def assert_found(self, found, expected):
        self.assertEqual(sorted(d.family for d in found), sorted(name for name, _, _ in expected))
        for name, x, y in expected:
            nearest = min(math.hypot(d.x - x, d.y - y) for d in found if d.family == name)
            self.assertLessEqual(nearest, 2.0, name)

    def test_finds_one_sprite_at_its_place_and_angle(self):
        frame = floor()
        draw(frame, DART, 150, 90, 130)
        found = self.detector.detect(frame, 7)
        self.assert_found(found, [("green-dart", 150, 90)])
        self.assertEqual(found[0].frame, 7)
        self.assertLessEqual(abs((found[0].angle - 130 + 180) % 360 - 180), 15)

    def test_separates_one_shape_in_two_colours(self):
        frame = floor()
        draw(frame, BLUE, 80, 90, 20)
        draw(frame, RED, 200, 90, 20)
        self.assert_found(self.detector.detect(frame, 0), [("blue-ball", 80, 90), ("red-ball", 200, 90)])

    def test_finds_both_of_two_overlapping_sprites(self):
        frame = floor()
        draw(frame, BLUE, 140, 90)
        draw(frame, RED, 157, 90)
        self.assert_found(self.detector.detect(frame, 0), [("blue-ball", 140, 90), ("red-ball", 157, 90)])

    def test_finds_a_blurred_sprite_on_a_similar_background(self):
        frame = floor()
        frame[::12] = frame[:, ::12] = (30, 180, 245)
        draw(frame, YELLOW, 150, 90, 30)
        frame = cv2.GaussianBlur(frame, (0, 0), 1.2)
        self.assert_found(self.detector.detect(frame, 0), [("yellow-ball", 150, 90)])

    def test_finds_nothing_on_an_empty_floor(self):
        frame = floor()
        frame[::12] = frame[:, ::12] = (30, 180, 245)
        self.assertEqual(self.detector.detect(frame, 0), [])

    def test_finds_a_bomb_trail_and_not_a_small_block_of_its_colour(self):
        bomb = Sprite("white-bomb", np.array([[(0, 0, 0), (255, 255, 255)]], np.uint8), np.ones((1, 2), bool), 1)
        frame = floor()
        for step in range(7):
            corner = (130 + 4 * step, 84)
            cv2.rectangle(frame, corner, (corner[0] + 9, 95), (255, 255, 255), -1)
            cv2.rectangle(frame, corner, (corner[0] + 9, 95), (0, 0, 0), 1)
        cv2.rectangle(frame, (220, 90), (227, 97), (255, 255, 255), -1)
        found = Detector({"white-bomb": bomb}, SCALE).detect(frame, 0)
        self.assertEqual([d.family for d in found], ["white-bomb"])
        self.assertLessEqual(math.hypot(found[0].x - 147, found[0].y - 89.5), 5)

    def test_bee_wings_are_not_a_bomb_trail(self):
        bomb = Sprite("white-bomb", np.array([[(0, 0, 0), (255, 255, 255)]], np.uint8), np.ones((1, 2), bool), 1)
        for value, expected in ((255, ["white-bomb"]), (242, [])):
            with self.subTest(value):
                frame = floor()
                cv2.rectangle(frame, (130, 84), (158, 95), (value,) * 3, -1)
                found = Detector({"white-bomb": bomb, "bee-shot": BEE}, SCALE).detect(frame, 0)
                self.assertEqual([d.family for d in found], expected)

    def test_a_bomb_whose_colour_no_other_sprite_has_may_be_impure(self):
        bomb = Sprite("red-bomb", np.array([[(0, 0, 0), (0, 0, 255)]], np.uint8), np.ones((1, 2), bool), 1)
        frame = np.zeros((200, 300, 3), np.uint8)
        cv2.rectangle(frame, (130, 84), (158, 95), (20, 20, 235), -1)
        found = Detector({"red-bomb": bomb, "bee-shot": BEE}, SCALE).detect(frame, 0)
        self.assertEqual([d.family for d in found], ["red-bomb"])

    def test_finds_every_bee_shot_of_a_tight_fan_in_blurred_video(self):
        # The right-hand fan of the Queen footage's frame 10361.
        fan = [(138, 67, 305), (137, 83, 313), (134, 100, 320)]
        frame = floor()
        for x, y, angle in fan:
            draw(frame, BEE, x, y, angle)
        frame = cv2.GaussianBlur(frame, (0, 0), 1.2)
        found = Detector({"bee-shot": BEE}, SCALE).detect(frame, 0)
        self.assert_found(found, [("bee-shot", x, y) for x, y, _ in fan])

    def test_keeps_a_mostly_covered_sprite_as_weak_only_on_request(self):
        frame = floor()
        draw(frame, BLUE, 150, 90)
        frame[:, 152:] = FLOOR
        self.assertEqual(self.detector.detect(frame, 0), [])
        weak = [d for d in self.detector.detect(frame, 0, weak=True) if d.family == "blue-ball"]
        self.assertEqual(len(weak), 1)
        self.assertLess(weak[0].score, MIN_SCORE)

    def test_the_edge_of_a_sprite_is_not_a_smaller_sprite(self):
        spike = sprite("blue-spike", ["AAAABB"], {"A": (60, 20, 0), "B": (180, 37, 0)})
        frame = floor()
        draw(frame, BLUE, 150, 90, 45)
        found = Detector({**SPRITES, "blue-spike": spike}, SCALE).detect(frame, 0, weak=True)
        self.assertEqual([d.family for d in found if d.family == "blue-spike"], [])
        self.assertIn("blue-ball", [d.family for d in found])

    def test_skips_the_ignore_areas(self):
        frame = floor()
        draw(frame, BLUE, 80, 90)
        detector = Detector(SPRITES, SCALE, ignore_areas=[(50, 60, 60, 60)])
        self.assertEqual(detector.detect(frame, 0), [])

    def test_reports_positions_in_video_pixels_for_an_offset_play_area(self):
        frame = floor()
        draw(frame, BLUE, 180, 90)
        detector = Detector(SPRITES, SCALE, play_area=(100, 20, 200, 180))
        self.assert_found(detector.detect(frame, 0), [("blue-ball", 180, 90)])


class SpriteFileTest(unittest.TestCase):
    def test_names_the_family_from_the_wiki_file(self):
        self.assertEqual(sprite_name("EH-Queen-Blue-Stinger-Large_1kpmZbT.png"), "blue-stinger-large")
        self.assertEqual(sprite_name("EH-Red-Ball_NdTEate.png"), "red-ball")
        self.assertEqual(sprite_name("White-Bomb_xlsPmeL.png"), "white-bomb")

    def test_reduces_a_wiki_upscale_to_its_native_grid(self):
        with tempfile.TemporaryDirectory() as folder:
            page = np.full((60, 70, 4), (84, 84, 84, 255), np.uint8)
            big = np.kron(BLUE.mask, np.ones((5, 5), bool))
            page[10:50, 15:55, :3][big] = np.kron(BLUE.art, np.ones((5, 5, 1), np.uint8))[big]
            cv2.imwrite(str(Path(folder) / "EH-Blue-Ball_x.png"), page)
            loaded = load_sprites(Path(folder))["blue-ball"]
        np.testing.assert_array_equal(loaded.mask, BLUE.mask)
        np.testing.assert_array_equal(loaded.art[loaded.mask], BLUE.art[BLUE.mask])


class CacheKeyTest(unittest.TestCase):
    def test_every_input_changes_the_key(self):
        with tempfile.TemporaryDirectory() as name:
            folder = Path(name)
            files = [folder / part for part in ("video.mp4", "config.json", "ball.png", "detect.py")]
            for file in files:
                file.write_text("SETTING = 1")
            first = cache_key(files[0], files[1:], (0, 10))
            self.assertEqual(first, cache_key(files[0], files[1:], (0, 10)))
            self.assertNotEqual(first, cache_key(files[0], files[1:], (0, 11)))
            for file in files:
                with self.subTest(file.name):
                    file.write_text("SETTING = 25")
                    self.assertNotEqual(first, cache_key(files[0], files[1:], (0, 10)))
                    file.write_text("SETTING = 1")


class ColourObjectsTest(unittest.TestCase):
    BOTH = ("blue-glaive", "red-glaive")

    def setUp(self):
        self.frame = np.full((60, 80, 3), (30, 110, 220), np.uint8)  # The orange floor, BGR.
        self.moving = np.ones((60, 80), bool)

    def test_groups_the_moving_specks_of_one_glaive_colour(self):
        # A glaive arrives as scattered squares of its colour (Queen phase 4); nearby specks are one object.
        self.frame[20:23, 20:22] = self.frame[20:23, 24:26] = (180, 40, 0)  # Blue.
        self.frame[40:43, 60:64] = (0, 30, 150)  # A red glaive's red.
        found = colour_objects(self.frame, self.moving, self.BOTH)
        self.assertEqual(found, [("blue-glaive", 22.5, 21.0), ("red-glaive", 61.5, 41.0)])

    def test_still_floor_of_the_colour_off_list_sprites_and_specks_are_nothing(self):
        self.frame[40:43, 60:63] = (0, 10, 150)
        still = self.moving.copy()
        still[40:43, 60:63] = False
        self.assertEqual(colour_objects(self.frame, still, self.BOTH), [])
        self.assertEqual(colour_objects(self.frame, self.moving, ("blue-glaive",)), [])
        self.assertEqual(colour_objects(self.frame, self.moving, None), [])
        self.frame[10, 10] = (180, 40, 0)  # One pixel is noise.
        self.assertEqual(colour_objects(self.frame, self.moving, ("blue-glaive",)), [])

    def test_specks_of_one_glaive_15_pixels_apart_are_one_object_and_glaives_40_apart_stay_two(self):
        # Queen phase 4, frame 10896: one blue glaive was marked about 3 times, its marks 13-17 pixels apart.
        self.frame = np.full((60, 120, 3), (30, 110, 220), np.uint8)
        self.moving = np.ones((60, 120), bool)
        for x in (10, 25, 50, 65):
            self.frame[20:24, x : x + 3] = (180, 40, 0)
        found = colour_objects(self.frame, self.moving, self.BOTH)
        self.assertEqual(len(found), 2)

    def test_purple_player_shots_are_no_blue_glaive(self):
        # Player shots measure BGR about (200, 50, 140) in frame 10896: blue above green and red, red far above green.
        self.frame[20:24, 20:24] = (200, 50, 140)
        self.assertEqual(colour_objects(self.frame, self.moving, self.BOTH), [])

    def test_a_red_fringe_on_a_blue_glaive_is_no_red_glaive(self):
        self.frame[20:24, 20:24] = (180, 40, 0)
        self.frame[24:27, 20:24] = (0, 10, 150)  # Compression's red edge below the blue specks.
        self.assertEqual([name for name, _, _ in colour_objects(self.frame, self.moving, self.BOTH)], ["blue-glaive"])


if __name__ == "__main__":
    unittest.main()
