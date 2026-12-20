import { expect, test } from "vitest";
import { shardSpriteRotation, shardSpriteTint } from "./shard-sprite";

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

test("a tint cycle takes its colours in turn and starts again; without one the sprite keeps its own colours", () => {
  const tintCycle = { secondsPerColor: 0.5, colors: ["#E8FF7F", "#FF7F8E"] };
  expect([0, 0.49, 0.5, 0.99, 1].map((age) => shardSpriteTint({ tintCycle }, age))).toEqual([
    0xe8ff7f, 0xe8ff7f, 0xff7f8e, 0xff7f8e, 0xe8ff7f,
  ]);
  expect(shardSpriteTint({}, 3)).toBe(0xffffff);
});

test("a shard with tint choices keeps the one colour its id picks, whatever its age, and the choices all occur", () => {
  const tintChoices = ["#5EC3FF", "#FFFF87", "#66FF69", "#FF7513"];
  const colourOf = (id: number, age: number) => shardSpriteTint({ tintChoices }, age, id);
  for (let id = 0; id < 50; id++) expect(colourOf(id, 7)).toBe(colourOf(id, 0));
  const seen = new Set(Array.from({ length: 50 }, (_, id) => colourOf(id, 0)));
  expect([...seen].sort()).toEqual(tintChoices.map((c) => Number.parseInt(c.slice(1), 16)).sort());
});

// The extract's Rotation is on the drawing object: the sprite turns clockwise from its heading, drawing only.
test("a spinning sprite turns by its spin times the shard's age on top of heading and offset", () => {
  const appearance = { rotationOffsetDegrees: 45, spinDegreesPerSecond: 90 };
  expect(shardSpriteRotation(appearance, 1.1, 0, 2)).toBeCloseTo(1.1 + Math.PI / 4 + Math.PI, 12);
  expect(shardSpriteRotation(appearance, 1.1, 0)).toBeCloseTo(1.1 + Math.PI / 4, 12);
  expect(shardSpriteRotation({ rotationOffsetDegrees: 45 }, 1.1, 0, 2)).toBeCloseTo(1.1 + Math.PI / 4, 12);
});
