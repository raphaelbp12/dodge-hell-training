# Phase 147: Overlay Visibility Hotkey

> Step prompts and execution records for phase 147 of [plan V50](../plan-v50.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 147.` and read that section.

### Step 147.1 - Overlay Flag And Key

Status: pending. Dependencies: none.

**Implementation prompt**

Add one boolean "overlays visible" presentation flag, `true` at page load, that is not part of the simulation state (D-50-6, D-50-7). Add `H` to the key list in `app/src/game/phaser/encounter.ts` so it flips the flag through the same path and the same `countdown`/`playing` guard as the camera keys, ignoring key repeat (D-50-1, D-50-5). The flag survives Retry and a Home return within the page session by the same mechanism that already carries the zoom, and is not written to localStorage (D-50-4). The key press is not recorded in replays (D-50-7).

**Focused checks**

Failing-first: pressing `H` flips the flag; a second press restores it; `H` is ignored while paused and on other screens; a held key flips once; the flag is still false after Retry; a fresh page load starts true; simulation state and replay output are identical with the flag on and off.

**Acceptance**

`npx tsc -b` clean; the focused tests pass; no simulation or replay file changes.

### Step 147.2 - Hide The Three Overlays

Status: pending. Dependencies: 147.1.

**Implementation prompt**

Make the three drawing spots read the flag (D-50-3, D-50-6): the weapon hit zone (`hit-zone-drawing.ts` and its call site), the in-canvas condition chips under the health bar (`encounter.ts`, the chip drawing near `visibleConditions`) and the time counter (`time-counter-text.ts`). When the flag is false they draw nothing; when it turns true they draw again on the next frame. Hit detection and damage are untouched. The health bar, damage numbers, projectiles and the React HUD condition list do not change.

**Focused checks**

Failing-first: with the flag false, each of the three draws nothing (use the existing inspect helpers, for example `inspectTimeCounter`, rather than pixel reads); with it true they draw as before; a hidden hit zone still damages; the health bar and damage numbers still draw when the flag is false.

**Acceptance**

`npx tsc -b` clean; focused tests pass; in the running game `H` hides all three at once and shows them again.

### Step 147.3 - Controls Dialog Line

Status: pending. Dependencies: 147.1.

**Implementation prompt**

In `app/src/ui/ControlsDialog.tsx`, under Keys, add `<kbd>H</kbd>` with a description such as "Hide / show hit zone, status chips and time" (D-50-8). No other dialog change.

**Focused checks**

Failing-first: the Controls dialog test finds the `H` entry.

**Acceptance**

`npx tsc -b` clean; `npm run verify` from `app/` passes; browser specs delegated to the `verifier` pass with no spec that asserts the old key list. Manual owner check: press `H` during a run, Retry, confirm the state is kept, reload and confirm the overlays are back.
