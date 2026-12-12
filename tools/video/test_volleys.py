import math
import random
import unittest

from enemies import Enemy
from tracks import Sighting, Track
from volleys import find_volleys

RATE = 30.0
ORIGIN = (4.0, -2.0)


def track(family, spawn_frame, degrees, first_seen=4, length=20, speed=6.0, origin=ORIGIN):
    """A bullet first seen some frames after its spawn, as when the shooter's body covers it."""
    result = Track(family, frame_rate=RATE)
    for age in range(first_seen, first_seen + length):
        result.frames.append(spawn_frame + age)
        distance = speed * age / RATE
        result.points.append(
            (
                origin[0] + distance * math.cos(math.radians(degrees)),
                origin[1] + distance * math.sin(math.radians(degrees)),
            )
        )
    result.fit()
    return result


def ring(family, spawn_frame, arms, turn=0.0, **options):
    return [track(family, spawn_frame, turn + 360 * arm / arms, **options) for arm in range(arms)]


class VolleyTest(unittest.TestCase):
    def test_a_ring_is_one_volley_timed_at_its_spawn(self):
        (volley,) = find_volleys(ring("ball", 100, 6))
        self.assertEqual(len(volley.tracks), 6)
        self.assertAlmostEqual(volley.frame, 100, delta=0.1)
        self.assertAlmostEqual(math.dist(volley.origin, ORIGIN), 0, delta=0.05)

    def test_two_rings_04_seconds_apart_are_two_volleys(self):
        volleys = find_volleys(ring("ball", 100, 6) + ring("ball", 112, 6, 15))
        self.assertEqual([round(v.frame) for v in volleys], [100, 112])
        self.assertEqual([len(v.tracks) for v in volleys], [6, 6])

    def test_two_families_at_one_time_stay_apart(self):
        volleys = find_volleys(ring("blue", 100, 6) + ring("red", 100, 4))
        self.assertEqual(sorted((v.family, len(v.tracks)) for v in volleys), [("blue", 6), ("red", 4)])

    def test_opposite_pairs_from_a_known_shooter_keep_their_own_times(self):
        pairs = [t for step in range(4) for t in ring("red", 100 + 12 * step, 2, 16 * step)]
        volleys = [v for v in find_volleys(pairs + ring("blue", 100, 6)) if v.family == "red"]
        self.assertEqual([round(v.frame) for v in volleys], [100, 112, 124, 136])

    def test_one_visible_bullet_of_a_known_shooter_is_a_volley(self):
        shooter = ring("blue", 100, 6)
        volleys = find_volleys(shooter + [track("red", 112, 70)])
        self.assertEqual([(v.family, round(v.frame)) for v in volleys], [("blue", 100), ("red", 112)])
        self.assertEqual(find_volleys([track("red", 112, 70)]), [])
        beside = track("red", 112, 70, origin=(ORIGIN[0] + 0.5, ORIGIN[1]))
        self.assertEqual(len(find_volleys(shooter + [beside])), 1)

    def test_bullets_that_start_at_a_moving_boss_are_its_volleys(self):
        # The Queen circles her pond at about 6 tiles per second in phase 1, so her volleys share no fixed origin.
        boss = Enemy("boss", frames=list(range(60, 200)), points=[(f * 0.2, 0.0) for f in range(60, 200)])
        at = lambda frame: (frame * 0.2, 0.0)
        bullets = [track("red", 100, 90, origin=at(100)), track("red", 100, 250, origin=at(100)), track("white-bomb", 130, 30, origin=at(130))]
        volleys = find_volleys(bullets, bosses=[boss])
        self.assertEqual([(v.family, round(v.frame), len(v.tracks)) for v in volleys], [("red", 100, 2), ("white-bomb", 130, 1)])
        self.assertAlmostEqual(math.dist(volleys[0].origin, at(100)), 0, delta=0.1)
        self.assertEqual(find_volleys(bullets), [])
        beside = track("red", 100, 90, origin=(at(100)[0], 2.0))
        self.assertEqual(find_volleys([beside], bosses=[boss]), [])
        still = Enemy("boss", frames=list(range(60, 200)), points=[at(100)] * 140)
        self.assertEqual(find_volleys(bullets[:1], bosses=[still]), [])

    def test_a_late_part_of_a_found_volley_is_not_a_second_one(self):
        late = track("blue", 100, 200, first_seen=20)
        self.assertEqual(len(find_volleys(ring("blue", 100, 6) + [late])), 1)

    def test_bullets_of_different_speeds_are_no_volley(self):
        # Too short to count alone, so only their shared origin could make them a volley.
        mixed = [track("red", 112, 0, speed=2.0, length=8), track("red", 112, 180, speed=4.0, length=8)]
        self.assertEqual([v.family for v in find_volleys(ring("blue", 100, 6) + mixed)], ["blue"])

    def test_an_unknown_object_is_no_volley(self):
        self.assertEqual(find_volleys(ring("unknown", 100, 6)), [])

    def test_a_bomb_throw_is_timed_from_its_first_visible_frame(self):
        specks = [Sighting(f, "white-bomb", *ORIGIN, 0.0) for f in [*range(80, 95), *range(98, 110)]]
        (volley,) = find_volleys(ring("white-bomb", 100, 4, speed=3.0), specks)
        self.assertEqual(volley.frame, 98)
        (unseen,) = find_volleys(ring("white-bomb", 100, 4, speed=3.0))
        self.assertAlmostEqual(unseen.frame, 100, delta=0.1)

    def test_a_bomb_whose_arc_misses_the_origin_by_0_8_tiles_stays_in_its_throw(self):
        # Phase 3, 342.4 s: one of four bombs, traced back as a line, passes about 0.6 tiles from the throw point.
        bombs = ring("white-bomb", 100, 4, speed=3.0)[:3]
        bombs.append(track("white-bomb", 100, 270, speed=3.0, origin=(ORIGIN[0] + 0.8, ORIGIN[1])))
        (volley,) = find_volleys(bombs)
        self.assertEqual(len(volley.tracks), 4)

    def test_a_ball_that_misses_the_origin_by_0_8_tiles_is_not_in_the_volley(self):
        balls = ring("blue", 100, 4)[:3] + [track("blue", 100, 270, origin=(ORIGIN[0] + 0.8, ORIGIN[1]))]
        self.assertEqual(len(find_volleys(balls)[0].tracks), 3)

    def test_two_trails_are_no_bomb_throw(self):
        trails = ring("white-bomb", 112, 2, speed=3.0)
        self.assertEqual([v.family for v in find_volleys(ring("blue", 100, 6) + trails)], ["blue"])

    def test_weak_sightings_on_one_growing_ring_are_a_volley(self):
        wave = [
            Sighting(
                100 + age,
                "red-glaive",
                ORIGIN[0] + 14 / RATE * age * math.cos(math.radians(40 * arm + 13 * age)),
                ORIGIN[1] + 14 / RATE * age * math.sin(math.radians(40 * arm + 13 * age)),
                0.35,
            )
            for age in range(3, 10)
            for arm in range(9)
        ]
        shooter = ring("blue", 90, 6)
        volleys = find_volleys(shooter, wave)
        self.assertEqual([(v.family, round(v.frame)) for v in volleys], [("blue", 90), ("red-glaive", 100)])
        worse = [Sighting(s.frame, "red-ball", s.x, s.y, 0.31) for s in wave]
        self.assertEqual([v.family for v in find_volleys(shooter, wave + worse)], ["blue", "red-glaive"])
        still = [Sighting(s.frame, "red-glaive", *self.on_ring(s, 3.0), 0.35) for s in wave]
        self.assertEqual([v.family for v in find_volleys(shooter, still)], ["blue"])

    def test_waves_fired_together_at_different_speeds_are_separate_volleys(self):
        # Queen phase 4 (user, 2026-12-11): blue, red and yellow glaive rings fire at once; blue fastest, yellow slowest.
        def wave(family, speed, turn):
            return [
                Sighting(100 + age, family,
                         ORIGIN[0] + speed / RATE * age * math.cos(math.radians(40 * arm + turn)),
                         ORIGIN[1] + speed / RATE * age * math.sin(math.radians(40 * arm + turn)), 0.35)
                for age in range(3, 12) for arm in range(9)
            ]
        waves = wave("blue-glaive", 12, 0) + wave("red-glaive", 8, 13) + wave("yellow-glaive", 4, 26)
        found = find_volleys(ring("blue", 90, 6), waves)
        self.assertEqual(sorted(v.family for v in found if v.frame > 95), ["blue-glaive", "red-glaive", "yellow-glaive"])

    def test_weak_sightings_all_over_the_floor_are_no_wave(self):
        generator = random.Random(52)
        noise = [
            Sighting(
                frame, "stinger", ORIGIN[0] + generator.uniform(-8, 8), ORIGIN[1] + generator.uniform(-8, 8), 0.35
            )
            for frame in range(90, 130)
            for _ in range(120)
        ]
        self.assertEqual([v.family for v in find_volleys(ring("blue", 100, 6), noise)], ["blue"])

    def test_a_pair_of_short_paths_is_no_volley(self):
        pair = ring("red", 112, 2, length=6)
        self.assertEqual([v.family for v in find_volleys(ring("blue", 100, 6) + pair)], ["blue"])

    def test_colour_glaives_that_miss_a_known_shooter_sideways_are_timed_by_their_distance_from_it(self):
        # Queen phase 4: red glaive fans are followed by their specks' centre, which drifts sideways, so their lines miss
        # the shooter; their distance from it still grows from the spawn.
        def aside(degrees, spawn=100):
            path = track("red-glaive", spawn, degrees, first_seen=10, speed=4.0)
            side = (-0.5 * math.sin(math.radians(degrees)), 0.5 * math.cos(math.radians(degrees)))
            path.points = [(x + side[0], y + side[1]) for x, y in path.points]
            path.fit()
            return path

        shooter = ring("blue-glaive", 100, 8)
        red = [v for v in find_volleys(shooter + [aside(90 * arm + 20) for arm in range(4)]) if v.family == "red-glaive"]
        self.assertEqual(len(red), 1)
        self.assertAlmostEqual(red[0].frame, 100, delta=1)
        self.assertEqual([v for v in find_volleys([aside(90 * arm + 20) for arm in range(4)])], [])
        # Yellow glaives are found by shape, yet fire with the others.
        by_yellow = find_volleys(ring("yellow-glaive", 100, 4) + [aside(90 * arm + 20) for arm in range(4)])
        self.assertEqual(sorted(v.family for v in by_yellow), ["red-glaive", "yellow-glaive"])
        self.assertEqual(len(find_volleys(ring("blue-ball", 100, 4) + [aside(90 * arm + 20) for arm in range(4)])), 1)
        spread = [aside(90 * arm + 20, spawn=100 + 9 * arm) for arm in range(4)]
        self.assertEqual([v.family for v in find_volleys(shooter + spread)], ["blue-glaive"])

    @staticmethod
    def on_ring(sighting, radius):
        angle = math.atan2(sighting.y - ORIGIN[1], sighting.x - ORIGIN[0])
        return ORIGIN[0] + radius * math.cos(angle), ORIGIN[1] + radius * math.sin(angle)

    def test_unrelated_tracks_are_no_volley(self):
        apart = [track("ball", 100, 40 * i, origin=(5 * i, 3 * i * i)) for i in range(4)]
        self.assertEqual(find_volleys(apart), [])


if __name__ == "__main__":
    unittest.main()
