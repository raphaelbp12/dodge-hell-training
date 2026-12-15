import type { EncounterConfig, SurviveZone } from "../config/encounter/types";

/** Plan V59 DC-V59-15: the one definition of "lit", a charge of at least `chargeSeconds` counted in whole steps. */
export function isSurviveZoneLit(zone: SurviveZone, chargeSteps: number, fixedStepSeconds: number): boolean {
  return chargeSteps >= Math.round(zone.chargeSeconds / fixedStepSeconds);
}

/**
 * DC-V59-13/17: the survive-clock ticks one step adds: the zone's multiplier while it is lit, else 1. Training has
 * no survive goal, so there is no clock to speed: the zone still charges and lights there, but the clock adds 1.
 */
export function surviveClockStepTicks(config: EncounterConfig, chargeSteps: number): number {
  const zone = config.surviveZone;
  const fast =
    zone !== undefined &&
    config.surviveSeconds !== undefined &&
    isSurviveZoneLit(zone, chargeSteps, config.simulation.fixedStepSeconds);
  return fast ? zone.clockMultiplier : 1;
}
