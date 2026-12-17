/**
 * Player skins: how the player character is drawn. Presentation only: a skin
 * never changes the hitbox (`config.player.verticesTiles`), speed or any other
 * rule, so runs and replays compare across skins (docs/player-skins.md).
 */
export const PLAYER_SKIN_IDS = ["paladin", "scout"] as const;

export type PlayerSkinId = (typeof PLAYER_SKIN_IDS)[number];

/** The figure every player saw before skins existed. */
export const DEFAULT_PLAYER_SKIN: PlayerSkinId = "paladin";

export const PLAYER_SKINS: Readonly<
  Record<PlayerSkinId, Readonly<{ label: string; description: string }>>
> = {
  paladin: {
    label: "Paladin",
    description: "The classic figure, with a cape and shield. Drawn taller than its hitbox.",
  },
  scout: {
    label: "Scout",
    description: "Drawn exactly at its hitbox, every pixel of it can be hit. Steps as it moves.",
  },
};

export function isPlayerSkinId(value: unknown): value is PlayerSkinId {
  return PLAYER_SKIN_IDS.some((id) => id === value);
}
