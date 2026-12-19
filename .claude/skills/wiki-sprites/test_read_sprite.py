"""python -m unittest discover -s .claude/skills/wiki-sprites"""

import unittest

import numpy as np

from read_sprite import EMPTY, read, template_of

ROWS = ["..AA....", "..AAABB.", "..BAACB.", "...BAAA.", "...BBAAA", "..D..BAA", ".E......", "E......."]
COLOURS = {"A": 0xCE77C1, "B": 0x966BAD, "C": 0x63478C, "D": 0xA05B53, "E": 0x7A444A}


def draw(degrees, cell=5, size=(54, 68)):
    """The sprite as the wiki draws it: every screen pixel takes the colour of the cell under it."""
    h, w = size
    y, x = np.mgrid[0:h, 0:w]
    dx, dy = x - (w - 1) / 2, y - (h - 1) / 2
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    column = np.floor((dx * c + dy * s) / cell + 4).astype(int)
    row = np.floor((dy * c - dx * s) / cell + 4).astype(int)
    codes = np.full(size, EMPTY)
    for i, line in enumerate(ROWS):
        for j, letter in enumerate(line):
            if letter != ".":
                codes[(row == i) & (column == j)] = COLOURS[letter]
    return codes


class ReadSprite(unittest.TestCase):
    def test_reads_an_upright_and_a_turned_sprite(self):
        for turn in (0, 45):
            with self.subTest(turn=turn):
                grid, degrees, unclear, cells = read(draw(turn))
                template, palette = template_of(grid)
                self.assertEqual(degrees, turn)
                self.assertEqual(unclear, 0)
                self.assertEqual(cells, sum(c != "." for c in "".join(ROWS)))
                self.assertEqual(template["rows"], ROWS)
                self.assertEqual(palette, {k: f"#{v:06X}" for k, v in COLOURS.items()})

    def test_a_wrong_cell_size_is_unclear(self):
        _, _, unclear, cells = read(draw(45), cell=7)
        self.assertGreater(unclear, cells * 0.02)


if __name__ == "__main__":
    unittest.main()
