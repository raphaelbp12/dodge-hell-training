import { expect, test } from "vitest";
import appearancesData from "../../data/projectile-appearances.json";
import { validateAppearances } from "../data";

test.each([0, -1, 1.5, "4"])(
  "validateAppearances rejects a sourceUpscale of %p",
  (bad) => {
    const base = {
      pixelsPerTile: 9.0,
      templates: {
        "stinger-small": { widthPixels: 1, heightPixels: 1, rows: ["A"] },
        "stinger-large": { widthPixels: 1, heightPixels: 1, rows: ["."] },
        ball: { widthPixels: 1, heightPixels: 1, rows: ["."] },
        glaive: { widthPixels: 1, heightPixels: 1, rows: ["."] },
        "hive-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
        "bee-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
        "bomb-explosion": { frameOuterPixels: [3], borderPixels: 1 },
        "leucoryx-tank": { widthPixels: 1, heightPixels: 1, rows: ["."] },
        "leucoryx-gun-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      },
      appearances: Object.fromEntries(
        [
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
          "leucoryx-tank",
          "leucoryx-gun-bullet",
        ].map((id) => [
          id,
          {
            template: id.includes("bomb") ? "bomb-explosion" : "stinger-small",
            palette: { A: "#000000" },
            source: "test",
            ...(id === "red-stinger-small" ? { sourceUpscale: bad } : {}),
            ...(id.includes("bomb") ? { bodyColor: "#000000" } : {}),
          },
        ]),
      ),
    };
    expect(() => validateAppearances(base)).toThrow(RangeError);
  },
);

test("validateAppearances keeps a finite rotation offset and rejects a bad one", () => {
  const withOffset = (value: unknown) => {
    const copy = JSON.parse(JSON.stringify(appearancesData)) as {
      appearances: Record<string, Record<string, unknown>>;
    };
    copy.appearances["umi-foxfire"]!.rotationOffsetDegrees = value;
    return () => validateAppearances(copy);
  };
  expect(withOffset(45)()).toMatchObject({ appearances: { "umi-foxfire": { rotationOffsetDegrees: 45 } } });
  expect(withOffset(0)()).toMatchObject({ appearances: { "umi-foxfire": { rotationOffsetDegrees: 0 } } });
  expect(withOffset(Number.NaN)).toThrow(/rotationOffsetDegrees/);
  expect(withOffset("45")).toThrow(/rotationOffsetDegrees/);
});

test("validateAppearances keeps a boolean rotatesWithHeading and rejects other values", () => {
  const withFlag = (value: unknown, remove = false) => {
    const copy = JSON.parse(JSON.stringify(appearancesData)) as {
      appearances: Record<string, Record<string, unknown>>;
    };
    if (remove) delete copy.appearances["umi-marker"]!.rotatesWithHeading;
    else copy.appearances["umi-marker"]!.rotatesWithHeading = value;
    return () => validateAppearances(copy);
  };
  expect(withFlag(false)()).toMatchObject({
    appearances: { "umi-marker": { rotatesWithHeading: false } },
  });
  expect(withFlag(true)()).toMatchObject({
    appearances: { "umi-marker": { rotatesWithHeading: true } },
  });
  expect(withFlag(undefined, true)()).not.toHaveProperty(
    "appearances.umi-marker.rotatesWithHeading",
  );
  expect(withFlag("false")).toThrow(/rotatesWithHeading/);
  expect(withFlag(0)).toThrow(/rotatesWithHeading/);
});

test("validateAppearances keeps a tint cycle and rejects a bad one", () => {
  const withCycle = (value: unknown) => {
    const copy = JSON.parse(JSON.stringify(appearancesData)) as {
      appearances: Record<string, Record<string, unknown>>;
    };
    copy.appearances["umi-curse"]!.tintCycle = value;
    return () => validateAppearances(copy);
  };
  const tintCycle = { secondsPerColor: 0.5, colors: ["#102030"] };
  expect(withCycle(tintCycle)()).toMatchObject({ appearances: { "umi-curse": { tintCycle } } });
  expect(withCycle({ ...tintCycle, secondsPerColor: 0 })).toThrow(/tintCycle\.secondsPerColor/);
  expect(withCycle({ ...tintCycle, colors: [] })).toThrow(/tintCycle\.colors/);
  expect(withCycle({ ...tintCycle, colors: ["red"] })).toThrow(/tintCycle\.colors/);
});

test("validateAppearances keeps tint choices and rejects a bad list", () => {
  const withChoices = (value: unknown) => {
    const copy = JSON.parse(JSON.stringify(appearancesData)) as {
      appearances: Record<string, Record<string, unknown>>;
    };
    copy.appearances["umi-curse"]!.tintChoices = value;
    return () => validateAppearances(copy);
  };
  const tintChoices = ["#102030", "#405060"];
  expect(withChoices(tintChoices)()).toMatchObject({ appearances: { "umi-curse": { tintChoices } } });
  expect(withChoices([])).toThrow(/tintChoices/);
  expect(withChoices(["red"])).toThrow(/tintChoices/);
  expect(withChoices("#102030")).toThrow(/tintChoices/);
});

test("validateAppearances rejects a grid that uses an undeclared palette letter", () => {
  const bad = {
    pixelsPerTile: 12.8,
    templates: {
      "stinger-small": { widthPixels: 1, heightPixels: 1, rows: ["B"] },
      "stinger-large": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      ball: { widthPixels: 1, heightPixels: 1, rows: ["."] },
      glaive: { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "hive-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "bee-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "bomb-explosion": { frameOuterPixels: [3], borderPixels: 1 },
      "loom-orb": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "loom-dart": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "loom-bolt": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "patience-chevron": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "exalted-big-wave": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "exalted-big-bash": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "exalted-big-spear": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "big-blast": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "orrery-cage": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "orrery-spark": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "orrery-comet": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "orrery-meteor": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "leucoryx-tank": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "leucoryx-gun-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-foxfire": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-cage": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-marker": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-mine": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-fourway": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-curse": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-wall": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-rain": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-star": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "umi-scythe": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "foundry-cog": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "foundry-rivet": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "foundry-ember": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "foundry-slag": { frameOuterPixels: [3], borderPixels: 1 },
      "miko-petal": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-bolt": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-leaf": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-petal-small": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-petal-scythe": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-flower-star": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-flower-star-variant": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-petal-bolt": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-petal-spike": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "miko-autumn-leaves": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "mv-warning": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-white-sonic-boom": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-static-ball": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-lightning-spike": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-gold-sonic-boom": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-electric-spike": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-long-lightning": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-warning-variant": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-short-lightning": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-small-static-ball": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-strike-ring-15": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-strike-disc-15": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-strike-ring-17": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "kaguya-strike-disc-17": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-water-bolt": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-wave": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-water-twirl": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-water-spinner": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-bubble": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-bolt-variant": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-rain-drop": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-water-scythe": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-small-water-bolt": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "genji-ice-shard": { widthPixels: 1, heightPixels: 1, rows: ["."] },
    },
    appearances: Object.fromEntries(
      [
        "loom-orb",
        "loom-dart",
        "loom-bolt",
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
        "orrery-cage-inner",
        "orrery-cage-outer",
        "orrery-spark",
        "orrery-comet",
        "orrery-meteor",
        "leucoryx-tank",
        "leucoryx-gun-bullet",
      ].map((id) => [
        id,
        {
          template: id.endsWith("bomb") || id.includes("bomb") ? "bomb-explosion" : "stinger-small",
          palette: { A: "#000000" },
          source: "test",
          ...(id.includes("bomb") ? { bodyColor: "#000000" } : {}),
        },
      ]),
    ),
  };
  expect(() => validateAppearances(bad)).toThrow(/missing colour B/);
});

test("validateAppearances keeps a finite nonzero spin and rejects anything else", () => {
  const withSpin = (value: unknown) => {
    const copy = JSON.parse(JSON.stringify(appearancesData)) as {
      appearances: Record<string, Record<string, unknown>>;
    };
    copy.appearances["umi-curse"]!.spinDegreesPerSecond = value;
    return () => validateAppearances(copy);
  };
  expect(withSpin(239)()).toMatchObject({ appearances: { "umi-curse": { spinDegreesPerSecond: 239 } } });
  expect(withSpin(-90)()).toMatchObject({ appearances: { "umi-curse": { spinDegreesPerSecond: -90 } } });
  for (const bad of [0, Number.NaN, Infinity, "fast", null]) expect(withSpin(bad), String(bad)).toThrow(/spinDegreesPerSecond/);
});
