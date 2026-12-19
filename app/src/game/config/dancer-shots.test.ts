import { describe, expect, test } from "vitest";
import { encounterConfigOf, type BulletSpec } from "../config/encounter";
import { advanceShard, createShard, resolveShardLifetime, type ShardCollisionContext } from "../simulation/projectiles";

// The dancers' shots against the object XML (exalt_moonlight_village_objects.xml of the extract). Each row is typed from
// `<Object id=OBJECT><Projectile id=ID>`: Damage, ConditionEffect (seconds; Stasis on pets and In Combat have no
// effect here and are left out), ArmorPiercing, Speed / 10, LifetimeMS / 1000, and the end of the flight: the distance
// from the launch point and the position, for a launch angle of 0 (+x east, +y south), from the game's own formulas
// (Speed, Acceleration, SpeedClamp, TurnRate, CircleTurnDelay, Amplitude, Boomerang). null: the XML has no Speed, so the
// rows are not compared (the Kaguya sheet's rule 15). The last field is the angle in degrees that a waving shot is
// launched off the volley's heading (our path starts along the wave's tangent), by which the end is turned.
type Row = readonly [
  id: string,
  object: string,
  projectileId: number,
  damageHp: number,
  conditions: readonly (readonly [string, number])[],
  armorPiercing: boolean,
  speedTilesPerSecond: number | null,
  lifetimeSeconds: number,
  rangeTiles: number | null,
  end: readonly [number, number] | null,
  launchDegrees: number,
];

// Where our shot knowingly differs from the XML, and why. Everything else must equal its row.
const DIFFERENT_SPEED: Readonly<Record<string, number>> = {
  // A staged shot keeps one speed: 2.6552 tiles/s for 1 s reaches where the XML's slowing shot stops.
  "miko-corner-warning": 2.6552,
};
// A staged shot cannot bend: only the straight first 0.353 s of the XML's 0.706 s is flown (the second part is fired as its own volley).
const FIRST_PART_ONLY: ReadonlySet<string> = new Set(["kaguya-ha-17", "kaguya-ha-20"]);
// A shot that stands still moves at 0.001 tiles/s: the engine wants a positive speed.
const STANDING_SPEED_TILES_PER_SECOND = 0.001;
// A wave starts along its tangent, so its launch speed is not the XML's Speed.
const WAVES: ReadonlySet<string> = new Set([
  "miko-edge-leaf", "miko-edge-leaf-10", "miko-edge-leaf-mirrored", "miko-edge-leaf-10-mirrored",
  "genji-h1-0", "genji-h1-28", "genji-h4-5", "genji-h1-0-mirror", "genji-h1-28-mirror", "genji-h4-5-mirror",
]);
const FIT_TOLERANCE_TILES = 0.06; // a `path` follows its curve within 0.05 tiles (the converter's bound), plus rounding

const STEP = 1 / 60;
const FAR = { x: 1000, y: 1000 };
// Any static encounter's config holds the whole catalog.
const CONFIG = encounterConfigOf("dancer-miko");
const CONTEXT: ShardCollisionContext = { config: CONFIG, collisionBoundingRadiusTiles: 0.001 };

