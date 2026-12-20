# Phase 184: Changeable Keys

> Part of [plan V63](../plan-v63.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V63 is the authority for what this phase builds. Decisions cited as `DC-V63-n` are in that file.

### Step 184.1 - The Binding Rules

Status: complete. Dependencies: 180.1.

**Implementation prompt**

Create `app/src/game/config/key-bindings.ts`, pure (DC-V63-25 to DC-V63-28, DC-V63-30).

- The eleven action ids with their names and defaults: move up W, left A, down S, right D; rotate left Q, rotate right E; reset camera Z; zoom out O, zoom in P; hide overlays H; retry R.
- A binding is `{ code, label }`. `code` is a `KeyboardEvent.code`, or `MouseMiddle` or `MouseRight`.
- `labelOf(code, key)`: the typed character in upper case for a printing key, and fixed names for the others: Space, the four arrows, Left Shift, Right Shift, Middle mouse, Right mouse.
- Allowed codes: letters, the digit row, the punctuation keys, Space, the arrows, both Shifts and the two mouse buttons. The number pad, function keys, Ctrl, Alt and the system key are not allowed.
- `assignKey(bindings, action, binding)` returns the new bindings, or a refusal that says why: used by another action (with its name), fixed (Esc, Enter, Tab, K), or not allowed. Giving an action its own key again changes nothing and is not refused.
- Add `keys` to `GameOptions`. Parsing accepts the whole set or none: an unknown action, a code that is not allowed or a duplicate gives the default set, because a partial repair could leave two actions on one key.

**Focused checks:** failing tests first: every refusal with its reason; a swap through a free key works and a direct swap is refused; `labelOf` for the physical `KeyW` typed as "z" gives "Z"; stored duplicates give the defaults. Add a property test that no sequence of `assignKey` calls ever produces a duplicate.

**Acceptance:** no reachable or storable set has two actions on one key.

**Execution record (2026-12-20).** Added `config/key-bindings.ts` and `keys` on `GameOptions`. Its test was seen failing first (module missing). Choices: arrow labels are the glyphs `↑ ↓ ← →`; a printing key with no single typed character (a dead key) shows its code without `Key`/`Digit`; a stored set with a missing action or an empty label gives the defaults.

### Step 184.2 - The Fight Reads Actions Instead Of Keys

Status: complete. Dependencies: 184.1.

**Implementation prompt**

Replace every hard-coded fight key in the Phaser layer with the bindings (DC-V63-29, DC-V63-31, DC-V63-37).

- Create `app/src/game/phaser/held-inputs.ts`, pure: which actions are held, with press, release, suppress (a key held through a pause counts again only after a new press) and clear. It replaces the Phaser `Key` objects, `suppressedMovement`, and the code lists in `onKeyDown`, `clearMovement`, `update`, `rotationInputOf`, `GAMEPLAY_KEY_CODES` and `OVERLAY_TOGGLE_CODE`.
- Phaser's `Key` objects match `event.keyCode`, the character. The new reading matches `event.code`, the position, as the other keys do already. On QWERTY nothing changes. Confirm the old behaviour first and note it in the execution record.
- Mouse buttons: a press counts only on the arena and a release counts anywhere, so a button let go outside is not left held. While one is assigned, prevent the context menu (right) and autoscroll (middle) on the arena only. When the arena or the window loses focus, everything is released, as it is for keys.
- Changing the bindings through `setOptions` clears what is held.
- In a replay, ignore the codes `ReplayTransport` uses: Space, K, the arrows, comma, period and, because of Shift+arrow, both Shifts. Export that list from one place and use it in both.
- Retry is accepted anywhere in the app's main element, not only on the arena. When Retry is on Space or an arrow and a button or slider has focus, the control keeps the key. `targetOwnsKey` in `ReplayTransport.tsx` holds this rule; share it.
- `encounter.ts` must end no longer than it began.

**Focused checks:** failing tests first for `held-inputs.ts`: hold, release, suppress through a pause, clear, and two keys of opposite directions. Then run the existing movement, rotation, overlay and session tests, and the browser specs `controls`, `session`, `overlay-visibility` and `replay-controls`, which must pass with the default keys unchanged.

**Acceptance:** the defaults behave as today on a QWERTY keyboard, and no fight key code is written outside `key-bindings.ts`.

**Execution record (2026-12-20).** Old behaviour, read from the source: Phaser's `KeyboardPlugin` looks its `Key` objects up by `event.keyCode` (the character), so movement and rotation followed the layout; zoom, reset, overlays and retry already read `event.code`. A held key was recorded whatever the focus or phase, and a pause or lost focus suppressed it until a new press. `held-inputs.ts` keeps both rules and its test was seen failing first. `encounter.ts` stays at 939 lines. `targetOwnsKey`, and the new `controlKeepsRetryKey` (Space and arrows also stay with a focused button), live in `overlay-visibility.ts`; `REPLAY_KEY_CODES` lives in `key-bindings.ts`. `nextOverlaysVisible` was removed with its tests. A mouse button on Retry acts on an arena press.

### Step 184.3 - The Keys Tab And Every Key Hint

Status: complete. Dependencies: 181.1, 184.2.

**Implementation prompt**

Let the player change the keys, and show the player's keys everywhere (DC-V63-25 to DC-V63-32).

- Keys tab: the eleven actions in their two groups, each with a button that shows its key. Pressing the button waits for a key: the text reads "Press a key" and Esc cancels the wait without closing the dialog. A refusal shows its reason in a live region and keeps waiting. The Options hotkey must not act while waiting.
- The button that started the wait was itself pressed with a key or a click. That same press, its repeat and its release must not become the new key.
- Under them, the fixed keys read-only: the other groups of `KeyHints.tsx`.
- "Reset keys" restores the eleven defaults.
- While a Shift is assigned, show the Sticky Keys note: "Pressing Shift five times quickly can open a Windows prompt. You can turn that off in Windows settings."
- `KeyHints.tsx` is the one list behind the countdown, the pause card and the Help page. Make it read the bindings. Four default movement keys still read "WASD" as one key; any other set shows four. The side menu's hints (Retry, Zoom) read the bindings too. Search for other `<kbd>` elements and for texts that name a key.

**Focused checks:** failing component tests first: change a key, see it on the tab, the pause card and the Help page; a refused key names the other action; Esc cancels the wait only; reset; the Enter that started the wait is not captured; a right click is captured and opens no menu. One browser spec on the paused clock: move the player with a changed key and with the right mouse button.

**Acceptance:** every fight key can be changed, stored and reset, and no screen shows a key that no longer works.

**Execution record (2026-12-20).** Added `ui/options/KeysTab.tsx`; its test was seen failing first (module missing). `KeyHints`, the Help page, the side menu and the results panel read the bindings. Choices: the read-only list on the tab also shows Mouse, Esc and K under "Fixed fight keys" (DC-V63-25); Ctrl, Alt and system-key shortcuts pass to the browser while waiting. `controls`, `session`, `overlay-visibility`, `replay-controls` and `production` passed (48 tests); the new `controls` test passed 10 of 10 under CPU load. The changelog and itch.io description were not touched.
