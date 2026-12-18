import Phaser from "phaser";
import type { EncounterConfig, ProjectileAppearanceSpec } from "../config/encounter";
import { presentation } from "./presentation";

export function hexColourToNumber(hex: string): number {
  return Phaser.Display.Color.HexStringToColor(hex).color;
}

export function projectileBodyColor(
  appearance: ProjectileAppearanceSpec | null | undefined,
  hasHitPlayer: boolean,
): number {
  if (appearance?.bomb) return hexColourToNumber(appearance.bomb.bodyColor);
  return hasHitPlayer ? presentation.spentShard : presentation.shard;
}

export function projectileAppearances(
  config: EncounterConfig,
): readonly ProjectileAppearanceSpec[] {
  const appearances = new Map<string, ProjectileAppearanceSpec>();
  for (const projectile of Object.values(config.projectiles)) {
    if (projectile.appearance)
      appearances.set(projectile.appearance.id, projectile.appearance);
  }
  return [...appearances.values()];
}
