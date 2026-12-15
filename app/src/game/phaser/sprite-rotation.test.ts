import { expect, test } from "vitest";
import { shardSpriteRotation } from "./sprite-rotation";

test("a heading-turning sprite keeps its world heading and authored offset", () => {
  expect(shardSpriteRotation({}, 1.1, 0)).toBeCloseTo(1.1, 12);
  expect(
    shardSpriteRotation({ rotationOffsetDegrees: 45 }, 1.1, 0),
  ).toBeCloseTo(1.1 + Math.PI / 4, 12);
  expect(
    shardSpriteRotation({ rotatesWithHeading: true }, 1.1, 0.7),
  ).toBeCloseTo(1.1, 12);
});

test("a fixed-rotation sprite ignores its heading but stays upright under the camera", () => {
  for (const cameraRotation of [0, 0.7, Math.PI / 2, -2.4]) {
    expect(
      shardSpriteRotation({ rotatesWithHeading: false }, 1.1, cameraRotation),
    ).toBeCloseTo(-cameraRotation, 12);
    expect(
      shardSpriteRotation(
        { rotatesWithHeading: false, rotationOffsetDegrees: 45 },
        1.1,
        cameraRotation,
      ),
    ).toBeCloseTo(-cameraRotation + Math.PI / 4, 12);
  }
});
