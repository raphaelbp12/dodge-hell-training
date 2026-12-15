import type { SurviveZone } from "../config/encounter/types";

/** Plan V59 DC-V59-15: the one definition of "lit", a charge of at least `chargeSeconds` counted in whole steps. */
export function isSurviveZoneLit(zone: SurviveZone, chargeSteps: number, fixedStepSeconds: number): boolean {
  return chargeSteps >= Math.round(zone.chargeSeconds / fixedStepSeconds);
}
