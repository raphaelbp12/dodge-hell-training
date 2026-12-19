import contextlib
import io
import math
import os
import tempfile
import unittest
import xml.etree.ElementTree as ET

import convert_shot as cs

OBJECTS = """<?xml version="1.0" encoding="utf-8"?>
<Objects>
  <Object id="MV Dancer Miko" type="0x1">
    <Projectile id="28">
      <ObjectId>MV Large Cherry Petal</ObjectId><Damage>40</Damage><Speed>40</Speed>
      <LifetimeMS>5000</LifetimeMS><TurnRate>70</TurnRate><Acceleration>-8</Acceleration>
      <SpeedClamp>7</SpeedClamp><ArmorPiercing />
      <ConditionEffect duration="3">Bleeding</ConditionEffect>
    </Projectile>
    <Projectile id="29">
      <Damage>40</Damage><Speed>33</Speed><LifetimeMS>7000</LifetimeMS><TurnRate>-70</TurnRate>
      <Acceleration>-6</Acceleration><SpeedClamp>6</SpeedClamp><ArmorPiercing />
    </Projectile>
    <Projectile>
      <Damage>10</Damage><Speed>20</Speed><LifetimeMS>1000</LifetimeMS>
      <ConditionEffect duration="1" target="1">Stasis</ConditionEffect>
      <ConditionEffect duration="5">In Combat</ConditionEffect>
    </Projectile>
    <Projectile id="9">
      <Damage>10</Damage><Speed>20</Speed><LifetimeMS>1000</LifetimeMS><Wavy />
    </Projectile>
  </Object>
  <Object id="MV Pattern Helper A" type="0x2">
    <Projectile id="32">
      <Damage>50</Damage><Speed>60</Speed><LifetimeMS>7500</LifetimeMS>
      <Acceleration>-20</Acceleration><SpeedClamp>5</SpeedClamp><ArmorPiercing />
      <ConditionEffect duration="4">Curse</ConditionEffect>
    </Projectile>
  </Object>
  <Object id="MV Pattern Helper 1" type="0x4">
    <Projectile id="16">
      <Damage>100</Damage><Speed>40</Speed><LifetimeMS>4000</LifetimeMS><Acceleration>-40</Acceleration>
    </Projectile>
    <Projectile id="15">
      <Damage>70</Damage><Speed>0</Speed><LifetimeMS>1200</LifetimeMS>
    </Projectile>
    <Projectile id="38">
      <Damage>30</Damage><Speed>35</Speed><LifetimeMS>8000</LifetimeMS><Acceleration>-5</Acceleration>
      <AccelerationDelay>1000</AccelerationDelay>
    </Projectile>
    <Projectile id="26">
      <Damage>40</Damage><Speed>35</Speed><LifetimeMS>9000</LifetimeMS><Acceleration>-80</Acceleration>
      <AccelerationDelay>4500</AccelerationDelay><SpeedClamp>10</SpeedClamp>
      <Amplitude>0.8</Amplitude><Frequency>2</Frequency>
    </Projectile>
    <Projectile id="0">
      <Damage>120</Damage><Speed>30</Speed><LifetimeMS>8000</LifetimeMS>
      <Amplitude>3.5</Amplitude><Frequency>1</Frequency>
    </Projectile>
    <Projectile id="31">
      <Damage>10</Damage><Speed>30</Speed><LifetimeMS>8000</LifetimeMS>
    </Projectile>
  </Object>
  <Object id="MV Pattern Helper 2" type="0x3">
    <Projectile id="7">
      <Damage>75</Damage><Speed>24</Speed><LifetimeMS>8000</LifetimeMS>
      <CircleTurnAngle>-60</CircleTurnAngle><CircleTurnDelay>3000</CircleTurnDelay>
    </Projectile>
    <Projectile id="16">
      <Damage>120</Damage><Speed>50</Speed><LifetimeMS>1200</LifetimeMS><ArmorPiercing />
      <ConditionEffect duration="2">Sick</ConditionEffect>
      <ConditionEffect duration="2">Bleeding</ConditionEffect>
    </Projectile>
    <Projectile id="4">
      <Damage>80</Damage><Speed>35</Speed><LifetimeMS>1500</LifetimeMS><Boomerang />
    </Projectile>
    <Projectile id="5">
      <Damage>80</Damage><Speed>20</Speed><LifetimeMS>3000</LifetimeMS>
      <Amplitude>0.5</Amplitude><Frequency>3</Frequency>
    </Projectile>
    <Projectile id="6">
      <Damage>80</Damage><Speed>30</Speed><LifetimeMS>3000</LifetimeMS><Acceleration>-10</Acceleration>
    </Projectile>
  </Object>
</Objects>
"""


