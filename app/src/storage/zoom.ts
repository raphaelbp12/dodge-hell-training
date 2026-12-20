import { ENCOUNTER_CONFIG } from "../game/config/encounter";
import type { HistoryStorage } from "./attempts";
import { StoredPreference } from "./stored-preference";

export const ZOOM_STORAGE_KEY = "dodge-hell-training.zoom";

function validZoom(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= ENCOUNTER_CONFIG.camera.minZoom &&
    value <= ENCOUNTER_CONFIG.camera.maxZoom
  );
}

function parseZoom(value: unknown): number {
  if (!validZoom(value)) throw new TypeError("Invalid saved zoom");
  return value;
}

/** An unreadable saved zoom stays in storage: nothing is written for the visit. */
export class ZoomPreference extends StoredPreference<number> {
  constructor(getStorage: () => HistoryStorage) {
    super(getStorage, ZOOM_STORAGE_KEY, parseZoom, ENCOUNTER_CONFIG.camera.defaultZoom, "keep");
  }

  override set(value: number): void {
    if (!validZoom(value)) throw new RangeError("Zoom outside camera limits");
    if (value !== this.get()) super.set(value);
  }
}
