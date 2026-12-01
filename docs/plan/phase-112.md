# Phase 112: Mouse Aim, Hit Zone Drawing And Shared Health Bars

> Step prompts and execution records for phase 112 of [plan v31](../plan-v31.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 112.` for it.

### Step 112.1 - Shared Health Bar Helper

Status: pending. Dependencies: phase 110.

**Implementation prompt**

Extract the player bar drawing in `app/src/game/phaser/encounter.ts` (`drawEntities`, using `presentation.healthBar`) into one helper that takes an anchor, the body's bottom, the fill ratio and a visible flag, and keeps the upright counter-rotation (D-31-12). The player's bar uses it with visibility false only while the debug immortal setting is on (D-31-16). Keep the pure parts (ratio, visibility, geometry) in a Phaser-free function that a test can call.

**Focused checks:** a failing-first test on the pure part covers the fill ratio at full, half and zero HP, hidden when invulnerable, hidden when HP is not defined, and the bar rectangle below the body bottom.

**Acceptance:** focused tests and `npx tsc -b` pass; the player's bar looks unchanged.

### Step 112.2 - Enemy Health Bars

Status: pending. Dependencies: 112.1.

**Implementation prompt**

Draw one bar below every enemy that has `healthHp` and `maxHealthHp`, always visible and hidden while `invulnerableUntilSeconds` is in the future, using the helper from 112.1 and the same presentation constants (D-31-12, D-31-16). Add no new styling constants unless the player's do not fit an enemy's size; if so, record the reason.

**Focused checks:** a failing-first test on the pure part covers an enemy with no health block (no bar), an invulnerable enemy (hidden) and a damaged enemy (ratio).

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes.

### Step 112.3 - Mouse Aim And Hit Zone Drawing

Status: pending. Dependencies: phase 110.

**Implementation prompt**

Enable pointer input for aim in the scene config, convert the pointer's screen position to a world angle about the player centre accounting for the camera rotation (a pure function next to `camera-rotation.ts`), and pass it as `aimRadians` each fixed step; pass null before the first pointer movement (D-31-11). Draw the zone as a translucent filled rectangle rotated about the player centre, using the same geometry function as the simulation (D-31-14). Keep it out of React and out of per-frame React updates.

**Focused checks:** a failing-first test on the pure conversion covers a pointer right, below and left of the player at camera rotations of 0, 90 and 180 degrees; the draw geometry equals the simulation's rectangle for the same angle.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; the `verifier` runs the full non-soak browser suite and fixes affected specs to the recorded behaviour; no new Playwright spec.
