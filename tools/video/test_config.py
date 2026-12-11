import json
import tempfile
import unittest
from pathlib import Path

from config import ConfigError, VideoInfo, load_config

VALID = {
    "video": "clip.mp4",
    "sourceUrl": None,
    "startSeconds": 1.0,
    "endSeconds": 5.0,
    "playArea": [0, 0, 100, 80],
    "ignoreAreas": [[0, 0, 10, 10]],
    "playerAnchor": [50, 40],
    "healthText": [80, 0, 20, 10],
    "pixelsPerTile": 35.0,
    "sprites": "sprites",
}


class ConfigTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        (self.folder / "clip.mp4").write_bytes(b"video")
        (self.folder / "sprites").mkdir()

    def load(self, **changes):
        path = self.folder / "clip.json"
        path.write_text(json.dumps({**VALID, **changes}), encoding="utf-8")
        return load_config(path, probe=lambda _: VideoInfo(120, 80, 30.0, 300))

    def test_resolves_the_video_beside_the_configuration(self):
        config = self.load()
        self.assertEqual(config.video, self.folder / "clip.mp4")
        self.assertEqual(config.play_area, (0, 0, 100, 80))
        self.assertEqual(config.info.frame_rate, 30.0)

    def test_resolves_the_study_beside_the_configuration(self):
        (self.folder / "study.json").write_text("{}", encoding="utf-8")
        self.assertEqual(self.load(study="study.json").study, self.folder / "study.json")
        self.assertIsNone(self.load().study)
        with self.assertRaisesRegex(ConfigError, "study: file not found"):
            self.load(study="missing.json")

    def test_resolves_the_encounters_sprite_folder_beside_the_configuration(self):
        self.assertEqual(self.load().sprites, self.folder / "sprites")
        with self.assertRaisesRegex(ConfigError, "sprites: folder not found"):
            self.load(sprites="elsewhere")

    def test_a_new_encounter_names_no_game_encounter(self):
        self.assertIsNone(self.load().encounter)
        self.assertEqual(self.load(encounter="killer-bee-queen").encounter, "killer-bee-queen")

    def test_allows_an_unmeasured_scale(self):
        self.assertIsNone(self.load(pixelsPerTile=None).pixels_per_tile)

    def test_names_a_missing_configuration_file(self):
        with self.assertRaisesRegex(ConfigError, "absent.json"):
            load_config(self.folder / "absent.json")

    def test_names_the_invalid_field(self):
        cases = {
            "video": "absent.mp4",
            "playArea": [0, 0, 121, 80],
            "healthText": [-1, 0, 20, 10],
            "playerAnchor": [50, 80],
            "endSeconds": 1.0,
            "startSeconds": -1,
            "pixelsPerTile": 0,
        }
        for field, value in cases.items():
            with self.subTest(field), self.assertRaisesRegex(ConfigError, field):
                self.load(**{field: value})

    def test_names_the_invalid_ignore_area(self):
        with self.assertRaisesRegex(ConfigError, r"ignoreAreas\[1\]"):
            self.load(ignoreAreas=[[0, 0, 5, 5], [0, 0, 5, 0]])

    def test_rejects_an_end_after_the_video(self):
        with self.assertRaisesRegex(ConfigError, "endSeconds"):
            self.load(endSeconds=10.1)

    def test_limits_the_sprites_inside_a_sprite_set_only(self):
        config = self.load(spriteSets=[{"startSeconds": 2.0, "endSeconds": 3.0, "sprites": ["red-ball", "bee-shot"]}])
        self.assertEqual(config.sprites_at(2.5), ("red-ball", "bee-shot"))
        self.assertEqual(config.sprites_at(3.0), ("red-ball", "bee-shot"))
        self.assertIsNone(config.sprites_at(3.1))
        self.assertIsNone(self.load().sprites_at(2.5))

    def test_names_the_invalid_sprite_set(self):
        cases = {
            "empty": [{"startSeconds": 2.0, "endSeconds": 3.0, "sprites": []}],
            "reversed": [{"startSeconds": 3.0, "endSeconds": 2.0, "sprites": ["red-ball"]}],
            "overlapping": [
                {"startSeconds": 2.0, "endSeconds": 3.0, "sprites": ["red-ball"]},
                {"startSeconds": 2.5, "endSeconds": 4.0, "sprites": ["red-ball"]},
            ],
        }
        for name, sets in cases.items():
            with self.subTest(name), self.assertRaisesRegex(ConfigError, rf"spriteSets\[{len(sets) - 1}\]"):
                self.load(spriteSets=sets)

    def test_names_an_absent_field(self):
        path = self.folder / "clip.json"
        path.write_text(json.dumps({k: v for k, v in VALID.items() if k != "playArea"}), encoding="utf-8")
        with self.assertRaisesRegex(ConfigError, "playArea"):
            load_config(path, probe=lambda _: VideoInfo(120, 80, 30.0, 300))


if __name__ == "__main__":
    unittest.main()
