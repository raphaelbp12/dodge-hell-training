import { describe, expect, test } from "vitest";
import appearancesData from "../../data/projectile-appearances.json";
import { validateAppearances } from "../data";
import { type Json, clone, expectRejectedAt, messageOf } from "./test-support";

// ---------------------------------------------------------------- appearances

const APPEARANCE = "appearances.appearances";

const bombAppearanceId = Object.entries(
  appearancesData.appearances as Record<string, Json>,
).find(([, value]) => value.template === "bomb-explosion")![0];

const pixelsAppearanceId = "red-stinger-small";

function appearances(edit: (data: Json) => void): () => unknown {
  const data = clone(appearancesData) as Json;
  edit(data);
  return () => validateAppearances(data);
}

describe("validateAppearances", () => {
  test("accepts the authored catalogue and keeps palettes, defaults and bomb frames", () => {
    const result = validateAppearances(clone(appearancesData));
    const pixels = result.appearances[pixelsAppearanceId];
    expect(pixels.palette).toEqual(
      (appearancesData.appearances as Json)[pixelsAppearanceId].palette,
    );
    expect(pixels.sourceUpscale).toBe(1);
    expect(result.templates["bomb-explosion"]).toEqual({
      kind: "bomb",
      frameOuterPixels: [4, 5, 7, 9, 13],
      borderPixels: 1,
    });
    expect(result.appearances[bombAppearanceId].bodyColor).toMatch(/^#/);
  });

  test("keeps an authored sourceUpscale and rejects a fractional one", () => {
    const keep = clone(appearancesData) as Json;
    keep.appearances[pixelsAppearanceId].sourceUpscale = 3;
    expect(validateAppearances(keep).appearances[pixelsAppearanceId].sourceUpscale).toBe(3);
    expectRejectedAt(
      appearances((data) => {
        data.appearances[pixelsAppearanceId].sourceUpscale = 1.5;
      }),
      `${APPEARANCE}.${pixelsAppearanceId}.sourceUpscale`,
    );
  });

  test("an appearance uses the catalogue's pixelsPerTile unless it authors its own", () => {
    const keep = clone(appearancesData) as Json;
    for (const id of [pixelsAppearanceId, bombAppearanceId])
      expect(validateAppearances(keep).appearances[id].pixelsPerTile).toBe(appearancesData.pixelsPerTile);
    keep.appearances[pixelsAppearanceId].pixelsPerTile = 14.4;
    expect(validateAppearances(keep).appearances[pixelsAppearanceId].pixelsPerTile).toBe(14.4);
    expectRejectedAt(
      appearances((data) => {
        data.appearances[pixelsAppearanceId].pixelsPerTile = 0;
      }),
      `${APPEARANCE}.${pixelsAppearanceId}.pixelsPerTile`,
    );
  });

  test.each(["#12345", "x#123456", "#1234567", "123456", "#12345g"])(
    "rejects the colour %p at its palette entry",
    (bad) => {
      expectRejectedAt(
        appearances((data) => {
          data.appearances[pixelsAppearanceId].palette.A = bad;
        }),
        `${APPEARANCE}.${pixelsAppearanceId}.palette.A`,
      );
    },
  );

  test("accepts lowercase and digit palette keys and row characters", () => {
    const data = clone(appearancesData) as Json;
    data.templates["loom-dart"].rows = ["a0....", "......"];
    data.appearances["loom-dart"].palette.a = "#123456";
    data.appearances["loom-dart"].palette["0"] = "#234567";
    expect(() => validateAppearances(data)).not.toThrow();
  });

  test.each(["AB", "aB", "Ab", "1a", "-", "_"])("rejects the palette key %p", (key) => {
    expectRejectedAt(
      appearances((data) => {
        data.appearances[pixelsAppearanceId].palette[key] = "#123456";
      }),
      `${APPEARANCE}.${pixelsAppearanceId}.palette.${key}`,
    );
  });

  test("rejects an empty palette with the empty-palette reason", () => {
    const action = appearances((data) => {
      data.appearances[pixelsAppearanceId].palette = {};
    });
    expectRejectedAt(action, `${APPEARANCE}.${pixelsAppearanceId}.palette`);
    expect(messageOf(action)).toContain("at least one colour");
  });

  test("rejects a palette missing a colour the rows use", () => {
    const action = appearances((data) => {
      delete data.appearances[pixelsAppearanceId].palette.E;
    });
    expectRejectedAt(action, `${APPEARANCE}.${pixelsAppearanceId}.palette`);
    expect(messageOf(action)).toContain("missing colour E");
  });

  test("rejects a bomb appearance without A, B or a body colour", () => {
    const base = `${APPEARANCE}.${bombAppearanceId}`;
    expectRejectedAt(
      appearances((data) => {
        delete data.appearances[bombAppearanceId].palette.A;
      }),
      `${base}.palette`,
    );
    expectRejectedAt(
      appearances((data) => {
        delete data.appearances[bombAppearanceId].palette.B;
      }),
      `${base}.palette`,
    );
    expectRejectedAt(
      appearances((data) => {
        delete data.appearances[bombAppearanceId].bodyColor;
      }),
      `${base}.bodyColor`,
    );
    expectRejectedAt(
      appearances((data) => {
        data.appearances[bombAppearanceId].bodyColor = "nope";
      }),
      `${base}.bodyColor`,
    );
  });

  test("rejects a wrong template count and a wrong appearance count", () => {
    expectRejectedAt(
      appearances((data) => {
        delete data.templates["bomb-explosion"];
      }),
      "appearances.templates",
    );
    expectRejectedAt(
      appearances((data) => {
        data.templates.extra = clone(data.templates.ball);
      }),
      "appearances.templates",
    );
    expectRejectedAt(
      appearances((data) => {
        delete data.appearances[pixelsAppearanceId];
      }),
      APPEARANCE,
    );
  });

  describe("pixel templates", () => {
    const path = "appearances.templates.stinger-small";

    test("rejects both or neither of rows and frameOuterPixels", () => {
      expectRejectedAt(
        appearances((data) => {
          data.templates["stinger-small"].frameOuterPixels = [4];
        }),
        path,
      );
      expectRejectedAt(
        appearances((data) => {
          delete data.templates["stinger-small"].rows;
        }),
        path,
      );
    });

    test("rejects rows that are not an array or have the wrong count", () => {
      expectRejectedAt(
        appearances((data) => {
          data.templates["stinger-small"].rows = "AAABCDE";
        }),
        `${path}.rows`,
      );
      expectRejectedAt(
        appearances((data) => {
          data.templates["stinger-small"].rows = ["AAABCDE", "AAABCDE"];
        }),
        `${path}.rows`,
      );
    });

    test("rejects a row of the wrong width", () => {
      expectRejectedAt(
        appearances((data) => {
          data.templates["stinger-small"].rows = ["AAABCD"];
        }),
        `${path}.rows[0]`,
      );
    });

    test("rejects a row with a character that is not a palette letter, digit or dot", () => {
      expectRejectedAt(
        appearances((data) => {
          data.templates["stinger-small"].rows = ["AAABCD-"];
        }),
        `${path}.rows[0]`,
      );
    });
});

  describe("bomb templates", () => {
    const path = "appearances.templates.bomb-explosion";

    test.each([[[]], ["abc"]])("rejects frameOuterPixels %p", (frames) => {
      expectRejectedAt(
        appearances((data) => {
          data.templates["bomb-explosion"].frameOuterPixels = frames;
        }),
        `${path}.frameOuterPixels`,
      );
    });

    test("validates each frame size as a positive safe integer", () => {
      expectRejectedAt(
        appearances((data) => {
          data.templates["bomb-explosion"].frameOuterPixels = [4, 0];
        }),
        `${path}.frameOuterPixels[1]`,
      );
    });

    test("rejects a border that leaves no interior in any one frame", () => {
      // 2 * 2 = 4 equals the first frame exactly; only that frame is too small.
      expectRejectedAt(
        appearances((data) => {
          data.templates["bomb-explosion"].borderPixels = 2;
        }),
        `${path}.borderPixels`,
      );
      expectRejectedAt(
        appearances((data) => {
          data.templates["bomb-explosion"].frameOuterPixels = [9, 4];
          data.templates["bomb-explosion"].borderPixels = 2;
        }),
        `${path}.borderPixels`,
      );
    });
});
});
