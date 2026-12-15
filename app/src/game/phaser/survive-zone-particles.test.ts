import { expect, test } from "vitest";
import {
  ICON_SIZE_TILES,
  IDLE_PARTICLES_PER_SECOND,
  RISE_TILES_PER_SECOND,
  LIT_PARTICLES_PER_SECOND,
  MAX_PARTICLES,
  PARTICLE_LIFETIME_SECONDS,
  emissionRatePerSecond,
  newParticleField,
  particleAlpha,
  stepParticles,
} from "./survive-zone-particles";

// DC-V59-24: icons rise from random points inside the zone and fade out; a fixed pool, no simulation randomness.
const ZONE = { centres: [{ x: 3, y: -2 }], radiusTiles: 2.5 };
const STEP = 1 / 60;
const sequence = () => {
  let n = 0;
  return () => ((n = (n * 7 + 3) % 11) + 0.5) / 12;
};

function run(seconds: number, lit: boolean, reducedMotion = false) {
  const field = newParticleField();
  let peak = 0;
  for (let t = 0; t < seconds; t += STEP) {
    stepParticles(field, STEP, { ...ZONE, lit }, reducedMotion, sequence());
    peak = Math.max(peak, field.particles.length);
  }
  return { field, peak };
}

test("the pool never exceeds its size, however long a lit zone runs", () => {
  const { peak } = run(20, true);
  expect(peak).toBeGreaterThan(0);
  expect(peak).toBeLessThanOrEqual(MAX_PARTICLES);
  expect(MAX_PARTICLES).toBeLessThanOrEqual(10);
});

test("a particle starts inside the zone, rises, and fades to nothing within its lifetime", () => {
  const field = newParticleField();
  stepParticles(field, 1, { ...ZONE, lit: true }, false, sequence());
  const born = field.particles[0]!;
  expect(Math.hypot(born.x - 3, born.y + 2)).toBeLessThanOrEqual(ZONE.radiusTiles);
  const risen = born.y;
  stepParticles(field, 0.5, { centres: [], radiusTiles: 2.5, lit: true }, false, sequence());
  expect(field.particles[0]!.y).toBeLessThan(risen);
  expect(particleAlpha(0)).toBeGreaterThan(particleAlpha(PARTICLE_LIFETIME_SECONDS / 2));
  expect(particleAlpha(PARTICLE_LIFETIME_SECONDS)).toBe(0);
  stepParticles(field, PARTICLE_LIFETIME_SECONDS, { centres: [], radiusTiles: 2.5, lit: true }, false, sequence());
  expect(field.particles).toHaveLength(0);
});

test("reduced motion spawns none and clears any alive", () => {
  const field = newParticleField();
  stepParticles(field, 1, { ...ZONE, lit: true }, false, sequence());
  expect(field.particles.length).toBeGreaterThan(0);
  stepParticles(field, 1, { ...ZONE, lit: true }, true, sequence());
  expect(field.particles).toHaveLength(0);
  expect(run(5, true, true).peak).toBe(0);
});

test("emission is faster when lit than when idle", () => {
  expect(LIT_PARTICLES_PER_SECOND).toBeGreaterThan(IDLE_PARTICLES_PER_SECOND);
  expect(emissionRatePerSecond(true)).toBe(LIT_PARTICLES_PER_SECOND);
  expect(emissionRatePerSecond(false)).toBe(IDLE_PARTICLES_PER_SECOND);
  const emitted = (lit: boolean) => {
    const field = newParticleField();
    stepParticles(field, 0.5, { ...ZONE, lit }, false, sequence());
    return field.particles.length;
  };
  expect(emitted(true)).toBeGreaterThan(emitted(false));
});

test("an icon is 0.3 to 0.4 tiles across, starts near 0.9 opacity and rises 1 to 1.5 tiles in about 1.2 s", () => {
  expect(ICON_SIZE_TILES).toBeGreaterThanOrEqual(0.3);
  expect(ICON_SIZE_TILES).toBeLessThanOrEqual(0.4);
  expect(particleAlpha(0)).toBeGreaterThanOrEqual(0.85);
  expect(particleAlpha(0)).toBeLessThanOrEqual(0.95);
  expect(PARTICLE_LIFETIME_SECONDS).toBeGreaterThanOrEqual(1.1);
  expect(PARTICLE_LIFETIME_SECONDS).toBeLessThanOrEqual(1.3);
  const risen = RISE_TILES_PER_SECOND * PARTICLE_LIFETIME_SECONDS;
  expect(risen).toBeGreaterThanOrEqual(1);
  expect(risen).toBeLessThanOrEqual(1.5);
});

test("no zone enemy, no particle", () => {
  const field = newParticleField();
  stepParticles(field, 5, { centres: [], radiusTiles: 2.5, lit: true }, false, sequence());
  expect(field.particles).toHaveLength(0);
});

// Camera convention (camera-upright.ts uprightPlacement): screen offset (0,-1) is world (-sin r, -cos r) for camera rotation r.
test.each([0, Math.PI / 2, 1, -2.5])("an icon rises toward screen-up under camera rotation %f", (rotation) => {
  const field = newParticleField();
  field.particles.push({ x: 0, y: 0, ageSeconds: 0, kind: "plus" });
  stepParticles(field, 0.5, { centres: [], radiusTiles: 1, lit: false }, false, sequence(), rotation);
  const rise = RISE_TILES_PER_SECOND * 0.5;
  expect(field.particles[0]!.x).toBeCloseTo(-Math.sin(rotation) * rise, 10);
  expect(field.particles[0]!.y).toBeCloseTo(-Math.cos(rotation) * rise, 10);
});
