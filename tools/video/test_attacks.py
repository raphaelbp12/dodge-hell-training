import math
import unittest

from attacks import describe_volley, group_attacks
from test_volleys import ORIGIN, RATE, ring, track
from tracks import Track
from volleys import Volley


def volley(family, frame, tracks):
    return Volley(family, frame, ORIGIN, tracks)


def path(points_of_age, spawn=100, first_seen=4, end="seen"):
    result = Track("ball", frame_rate=RATE)
    for age in range(first_seen, first_seen + 40):
        result.frames.append(spawn + age)
        result.points.append(points_of_age(age / RATE))
    result.end = end
    result.fit()
    return result


def shape(family, frame, tracks):
    return describe_volley(volley(family, frame, tracks))


class VolleyGeometryTest(unittest.TestCase):
    def test_an_even_ring_reports_angles_speed_and_lifetime(self):
        report = shape("ball", 100, ring("ball", 100, 6))
        self.assertEqual((report.arms, report.ring, report.low_confidence), (6, True, []))
        self.assertEqual([round(b.angle) for b in sorted(report.bullets, key=lambda b: b.angle)], [0, 60, 120, 180, 240, 300])
        self.assertAlmostEqual(report.bullets[0].speed, 6.0, places=2)
        self.assertAlmostEqual(report.bullets[0].lifetime, 23 / RATE, places=3)

    def test_lifetime_is_none_unless_the_end_was_seen_inside(self):
        tracks = ring("ball", 100, 3)
        tracks[0].end = "outside"
        report = shape("ball", 100, tracks)
        self.assertEqual([b.lifetime is None for b in report.bullets], [True, False, False])

    def test_a_cone_is_not_a_ring_and_is_not_low_confidence(self):
        report = shape("ball", 100, [track("ball", 100, 20 * k) for k in range(5)])
        self.assertEqual((report.arms, report.ring, report.low_confidence), (5, False, []))

    def test_a_ring_with_one_hidden_bullet_is_low_confidence(self):
        report = shape("ball", 100, ring("ball", 100, 6)[:5])
        self.assertEqual((report.arms, len(report.bullets), report.ring), (6, 5, True))
        self.assertTrue(any("missing" in reason for reason in report.low_confidence))

    def test_arms_of_three_shot_fans_count_as_four_arms(self):
        # Phase 3 bee shots: 4 arms 90 degrees apart, each a fan of 3 bullets about 8 degrees apart.
        angles = [c + d for c in (60, 150, 240, 330) for d in (-8, 0, 8)]
        report = shape("bee", 100, [track("bee", 100, a) for a in angles])
        self.assertEqual((report.arms, report.per_arm, report.ring, report.low_confidence), (4, 3, True, []))

    def test_a_fan_with_a_hidden_bullet_is_low_confidence(self):
        angles = [c + d for c in (60, 150, 240, 330) for d in (-8, 0, 8)][1:]
        report = shape("bee", 100, [track("bee", 100, a) for a in angles])
        self.assertEqual((report.arms, report.per_arm), (4, 3))
        self.assertTrue(any("1 bullet(s) missing" in reason for reason in report.low_confidence))

    def test_an_unreliable_camera_is_low_confidence(self):
        report = describe_volley(volley("ball", 100, ring("ball", 100, 4)), frozenset({105}))
        self.assertTrue(any("camera" in reason for reason in report.low_confidence))

    def test_motion_names(self):
        def line(t):
            return ORIGIN[0] + 6 * t, ORIGIN[1]

        def boomerang(t):
            return ORIGIN[0] + 6 * (t if t < 0.6 else 1.2 - t), ORIGIN[1]

        def turning(t):  # A circle of 3 tiles' radius at 6 tiles/s: 115 degrees per second.
            return ORIGIN[0] + 3 * math.sin(2 * t), ORIGIN[1] + 3 * (1 - math.cos(2 * t))

        def wavy(t):
            return ORIGIN[0] + 6 * t, ORIGIN[1] + 0.5 * math.sin(2 * math.pi * t)

        motions = {name: shape("ball", 100, [path(f)]).bullets[0].motion for name, f in
                   dict(linear=line, boomerang=boomerang, turning=turning, wavy=wavy).items()}
        self.assertEqual(motions, {"linear": "linear", "boomerang": "boomerang", "turning": "turning", "wavy": "wavy"})


