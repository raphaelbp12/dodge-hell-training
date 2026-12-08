import { describe, expect, test } from "vitest";
import { validateBody } from "../data";
import { expectRejectedAt } from "./test-support";

// ----------------------------------------------------------- body and outline

describe("validateBody", () => {
  test("returns the shape and both sizes", () => {
    expect(
      validateBody(
        { shape: "beveled-octagon", widthTiles: 1.5, heightTiles: 2.5 },
        "b",
      ),
    ).toEqual({ shape: "beveled-octagon", widthTiles: 1.5, heightTiles: 2.5 });
  });

  test("rejects an undefined outline and a blank shape name at the shape", () => {
    const unknown = { shape: "no-such-outline", widthTiles: 1, heightTiles: 1 };
    expectRejectedAt(() => validateBody(unknown, "b"), "shapes.no-such-outline");
    const blank = { shape: "   ", widthTiles: 1, heightTiles: 1 };
    expectRejectedAt(() => validateBody(blank, "b"), "b.shape");
  });
});