const ROWS: readonly Row[] = [
  ["miko-fan-6-5", "MV Dancer Miko", 7, 60, [["bleeding", 2]], true, 6.5, 7.2, 6.5, [-5.891, -2.747], 0],
  ["miko-fan-8", "MV Dancer Miko", 8, 60, [["bleeding", 2]], true, 8, 7.2, 8, [-7.2505, -3.3809], 0],
  ["miko-fan-9", "MV Dancer Miko", 9, 60, [["bleeding", 2]], true, 9, 7.2, 9, [-8.1568, -3.8036], 0],
  ["miko-fan-10", "MV Dancer Miko", 10, 60, [["bleeding", 2]], true, 10, 7.2, 10, [-9.0631, -4.2262], 0],
  ["miko-wall-1", "MV Dancer Miko", 11, 80, [["bleeding", 3]], true, 1, 7.2, 1, [-0.7986, -0.6018], 0],
  ["miko-wall-2", "MV Dancer Miko", 12, 80, [["bleeding", 3]], true, 2, 7.2, 2, [-1.5973, -1.2036], 0],
  ["miko-wall-3", "MV Dancer Miko", 13, 80, [["bleeding", 3]], true, 3, 7.2, 3, [-2.3959, -1.8054], 0],
  ["miko-wall-4", "MV Dancer Miko", 14, 80, [["bleeding", 3]], true, 4, 7.2, 4, [-3.1945, -2.4073], 0],
  ["miko-wall-5", "MV Dancer Miko", 15, 80, [["bleeding", 3]], true, 5, 7.2, 5, [-3.9932, -3.0091], 0],
  ["miko-wall-6", "MV Dancer Miko", 16, 80, [["bleeding", 3]], true, 6, 7.2, 6, [-4.7918, -3.6109], 0],
  ["miko-wall-7", "MV Dancer Miko", 17, 80, [["bleeding", 3]], true, 7, 7.2, 7, [-5.5904, -4.2127], 0],
  ["miko-warning", "MV Dancer Miko", 18, 0, [], false, 6, 2, 12, [12, 0], 0],
  ["miko-star-warning", "MV Dancer Miko", 19, 0, [], false, 0, 0.6, 0, [0, 0], 0],
  ["miko-star", "MV Dancer Miko", 20, 80, [["cursed", 3], ["sick", 3]], false, 2, 4, 22.4, [22.4, 0], 0],
  ["miko-scythe-slow", "MV Dancer Miko", 21, 60, [], true, 0.3, 5, 1.5, [1.5, 0], 0],
  ["miko-mine-sick", "MV Dancer Miko", 22, 90, [["sick", 3]], true, 0, 12, 21.75, [21.75, 0], 0],
  ["miko-star-clockwise", "MV Dancer Miko", 23, 100, [["cursed", 3]], false, 3.5, 5, 17.5, [7.3958, 15.8604], 0],
  ["miko-star-counter-clockwise", "MV Dancer Miko", 24, 100, [["cursed", 3]], false, 3.5, 5, 17.5, [7.3958, -15.8604], 0],
  ["miko-scythe-3", "MV Dancer Miko", 25, 30, [["cursed", 5], ["bleeding", 2]], true, 3, 5, 15, [15, 0], 0],
  ["miko-mine-curse", "MV Dancer Miko", 26, 60, [["cursed", 5]], true, 0, 14, 33.75, [33.75, 0], 0],
  ["miko-spike", "MV Dancer Miko", 27, 50, [["cursed", 5]], true, 5, 3.5, 17.5, [17.5, 0], 0],
  ["miko-blossom-clockwise", "MV Pattern Helper 1", 14, 50, [["bleeding", 2.5]], true, 1.5, 5, 15.5, [13.4234, 7.75], 0],
  ["miko-blossom-counter-clockwise", "MV Pattern Helper 1", 36, 50, [["bleeding", 2.5]], true, 1.5, 5, 15.5, [13.4234, -7.75], 0],
  ["miko-still-petal", "MV Pattern Helper 1", 15, 70, [["bleeding", 3]], true, 0, 1.2, 0, [0, 0], 0],
  ["miko-scythe-stop", "MV Pattern Helper 1", 16, 100, [["sick", 2]], true, 4, 4, 2, [2, 0], 0],
  ["miko-scythe-wait", "MV Pattern Helper 1", 17, 120, [["sick", 3], ["bleeding", 3]], true, 0, 3.5, 4.5375, [4.5375, 0], 0],
  ["miko-burst-petal", "MV Pattern Helper 1", 18, 50, [], true, 2.5, 1, 2.5, [2.5, 0], 0],
  ["miko-edge-scythe", "MV Pattern Helper 1", 23, 45, [["bleeding", 0.5]], true, 3, 10, 21.25, [21.25, 0], 0],
  ["miko-edge-scythe-30", "MV Pattern Helper 3", 9, 30, [["bleeding", 0.5]], true, 3, 10, 21.25, [21.25, 0], 0],
  ["miko-edge-petal", "MV Pattern Helper 1", 24, 30, [["bleeding", 1.5]], true, 4, 9, 20.9625, [20.9625, 0], 0],
  ["miko-edge-petal-0", "MV Pattern Helper 3", 10, 0, [["bleeding", 2]], false, 4, 9, 20.9625, [20.9625, 0], 0],
  ["miko-edge-star", "MV Pattern Helper 1", 25, 50, [], true, 2.5, 14, 21.1906, [21.1906, 0], 0],
  ["miko-edge-star-20", "MV Pattern Helper 3", 11, 20, [["bleeding", 1]], true, 2.5, 14, 21.1906, [21.1906, 0], 0],
  ["miko-edge-leaf", "MV Pattern Helper 1", 26, 40, [["bleeding", 1]], true, 3.5, 9, 20.6406, [20.6406, 0], 17.7],
  ["miko-edge-leaf-10", "MV Pattern Helper 3", 12, 10, [["bleeding", 1.5]], true, 3.5, 9, 20.6406, [20.6406, 0], 17.7],
  ["miko-edge-leaf-mirrored", "MV Pattern Helper 1", 26, 40, [["bleeding", 1]], true, 3.5, 9, 20.6406, [20.6406, 0], -17.7],
  ["miko-edge-leaf-10-mirrored", "MV Pattern Helper 3", 12, 10, [["bleeding", 1.5]], true, 3.5, 9, 20.6406, [20.6406, 0], -17.7],
  ["miko-corner-leaf-3", "MV Pattern Helper A", 21, 60, [["sick", 3]], true, 3.5, 5.55, 24.0094, [24.0094, 0], 0],
  ["miko-corner-leaf-1", "MV Pattern Helper B", 5, 60, [["sick", 1]], true, 3.5, 5.55, 24.0094, [24.0094, 0], 0],
  ["miko-corner-warning", "MV Pattern Helper A", 41, 0, [], false, 4, 1, 2.6552, [2.6552, 0], 0],
  ["miko-ring-petal", "MV Pattern Helper A", 22, 60, [["slowed", 2]], true, 2.5, 7.525, 12.0018, [12.0018, 0], 0],
  ["miko-ring-star", "MV Pattern Helper A", 38, 30, [["bleeding", 2], ["cursed", 2]], true, 3.5, 8, 15.75, [15.75, 0], 0],
  ["miko-ring-spike-70", "MV Pattern Helper A", 24, 70, [["bleeding", 3]], true, 1, 5.5, 26.9375, [26.9375, 0], 0],
  ["miko-ring-spike-80", "MV Pattern Helper B", 7, 80, [["bleeding", 3]], true, 1, 4, 14.9375, [14.9375, 0], 0],
  ["kaguya-k-0", "MV Drummer Kaguya", 0, 150, [], false, 3, 5, 15, [15, 0], 0],
  ["kaguya-k-2", "MV Drummer Kaguya", 2, 100, [["exposed", 3]], false, 3, 4, 12, [8.4853, 8.4853], 0],
  ["kaguya-k-3", "MV Drummer Kaguya", 3, 100, [["exposed", 3]], false, 3, 4, 12, [8.4853, -8.4853], 0],
  ["kaguya-k-4", "MV Drummer Kaguya", 4, 80, [["armorBroken", 3]], false, 4, 5, 20, [20, 0], 0],
  ["kaguya-k-5", "MV Drummer Kaguya", 5, 150, [["exposed", 4]], false, 3, 7, 21, [16.0869, 13.4985], 0],
  ["kaguya-k-6", "MV Drummer Kaguya", 6, 150, [["exposed", 4]], false, 3, 7, 21, [10.5, 18.1865], 0],
  ["kaguya-k-7", "MV Drummer Kaguya", 7, 150, [["exposed", 4]], false, 3, 7, 21, [3.6466, 20.681], 0],
  ["kaguya-k-8", "MV Drummer Kaguya", 8, 50, [], true, 4, 2.748, 10.992, [7.7725, 7.7725], 0],
  ["kaguya-k-20", "MV Drummer Kaguya", 20, 70, [["exposed", 5]], true, 2, 10, 20, [-3.473, 19.6962], 0],
  ["kaguya-k-21", "MV Drummer Kaguya", 21, 70, [["exposed", 5]], true, 2, 10, 20, [-3.473, -19.6962], 0],
  ["kaguya-k-29", "MV Drummer Kaguya", 29, 0, [], false, null, 1.2, null, null, 0],
  ["kaguya-k-30", "MV Drummer Kaguya", 30, 150, [], false, 2, 5, 10, [10, 0], 0],
  ["kaguya-h1-6", "MV Pattern Helper 1", 6, 70, [], true, 4, 5, 20, [20, 0], 0],
  ["kaguya-h1-7", "MV Pattern Helper 1", 7, 120, [], false, 6, 0.5, 3, [3, 0], 0],
  ["kaguya-h1-10", "MV Pattern Helper 1", 10, 80, [], true, 3, 6.3, 21.625, [21.625, 0], 0],
  ["kaguya-h1-11", "MV Pattern Helper 1", 11, 80, [], true, 2.5, 7.2, 24.27, [24.27, 0], 0],
  ["kaguya-h1-12", "MV Pattern Helper 1", 12, 80, [], true, 2, 4.32, 13.605, [13.605, 0], 0],
  ["kaguya-h1-13", "MV Pattern Helper 1", 13, 120, [], false, 5, 5.6, 0, [0, 0], 0],
  ["kaguya-h1-38", "MV Pattern Helper 1", 38, 0, [], false, 1.5, 2, 3, [3, 0], 0],
  ["kaguya-h2-12", "MV Pattern Helper 2", 12, 80, [], true, 3.5, 6, 21, [21, 0], 0],
  ["kaguya-h2-13", "MV Pattern Helper 2", 13, 70, [], true, 4, 3.14, 12.56, [8.8813, -8.8813], 0],
  ["kaguya-h2-31", "MV Pattern Helper 2", 31, 40, [], true, 4, 7, 28, [28, 0], 0],
  ["kaguya-h3-20", "MV Pattern Helper 3", 20, 0, [], false, 4.7, 7, 32.9, [32.9, 0], 0],
  ["kaguya-h3-3", "MV Pattern Helper 3", 3, 80, [], true, 3.5, 6, 21, [21, 0], 0],
  ["kaguya-h3-4", "MV Pattern Helper 3", 4, 90, [], true, 4, 3.534, 14.136, [9.9957, 9.9957], 0],
  ["kaguya-h3-19", "MV Pattern Helper 3", 19, 60, [["silenced", 2]], true, 4, 7, 28, [28, 0], 0],
  ["kaguya-h4-0", "MV Pattern Helper 4", 0, 90, [], true, 4, 3.927, 15.708, [11.1072, -11.1072], 0],
  ["kaguya-h4-8", "MV Pattern Helper 4", 8, 30, [], true, 2.5, 9.6, 24, [24, 0], 0],
  ["kaguya-ha-4", "MV Pattern Helper A", 4, 60, [], true, 0, 1.756, 11.3061, [10.4857, 4.2282], 0],
  ["kaguya-ha-5", "MV Pattern Helper A", 5, 60, [], true, 0, 1.86, 11.3224, [10.4963, 4.2456], 0],
  ["kaguya-ha-6", "MV Pattern Helper A", 6, 60, [], true, 0, 1.978, 11.3329, [10.4922, 4.2834], 0],
  ["kaguya-ha-7", "MV Pattern Helper A", 7, 60, [], true, 0, 2.116, 11.352, [10.4959, 4.3248], 0],
  ["kaguya-ha-8", "MV Pattern Helper A", 8, 60, [], true, 0, 1.756, 11.3061, [10.4857, -4.2282], 0],
  ["kaguya-ha-9", "MV Pattern Helper A", 9, 60, [], true, 0, 1.86, 11.3224, [10.4963, -4.2456], 0],
  ["kaguya-ha-10", "MV Pattern Helper A", 10, 60, [], true, 0, 1.978, 11.3329, [10.4922, -4.2834], 0],
  ["kaguya-ha-11", "MV Pattern Helper A", 11, 60, [], true, 0, 2.116, 11.352, [10.4959, -4.3248], 0],
  ["kaguya-ha-12", "MV Pattern Helper A", 12, 90, [["armorBroken", 3]], false, 4, 5, 20, [20, 0], 0],
  ["kaguya-ha-13", "MV Pattern Helper A", 13, 80, [], false, 3.5, 5.715, 20.0025, [20.0025, 0], 0],
  ["kaguya-ha-17", "MV Pattern Helper A", 17, 0, [], false, 17, 0.706, 10.7945, [9.7085, -4.7187], 0],
  ["kaguya-ha-20", "MV Pattern Helper A", 20, 0, [], false, 17, 0.706, 10.7945, [9.7085, 4.7187], 0],
  ["kaguya-ha-28", "MV Pattern Helper A", 28, 70, [["exposed", 4]], true, 2.5, 8, 20, [20, 0], 0],
  ["kaguya-ha-29", "MV Pattern Helper A", 29, 80, [["exposed", 4]], true, 3.5, 6, 21, [21, 0], 0],
  ["kaguya-ha-30", "MV Pattern Helper A", 30, 90, [["exposed", 4]], true, 4.5, 5, 22.5, [22.5, 0], 0],
  ["kaguya-ha-31", "MV Pattern Helper A", 31, 0, [], false, 4.5, 5, 22.5, [22.5, 0], 0],
  ["kaguya-ha-37", "MV Pattern Helper A", 37, 75, [["exposed", 4]], true, 1.8, 12, 21.6, [21.6, 0], 0],
  ["kaguya-ha-39", "MV Pattern Helper A", 39, 40, [["exposed", 3]], true, 3.2, 5, 16, [16, 0], 0],
  ["kaguya-ha-40", "MV Pattern Helper A", 40, 0, [], false, 0, 1, 0, [0, 0], 0],
  ["kaguya-hb-2", "MV Pattern Helper B", 2, 40, [], true, 4.5, 4, 18, [18, 0], 0],
  ["kaguya-hb-3", "MV Pattern Helper B", 3, 80, [["paralyzed", 0.4]], true, 4.1, 5.9, 24.19, [24.19, 0], 0],
  ["kaguya-hb-4", "MV Pattern Helper B", 4, 60, [], true, 0, 2, 0, [0, 0], 0],
  ["kaguya-hb-10", "MV Pattern Helper B", 10, 40, [["silenced", 3]], true, 0.8, 7, 18.2667, [18.2667, 0], 0],
  ["genji-g-2", "MV Sage Genji", 2, 90, [["silenced", 3]], true, 3, 4, 20, [20, 0], 0],
  ["genji-g-3", "MV Sage Genji", 3, 60, [["slowed", 2]], true, 2, 3.3, 12, [12, 0], 0],
  ["genji-g-4", "MV Sage Genji", 4, 60, [["slowed", 2]], true, 3, 2.95, 12.0833, [12.0833, 0], 0],
  ["genji-g-5", "MV Sage Genji", 5, 60, [["slowed", 2]], true, 4, 2.65, 12.0833, [12.0833, 0], 0],
  ["genji-g-6", "MV Sage Genji", 6, 75, [["exposed", 3]], true, 3.5, 8, 19.72, [19.72, 0], 0],
  ["genji-g-7", "MV Sage Genji", 7, 100, [], true, 3, 6, 18, [18, 0], 0],
  ["genji-g-8", "MV Sage Genji", 8, 70, [], true, 0, 11, 0, [0, 0], 0],
  ["genji-g-9", "MV Sage Genji", 9, 60, [["exposed", 3]], true, 3.5, 8, 19.72, [19.72, 0], 0],
  ["genji-g-10", "MV Sage Genji", 10, 40, [], true, 2.3, 8, 18.4, [18.4, 0], 0],
  ["genji-h1-0", "MV Pattern Helper 1", 0, 120, [["quiet", 5]], false, 3, 8, 24, [24, 0], 0],
  ["genji-h1-2", "MV Pattern Helper 1", 2, 80, [], true, 3.3, 6, 19.8, [19.8, 0], 0],
  ["genji-h1-5", "MV Pattern Helper 1", 5, 80, [["silenced", 3]], true, 3.5, 5, 17.5, [17.5, 0], 0],
  ["genji-h1-19", "MV Pattern Helper 1", 19, 70, [], true, 3, 7, 0.999, [0.7605, -0.6477], 0],
  ["genji-h1-20", "MV Pattern Helper 1", 20, 70, [], true, 6, 7, 1.998, [1.5211, -1.2955], 0],
  ["genji-h1-21", "MV Pattern Helper 1", 21, 70, [], true, 9, 7, 2.997, [2.2816, -1.9432], 0],
  ["genji-h1-28", "MV Pattern Helper 1", 28, 50, [["exposed", 3]], true, 3.5, 5, 17.5, [17.5, 0], 0],
  ["genji-h1-30", "MV Pattern Helper 1", 30, 80, [["silenced", 3]], true, 0, 5.1, 17.4387, [17.4387, 0], 0],
  ["genji-h1-31", "MV Pattern Helper 1", 31, 100, [["slowed", 1]], false, 2.5, 10, 25, [25, 0], 0],
  ["genji-h1-37", "MV Pattern Helper 1", 37, 110, [["exposed", 2]], false, 2.5, 3.2, 4.6, [4.6, 0], 0],
  ["genji-h1-47", "MV Pattern Helper 1", 47, 0, [], false, null, 1, null, null, 0],
  ["genji-h2-0", "MV Pattern Helper 2", 0, 60, [["slowed", 1.5]], true, 3, 6.6, 19.8, [19.8, 0], 0],
  ["genji-h2-2", "MV Pattern Helper 2", 2, 80, [], true, 3.8, 5.3, 20.14, [20.14, 0], 0],
  ["genji-h2-6", "MV Pattern Helper 2", 6, 75, [["silenced", 2]], true, 3, 10, 9, [-3.4442, -8.3149], 0],
  ["genji-h2-7", "MV Pattern Helper 2", 7, 75, [["silenced", 2]], true, 2.4, 8, 7.2, [-1.2503, -7.0906], 0],
  ["genji-h2-8", "MV Pattern Helper 2", 8, 75, [["silenced", 2]], true, 1.8, 8, 5.4, [0.6269, 5.3635], 0],
  ["genji-h2-9", "MV Pattern Helper 2", 9, 75, [["silenced", 2]], true, 3, 8, 9, [3.5647, -8.2639], 0],
  ["genji-h2-14", "MV Pattern Helper 2", 14, 60, [["slowed", 1.5]], true, 2, 9.9, 19.8, [19.8, 0], 0],
  ["genji-h2-15", "MV Pattern Helper 2", 15, 60, [["slowed", 1.5]], true, 4, 4.95, 19.8, [19.8, 0], 0],
  ["genji-h2-18", "MV Pattern Helper 2", 18, 70, [], true, 3, 7, 0.999, [0.7605, -0.6477], 0],
  ["genji-h2-19", "MV Pattern Helper 2", 19, 70, [], true, 6, 7, 1.998, [1.5211, -1.2955], 0],
  ["genji-h2-20", "MV Pattern Helper 2", 20, 80, [], true, 7, 7, 2.331, [1.7746, -1.5114], 0],
  ["genji-h2-27", "MV Pattern Helper 2", 27, 30, [], true, 4, 4.95, 19.8, [19.8, 0], 0],
  ["genji-h2-28", "MV Pattern Helper 2", 28, 30, [], true, 2, 9.9, 19.8, [19.8, 0], 0],
  ["genji-h2-29", "MV Pattern Helper 2", 29, 30, [], true, 3, 6.6, 19.8, [19.8, 0], 0],
  ["genji-h2-30", "MV Pattern Helper 2", 30, 100, [["slowed", 1]], false, 2.5, 10, 25, [25, 0], 0],
  ["genji-h2-35", "MV Pattern Helper 2", 35, 0, [], false, null, 1, null, null, 0],
  ["genji-h3-1", "MV Pattern Helper 3", 1, 80, [], true, 3.3, 6, 19.8, [19.8, 0], 0],
  ["genji-h3-2", "MV Pattern Helper 3", 2, 50, [["exposed", 2]], true, 1.5, 12, 18, [13.7888, -11.5702], 0],
  ["genji-h3-6", "MV Pattern Helper 3", 6, 40, [["exposed", 5]], true, 3.5, 7, 24.5, [24.5, 0], 0],
  ["genji-h3-7", "MV Pattern Helper 3", 7, 40, [["exposed", 5]], true, 2.5, 10, 25, [25, 0], 0],
  ["genji-h3-8", "MV Pattern Helper 3", 8, 40, [["exposed", 5]], true, 4.5, 5.5, 24.75, [24.75, 0], 0],
  ["genji-h3-14", "MV Pattern Helper 3", 14, 40, [["exposed", 3]], true, 3.8, 4.6, 17.48, [17.48, 0], 0],
  ["genji-h3-15", "MV Pattern Helper 3", 15, 50, [["exposed", 2]], true, 2, 5, 10, [10, 0], 0],
  ["genji-h3-16", "MV Pattern Helper 3", 16, 50, [["exposed", 2]], true, 2.5, 5, 12.5, [12.5, 0], 0],
  ["genji-h3-17", "MV Pattern Helper 3", 17, 100, [["slowed", 1]], false, 2.5, 10, 25, [25, 0], 0],
  ["genji-h3-33", "MV Pattern Helper 3", 33, 100, [], false, 2.5, 4.8, 12, [12, 0], 0],
  ["genji-h4-1", "MV Pattern Helper 4", 1, 80, [], true, 3.8, 5.3, 20.14, [20.14, 0], 0],
  ["genji-h4-2", "MV Pattern Helper 4", 2, 120, [], true, 6, 3.3, 19.8, [19.8, 0], 0],
  ["genji-h4-5", "MV Pattern Helper 4", 5, 50, [["slowed", 1.5]], true, 2.2, 7.8, 17.16, [17.16, 0], 0],
  ["genji-h4-6", "MV Pattern Helper 4", 6, 100, [["slowed", 1]], false, 2.5, 10, 25, [25, 0], 0],
  ["genji-h4-9", "MV Pattern Helper 4", 9, 0, [], false, 3, 6.6, 19.8, [19.8, 0], 0],
  ["genji-ha-0", "MV Pattern Helper A", 0, 90, [["exposed", 3], ["slowed", 0.4]], false, 4, 5, 20, [20, 0], 0],
  ["genji-ha-1", "MV Pattern Helper A", 1, 60, [["exposed", 5]], true, 1, 5.1, 22.2667, [22.2667, 0], 0],
  ["genji-ha-2", "MV Pattern Helper A", 2, 60, [["silenced", 3]], true, 3, 5.5, 16.5, [16.5, 0], 0],
  ["genji-ha-3", "MV Pattern Helper A", 3, 70, [["exposed", 3]], true, 2.5, 9, 22.5, [22.5, 0], 0],
  ["genji-ha-27", "MV Pattern Helper A", 27, 50, [["slowed", 4]], true, 4, 4, 16, [16, 0], 0],
  ["genji-ha-40", "MV Pattern Helper A", 40, 0, [], false, 0, 1, 0, [0, 0], 0],
  ["genji-hb-0", "MV Pattern Helper B", 0, 60, [["silenced", 3]], true, 3, 5.5, 16.5, [16.5, 0], 0],
  ["genji-hb-1", "MV Pattern Helper B", 1, 70, [["exposed", 3]], true, 2.5, 9, 22.5, [22.5, 0], 0],
  ["genji-hb-8", "MV Pattern Helper B", 8, 50, [["slowed", 4]], true, 5, 4, 20, [20, 0], 0],
  ["genji-hb-13", "MV Pattern Helper B", 13, 0, [], false, 0, 1, 0, [0, 0], 0],
  ["genji-hc-0", "MV Pattern Helper C", 0, 70, [["exposed", 3]], true, 2.5, 9, 22.5, [22.5, 0], 0],
  ["genji-hc-3", "MV Pattern Helper C", 3, 0, [], false, 0, 1, 0, [0, 0], 0],
  ["genji-hd-0", "MV Pattern Helper D", 0, 70, [["exposed", 3]], true, 2.5, 9, 22.5, [22.5, 0], 0],
  ["genji-hd-3", "MV Pattern Helper D", 3, 0, [], false, 0, 1, 0, [0, 0], 0],
  ["genji-h1-0-mirror", "MV Pattern Helper 1", 0, 120, [["quiet", 5]], false, 3, 8, 24, [24, 0], -42.5],
  ["genji-h1-28-mirror", "MV Pattern Helper 1", 28, 50, [["exposed", 3]], true, 3.5, 5, 17.5, [17.5, 0], -47.1],
  ["genji-h4-5-mirror", "MV Pattern Helper 4", 5, 50, [["slowed", 1.5]], true, 2.2, 7.8, 17.16, [17.16, 0], -36.2],
];

