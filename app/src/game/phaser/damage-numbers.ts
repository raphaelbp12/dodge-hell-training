/** Shared floating damage numbers for any entity (D-36-8); presentation only, never touches the simulation. */

export interface DamageNumberPolicy {
  lifetimeSeconds: number;
  riseCssPixels: number;
  gapCssPixels: number;
  /** Visible numbers kept per cap group (D-36-9). */
  maxPerEntity: number;
}

export interface TilePoint {
  x: number;
  y: number;
}

/** A number is fixed where it was created and only rises with age; it holds no entity reference. */
export interface DamageNumberEntry<T> {
  /** Opaque id used only for the per-group cap (D-36-9), never for placement or lookup. */
  capGroupId: string | number;
  ageSeconds: number;
  /** World position at creation, in tiles. */
  positionTiles: TilePoint;
  /** Bottom of the source hitbox at creation, in tiles below the position. */
  bottomTiles: number;
  /** X offset from the creation X in tiles, drawn once inside the hitbox X extent (D-36-3). */
  offsetXTiles: number;
  payload: T;
}

export interface DamageNumberSpawn<T> {
  capGroupId: string | number;
  positionTiles: TilePoint;
  bottomTiles: number;
  range: HitboxXRange;
  payload: T;
}

export interface HitboxXRange {
  minTiles: number;
  maxTiles: number;
}

/** The body's collision hitbox extent along X, relative to the entity position. */
export function hitboxXRangeTiles(
  vertices: readonly { x: number; y?: number }[],
): HitboxXRange {
  const xs = vertices.map((vertex) => vertex.x);
  return { minTiles: Math.min(...xs), maxTiles: Math.max(...xs) };
}

/** The lowest point (largest Y) of the body's vertices, relative to the entity position. */
export function hitboxBottomTiles(vertices: readonly { y: number }[]): number {
  return Math.max(...vertices.map((vertex) => vertex.y));
}

/** A random X offset in tiles inside `[minTiles, maxTiles]` (the real hitbox, even if asymmetric), from the injected `random` in `[0, 1)`. */
export function damageNumberOffsetXTiles(
  random: () => number,
  range: HitboxXRange,
): number {
  return range.minTiles + random() * (range.maxTiles - range.minTiles);
}

/** Screen-space Y offset in CSS pixels (negative is up): the gap plus the rise at `ageSeconds`. */
export function damageNumberOffsetYPixels(
  policy: DamageNumberPolicy,
  ageSeconds: number,
): number {
  return -(
    policy.gapCssPixels +
    (policy.riseCssPixels * ageSeconds) / policy.lifetimeSeconds
  );
}

export class DamageNumberField<T> {
  entries: DamageNumberEntry<T>[] = [];

  private readonly random: () => number;
  private readonly policy: DamageNumberPolicy;
  private readonly destroy: (payload: T) => void;

  constructor(
    random: () => number,
    policy: DamageNumberPolicy,
    destroy: (payload: T) => void,
  ) {
    this.random = random;
    this.policy = policy;
    this.destroy = destroy;
  }

  add(spawn: DamageNumberSpawn<T>): DamageNumberEntry<T> {
    const own = this.entries.filter(
      (entry) => entry.capGroupId === spawn.capGroupId,
    );
    for (let i = 0; i <= own.length - this.policy.maxPerEntity; i += 1) {
      this.destroy(own[i]!.payload);
      this.entries.splice(this.entries.indexOf(own[i]!), 1);
    }
    const entry = {
      capGroupId: spawn.capGroupId,
      ageSeconds: 0,
      positionTiles: { x: spawn.positionTiles.x, y: spawn.positionTiles.y },
      bottomTiles: spawn.bottomTiles,
      offsetXTiles: damageNumberOffsetXTiles(this.random, spawn.range),
      payload: spawn.payload,
    };
    this.entries.push(entry);
    return entry;
  }

  age(seconds: number): void {
    this.entries = this.entries.filter((entry) => {
      entry.ageSeconds += seconds;
      if (entry.ageSeconds < this.policy.lifetimeSeconds) return true;
      this.destroy(entry.payload);
      return false;
    });
  }

  clear(): void {
    for (const entry of this.entries) this.destroy(entry.payload);
    this.entries = [];
  }
}
