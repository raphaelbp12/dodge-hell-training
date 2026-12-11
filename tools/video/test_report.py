import json
import re
import unittest

import numpy as np

from attacks import Attack, Bullet, VolleyReport
from enemies import Enemy
from health import Reading
from phases import Phase
from report import build_report, contact_sheet, escape, render_summary, review_split

SOURCE = {"video": "queen.mp4", "sourceUrl": None, "frameRate": 30.0, "pixelsPerTile": 35.0}


def volley(frame, bullets=(), reasons=()):
    return VolleyReport("ball", frame, (1.0, 2.0), list(bullets), 3, True, 120.0, list(reasons))


def make(volleys, attacks=(), strangers=(), enemies=(), phases=None, shooters=None, boss=None):
    phases = phases or [Phase(10.0, 40.0, ["attacks change"], "low")]
    shooters = shooters or [(None, [])] * len(volleys)
    return build_report(SOURCE, phases, [(11.0, Reading(900, 1000, True))], list(enemies), [(300, 1.0, 2.0)],
                        volleys, shooters, list(attacks), list(strangers), 30.0, boss)


class ReportTest(unittest.TestCase):
    def test_values_the_footage_does_not_show_stay_null(self):
        report = make([volley(300)])
        v = report["volleys"][0]
        self.assertIsNone(v["speedTilesPerSecond"])
        self.assertIsNone(v["lifetimeSeconds"])
        self.assertIsNone(v["shooterId"])
        self.assertEqual(v["timeSeconds"], 10.0)
        json.dumps(report)  # serialisable

    def test_a_seen_bullet_gives_speed_and_lifetime(self):
        report = make([volley(300, [Bullet(10.0, 8.0, 2.0, "linear")])])
        self.assertEqual(report["volleys"][0]["speedTilesPerSecond"], 8.0)
        self.assertEqual(report["volleys"][0]["lifetimeSeconds"], 2.0)

    def test_attacks_name_their_volleys_and_shooter(self):
        a, b = volley(300), volley(330)
        enemy = Enemy("killer-bee-queen", [300, 330], [(1.0, 2.0), (1.0, 2.0)])
        attack = Attack("ball", 3, 1.0, None, [a, b], [])
        report = make([a, b], [attack], enemies=[enemy], shooters=[(0, []), (0, [])], boss="killer-bee-queen")
        self.assertEqual(report["attacks"][0]["volleyIds"], ["v0", "v1"])
        self.assertEqual(report["volleys"][0]["shooterId"], "e0")
        self.assertEqual(report["entities"][0]["kind"], "boss")
        self.assertEqual(report["entities"][-1]["kind"], "player")
        self.assertIn("killer-bee-queen", render_summary(report, 20000, (0, 0)))

    def test_a_fight_with_no_unknowns(self):
        text = render_summary(make([volley(300)]), 20000, (0, 0))
        self.assertIn("No unknown objects", text)

    def test_a_long_fight_stays_within_the_limit_and_says_what_was_left_out(self):
        report = make([volley(300 + i, reasons=[f"reason {i}"]) for i in range(400)])
        text = render_summary(report, 5000, (0, 0))
        self.assertLessEqual(len(text), 5000)
        self.assertRegex(text, r"\d+ more low-confidence entries left out; fight.json has them all")

    def test_every_attack_keeps_its_line_within_the_limit(self):
        shooter = Enemy("killer-bee-queen", [0, 9000], [(1.0, 2.0)] * 2)
        vs = [volley(300 + 40 * i, reasons=["r"]) for i in range(303)]
        attacks = [Attack("red-ball", 12, 0.41, 27.9, [v], ["r"]) for v in vs]
        phases = [Phase(10.0 + 15 * i, 25.0 + 15 * i, ["e"], "low") for i in range(28)]
        report = make(vs, attacks, enemies=[shooter], phases=phases, shooters=[(0, [])] * 303, boss="killer-bee-queen")
        text = render_summary(report, 20000, (0, 0))
        self.assertLessEqual(len(text), 20000)
        self.assertEqual(len(re.findall(r"\n  - red-ball\b", text)), 303)
        self.assertNotIn("attack lines left out", text)
        self.assertRegex(text, r"\d+ more low-confidence entries left out; fight.json has them all")
        for heading in ("## Low-confidence results", "## Unknown objects", "## What one video cannot show"):
            self.assertIn(heading, text)

    def test_the_boss_comes_from_the_configuration(self):
        e = Enemy("other-boss", [300], [(0.0, 0.0)])
        self.assertEqual(make([volley(300)], enemies=[e], boss="other-boss")["entities"][0]["kind"], "boss")
        self.assertEqual(make([volley(300)], enemies=[e], boss="killer-bee-queen")["entities"][0]["kind"], "minion")

    def test_the_review_sheet_holds_unknown_groups_and_least_certain_results(self):
        unknown, uncertain = review_split(list(range(188)), list(range(300)), 112)
        self.assertEqual(len(unknown) + len(uncertain), 112)
        self.assertTrue(unknown and uncertain)
        self.assertEqual(review_split([1], [2, 3], 112), ([1], [2, 3]))

    def test_text_from_names_is_escaped(self):
        self.assertEqual(escape("a|b\n*c*"), "a\\|b \\*c\\*")
        report = make([volley(300)], enemies=[Enemy("x|<b>\nhi", [300], [(0.0, 0.0)])])
        text = render_summary(report, 20000, (0, 0))
        self.assertNotIn("<b>", text)
        self.assertNotIn("x|", text)

    def test_contact_sheet_fits_and_counts(self):
        crops = [(f"c{i}", np.zeros((50, 50, 3), np.uint8)) for i in range(500)]
        sheet, shown = contact_sheet(crops, (1280, 720))
        self.assertLessEqual(sheet.shape[1], 1280)
        self.assertLessEqual(sheet.shape[0], 720)
        self.assertTrue(0 < shown < 500)


if __name__ == "__main__":
    unittest.main()