/** Flies a shot from the origin along +x with the game's own motion code until it ends or becomes its next stage. */
function flyToTheEnd(bullet: BulletSpec) {
  const shard = createShard(bullet, 1, { x: 0, y: 0 }, 0);
  for (let step = 0; step < 2000; step++) {
    const { alive } = advanceShard(CONTEXT, shard, STEP, FAR, FAR);
    if (!alive || shard.projectileId !== bullet.id) break;
  }
  return shard.positionTiles;
}

describe("a dancer's shot equals its row of the object XML", () => {
  test.each(ROWS.map((row) => [row[0], row] as const))("%s", (_name, row) => {
    const [id, , , damage, conditions, armorPiercing, speed, life, range, end, launchDegrees] = row;
    const bullet = CONFIG.projectiles[id] as BulletSpec;
    expect(bullet, `${id} is in the catalog`).toBeDefined();
    expect(bullet.damageHp).toBe(damage);
    expect([...bullet.conditions].map((c) => [c.key, c.seconds]).sort()).toEqual([...conditions].map((c) => [...c]).sort());
    // A shot without damage does not pierce; the XML's flag means nothing then.
    if (damage > 0) expect(bullet.armorPiercing).toBe(armorPiercing);
    if (speed !== null && !WAVES.has(id)) {
      const wanted = DIFFERENT_SPEED[id] ?? speed;
      const tolerance = wanted === 0 ? STANDING_SPEED_TILES_PER_SECOND : 1e-9;
      expect(Math.abs(bullet.speedTilesPerSecond - wanted)).toBeLessThanOrEqual(tolerance);
    }
    const lifetime = resolveShardLifetime(bullet).lifetimeSeconds;
    expect(Math.abs(lifetime - (FIRST_PART_ONLY.has(id) ? life / 2 : life))).toBeLessThanOrEqual(STEP);
    if (range === null || end === null) return;
    // A shot that stands still still creeps 0.001 tiles/s.
    const creep = bullet.speedTilesPerSecond === STANDING_SPEED_TILES_PER_SECOND ? STANDING_SPEED_TILES_PER_SECOND * life + 1e-6 : 0;
    const tolerance = (bullet.motion.kind === "path" ? FIT_TOLERANCE_TILES : 0.005) + creep;
    if (bullet.motion.kind === "linear" || bullet.motion.kind === "accelerating")
      expect(Math.abs(bullet.motion.rangeTiles - range)).toBeLessThanOrEqual(0.005 + creep);
    if (FIRST_PART_ONLY.has(id)) return;
    const flown = flyToTheEnd(bullet);
    // The distance from the launch point is the same whichever way a wave was launched.
    expect(Math.abs(Math.hypot(flown.x, flown.y) - range)).toBeLessThanOrEqual(tolerance);
    const turn = (launchDegrees * Math.PI) / 180;
    const rotated = { x: flown.x * Math.cos(turn) - flown.y * Math.sin(turn), y: flown.x * Math.sin(turn) + flown.y * Math.cos(turn) };
    expect(Math.abs(rotated.x - end[0])).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(rotated.y - end[1])).toBeLessThanOrEqual(tolerance);
  });
});