def shot(object_id, projectile_id):
    root = ET.fromstring(OBJECTS)
    obj = next(o for o in root.iter("Object") if o.get("id") == object_id)
    return next(p for p in obj.findall("Projectile") if p.get("id", "0") == projectile_id)


def convert(object_id, projectile_id, mirrored=False):
    with contextlib.redirect_stderr(io.StringIO()) as err:
        _, entry = cs.convert(shot(object_id, projectile_id), object_id, projectile_id, "x.xml", mirrored)
    return entry, err.getvalue()


def worst_error(entry, element):
    s = cs.Shot(element)
    total = sum(leg["seconds"] for leg in entry["motion"]["legs"])
    ages = [k * cs.STEP for k in range(round(total / cs.STEP) + 1)]
    points = cs.path_points(entry["motion"]["legs"], entry["speedTilesPerSecond"], ages)
    return max(math.dist(p, cs.true_pos(s, t)) for p, t in zip(points, ages))


class FormulaTests(unittest.TestCase):
    def test_miko_28_flies_10_3_tiles_and_ends_70_degrees_off(self):
        x, y = cs.position(cs.Shot(shot("MV Dancer Miko", "28")), 5000)
        self.assertAlmostEqual(math.hypot(x, y), 10.3, places=1)
        self.assertAlmostEqual(math.degrees(math.atan2(y, x)), 70, places=6)

    def test_negative_turn_goes_the_other_way(self):
        x, y = cs.position(cs.Shot(shot("MV Dancer Miko", "29")), 7000)
        self.assertAlmostEqual(math.degrees(math.atan2(y, x)), -70, places=6)

    def test_circle_freezes_the_distance_and_sweeps_the_bearing(self):
        s = cs.Shot(shot("MV Pattern Helper 2", "7"))
        x, y = cs.position(s, 8000)
        self.assertAlmostEqual(math.hypot(x, y), 7.2, places=6)  # 2.4 tiles/s * 3 s
        self.assertAlmostEqual(math.degrees(math.atan2(y, x)), -100, places=6)  # -60 per 3 s, 5 s after


