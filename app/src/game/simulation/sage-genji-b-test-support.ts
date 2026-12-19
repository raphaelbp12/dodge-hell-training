// Phases of Sage Genji are found by their id, never by their number, so that the tests hold when other phases are put between them.
import type { Vector2 } from "../models";
import { CONFIG, watch, type Run } from "./sage-genji-test-support";
import type { createSimulation } from "./simulation";
import type { SimulationInput } from "../models";

export const phaseIndexOf = (id: string): number => {
  const index = CONFIG.archetypes["genji-sage"]!.phases.findIndex((phase) => phase.id === id);
  if (index < 0) throw new Error(`no phase ${id}`);
  return index;
};

/** Runs the phase with this id on its own (a drill) for `seconds`, as `watch` does. */
export const watchById = (id: string, seconds: number, start?: Vector2, input?: (state: ReturnType<typeof createSimulation>) => SimulationInput): Run => watch(phaseIndexOf(id), seconds, start, input);

/** The times a list gives, repeated every `period`, that fall before `end`. */
export function repeated(times: number[], period: number, end: number): number[] {
  const out: number[] = [];
  for (let cycle = 0; cycle * period < end; cycle++) for (const time of times) if (time + cycle * period < end) out.push(Math.round((time + cycle * period) * 1e6) / 1e6);
  return out.sort((a, b) => a - b);
}
