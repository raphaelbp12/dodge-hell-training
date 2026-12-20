import { expect, test, vi } from "vitest";
import { drawWeaponZone } from "./weapon-beam";

vi.mock("phaser", () => ({ default: { Math: { Vector2: Object } } }));

function draw(over: Partial<Parameters<typeof drawWeaponZone>[2]> = {}) {
  const calls: string[] = [];
  const recorder = (name: string): never =>
    new Proxy({}, {
      get: (_target, method: string) => () => {
        calls.push(`${name}.${method}`);
        return recorder(name);
      },
    }) as never;
  drawWeaponZone(recorder("zone"), recorder("replay"), {
    replay: false,
    aim: 0,
    playerTiles: { x: 0, y: 0 },
    lengthTiles: 3,
    phase: "playing",
    overlaysVisible: true,
    beam: true,
    clockSeconds: 0,
    zoom: 1,
    ...over,
  });
  return calls.filter((call) => !call.endsWith(".clear") && !call.endsWith(".setDepth"));
}

test("the beam draws the rectangle, and a replay its aim line too", () => {
  expect(draw()).toEqual(["zone.fillStyle", "zone.fillPoints"]);
  expect(draw({ replay: true })).toEqual(["replay.drawAim", "zone.fillStyle", "zone.fillPoints"]);
  expect(draw({ overlaysVisible: false })).toEqual([]);
});

test("with the beam off only the tip circle is drawn, H included", () => {
  const tip = ["zone.fillStyle", "zone.fillCircle"];
  expect(draw({ beam: false })).toEqual(tip);
  expect(draw({ beam: false, replay: true })).toEqual(tip);
  expect(draw({ beam: false, overlaysVisible: false })).toEqual(tip);
  expect(draw({ beam: false, phase: "paused" })).toEqual(tip);
});

test("nothing is drawn without an aim or outside the fight", () => {
  for (const beam of [true, false]) {
    expect(draw({ beam, aim: null })).toEqual([]);
    expect(draw({ beam, phase: "countdown" })).toEqual([]);
  }
});
