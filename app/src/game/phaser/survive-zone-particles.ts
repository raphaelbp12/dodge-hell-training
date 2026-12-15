import type { Vector2 } from "../models";

/** DC-V59-24: icons rise from random points inside the zone and fade out. Visual only: it never touches the simulation's random numbers. */
export const MAX_PARTICLES = 10;
export const PARTICLE_LIFETIME_SECONDS = 1.2;
/** Rises 1.25 tiles over a lifetime. */
export const RISE_TILES_PER_SECOND = 1.04;
export const ICON_SIZE_TILES = 0.35;
export const IDLE_PARTICLES_PER_SECOND = 1.5;
export const LIT_PARTICLES_PER_SECOND = 5;
const MAX_ALPHA = 0.9;

export type Particle = { x: number; y: number; ageSeconds: number; kind: "plus" | "hourglass" };
export type ParticleField = { particles: Particle[]; carry: number; lastElapsedSeconds: number };

export const newParticleField = (): ParticleField => ({ particles: [], carry: 0, lastElapsedSeconds: Number.NaN });

export const emissionRatePerSecond = (lit: boolean): number => (lit ? LIT_PARTICLES_PER_SECOND : IDLE_PARTICLES_PER_SECOND);

/** Full at birth, nothing at the end of the lifetime. */
export const particleAlpha = (ageSeconds: number): number =>
  MAX_ALPHA * Math.max(0, 1 - ageSeconds / PARTICLE_LIFETIME_SECONDS);

/** True when the player asked the system for less motion (the same query the backdrop reads). */
export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

/** Ages and lifts the live particles, then emits new ones at the rate for the zone's state, never past the pool size. */
export function stepParticles(
  field: ParticleField,
  dtSeconds: number,
  zone: { centres: readonly Vector2[]; radiusTiles: number; lit: boolean },
  reducedMotion: boolean,
  random: () => number,
  cameraRotation = 0,
): void {
  if (reducedMotion) {
    field.particles.length = 0;
    field.carry = 0;
    return;
  }
  for (const particle of field.particles) {
    particle.ageSeconds += dtSeconds;
    // Screen-up is world (-sin r, -cos r) under camera rotation r (uprightPlacement in camera-upright.ts).
    particle.x -= Math.sin(cameraRotation) * RISE_TILES_PER_SECOND * dtSeconds;
    particle.y -= Math.cos(cameraRotation) * RISE_TILES_PER_SECOND * dtSeconds;
  }
  field.particles = field.particles.filter((particle) => particle.ageSeconds < PARTICLE_LIFETIME_SECONDS);
  if (zone.centres.length === 0) {
    field.carry = 0;
    return;
  }
  field.carry += emissionRatePerSecond(zone.lit) * dtSeconds;
  for (; field.carry >= 1; field.carry--) {
    if (field.particles.length >= MAX_PARTICLES) continue;
    const centre = zone.centres[Math.floor(random() * zone.centres.length) % zone.centres.length]!;
    const radius = zone.radiusTiles * Math.sqrt(random());
    const angle = random() * Math.PI * 2;
    field.particles.push({
      x: centre.x + radius * Math.cos(angle),
      y: centre.y + radius * Math.sin(angle),
      ageSeconds: 0,
      kind: random() < 0.5 ? "plus" : "hourglass",
    });
  }
}
