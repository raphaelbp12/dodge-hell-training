import type {
  BombSpec,
  BulletSpec,
  EncounterConfig,
  EnemyArchetype,
  ProjectileSpec,
} from "./types";

/** Resolves an archetype by id, rejecting an unknown one. */
export function archetypeOf(
  config: EncounterConfig,
  id: string,
): EnemyArchetype {
  const archetype = config.archetypes[id];
  if (!archetype) throw new RangeError(`Unknown enemy archetype: ${id}`);
  return archetype;
}

/** Resolves a catalog projectile by id, rejecting an unknown one. */
export function projectileOf(
  config: EncounterConfig,
  id: string,
): ProjectileSpec {
  const projectile = config.projectiles[id];
  if (!projectile) throw new RangeError(`Unknown projectile: ${id}`);
  return projectile;
}

/** Resolves a catalog projectile that must be a bullet (a shard's motion and speed live there). */
export function bulletOf(config: EncounterConfig, id: string): BulletSpec {
  const projectile = projectileOf(config, id);
  if (projectile.type !== "bullet")
    throw new RangeError(`Projectile ${id} is not a bullet`);
  return projectile;
}

/** Resolves a catalog projectile that must be a bomb. */
export function bombOf(config: EncounterConfig, id: string): BombSpec {
  const projectile = projectileOf(config, id);
  if (projectile.type !== "bomb")
    throw new RangeError(`Projectile ${id} is not a bomb`);
  return projectile;
}

/** The single archetype this slice ships (G04). */
export function primaryArchetype(config: EncounterConfig): EnemyArchetype {
  return archetypeOf(config, config.primaryArchetypeId);
}
