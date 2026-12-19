"""python -m unittest discover -s .claude/skills/house-sprite"""

import unittest

from preview_sprite import check, floor_colour, load, shape_changes

FLOOR = "#1e1a26"
GOOD = {"palette": ["#f4eef5", "#c4304f"], "rows": [".00.", "0110", ".11."]}


class Check(unittest.TestCase):
    def test_the_house_example_breaks_no_rule(self):
        self.assertEqual(check(load("dancer-miko"), floor_colour())[0], [])

    def test_a_good_sprite_passes_without_a_warning(self):
        self.assertEqual(check(GOOD, FLOOR), ([], []))

    def test_each_broken_rule_is_named(self):
        for change, words in (
            ({"rows": [".00", "0110", ".11."]}, "differ in length"),
            ({"palette": ["#f4eef5"]}, "the palette has 1"),
            ({"palette": ["#F4EEF5", "#c4304f"]}, "lower-case"),
            ({"rows": ["....", ".00.", "0110"]}, "trim"),
            ({"palette": [f"#f0f0f{i}" for i in range(10)], "rows": ["0123456789"]}, "10 colours"),
        ):
            with self.subTest(words):
                self.assertIn(words, " ".join(check({**GOOD, **change}, FLOOR)[0]))

    def test_an_edge_in_the_floor_colour_is_a_warning(self):
        broken, warnings = check({**GOOD, "palette": [FLOOR, "#c4304f"]}, FLOOR)
        self.assertEqual(broken, [])
        self.assertIn("melt into the floor", warnings[0])


    def test_shape_changes_counts_cells_and_ignores_colours(self):
        self.assertEqual(shape_changes(GOOD["rows"], [".11.", "1001", ".00."]), 0)
        self.assertEqual(shape_changes(GOOD["rows"], ["111.", "1001", "..0."]), 2)
        self.assertIsNone(shape_changes(GOOD["rows"], [".11.", "1001"]))

    def test_a_shot_of_the_game_loads_by_its_id(self):
        shot = load("red-ball")
        self.assertEqual(shot["palette"][0], "#84000b")
        self.assertEqual({int(cell, 36) for row in shot["rows"] for cell in row if cell != "."}, {0, 1, 2, 3})


if __name__ == "__main__":
    unittest.main()
