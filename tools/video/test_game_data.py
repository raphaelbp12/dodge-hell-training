import unittest

from game_data import encounter_names, sprite_mismatches


class EncounterNamesTest(unittest.TestCase):
    def test_the_queen_encounter_includes_her_minions_and_their_bullets(self):
        enemies, appearances = encounter_names("killer-bee-queen")
        self.assertTrue({"killer-bee-queen", "red-killer-bee", "killer-bee-nest-blue"} <= enemies)
        self.assertNotIn("loom-core", enemies)
        self.assertTrue({"bee-shot", "white-bomb", "red-glaive"} <= appearances)

    def test_names_an_encounter_the_game_does_not_have(self):
        with self.assertRaisesRegex(ValueError, "encounter: 'nobody'"):
            encounter_names("nobody")


class SpriteMismatchesTest(unittest.TestCase):
    def test_lists_each_side_of_the_mismatch(self):
        found = sprite_mismatches({"red-ball", "green-ball", "boss"}, {"boss", "minion"}, {"red-ball", "blue-ball"})
        self.assertEqual(found, {
            "bullet in the game with no sprite image": ["blue-ball"],
            "enemy in the game with no sprite image": ["minion"],
            "sprite image the game does not have": ["green-ball"],
        })

    def test_no_mismatch_is_empty(self):
        self.assertEqual(sprite_mismatches({"red-ball", "boss"}, {"boss"}, {"red-ball"}), {})
