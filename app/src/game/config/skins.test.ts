import { expect, it } from "vitest";
import { DEFAULT_PLAYER_SKIN, isPlayerSkinId, PLAYER_SKIN_IDS, PLAYER_SKINS } from "./skins";

it("knows every listed skin and nothing else", () => {
  for (const id of PLAYER_SKIN_IDS) expect(isPlayerSkinId(id)).toBe(true);
  for (const value of ["", "Paladin", "knight", 1, null, undefined, {}]) expect(isPlayerSkinId(value)).toBe(false);
});

it("keeps the Paladin as the default and labels every skin", () => {
  expect(DEFAULT_PLAYER_SKIN).toBe("paladin");
  for (const id of PLAYER_SKIN_IDS) expect(PLAYER_SKINS[id].label).not.toBe("");
});
