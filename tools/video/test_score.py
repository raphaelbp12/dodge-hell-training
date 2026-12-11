import unittest
from collections import Counter

from score import REPOSITORY, answer_key, score

PHASE_3 = (REPOSITORY / "docs" / "killer-bee-queen-study-TFclwuPtC94.json", 340.833, 358.833)


def events(count, family="ball", gap=1.0):
    return [(family, 10 + gap * i) for i in range(count)]


class AnswerKeyTest(unittest.TestCase):
    def test_phase_3_has_the_plans_events(self):
        key = answer_key(*PHASE_3)
        self.assertEqual(
            Counter(family for family, _ in key),
            {"blue-ball": 36, "red-ball": 36, "yellow-ball": 6, "white-bomb": 6, "bee-shot": 5, "red-glaive": 3},
        )
        self.assertEqual(len(key), 92)


class ScoreTest(unittest.TestCase):
    def test_one_volley_never_matches_two_events(self):
        result = score([("ball", 10.0), ("ball", 10.06)], [("ball", 10.03)], 30)
        self.assertEqual((len(result.found), len(result.missed), len(result.false)), (1, 1, 0))

    def test_finds_the_largest_matching(self):
        # The nearest pair first would leave the second volley without an event.
        result = score([("ball", 10.0), ("ball", 10.06)], [("ball", 10.05), ("ball", 10.12)], 30)
        self.assertEqual(len(result.found), 2)

    def test_the_tolerance_is_two_frames(self):
        self.assertEqual(len(score([("ball", 10.0)], [("ball", 10 + 2 / 30)], 30).found), 1)
        self.assertEqual(len(score([("ball", 10.0)], [("ball", 10.07)], 30).found), 0)
        # The study stores microseconds: 351.233333 is frame 10537, two frames before 10539.
        self.assertEqual(len(score([("ball", 351.233333)], [("ball", 10539 / 30)], 30).found), 1)
        self.assertEqual(len(score([("ball", 351.233333)], [("ball", 10540 / 30)], 30).found), 0)

    def test_families_never_match_each_other(self):
        self.assertEqual(len(score([("red", 10.0)], [("blue", 10.0)], 30).found), 0)

    def test_passes_exactly_at_both_targets(self):
        key = events(10)
        self.assertTrue(score(key, key[:9] + [("ball", 50.0)], 30).passed)

    def test_fails_just_below_the_found_target(self):
        key = events(92)
        self.assertTrue(score(key, key[:83], 30).passed)
        self.assertFalse(score(key, key[:82], 30).passed)

    def test_fails_just_above_the_false_target(self):
        key = events(90)
        self.assertTrue(score(key, key + events(10, "other"), 30).passed)
        self.assertFalse(score(key, key + events(11, "other"), 30).passed)


if __name__ == "__main__":
    unittest.main()
