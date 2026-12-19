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


def convert(object_id, projectile_id):
    with contextlib.redirect_stderr(io.StringIO()) as err:
        _, entry = cs.convert(shot(object_id, projectile_id), object_id, projectile_id, "x.xml")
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

    def test_final_speed_zero_becomes_0_05_and_says_so(self):
        entry, err = convert("MV Pattern Helper 2", "6")
        self.assertEqual(entry["motion"]["finalSpeedTilesPerSecond"], 0.05)
        self.assertIn("0.05", err)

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
