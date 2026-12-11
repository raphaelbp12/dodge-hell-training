import { expect, test } from "vitest";
import { ownersOfRawFile } from "./rawMonsterFile";

test("maps phases by id and sub-phases by phase/sub", () => {
  const owners = ownersOfRawFile([
    { id: "one", subPhases: [{ id: "a" }, { id: "b" }] },
    { id: "two", subPhases: null },
    { id: "three" },
  ]);
  expect([...owners.keys()]).toEqual(["one", "one/a", "one/b", "two", "three"]);
});
