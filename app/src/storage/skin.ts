import {
  DEFAULT_PLAYER_SKIN,
  isPlayerSkinId,
  type PlayerSkinId,
} from "../game/config/skins";
import type { HistoryStorage } from "./attempts";

export const SKIN_STORAGE_KEY = "dodge-hell-training.skin";

export class SkinPreference {
  private value: PlayerSkinId = DEFAULT_PLAYER_SKIN;
  private storage: HistoryStorage | null = null;

  constructor(getStorage: () => HistoryStorage) {
    try {
      const storage = getStorage();
      const text = storage.getItem(SKIN_STORAGE_KEY);
      if (text !== null) {
        const value: unknown = JSON.parse(text);
        if (!isPlayerSkinId(value)) throw new TypeError("Invalid saved skin");
        this.value = value;
      }
      this.storage = storage;
    } catch {
      this.storage = null;
    }
  }

  get(): PlayerSkinId {
    return this.value;
  }

  set(value: PlayerSkinId): void {
    if (!isPlayerSkinId(value)) throw new RangeError("Unknown skin");
    if (value === this.value) return;
    this.value = value;
    try {
      this.storage?.setItem(SKIN_STORAGE_KEY, JSON.stringify(value));
    } catch {
      this.storage = null;
    }
  }
}
