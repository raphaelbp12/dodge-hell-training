/** Shared floating damage numbers for any entity (D-36-8); presentation only, never touches the simulation. */

export interface DamageNumberPolicy {
  lifetimeSeconds: number;
  riseCssPixels: number;
  gapCssPixels: number;
  /** Visible numbers kept per entity key (D-36-9). */
  maxPerEntity: number;
}

export interface DamageNumberEntry<T> {
  key: string | number;
  ageSeconds: number;
  /** X offset from the entity's X in tiles, within its hitbox X extent (D-36-3). */
  offsetXTiles: number;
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

  add(
    key: string | number,
    range: HitboxXRange,
    payload: T,
  ): DamageNumberEntry<T> {
    const own = this.entries.filter((entry) => entry.key === key);
    for (let i = 0; i <= own.length - this.policy.maxPerEntity; i += 1) {
      this.destroy(own[i]!.payload);
      this.entries.splice(this.entries.indexOf(own[i]!), 1);
    }
    const entry = {
      key,
      ageSeconds: 0,
      offsetXTiles: damageNumberOffsetXTiles(this.random, range),
      payload,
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
