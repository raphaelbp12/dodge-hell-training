import { describe, expect, test } from "vitest";
import { encounterConfigOf, primaryArchetype } from "../game/config/encounter";
import { phaseLabel } from "../game/config/drill";
import {
  appearanceOptions,
  attackFieldApplies,
  conformAttackFields,
  isBombSprite,
  phaseOptions,
  armPatternAllowed,
  rotationAllowed,
  TAG_AIMS,
} from "./taggingOptions";

const QUEEN = encounterConfigOf("killer-bee-queen");

const shape = {
  pattern: "rotating-arm",
  shots: 4,
  spriteId: "red-glaive",
} as const;

describe("appearanceOptions", () => {
  test("lists exactly the 168 catalog appearances in catalog order", () => {
    const options = appearanceOptions();
    expect(options).toHaveLength(168);
    expect(options.map((option) => option.id)).toEqual([
      "red-stinger-small",
      "red-stinger-large",
      "yellow-stinger-small",
      "yellow-stinger-large",
      "blue-stinger-small",
      "blue-stinger-large",
      "red-ball",
      "yellow-ball",
      "blue-ball",
      "red-glaive",
      "yellow-glaive",
      "blue-glaive",
      "hive-spiral-shot",
      "hive-range-shot",
      "hive-shot",
      "bee-shot",
      "red-bomb",
      "white-bomb",
      "blue-bomb",
      "loom-orb",
      "loom-dart",
      "loom-bolt",
      "miasma-grey",
      "miasma-green",
      "miasma-blue",
      "miasma-orange",
      "miasma-yellow-aoe",
      "patience-turret-red",
      "patience-turret-blue",
      "patience-shade-red",
      "patience-shade-blue",
      "celestial-prism-large",
      "celestial-prism-medium",
      "celestial-prism-small",
      "celestial-gunner",
      "orrery-cage-inner",
      "orrery-cage-outer",
      "orrery-spark",
      "orrery-comet",
      "orrery-meteor",
      "umi-foxfire",
      "umi-cage",
      "umi-marker",
      "umi-mine",
      "umi-fourway",
      "umi-curse",
      "umi-wall",
      "umi-rain",
      "umi-rain-small",
      "umi-cage-small",
      "umi-star",
      "umi-scythe",
      "leucoryx-tank",
      "leucoryx-gun-bullet",
      "foundry-cog",
      "foundry-rivet",
      "foundry-ember",
      "foundry-slag",
      "switchyard-bolt",
      "switchyard-points-left",
      "switchyard-points-right",
      "switchyard-rail",
      "switchyard-turntable",
      "switchyard-iris",
      "switchyard-spur",
      "switchyard-flare",
      "switchyard-peg",
      "switchyard-wagon-shot",
      "switchyard-crate",
      "miko-petal",
      "miko-bolt",
      "miko-bolt-90",
      "miko-bolt-80",
      "miko-leaf",
      "miko-petal-small-100",
      "miko-petal-small-90",
      "miko-petal-small-75",
      "miko-petal-scythe-80",
      "miko-petal-scythe-85",
      "miko-petal-scythe-90",
      "miko-petal-scythe-100",
      "miko-flower-star-110",
      "miko-flower-star-120",
      "miko-flower-star-variant-90",
      "miko-flower-star-variant-100",
      "miko-petal-bolt-110",
      "miko-petal-bolt-120",
      "miko-petal-spike-100",
      "miko-petal-spike-120",
      "miko-cherry-petal-100",
      "miko-cherry-petal-110",
      "miko-cherry-petal-130",
      "miko-autumn-leaves-100",
      "miko-autumn-leaves-110",
      "miko-warning-100",
      "miko-warning-150",
      "miko-warning-180",
      "kaguya-white-sonic-boom-120",
      "kaguya-white-sonic-boom-140",
      "kaguya-white-sonic-boom-150",
      "kaguya-white-sonic-boom-180",
      "kaguya-static-ball-85",
      "kaguya-static-ball-90",
      "kaguya-static-ball-100",
      "kaguya-static-ball-110",
      "kaguya-static-ball-120",
      "kaguya-static-ball-140",
      "kaguya-lightning-spike-80",
      "kaguya-lightning-spike-90",
      "kaguya-lightning-spike-100",
      "kaguya-lightning-spike-120",
      "kaguya-gold-sonic-boom-110",
      "kaguya-gold-sonic-boom-115",
      "kaguya-gold-sonic-boom-120",
      "kaguya-gold-sonic-boom-140",
      "kaguya-electric-spike-90",
      "kaguya-electric-spike-120",
      "kaguya-warning-150",
      "kaguya-warning-160",
      "kaguya-warning-180",
      "kaguya-warning-200",
      "kaguya-long-lightning-90",
      "kaguya-long-lightning-100",
      "kaguya-long-lightning-110",
      "kaguya-warning-variant-120",
      "kaguya-short-lightning-100",
      "kaguya-small-static-ball-100",
      "kaguya-strike-ring-r",
      "kaguya-strike-flash-r",
      "kaguya-strike-ring-s",
      "kaguya-strike-flash-s",
      "genji-water-bolt-100",
      "genji-water-bolt-110",
      "genji-wave-120",
      "genji-water-twirl-80",
      "genji-water-twirl-90",
      "genji-water-twirl-95",
      "genji-water-twirl-100",
      "genji-water-twirl-105",
      "genji-water-twirl-110",
      "genji-water-spinner-100",
      "genji-water-spinner-110",
      "genji-bubble-70",
      "genji-bubble-80",
      "genji-bubble-85",
      "genji-bubble-87",
      "genji-bubble-94",
      "genji-bubble-95",
      "genji-bolt-variant-140",
      "genji-bolt-variant-150",
      "genji-bolt-variant-160",
      "genji-bolt-variant-180",
      "genji-warning-120",
      "genji-warning-150",
      "genji-warning-170",
      "genji-rain-drop-75",
      "genji-rain-drop-90",
      "genji-rain-drop-105",
      "genji-water-scythe-105",
      "genji-water-scythe-110",
      "genji-small-water-bolt-90",
      "genji-ice-shard-105",
      "umi-foxfire-90",
      "umi-foxfire-80",
      "umi-wall-110",
      "umi-cage-90",
      "umi-star-125",
      "umi-curse-180",
    ]);
    for (const option of options) expect(option.spec.id).toBe(option.id);
  });

  test("flags exactly the six bombs", () => {
    const options = appearanceOptions();
    expect(options.filter((option) => option.isBomb).map((option) => option.id)).toEqual([
      "red-bomb",
      "white-bomb",
      "blue-bomb",
      "miasma-yellow-aoe",
      "foundry-slag",
      "switchyard-crate",
    ]);
    expect(options.filter((option) => !option.isBomb)).toHaveLength(162);
  });
});

