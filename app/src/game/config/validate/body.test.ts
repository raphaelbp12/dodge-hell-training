import { describe, expect, test } from "vitest";
import { validateBody } from "../data";
import { validateEnemyBody } from "./body";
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

describe("validateEnemyBody", () => {
  const body = { shape: "beveled-octagon", widthTiles: 1.5, heightTiles: 2.5 };

  test("keeps an offset of either sign and leaves an absent one off", () => {
    for (const offsetYTiles of [-1.1, 0, 2]) expect(validateEnemyBody({ ...body, offsetYTiles }, "b")).toEqual({ ...body, offsetYTiles });
    expect(validateEnemyBody(body, "b")).toEqual(body);
    expect(validateEnemyBody(body, "b")).not.toHaveProperty("offsetYTiles");
  });

  test("rejects an offset that is not a finite number", () => {
    for (const offsetYTiles of ["1", Number.POSITIVE_INFINITY]) expectRejectedAt(() => validateEnemyBody({ ...body, offsetYTiles }, "b"), "b.offsetYTiles");
  });
});

describe("ignoresWalls", () => {
  const body = { shape: "beveled-octagon", widthTiles: 1.5, heightTiles: 2.5 };

  test("only true is authored and false is rejected", () => {
    expect(validateEnemyBody({ ...body, ignoresWalls: true }, "b")).toEqual({ ...body, ignoresWalls: true });
    expect(validateEnemyBody(body, "b")).not.toHaveProperty("ignoresWalls");
    expectRejectedAt(() => validateEnemyBody({ ...body, ignoresWalls: false }, "b"), "b.ignoresWalls");
  });
});
