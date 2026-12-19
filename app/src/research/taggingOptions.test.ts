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
  test("lists exactly the seventy-four catalog appearances in catalog order", () => {
    const options = appearanceOptions();
    expect(options).toHaveLength(74);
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
    expect(options.filter((option) => !option.isBomb)).toHaveLength(68);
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
