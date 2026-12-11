import unittest
from dataclasses import replace
from pathlib import Path

from config import Config, VideoInfo
from pipeline import detection_settings

CONFIG = Config(
    video=Path("clip.mp4"), source_url=None, start_seconds=0.0, end_seconds=60.0, play_area=(0, 0, 100, 80),
    ignore_areas=(), player_anchor=(50, 40), health_text=(80, 0, 20, 10), pixels_per_tile=35.0,
    info=VideoInfo(120, 80, 30.0, 1800), sprites=Path("sprites"),
    sprite_sets=((10.0, 20.0, ("red-ball",)), (30.0, 40.0, ("blue-ball",))),
)
PHASE = (300, 600)  # Frames 300-600: 10-20 s, the first sprite set.


class DetectionSettingsTest(unittest.TestCase):
    def test_editing_another_phase_or_the_study_keeps_the_cache(self):
        others = replace(CONFIG, sprite_sets=(CONFIG.sprite_sets[0], (30.0, 45.0, ("blue-ball", "white-bomb"))),
                         study=Path("study.json"), encounter="queen", source_url="url", end_seconds=50.0)
        self.assertEqual(detection_settings(others, *PHASE), detection_settings(CONFIG, *PHASE))

    def test_editing_this_phases_sprites_or_the_scale_detects_again(self):
        sprites = replace(CONFIG, sprite_sets=((10.0, 20.0, ("red-ball", "bee-shot")), CONFIG.sprite_sets[1]))
        self.assertNotEqual(detection_settings(sprites, *PHASE), detection_settings(CONFIG, *PHASE))
        self.assertNotEqual(detection_settings(replace(CONFIG, pixels_per_tile=34.0), *PHASE), detection_settings(CONFIG, *PHASE))
