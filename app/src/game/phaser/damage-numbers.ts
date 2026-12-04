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
  /** X offset from the entity's X in tiles, within its hitbox width (D-36-3). */
  offsetXTiles: number;
  payload: T;
}

/** Width in tiles of the body's collision hitbox along X. */
export function hitboxWidthTiles(vertices: readonly { x: number; y?: number }[]): number {
  const xs = vertices.map((vertex) => vertex.x);
  return Math.max(...xs) - Math.min(...xs);
}

/** A random X offset in tiles inside `[-width / 2, width / 2]`, from the injected `random` in `[0, 1)`. */
export function damageNumberOffsetXTiles(random: () => number, widthTiles: number): number {
  return (random() - 0.5) * widthTiles;
}

/** Screen-space Y offset in CSS pixels (negative is up): the gap plus the rise at `ageSeconds`. */
export function damageNumberOffsetYPixels(policy: DamageNumberPolicy, ageSeconds: number): number {
  return -(policy.gapCssPixels + (policy.riseCssPixels * ageSeconds) / policy.lifetimeSeconds);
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

  add(key: string | number, widthTiles: number, payload: T): DamageNumberEntry<T> {
    const own = this.entries.filter((entry) => entry.key === key);
    for (let i = 0; i <= own.length - this.policy.maxPerEntity; i += 1) {
      this.destroy(own[i]!.payload);
      this.entries.splice(this.entries.indexOf(own[i]!), 1);
    }
    const entry = {
      key,
      ageSeconds: 0,
      offsetXTiles: damageNumberOffsetXTiles(this.random, widthTiles),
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
