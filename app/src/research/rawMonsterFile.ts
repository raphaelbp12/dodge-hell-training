/** The segment owners of a parsed monster file: each phase by its id, each sub-phase by `phase/sub`. */
export function ownersOfRawFile<S extends Readonly<{ id: string }>>(
  phases: readonly (S & Readonly<{ subPhases?: readonly S[] | null }>)[],
): Map<string, S> {
  const owners = new Map<string, S>();
  for (const phase of phases) {
    owners.set(phase.id, phase);
    for (const sub of phase.subPhases ?? []) owners.set(`${phase.id}/${sub.id}`, sub);
  }
  return owners;
}
