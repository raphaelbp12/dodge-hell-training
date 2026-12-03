# Phase 112: Mouse Aim, Hit Zone Drawing And Shared Health Bars

> Step prompts and execution records for phase 112 of [plan v31](../plan-v31.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 112.` for it.

### Step 112.1 - Shared Health Bar Helper

Status: complete. Dependencies: phase 110.

**Implementation prompt**

Extract the player bar drawing in `app/src/game/phaser/encounter.ts` (`drawEntities`, using `presentation.healthBar`) into one helper that takes an anchor, the body's bottom, the fill ratio and a visible flag, and keeps the upright counter-rotation (D-31-12). The player's bar uses it with visibility false only while the debug immortal setting is on (D-31-16). Keep the pure parts (ratio, visibility, geometry) in a Phaser-free function that a test can call.

**Focused checks:** a failing-first test on the pure part covers the fill ratio at full, half and zero HP, hidden when invulnerable, hidden when HP is not defined, and the bar rectangle below the body bottom.

**Acceptance:** focused tests and `npx tsc -b` pass; the player's bar looks unchanged.

**Execution and verification**

Added `app/src/game/phaser/health-bar.ts` (pure `healthBarLayout`: fill ratio clamped to 0..1, no layout when hidden or HP is not defined, centred rectangles one gap below the body bottom) and a private `drawHealthBar` in `encounter.ts` that positions the graphics at the anchor and counter-rotates it (D-24-6). The player's bar uses it, hidden only while `debugSettings.godMode` is on (D-31-16). Checks: `health-bar.test.ts` failed first (module missing), then passed; `npx tsc -b` and `npx oxlint` on the changed files pass. Criteria: focused tests and tsc pass (met). "The player's bar looks unchanged": by-eye check not performed; the layout reproduces the previous rectangles and constants. By-eye check recorded for the owner; every other criterion met.

### Step 112.2 - Enemy Health Bars

Status: complete. Dependencies: 112.1.

**Implementation prompt**

Draw one bar below every enemy that has `healthHp` and `maxHealthHp`, always visible and hidden while `invulnerableUntilSeconds` is in the future, using the helper from 112.1 and the same presentation constants (D-31-12, D-31-16). Add no new styling constants unless the player's do not fit an enemy's size; if so, record the reason.

**Focused checks:** a failing-first test on the pure part covers an enemy with no health block (no bar), an invulnerable enemy (hidden) and a damaged enemy (ratio).

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes.

**Execution and verification**

`enemyHealthBarLayout` (same file) hides the bar while `elapsedSeconds < invulnerableUntilSeconds` and draws none without `healthHp`/`maxHealthHp`; `drawEntities` keeps one reusable `Graphics` per enemy and draws each through the shared helper with the player's presentation constants, no new styling constants. Checks: `health-bar.test.ts` (enemy cases failed first with the module missing, then passed); `npx tsc -b` pass. `npm run verify` passes at branch level; non-soak browser suite passed (52 specs).

### Step 112.3 - Mouse Aim And Hit Zone Drawing

Status: complete. Dependencies: phase 110.

**Implementation prompt**

Enable pointer input for aim in the scene config, convert the pointer's screen position to a world angle about the player centre accounting for the camera rotation (a pure function next to `camera-rotation.ts`), and pass it as `aimRadians` each fixed step; pass null before the first pointer movement (D-31-11). Draw the zone as a translucent filled rectangle rotated about the player centre, using the same geometry function as the simulation (D-31-14). Keep it out of React and out of per-frame React updates.

**Focused checks:** a failing-first test on the pure conversion covers a pointer right, below and left of the player at camera rotations of 0, 90 and 180 degrees; the draw geometry equals the simulation's rectangle for the same angle.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; the `verifier` runs the full non-soak browser suite and fixes affected specs to the recorded behaviour; no new Playwright spec.

**Execution and verification**

Added `camera-aim.ts` (`pointerAimRadians`, pointer offset from the player turned by the camera angle with `cameraRelativeMovement`, `null` on the player's exact position), `hit-zone-drawing.ts` (`weaponZonePixels`, the simulation's `weaponHitZone` corners times `pixelsPerTile`) and in `encounter.ts`: scene input `mouse: true`, a `pointermove` listener (removed in `dispose`), `aimRadians` passed to `session.advance` every step (`null` before the first pointer movement), and a translucent `Graphics` zone drawn while playing. One new presentation constant, `weaponZone` (the player's colour at alpha 0.35, no art), since the plan gives no value. Checks: `camera-aim.test.ts` failed first (modules missing), then passed; `npx tsc -b` pass. `npm run verify` passes; the non-soak browser suite passed (52 specs; one spec in `app/tests/app.spec.ts` was adapted because the player's bar is hidden in god mode, D-31-16); the browser suite result is reported by the developer run, log not in the branch. By-eye check of the zone: not performed, recorded for the owner. No new Playwright spec (D-31-15).