// The Exalted Sanctum extract's rule (docs/exalted-sanctum/hitbox-evidence.md): a shot is a point that hits within 0.5 tiles
// of the player on each axis. The two strikes are our own areas, round, and the end stages are harmless.
test("every damaging shot of the three dancers hits within half a tile on each axis, except the two strikes", () => {
  const { projectiles } = encounterConfigOf("dancer-miko");
  const strikes: Readonly<Record<string, number>> = { "kaguya-strike-r-hit": 0.8, "kaguya-strike-s-hit": 0.9 };
  const damaging = Object.values(projectiles).filter(
    (shot): shot is BulletSpec => /^(miko|kaguya|genji)-/.test(shot.id) && shot.type === "bullet" && shot.damageHp > 0 && shot.motion.kind !== "staged",
  );
  expect(damaging.length).toBeGreaterThan(150);
  for (const shot of damaging)
    if (shot.id in strikes) {
      expect(shot.hitCircleRadiusTiles, shot.id).toBe(strikes[shot.id]);
      expect(shot.hitSquareHalfTiles, shot.id).toBeUndefined();
    } else {
      expect(shot.hitSquareHalfTiles, shot.id).toBe(0.5);
      expect(shot.hitCircleRadiusTiles, shot.id).toBeUndefined();
    }
});
