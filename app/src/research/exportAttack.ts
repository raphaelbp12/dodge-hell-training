/**
 * Pure tag-to-attack conversion (plan V15 N41-N43). Reads `game/config/` one
 * way (T13) and stays free of React, the DOM and storage.
 */

/** N42: the exported id is the matched attack's id plus this suffix. */
export const EXPORT_ATTACK_ID_SUFFIX = "-tagged";

/** N42: an exported attack records that a person observed it in video. */
export const EXPORT_TUNING_SOURCE = "video-observation";

/**
 * S37: a saved attack's name as an id stem: lowercase letters, digits and
 * single hyphens. A name of only symbols falls back to `fallback` (the attack's
 * stable id), so an exported id is never empty.
 */
export function slugOf(name: string, fallback: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? slug : fallback;
}