class ConvertTests(unittest.TestCase):
    def test_straight_braking_shot_is_accelerating_with_range_11_3(self):
        entry, _ = convert("MV Pattern Helper A", "32")
        self.assertEqual(entry["speedTilesPerSecond"], 6)
        self.assertEqual(entry["conditions"], [{"key": "cursed", "seconds": 4}])
        self.assertEqual(
            entry["motion"],
            {"kind": "accelerating", "rangeTiles": 11.3125, "delaySeconds": 0,
             "accelerationTilesPerSecondSquared": 2, "finalSpeedTilesPerSecond": 0.5},
        )

    def test_both_conditions_of_a_repeated_effect_are_kept(self):
        entry, _ = convert("MV Pattern Helper 2", "16")
        self.assertEqual(
            entry["conditions"],
            [{"key": "sick", "seconds": 2}, {"key": "bleeding", "seconds": 2, "tickDamageHp": 20}],
        )
        self.assertEqual(entry["motion"], {"kind": "linear", "rangeTiles": 6})
        self.assertTrue(entry["armorPiercing"])

    def test_source_and_fixed_fields(self):
        entry, _ = convert("MV Dancer Miko", "28")
        self.assertEqual(
            entry["source"],
            "Exalted Sanctum snapshot 2026-12-18, x.xml, MV Dancer Miko projectile 28",
        )
        self.assertEqual(
            (entry["appearance"], entry["expiration"], entry["hitPolicy"]),
            ("TODO", "lifetime-only", "once-per-shard"),
        )

    def test_turning_and_braking_shot_becomes_legs_within_tolerance(self):
        for object_id, projectile_id in (("MV Dancer Miko", "28"), ("MV Dancer Miko", "29")):
            entry, err = convert(object_id, projectile_id)
            motion = entry["motion"]
            self.assertEqual(motion["kind"], "path")
            self.assertAlmostEqual(sum(leg["seconds"] for leg in motion["legs"]), 5 if projectile_id == "28" else 7, places=6)
            self.assertNotIn("turnDegrees", motion["legs"][0])
            self.assertNotIn("speedTilesPerSecond", motion["legs"][0])
            self.assertLessEqual(worst_error(entry, shot(object_id, projectile_id)), cs.FIT_TOLERANCE_TILES)
            self.assertIn("max fit error", err)

    def test_circle_shot_jumps_the_heading_by_90_degrees_at_the_circle_start(self):
        entry, _ = convert("MV Pattern Helper 2", "7")
        jumps = [leg["turnDegrees"] for leg in entry["motion"]["legs"] if "turnDegrees" in leg]
        self.assertEqual(len(jumps), 1)
        self.assertAlmostEqual(jumps[0], -90, places=1)
        self.assertLessEqual(worst_error(entry, shot("MV Pattern Helper 2", "7")), cs.FIT_TOLERANCE_TILES)

    def test_boomerang_and_wavy(self):
        entry, _ = convert("MV Pattern Helper 2", "4")
        self.assertEqual(entry["motion"], {"kind": "boomerang", "reversalAgeSeconds": 0.75, "lifetimeSeconds": 1.5})
        entry, _ = convert("MV Pattern Helper 2", "5")
        self.assertEqual(
            entry["motion"],
            {"kind": "wavy", "rangeTiles": 6, "amplitudeTiles": 0.5, "frequencyHz": 1},
        )

    def test_a_shot_that_slows_to_a_stop_is_a_path_that_stands_until_its_life_is_over(self):
        # Miko sheet, Helper 1:16: 4 tiles/s, braking at 4 tiles/s^2, life 4 s. `accelerating` would end it after 0.98 s.
        entry, _ = convert("MV Pattern Helper 1", "16")
        self.assertEqual(entry["speedTilesPerSecond"], 4)
        self.assertEqual(entry["motion"], {"kind": "path", "legs": [{"seconds": 1, "endSpeedTilesPerSecond": 0}, {"seconds": 3}]})

    def test_a_delayed_stop_starts_with_a_leg_that_only_waits(self):
        # Miko sheet, Helper A:38: 3.5 tiles/s, braking by 0.5 tiles/s^2 from 1 s, stopping at 7 s, life 8 s.
        entry, _ = convert("MV Pattern Helper 1", "38")
        self.assertEqual(entry["motion"]["legs"], [{"seconds": 1}, {"seconds": 7, "endSpeedTilesPerSecond": 0}])

    def test_a_stop_at_the_end_of_life_is_still_a_path(self):
        entry, _ = convert("MV Pattern Helper 2", "6")
        self.assertEqual(entry["motion"], {"kind": "path", "legs": [{"seconds": 3, "endSpeedTilesPerSecond": 0}]})

    def test_speed_zero_is_a_path_with_one_moving_leg(self):
        # Miko sheet, Helper 1:15: a petal that stands for 1.2 s.
        entry, _ = convert("MV Pattern Helper 1", "15")
        self.assertEqual(entry["speedTilesPerSecond"], 0)
        self.assertEqual(entry["motion"], {"kind": "path", "legs": [{"seconds": 1.2, "endSpeedTilesPerSecond": 0.001}]})

    def test_a_wave_that_changes_speed_is_a_path_within_0_05_tiles(self):
        # Miko sheet, Helper 1:26: launch speed 3.6739 and launch heading 17.7 degrees clockwise (sqrt(3.5^2 + 1.117^2), atan(1.117 / 3.5)).
        entry, err = convert("MV Pattern Helper 1", "26")
        self.assertEqual(entry["motion"]["kind"], "path")
        self.assertAlmostEqual(entry["speedTilesPerSecond"], 3.6739, places=3)
        self.assertIn("launch heading +17.7", err)
        self.assertLessEqual(self.wave_error(entry, "26", 17.7), cs.FIT_TOLERANCE_TILES)

    def test_a_mirrored_wave_swings_to_the_other_side_first(self):
        entry, err = convert("MV Pattern Helper 1", "26", mirrored=True)
        plain, _ = convert("MV Pattern Helper 1", "26")
        self.assertIn("launch heading -17.7", err)
        self.assertAlmostEqual(entry["speedTilesPerSecond"], 3.6739, places=3)
        self.assertLessEqual(self.wave_error(entry, "26", -17.7, mirrored=True), cs.FIT_TOLERANCE_TILES)
        self.assertLess(entry["motion"]["legs"][0]["turnRateDegreesPerSecond"] * plain["motion"]["legs"][0]["turnRateDegreesPerSecond"], 0)

    def test_a_plain_wave_stays_wavy_but_its_mirror_is_a_path(self):
        # Genji sheet, H1:0: 3.5 tiles to each side; the mirrored copy cannot be `wavy`.
        entry, _ = convert("MV Pattern Helper 1", "0")
        self.assertEqual(entry["motion"]["kind"], "wavy")
        mirrored, err = convert("MV Pattern Helper 1", "0", mirrored=True)
        self.assertEqual(mirrored["motion"]["kind"], "path")
        self.assertLess(cs.position(cs.Shot(shot("MV Pattern Helper 1", "0"), True), 1000)[1], 0)
        self.assertLessEqual(self.wave_error(mirrored, "0", -math.degrees(math.atan2(3.5 * 2 * math.pi / 8, 3)), mirrored=True), cs.FIT_TOLERANCE_TILES)

    def test_mirroring_a_shot_without_a_wave_is_refused(self):
        with self.assertRaisesRegex(cs.Refused, "nothing to mirror"):
            cs.convert(shot("MV Pattern Helper 1", "31"), "MV Pattern Helper 1", "31", "x.xml", True)

    def wave_error(self, entry, projectile_id, launch, mirrored=False):
        s = cs.Shot(shot("MV Pattern Helper 1", projectile_id), mirrored)
        total = sum(leg["seconds"] for leg in entry["motion"]["legs"])
        ages = [k * cs.STEP for k in range(round(total / cs.STEP) + 1)]
        turn = math.radians(launch)
        points = cs.path_points(entry["motion"]["legs"], entry["speedTilesPerSecond"], ages)
        turned = [(x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)) for x, y in points]
        return max(math.dist(p, cs.true_pos(s, t)) for p, t in zip(turned, ages))

    def test_skipped_conditions_are_named(self):
        entry, err = convert("MV Dancer Miko", "0")
        self.assertEqual(entry["conditions"], [])
        self.assertIn("Stasis", err)
        self.assertIn("In Combat", err)

    def test_unsupported_tag_is_refused_by_name(self):
        with self.assertRaisesRegex(cs.Refused, "Wavy"):
            cs.convert(shot("MV Dancer Miko", "9"), "MV Dancer Miko", "9", "x.xml")


