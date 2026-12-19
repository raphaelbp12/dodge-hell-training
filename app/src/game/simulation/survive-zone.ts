import type { EncounterConfig, SurviveZone } from "../config/encounter/types";

/** Plan V59 DC-V59-15: the one definition of "lit", a charge of at least `chargeSeconds` counted in whole steps. */
export function isSurviveZoneLit(zone: SurviveZone, chargeSteps: number, fixedStepSeconds: number): boolean {
  return chargeSteps >= Math.round(zone.chargeSeconds / fixedStepSeconds);
}

/**
 * DC-V59-13/17, DC-V61-7/8: the survive-clock ticks one step adds: the larger of the zone's multiplier while it is
 * lit and the strike multiplier in force (1 when there is none), never their product. Training has no survive goal,
 * so there is no clock to speed: the zone still charges and lights there, but the clock adds 1.
 */
export function surviveClockStepTicks(
  config: EncounterConfig,
  chargeSteps: number,
  strikeMultiplier: number,
  inOuter: boolean,
): number {
  if (config.surviveSeconds === undefined) return 1;
  const zone = config.surviveZone;
  return Math.max(
    strikeMultiplier,
    zone === undefined ? 1 : zoneClockMultiplier(zone, chargeSteps, config.simulation.fixedStepSeconds, inOuter),
  );
}

/** Gap E17: the clock adds fractions, so a length is reached within a millionth of a tick (60 s at 5/3 ends at exactly 36 s). */
export function reachesTicks(clockTicks: number, lengthTicks: number): boolean {
  return clockTicks >= lengthTicks - 1e-6;
}

/** The multiplier the zone itself gives now: its own when lit, the outer one while only the outer radius holds, else 1. */
export function zoneClockMultiplier(zone: SurviveZone, chargeSteps: number, fixedStepSeconds: number, inOuter: boolean): number {
  if (isSurviveZoneLit(zone, chargeSteps, fixedStepSeconds)) return zone.clockMultiplier;
  return inOuter && zone.outer !== undefined ? zone.outer.clockMultiplier : 1;
}
