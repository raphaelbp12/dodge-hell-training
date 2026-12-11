import { expect, it } from "vitest";
import { createMotes, stepMotes } from "./motes";

it("keeps every mote inside the view while the camera moves", () => {
  const view = { x: 100, y: 50, width: 200, height: 100 };
  const motes = createMotes(12, view, Math.random);
  const moved = { x: 400, y: 50, width: 200, height: 100 };
  for (let i = 0; i < 30; i++) stepMotes(motes, moved, 1 / 30);
  for (const m of motes) {
    expect(m.x).toBeGreaterThanOrEqual(moved.x);
    expect(m.x).toBeLessThan(moved.x + moved.width);
    expect(m.y).toBeGreaterThanOrEqual(moved.y);
    expect(m.y).toBeLessThan(moved.y + moved.height);
  }
});
