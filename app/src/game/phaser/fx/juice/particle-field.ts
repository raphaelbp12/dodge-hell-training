/** Source of numbers in [0, 1); injectable so tests are deterministic. */
export type Rng = () => number;

export type ParticleKind = "dot" | "ring";

export type Particle = {
  kind: ParticleKind;
  xTiles: number;
  yTiles: number;
  vxTilesPerSecond: number;
  vyTilesPerSecond: number;
  /** Fraction of velocity lost per second (exponential drag). */
  dragPerSecond: number;
  ageSeconds: number;
  lifeSeconds: number;
  /** Dot radius or ring radius, in tiles, at birth and at death. */
  startSizeTiles: number;
  endSizeTiles: number;
  color: number;
  /** Peak alpha; fades linearly to 0 over the life. */
  alpha: number;
};

export type ParticleSpec = Partial<Particle> &
  Pick<Particle, "xTiles" | "yTiles" | "lifeSeconds" | "color">;

export type BurstSpec = Readonly<{
  xTiles: number;
  yTiles: number;
  count: number;
  speedMinTilesPerSecond: number;
  speedMaxTilesPerSecond: number;
  lifeMinSeconds: number;
  lifeMaxSeconds: number;
  sizeTiles: number;
  dragPerSecond: number;
  alpha: number;
  colors: readonly number[];
}>;

function blank(): Particle {
  return {
    kind: "dot",
    xTiles: 0,
    yTiles: 0,
    vxTilesPerSecond: 0,
    vyTilesPerSecond: 0,
    dragPerSecond: 0,
    ageSeconds: 0,
    lifeSeconds: 1,
    startSizeTiles: 0.05,
    endSizeTiles: 0.05,
    color: 0,
    alpha: 1,
  };
}

/**
 * Fixed-capacity pool of particles in world space (tiles). Particle objects
 * are allocated once and reused; emitting into a full pool drops the particle.
 */
export class ParticleField {
  readonly particles: Particle[];
  private live = 0;

  readonly capacity: number;
  private readonly rng: Rng;

  constructor(capacity: number, rng: Rng) {
    this.capacity = capacity;
    this.rng = rng;
    this.particles = Array.from({ length: capacity }, blank);
  }

  get count(): number {
    return this.live;
  }

  emit(spec: ParticleSpec): boolean {
    if (this.live >= this.capacity) return false;
    const particle = this.particles[this.live++]!;
    Object.assign(particle, blank(), spec);
    if (spec.endSizeTiles === undefined)
      particle.endSizeTiles = particle.startSizeTiles;
    return true;
  }

  /** Dots flying out in random directions. */
  burst(spec: BurstSpec): void {
    for (let i = 0; i < spec.count; i++) {
      const angle = this.rng() * Math.PI * 2;
      const speed =
        spec.speedMinTilesPerSecond +
        this.rng() *
          (spec.speedMaxTilesPerSecond - spec.speedMinTilesPerSecond);
      this.emit({
        xTiles: spec.xTiles,
        yTiles: spec.yTiles,
        vxTilesPerSecond: Math.cos(angle) * speed,
        vyTilesPerSecond: Math.sin(angle) * speed,
        dragPerSecond: spec.dragPerSecond,
        lifeSeconds:
          spec.lifeMinSeconds +
          this.rng() * (spec.lifeMaxSeconds - spec.lifeMinSeconds),
        startSizeTiles: spec.sizeTiles * (0.6 + this.rng() * 0.8),
        endSizeTiles: 0,
        alpha: spec.alpha,
        color: spec.colors[Math.floor(this.rng() * spec.colors.length)]!,
      });
    }
  }

  step(deltaSeconds: number): void {
    for (let i = this.live - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.ageSeconds += deltaSeconds;
      if (p.ageSeconds >= p.lifeSeconds) {
        // Swap-remove: move the last live particle into this slot.
        const last = this.particles[--this.live]!;
        this.particles[this.live] = p;
        this.particles[i] = last;
        continue;
      }
      const keep = Math.exp(-p.dragPerSecond * deltaSeconds);
      p.vxTilesPerSecond *= keep;
      p.vyTilesPerSecond *= keep;
      p.xTiles += p.vxTilesPerSecond * deltaSeconds;
      p.yTiles += p.vyTilesPerSecond * deltaSeconds;
    }
  }

  clear(): void {
    this.live = 0;
  }
}

/** 0 at birth, 1 at death. */
export function lifeFraction(p: Particle): number {
  return Math.min(1, p.ageSeconds / p.lifeSeconds);
}

export function sizeOf(p: Particle): number {
  const t = lifeFraction(p);
  // Rings ease out (fast start, slow finish); dots shrink linearly.
  const eased = p.kind === "ring" ? 1 - (1 - t) * (1 - t) : t;
  return p.startSizeTiles + (p.endSizeTiles - p.startSizeTiles) * eased;
}

export function alphaOf(p: Particle): number {
  return p.alpha * (1 - lifeFraction(p));
}
