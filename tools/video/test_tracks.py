import math
import unittest

import numpy as np

from tracks import Sighting, link

FRAME_RATE = 30.0
SPEED = 6.0  # Tiles per second.


def bullet(start, degrees, frames, first=0, family="ball", speed=SPEED):
    direction = np.array([math.cos(math.radians(degrees)), math.sin(math.radians(degrees))])
    return [
        Sighting(f, family, *(np.array(start) + direction * speed * (f - first) / FRAME_RATE), 1.0) for f in frames
    ]


def inside(_frame, x, y):
    return abs(x) < 8 and abs(y) < 8


class LinkTest(unittest.TestCase):
    def link(self, sightings, last_frame=60):
        return link(sightings, FRAME_RATE, last_frame, inside)

    def test_a_moving_and_turning_camera_keeps_the_arena_direction(self):
        # Video positions are made from the arena path with a known camera and converted back with its pose.
        sightings = []
        for item in bullet((-3, 0), 30, range(30)):
            angle = math.radians(4 * item.frame)
            turn = np.array([[math.cos(angle), -math.sin(angle)], [math.sin(angle), math.cos(angle)]])
            shift = np.array([0.1 * item.frame, 0.05 * item.frame])
            video = turn @ [item.x, item.y] + shift
            sightings.append(Sighting(item.frame, "ball", *(turn.T @ (video - shift)), 1.0))
        (track,) = self.link(sightings)
        self.assertAlmostEqual(track.direction_degrees, 30, delta=0.5)
        self.assertAlmostEqual(track.speed, SPEED, delta=0.05)

    def test_crossing_bullets_keep_their_identities(self):
        tracks = self.link(bullet((-3, 0), 0, range(30)) + bullet((0, -3), 90, range(30)))
        self.assertEqual(sorted(round(t.direction_degrees) for t in tracks), [0, 90])
        self.assertEqual([len(t.frames) for t in tracks], [30, 30])

    def test_bridges_a_short_gap_and_not_a_long_one(self):
        short = self.link(bullet((-4, 0), 0, [*range(10), *range(14, 30)]))
        self.assertEqual([(t.first_frame, t.last_frame) for t in short], [(0, 29)])
        long = self.link(bullet((-4, 0), 0, [*range(10), *range(25, 35)]))
        self.assertEqual([(t.first_frame, t.last_frame) for t in long], [(0, 9), (25, 34)])

    def test_families_never_share_a_track(self):
        tracks = self.link(bullet((-3, 0), 0, range(10)) + bullet((-3, 0), 0, range(10, 20), 0, "other"))
        self.assertEqual(sorted(t.family for t in tracks), ["ball", "other"])

    def test_records_how_each_track_ended(self):
        seen = self.link(bullet((-3, 0), 0, range(20)))
        self.assertEqual(seen[0].end, "seen")
        leaving = self.link(bullet((4, 0), 0, range(20)))
        self.assertEqual(leaving[0].end, "outside")
        cut = self.link(bullet((-3, 0), 0, range(20)), last_frame=19)
        self.assertEqual(cut[0].end, "outside")
        covered = bullet((-3, 0), 0, range(20))
        cover = [Sighting(f, "cover", covered[-1].x + 0.2, 0.0, 1.0) for f in range(40)]
        ball = next(t for t in self.link(covered + cover) if t.family == "ball")
        self.assertEqual(ball.end, "hidden")


if __name__ == "__main__":
    unittest.main()
