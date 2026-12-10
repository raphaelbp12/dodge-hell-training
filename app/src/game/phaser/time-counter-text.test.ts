import { describe, expect, test, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scenes: { Events: {} } } }));

import { TimeCounterText } from "./time-counter-text";

function fakeScene() {
  const text = {
    text: "",
    rotation: 0,
    getBounds: () => ({ x: 1, y: 2, width: 3, height: 4 }),
    setText: vi.fn((value: string) => {
      text.text = value;
      return text;
    }),
    setOrigin: () => text,
    setDepth: () => text,
    setScale: () => text,
    setRotation: () => text,
    setPosition: () => text,
    visible: true,
    setVisible: vi.fn((value: boolean) => {
      text.visible = value;
      return text;
    }),
  };
  return { text, scene: { add: { text: () => text } } };
}

describe("TimeCounterText.update", () => {
  test("sets the text only when the string changes", () => {
    const { text, scene } = fakeScene();
    const counter = new TimeCounterText(scene as never);
    const update = (seconds: number) =>
      counter.update(seconds, { x: 0, y: 0 }, [{ y: -0.5 }, { y: 0.5 }], 1, 0);
    update(0);
    update(0.04);
    expect(text.setText).toHaveBeenCalledTimes(1);
    update(0.1);
    expect(text.setText).toHaveBeenCalledTimes(2);
    expect(counter.inspect().text).toBe("0.1s");
    expect(counter.inspect().bounds).toEqual({ x: 1, y: 2, width: 3, height: 4 });
  });

  test("hides the text while overlays are hidden and shows it again", () => {
    const { text, scene } = fakeScene();
    const counter = new TimeCounterText(scene as never);
    counter.update(1, { x: 0, y: 0 }, [{ y: -0.5 }], 1, 0, false);
    expect(text.visible).toBe(false);
    expect(counter.inspect().visible).toBe(false);
    counter.update(1, { x: 0, y: 0 }, [{ y: -0.5 }], 1, 0, true);
    expect(text.visible).toBe(true);
    counter.update(1, { x: 0, y: 0 }, [{ y: -0.5 }], 1, 0);
    expect(text.visible).toBe(true);
  });
});
