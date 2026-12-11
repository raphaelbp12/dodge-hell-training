import { describe, expect, it } from "vitest";
import { fail, failFrom, ok } from "./result";

describe("result helpers", () => {
  it("builds success and failure results", () => {
    expect(ok(3)).toEqual({ ok: true, value: 3 });
    expect(fail("bad")).toEqual({ ok: false, error: "bad" });
  });

  it("takes the message of an Error and the string form of anything else", () => {
    expect(failFrom(new Error("boom"))).toEqual({ ok: false, error: "boom" });
    expect(failFrom(42)).toEqual({ ok: false, error: "42" });
  });
});
