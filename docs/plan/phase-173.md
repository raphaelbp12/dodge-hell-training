# Phase 173: Enemies That Walk To Any Point

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 173.1 - A Point As The Target Of `move-to-point`

Status: pending. Dependencies: none.

**Implementation prompt**

Let `move-to-point` take a point, in tiles from the arena centre, as its `target` beside `"arena-center"` (DC-V61-4, DC-V61-5). Sub-phases already carry a movement and a duration, so a cycle of stops needs nothing else.

- `config/encounter/types.ts` and the authored type in `config/validate/movement.ts`: `target: "arena-center" | Vector2`.
- `config/validate/movement.ts`: accept the string or a point read with the existing `readPoint`. Anything else is rejected at `target` with a reason that names both forms.
- `config/encounter/validate.ts`, `validateMovementSpec`: accept the same two, using `validatePoint`.
- `simulation/movement.ts`: in the `move-to-point` case, walk toward the arena centre, or the arena centre plus the point. Keep the existing clamp and the `chaseArenaCenter` debug toggle as they are.

Update the existing test that expects the old rejection text. Do not touch `waypoint-loop`.

**Focused checks:** add to `movement.test.ts`, `validate/movement.test.ts` and `encounter/validate-branches.test.ts` first. Cover:

- An enemy reaches the point in distance over speed seconds, stops exactly on it and stays.
- The point is measured from an arena centre that is not (0, 0).
- A boss with two sub-phases walks to the first point, rests, walks to the second and returns, and a phase-level attack with an initial delay fires at the same moment of every stop.
- A new phase that begins while the enemy is between points walks on from where it stands, with no jump.
- A point outside the arena leaves the enemy at the wall.
- `"arena-center"` behaves as before; `"player"`, a missing target and a point with a non-finite coordinate are rejected in both validators.

Run those files, `phases.test.ts`, `front-aim.test.ts` and `npx tsc -b`.

**Acceptance:** an enemy can walk between authored points and stop at each, its attacks keep time with the stops, and no existing encounter's rules version or fingerprint changes.
