import { PLAYLISTS } from "../../game/config/playlists";
import type { ReplayFacts } from "../../storage/replays";
import { encounterName } from "../challenge/goal";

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

/** A replay is named after what was played: the encounter, or the difficulty for a Challenge run. */
export function replayTitle(facts: Pick<ReplayFacts, "encounterId" | "run">): string {
  const { run } = facts;
  if (!run) return encounterName(facts.encounterId);
  return PLAYLISTS.find((playlist) => playlist.id === run.playlistId)?.displayName ?? run.playlistId;
}

/**
 * The two-word name a saved replay got from its seed until 2026-12-15. Kept only so
 * the Replays screen can show such a replay under its encounter's name instead.
 */
export function replayNickname(seed: number): string {
  const n = Math.abs(Math.trunc(seed)) % (ADJECTIVES.length * NOUNS.length);
  return `${ADJECTIVES[n % ADJECTIVES.length]} ${NOUNS[Math.floor(n / ADJECTIVES.length)]}`;
}
