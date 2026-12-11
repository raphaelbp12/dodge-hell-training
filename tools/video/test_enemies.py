import unittest

import numpy as np

from enemies import follow_enemies, link_shooter, player_path
from tracks import Sighting
from volleys import Volley

RATE = 30.0


def see(frame, x, y, name="queen"):
    return Sighting(frame, name, x, y, 0.9)


class EnemyPathTests(unittest.TestCase):
    def test_moving_enemy_is_one_path(self):
        enemy, = follow_enemies([see(f, 1 + 0.05 * f, 2) for f in range(0, 30)], RATE)
        self.assertEqual((enemy.first_seen, enemy.last_seen), (0, 29))

    def test_hidden_then_seen_again_is_one_path_with_a_gap(self):
        sightings = [see(f, 5, 5) for f in (*range(0, 10), *range(40, 50))]
        enemy, = follow_enemies(sightings, RATE)
        self.assertEqual(enemy.hidden, [(10, 39)])
        self.assertEqual(enemy.last_seen, 49)

    def test_two_sightings_of_one_enemy_in_a_frame_are_one(self):
        sightings = [see(f, 5 + d, 5) for f in range(10) for d in (0, 0.3)]
        self.assertEqual(len(follow_enemies(sightings, RATE)), 1)

    def test_position_noise_does_not_split_an_enemy(self):
        sightings = [see(f, 5 + (0.6 if f % 2 else 0), 5) for f in range(20)]
        self.assertEqual(len(follow_enemies(sightings, RATE)), 1)

    def test_two_enemies_of_one_name_stay_apart(self):
        sightings = [see(f, x, 5, "bee") for f in range(10) for x in (2, 20)]
        self.assertEqual(len(follow_enemies(sightings, RATE)), 2)


class ShooterTests(unittest.TestCase):
    def volley(self, frame, origin):
        return Volley("ball", frame, origin)

    def enemies(self, *places):
        return [follow_enemies([see(f, x, y) for f in range(0, 100)], RATE)[0] for x, y in places]

    def test_volley_from_a_moving_enemy(self):
        enemy, = follow_enemies([see(f, 0.1 * f, 0) for f in range(0, 100)], RATE)
        shooter, low = link_shooter(self.volley(50, (5.2, 0.1)), [enemy], 1.0)
        self.assertEqual((shooter, low), (0, []))

    def test_two_enemies_at_equal_distance(self):
        shooter, low = link_shooter(self.volley(10, (5, 0)), self.enemies((4, 0), (6, 0)), 2.0)
        self.assertEqual(shooter, 0)
        self.assertTrue(low)

    def test_no_enemy_near(self):
        self.assertEqual(link_shooter(self.volley(10, (5, 0)), self.enemies((40, 0)), 2.0), (None, []))

    def test_enemy_hidden_at_the_spawn_is_not_a_shooter(self):
        enemy, = follow_enemies([see(f, 5, 0) for f in (*range(0, 10), *range(60, 70))], RATE)
        self.assertEqual(link_shooter(self.volley(30, (5, 0)), [enemy], 2.0)[0], None)


class PlayerPathTests(unittest.TestCase):
    def test_player_walks_while_the_camera_turns(self):
        # The camera turns 90 degrees about the arena point (10, 10) while the anchor stays on screen:
        # the anchor's arena position follows the matrix, not the screen.
        anchor = (100.0, 100.0)
        identity = np.array([[0.1, 0, 0], [0, 0.1, 0]])
        turned = np.array([[0, -0.1, 20], [0.1, 0, 0]])
        path = player_path([identity, turned], [True, True], anchor, first=7)
        self.assertEqual(path[0][:1], (7,))
        np.testing.assert_allclose(path[0][1:], (10, 10))
        np.testing.assert_allclose(path[1][1:], (10, 10))
        moved = np.array([[0, -0.1, 20], [0.1, 0, 3]])
        np.testing.assert_allclose(player_path([moved], [True], anchor, first=0)[0][1:], (10, 13))

    def test_unreliable_frames_are_left_out(self):
        m = np.array([[0.1, 0, 0], [0, 0.1, 0]])
        self.assertEqual(len(player_path([m, m], [True, False], (0, 0), first=0)), 1)

    def test_player_off_the_anchor_is_corrected(self):
        m = np.array([[0.1, 0, 0], [0, 0.1, 0]])
        path = player_path([m], [True], (100, 100), first=0, screen={0: (150, 100)})
        np.testing.assert_allclose(path[0][1:], (15, 10))


if __name__ == "__main__":
    unittest.main()
