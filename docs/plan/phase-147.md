# Phase 147: Overlay Visibility Hotkey

> Step prompts and execution records for phase 147 of [plan V50](../plan-v50.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 147.` and read that section.

### Step 147.1 - Overlay Flag And Key

Status: complete. Dependencies: none.

**Implementation prompt**

Add one boolean "overlays visible" presentation flag, `true` at page load, that is not part of the simulation state (D-50-6, D-50-7). Add `H` to the key list in `app/src/game/phaser/encounter.ts` so it flips the flag through the same path and the same `countdown`/`playing` guard as the camera keys, ignoring key repeat (D-50-1, D-50-5). The flag survives Retry and a Home return within the page session by the same mechanism that already carries the zoom, and is not written to localStorage (D-50-4). The key press is not recorded in replays (D-50-7).

**Focused checks**

Failing-first: pressing `H` flips the flag; a second press restores it; `H` is ignored while paused and on other screens; a held key flips once; the flag is still false after Retry; a fresh page load starts true; simulation state and replay output are identical with the flag on and off.

**Acceptance**

`npx tsc -b` clean; the focused tests pass; no simulation or replay file changes.

**Execution and verification**

Added `app/src/game/phaser/overlay-visibility.ts` (`nextOverlaysVisible`, `H` flips once, repeat ignored) and an `overlaysVisible` scene flag in `encounter.ts`, toggled through the camera-key path and its `countdown`/`playing` guard. The flag is carried by an in-memory `overlaysPreference` ref in `App.tsx` and `EncounterScreen.tsx`, like the zoom; no storage, no simulation or replay file touched.

Checks: `npx vitest run` on `overlay-visibility.test.ts` and `EncounterScreen.test.tsx` pass (new tests seen failing first); `npx tsc -b` clean. Acceptance: tsc clean, focused tests pass, no simulation or replay change. Review fixes: the key guard is now the pure `acceptsGameplayKeys` (tested for paused, home, ended and no host focus) and the spec `H is ignored while paused` covers it in the running game. The check "simulation state identical with the flag on and off" is covered by the browser spec `simulation state is identical with the overlays shown and hidden for the same input` in `app/tests/overlay-visibility.spec.ts` (two seeded runs, same aim, one with H pressed, aligned to the same simulation step; player, enemies except enemy health, and elapsed time compared). Replay output is not compared: the key is not recorded and no replay test exists for it. `app/src/App.overlays.test.tsx` (a new file, because `App.test.tsx` is at its max-lines limit) asserts a fresh load starts true and the choice survives Home in memory only; it was seen failing with `useRef(false)`.

### Step 147.2 - Hide The Three Overlays

Status: complete. Dependencies: 147.1.

**Implementation prompt**

Make the three drawing spots read the flag (D-50-3, D-50-6): the weapon hit zone (`hit-zone-drawing.ts` and its call site), the in-canvas condition chips under the health bar (`encounter.ts`, the chip drawing near `visibleConditions`) and the time counter (`time-counter-text.ts`). When the flag is false they draw nothing; when it turns true they draw again on the next frame. Hit detection and damage are untouched. The health bar, damage numbers, projectiles and the React HUD condition list do not change.

**Focused checks**

Failing-first: with the flag false, each of the three draws nothing (use the existing inspect helpers, for example `inspectTimeCounter`, rather than pixel reads); with it true they draw as before; a hidden hit zone still damages; the health bar and damage numbers still draw when the flag is false.

**Acceptance**

`npx tsc -b` clean; focused tests pass; in the running game `H` hides all three at once and shows them again.

**Execution and verification**

The time counter takes a `visible` argument (`time-counter-text.ts`), the condition chips loop draws `shownWhenVisible(...)`, and `drawWeaponZone` returns early while hidden; `inspect()` reports `overlaysVisible`. Hit detection, health bar, damage numbers and the React HUD are untouched.

Checks: `time-counter-text.test.ts` (new test seen failing first) passes; `npx tsc -b` clean. New browser spec `app/tests/overlay-visibility.spec.ts` (written, not run) covers the flag, the time counter and Retry. Review fixes: the hit zone gate is the pure `weaponZoneShown` (unit tested); `condition-chips.test.ts` shows hidden conditions draw no rect and no text; the vacuous `weapon-damage.test.ts` test about the aim input was removed. `inspect()` now reports `drawn` (hit zone and health bar draw-command counts, chip count). The spec was extended and run: `CI=true npx playwright test tests/overlay-visibility.spec.ts --retries=0` passes 3 of 3; H zeroes the hit zone commands and the chip count (Patience) while the health bar keeps drawing, and the time counter hides.

Fix round: the spec now has 5 tests and passes 5 of 5 (`CI=true npx playwright test tests/overlay-visibility.spec.ts --retries=0`, no fixed sleeps). New: one H press hides hit zone, chips and time counter together and a second press shows all three; and "damage numbers still draw while the overlays are hidden" (H pressed, then real hits still produce `hitNumbers` with text and width). The weak `session.test.ts` test "simulation state and recording are identical with the overlays flag" is removed: the flag lives only in the scene and never reaches the session, so it proved nothing. Second fix round: the spec has 7 tests (new: `a hidden hit zone still damages the enemy`, which hides the overlays, aims at the enemy and waits for its health to drop, and the shown-vs-hidden state comparison); 7 of 7 pass, 35 of 35 with `--repeat-each=5`. Focused vitest (session, phaser) 202 passed, `npx tsc -b` and `npx oxlint` clean; `encounter.ts` unchanged at 955 lines.

Scope note: extracting the chip drawing into `app/src/game/phaser/condition-chips.ts` was forced by the `encounter.ts` max-lines limit (957; now 955) and is kept. Checks: focused vitest files pass, `npx tsc -b` and `npx oxlint` clean.

### Step 147.3 - Controls Dialog Line

Status: complete. Dependencies: 147.1.

**Implementation prompt**

In `app/src/ui/ControlsDialog.tsx`, under Keys, add `<kbd>H</kbd>` with a description such as "Hide / show hit zone, status chips and time" (D-50-8). No other dialog change.

**Focused checks**

Failing-first: the Controls dialog test finds the `H` entry.

**Acceptance**

`npx tsc -b` clean; `npm run verify` from `app/` passes; browser specs delegated to the `verifier` pass with no spec that asserts the old key list. Manual owner check: press `H` during a run, Retry, confirm the state is kept, reload and confirm the overlays are back.

**Execution and verification**

`ControlsDialog.tsx` has an `H` entry, "Hide / show hit zone, status chips and time".

Checks: `ControlsDialog.test.tsx` (seen failing first) passes; `npx tsc -b` clean. `npm run verify` and the browser specs are left to the orchestrator; no existing spec asserts the old key list (`tests/controls.spec.ts` checks only the listed keys).

