const ADJECTIVES = [
  "Quiet", "Amber", "Hollow", "Gilded", "Distant", "Patient", "Velvet", "Silver",
  "Drifting", "Ashen", "Lucid", "Narrow", "Crimson", "Mellow", "Restless", "Steady",
  "Hidden", "Brisk", "Wandering", "Faded", "Gentle", "Cobalt", "Weathered", "Swift",
] as const;
const NOUNS = [
  "Ember", "Lantern", "Harbor", "Meadow", "Compass", "Thistle", "Orchard", "Tide",
  "Cinder", "Willow", "Anchor", "Marble", "Ripple", "Beacon", "Hearth", "Pebble",
  "Fable", "Cedar", "Mirror", "Quill", "Summit", "Echo", "Dune", "Comet",
] as const;

/** A friendly, deterministic two-word name for a replay, derived from its seed. */
export function replayNickname(seed: number): string {
  const n = Math.abs(Math.trunc(seed)) % (ADJECTIVES.length * NOUNS.length);
  return `${ADJECTIVES[n % ADJECTIVES.length]} ${NOUNS[Math.floor(n / ADJECTIVES.length)]}`;
}