class CommandLineTests(unittest.TestCase):
    def run_main(self, text, *args):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "objects.xml")
            with open(path, "w", encoding="utf-8-sig") as handle:
                handle.write(text)
            out, err = io.StringIO(), io.StringIO()
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                code = cs.main(["convert_shot.py", path, *args])
        return code, out.getvalue(), err.getvalue()

    def test_json_is_keyed_by_the_suggested_id(self):
        code, out, _ = self.run_main(OBJECTS, "MV Pattern Helper 2", "16")
        self.assertEqual(code, 0)
        self.assertIn('"mv-pattern-helper-2-16"', out)

    def test_missing_projectile_id_attribute_means_0(self):
        code, out, _ = self.run_main(OBJECTS, "MV Dancer Miko", "0")
        self.assertEqual(code, 0)
        self.assertIn('"mv-dancer-miko-0"', out)

    def test_unknown_object_and_id_list_what_exists(self):
        code, _, err = self.run_main(OBJECTS, "Nobody", "1")
        self.assertNotEqual(code, 0)
        self.assertIn("MV Dancer Miko", err)
        code, _, err = self.run_main(OBJECTS, "MV Dancer Miko", "77")
        self.assertNotEqual(code, 0)
        self.assertIn("28", err)

    def test_unsupported_shot_exits_non_zero(self):
        code, _, err = self.run_main(OBJECTS, "MV Dancer Miko", "9")
        self.assertNotEqual(code, 0)
        self.assertIn("Wavy", err)

    def test_doctype_and_entity_are_refused(self):
        bad = '<!DOCTYPE x [<!ENTITY e "v">]>\n' + OBJECTS.split("?>", 1)[1]
        code, _, err = self.run_main(bad, "MV Dancer Miko", "28")
        self.assertNotEqual(code, 0)
        self.assertIn("DOCTYPE", err)


if __name__ == "__main__":
    unittest.main()