def spiral(family, arms, turn, rate, times, frame_rate=RATE):
    return [ring(family, round(t * frame_rate), arms, turn + rate * t)[0:arms] for t in times]


class AttackTest(unittest.TestCase):
    TIMES = [3.0, 3.5, 4.0, 4.5]

    def reports(self, volleys):
        return [describe_volley(v) for v in volleys]

    def test_a_spiral_of_fans_rotates_by_its_arm_centres(self):
        volleys = [volley("bee", round(t * RATE), [track("bee", round(t * RATE), c + 20 * t + d)
                                                   for c in (0, 90, 180, 270) for d in (-8, 0, 8)]) for t in self.TIMES]
        (attack,) = group_attacks(self.reports(volleys), RATE)
        self.assertEqual((attack.arms, attack.per_arm), (4, 3))
        self.assertAlmostEqual(attack.rotation, 20.0, delta=0.5)

    def test_a_spiral_reports_arms_interval_and_rotation(self):
        volleys = [volley("blue", round(t * RATE), ring("blue", round(t * RATE), 3, 37.5 * t)) for t in self.TIMES]
        (attack,) = group_attacks(self.reports(volleys), RATE)
        self.assertEqual(attack.arms, 3)
        self.assertAlmostEqual(attack.interval, 0.5, places=2)
        self.assertAlmostEqual(attack.rotation, 37.5, delta=0.5)
        self.assertEqual(attack.low_confidence, [])

    def test_two_opposite_spirals_at_the_same_times_are_two_attacks(self):
        volleys = [
            volley("blue", round(t * RATE),
                   ring("blue", round(t * RATE), 3, 37.5 * t) + ring("blue", round(t * RATE), 3, 60 - 37.5 * t))
            for t in (3.0, 3.25, 3.5)  # Before the spirals' arms meet, which a later time would make ambiguous.
        ]
        attacks = group_attacks(self.reports(volleys), RATE)
        self.assertEqual([a.arms for a in attacks], [3, 3])
        low, high = sorted(a.rotation for a in attacks)
        self.assertAlmostEqual(low, -37.5, delta=1.5)
        self.assertAlmostEqual(high, 37.5, delta=1.5)

    def test_two_opposite_spirals_that_overlap_at_times_stay_two_spirals(self):
        # Phase 3 blue balls: a volley every 0.4 s of two 3-arm rings turning 15 degrees per volley each way; every
        # 4th volley the rings coincide and only 3 bullets are seen.
        volleys = []
        for k in range(9):
            frame = round((3.0 + 0.4 * k) * RATE)
            both = ring("blue", frame, 3, 15 * k) + ([] if k % 4 == 0 else ring("blue", frame, 3, -15 * k))
            volleys.append(volley("blue", frame, both))
        attacks = group_attacks(self.reports(volleys), RATE)
        self.assertEqual([(a.arms, len(a.volleys)) for a in attacks], [(3, 9), (3, 9)])
        low, high = sorted(a.rotation for a in attacks)
        self.assertAlmostEqual(low, -37.5, delta=1.5)
        self.assertAlmostEqual(high, 37.5, delta=1.5)
        self.assertAlmostEqual(attacks[0].interval, 0.4, places=2)

    def test_an_ambiguous_rotation_is_the_slowest_and_low_confidence(self):
        volleys = [volley("red", round(t * RATE), ring("red", round(t * RATE), 4, 80 * t)) for t in self.TIMES]
        (attack,) = group_attacks(self.reports(volleys), RATE)
        self.assertAlmostEqual(attack.rotation, 80, delta=1)
        self.assertTrue(any("fits as well" in reason for reason in attack.low_confidence))

    def test_an_attack_with_two_volleys_has_an_interval_but_is_low_confidence(self):
        volleys = [volley("blue", round(t * RATE), ring("blue", round(t * RATE), 3, 37.5 * t)) for t in self.TIMES[:2]]
        (attack,) = group_attacks(self.reports(volleys), RATE)
        self.assertAlmostEqual(attack.interval, 0.5, places=2)
        self.assertTrue(any("too few" in reason for reason in attack.low_confidence))

    def test_a_single_volley_has_no_interval(self):
        (attack,) = group_attacks(self.reports([volley("blue", 100, ring("blue", 100, 3))]), RATE)
        self.assertIsNone(attack.interval)
        self.assertIsNone(attack.rotation)


if __name__ == "__main__":
    unittest.main()
