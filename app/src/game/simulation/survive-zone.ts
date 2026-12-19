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
export function surviveClockStepTicks(config: EncounterConfig, chargeSteps: number, strikeMultiplier: number): number {
  if (config.surviveSeconds === undefined) return 1;
  const zone = config.surviveZone;
  const lit = zone !== undefined && isSurviveZoneLit(zone, chargeSteps, config.simulation.fixedStepSeconds);
  return Math.max(strikeMultiplier, lit ? zone.clockMultiplier : 1);
}
