import { expect, test } from "vitest";
import { slugOf } from "./exportAttack";

test("slugOf keeps lowercase letters, digits and hyphens and never returns empty", () => {
  expect(slugOf("Slow Spiral!", "attack-1")).toBe("slow-spiral");
  expect(slugOf("  --A__b2  ", "attack-1")).toBe("a-b2");
  expect(slugOf("!!!", "attack-7")).toBe("attack-7");
});
