import unittest

import numpy as np

from health import Reading, clean, colour_name, parse_health, read_text


def glyph_images():
    rng = np.random.default_rng(7)
    return {g: [rng.integers(0, 256, (17, 5 if g == "1" else 8)).astype(np.uint8)] for g in "0123456789K/"}


def strip_of(text, templates, gap=1, margin=6):
    parts = [np.zeros((17, margin), np.uint8)]
    for glyph in text:
        parts += [templates[glyph][0], np.zeros((17, gap), np.uint8)]
    return np.hstack(parts + [np.zeros((17, margin), np.uint8)])


class ParseTests(unittest.TestCase):
    def test_exact_value(self):
        self.assertEqual(parse_health("80928/113K"), Reading(80928, 113000, True))

    def test_value_with_k_is_exact_to_a_thousand(self):
        self.assertEqual(parse_health("106K/113K"), Reading(106000, 113000, False))

    def test_unreadable_text_is_none(self):
        for text in ("", "8092/", "80928113K", "80x28/113K", "K/113K"):
            self.assertIsNone(parse_health(text), text)


class ReadTextTests(unittest.TestCase):
    def test_both_formats_are_read_from_images(self):
        templates = glyph_images()
        for text in ("80928/113K", "106K/113K"):
            self.assertEqual(read_text(strip_of(text, templates), templates), text)

    def test_blank_strip_is_empty(self):
        self.assertEqual(read_text(np.zeros((17, 120), np.uint8), glyph_images()), "")


def series(values, start=0.0, step=1 / 30):
    return [(start + i * step, None if v is None else Reading(v, 113000, True)) for i, v in enumerate(values)]


class CleanTests(unittest.TestCase):
    def values(self, readings):
        return [r.value for _, r in clean(readings)]

    def test_unreadable_frame_is_dropped(self):
        self.assertEqual(self.values(series([50000, None, 49900])), [50000, 49900])

    def test_one_frame_jump_is_dropped(self):
        self.assertEqual(self.values(series([50000, 50000, 90000, 49900, 49900])), [50000, 50000, 49900, 49900])

    def test_lasting_increase_is_kept(self):
        values = [50000, 50000, 60000, 60000, 60000]
        self.assertEqual(self.values(series(values)), values)

    def test_thousand_step_of_k_readings_is_not_a_jump(self):
        values = [106000, 105000, 104000]
        self.assertEqual(self.values(series(values)), values)


class ColourTests(unittest.TestCase):
    def test_names_from_the_bar_fill(self):
        for bgr, name in (((219, 46, 34), "blue"), ((56, 209, 121), "green"), ((0, 140, 255), "orange"),
                          ((20, 20, 230), "red")):
            self.assertEqual(colour_name(bgr), name)

    def test_grey_has_no_name(self):
        self.assertIsNone(colour_name((90, 90, 90)))


if __name__ == "__main__":
    unittest.main()