describe("phaseOptions", () => {
  test("lists the encounter's top-level phases labelled by authored id", () => {
    const options = phaseOptions(QUEEN, QUEEN.primaryArchetypeId);
    const phases = primaryArchetype(QUEEN).phases;
    expect(options).toHaveLength(phases.length);
    expect(options.map((option) => option.index)).toEqual(
      phases.map((_phase, index) => index),
    );
    expect(options.map((option) => option.id)).toEqual(
      phases.map((phase) => phase.id),
    );
    expect(options.map((option) => option.label)).toEqual(
      phases.map((phase, index) => phaseLabel(phase.id, index)),
    );
    expect(options[2]).toEqual({
      index: 2,
      id: "phase-3-pond-barrage",
      label: "Phase 3 - Pond Barrage",
    });
    // T25: no sub-phase entries are offered.
    expect(options.every((option) => !("subPhaseIndex" in option))).toBe(true);
  });
});

describe("attack field rules", () => {
  test("front is an offered aim", () => {
    expect(TAG_AIMS).toContain("front");
  });

  test("armPatternAllowed and rotationAllowed", () => {
    expect(armPatternAllowed("rotating-arm")).toBe(true);
    expect(armPatternAllowed("fixed-ring")).toBe(true);
    expect(armPatternAllowed("spread")).toBe(false);
    expect(armPatternAllowed("volley")).toBe(false);
    expect(rotationAllowed("rotating-arm")).toBe(true);
    expect(rotationAllowed("fixed-ring")).toBe(false);
  });

  test("recognises bomb sprites", () => {
    expect(isBombSprite("white-bomb")).toBe(true);
    expect(isBombSprite("red-glaive")).toBe(false);
    expect(attackFieldApplies("target", { pattern: "spread", aim: "player", shots: 1, spriteId: "white-bomb" })).toBe(true);
  });

  test("conformAttackFields drops fields the shape disallows and incomplete arms", () => {
    expect(conformAttackFields({ ...shape, coneDegrees: 20 })).not.toHaveProperty("coneDegrees");
    expect(conformAttackFields({ ...shape, armPattern: "spread", shotsPerArm: 3 })).not.toHaveProperty("armPattern");
    expect(conformAttackFields({ ...shape, armPattern: "ring", shotsPerArm: 3, armArcDegrees: 20 })).toEqual({
      ...shape,
      armPattern: "ring",
      shotsPerArm: 3,
    });
    expect(
      conformAttackFields({ pattern: "spread", aim: "player", shots: 1, spriteId: "white-bomb", target: "player", bombRangeTiles: 4 }),
    ).not.toHaveProperty("bombRangeTiles");
  });
});

describe("phaseOptions for a minion (J18)", () => {
  test("lists the minion's own phases", () => {
    expect(phaseOptions(QUEEN, "killer-bee-nest-red")).toHaveLength(2);
    expect(phaseOptions(QUEEN, "red-killer-bee")).toHaveLength(1);
  });
});
