import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

from sprites import load_sprite


def outlined(native: np.ndarray, cell: int) -> np.ndarray:
    """BGRA image of the native art drawn `cell` times larger with a one-pixel black outline."""
    big = np.kron(native, np.ones((cell, cell, 1), np.uint8))
    h, w = big.shape[:2]
    image = np.zeros((h + 2 + 4, w + 2 + 4, 4), np.uint8)
    image[3 : 3 + h + 2, 3 : 3 + w + 2, 3] = 255
    image[4 : 4 + h, 4 : 4 + w, :3] = big
    return image


class LoadSpriteTest(unittest.TestCase):
    def write(self, folder: str, name: str, image: np.ndarray) -> Path:
        path = Path(folder) / name
        path.write_bytes(cv2.imencode(".png", image)[1].tobytes())
        return path

    def native_art(self) -> np.ndarray:
        rng = np.random.default_rng(3)
        return rng.integers(100, 255, (8, 8, 3), dtype=np.uint8)

    def test_an_upscaled_sprite_with_outlines_returns_to_its_native_grid(self):
        native = self.native_art()
        with tempfile.TemporaryDirectory() as folder:
            sprite = load_sprite(self.write(folder, "Queen_abc.png", outlined(native, 5)))
        self.assertEqual(sprite.upscale, 1)
        self.assertEqual(sprite.art.shape, (8, 8, 3))
        np.testing.assert_array_equal(sprite.art, native)

    def test_a_dark_pixel_inside_the_sprite_is_kept(self):
        native = self.native_art()
        native[3, 4] = (10, 10, 10)
        with tempfile.TemporaryDirectory() as folder:
            sprite = load_sprite(self.write(folder, "Queen_abc.png", outlined(native, 5)))
        self.assertTrue(sprite.mask[3, 4])
        np.testing.assert_array_equal(sprite.art[3, 4], (10, 10, 10))

    def test_a_file_that_is_not_an_image_is_rejected_by_name(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "Not-An-Image_x.png"
            path.write_bytes(b"not a png")
            with self.assertRaisesRegex(ValueError, "Not-An-Image_x.png"):
                load_sprite(path)


if __name__ == "__main__":
    unittest.main()
