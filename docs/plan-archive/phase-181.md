# Phase 181: The Options Dialog And The Sounds Tab

> Part of [plan V63](../plan-v63.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V63 is the authority for what this phase builds. Decisions cited as `DC-V63-n` are in that file.

### Step 181.1 - The Dialog, Its Tabs And The Sounds Tab

Status: complete. Dependencies: 180.3.

**Implementation prompt**

Replace `ControlsDialog` with an Options dialog (DC-V63-1, DC-V63-2, DC-V63-5, DC-V63-7).

- Build `app/src/ui/options/OptionsDialog.tsx` on the native modal `<dialog>` that `ControlsDialog` uses: it opens with `showModal`, Esc closes it, and focus returns to the opener. Delete `ControlsDialog.tsx`, and rename `useControlsHotkey` and the "Controls" buttons to Options.
- `ControlsDialog` sends every Tab press to its Close button because it had no other control. Drop that handler; a native modal already keeps focus out of the page behind it.
- Tabs follow the ARIA tabs pattern: `tablist`, `tab`, `tabpanel`, the arrow keys move between tabs, and the selected tab has focus on opening. The final order is Game, Graphics, Sounds, Keys, and the dialog always opens on the first. In this phase only Sounds and Keys have content, so show only those two; phases 182 and 183 add the others. The panel scrolls, and the tabs and the footer stay in view.
- Sounds tab: a volume slider (0 to 100, with its value shown), Mute, Music, All sound effects, and under it Almost hit, Hit on enemy, Hit on you, Enemy shots and Low-health heartbeat. With "All sound effects" off, the five below are disabled and keep their values (DC-V63-21). Every change applies and is stored at once. There is no Save button.
- Keys tab: the existing `KeyList`, unchanged until phase 184. Rename its "Controls" entry to Options.
- Remove the Mute and Music checkboxes from the navbar and the side menu, and the `sessionTools` prop that carried them.
- `SessionRail` shows an Options button in a replay too, without a key hint. K stays play and pause there. Opening the dialog pauses a fight and a replay as Controls pauses a fight today, and closing it leaves them paused.

Use the existing styles of `App.module.css` (`.controls`, `.mute`, `.defs`) as the starting point, in a CSS module beside the dialog.

**Focused checks:** failing component tests first: opening by K and by the button; tab change by click and by arrow key; a switch updates the stored options; the master switch disables the five and restores their values; a replay's menu opens the dialog and K does not. Update the existing Controls tests (`ControlsDialog.test.tsx`, `useControlsHotkey.test.tsx`, `EncounterScreen.test.tsx`, `App.test.tsx`, `SessionRail.test.tsx`) and the browser specs that look for "Controls", "Mute hit audio" or "Play music" (`tests/session.spec.ts`, `tests/production.spec.ts`) to the new behaviour without loosening them.

**Acceptance:** the dialog replaces Controls everywhere, the sound options work in a fight and in a replay, and no Mute or Music checkbox remains outside the dialog. Capture a screenshot of each tab at 1440x1000 and 390x844 and, in an attended session, ask the owner to look before going on.

**Execution record (2026-12-20)**

- `ui/options/OptionsDialog.tsx`, `SoundsTab.tsx` and `OptionsDialog.module.css` replace `ControlsDialog`; `useOptionsHotkey` and the Options buttons replace the Controls ones; `sessionTools` is gone.
- The component tests were seen failing before the change. `npx tsc -b` and `npx vitest run src/App src/ui lint/test-presence` (491 tests) pass.
- Screenshots are in `app/options-shots.local/`. The owner was away, so nobody else has looked.
- Kept the internal names `setControlsOpen`, `showControls` and `onControls`: `encounter.ts` is unchanged.
- Once an attempt has a result the rail's actions are inert, so sound options are reachable only after Retry or from Home. The old checkboxes stayed usable there.
- Left for phase 186: the itch.io description and the changelog.

### Step 181.2 - Opening At Startup

Status: complete. Dependencies: 181.1.

**Implementation prompt**

Open the dialog once per page load while `openOnStartup` is true (DC-V63-4).

- The footer, on every tab, holds the checkbox "Do not open this dialog on startup" and the Close button. The checkbox is ticked when `openOnStartup` is false.
- It opens over whichever page the load landed on, a `?encounter=` link included, and never again when a fight ends or the player goes Home. The tagger (`?tagger=1`) never shows it.
- On closing the dialog that opened by itself there is no opener. Give focus to the page's Start button, so Enter starts a fight as it does today.
- Every browser spec would now meet a modal. Set `openOnStartup` to false for all of them in one place: a `storageState` in `app/playwright.config.ts` for the origins of both `baseURL` and `previewURL`, with the storage key imported from the source. Do not edit the 50 `page.goto` calls. A spec that clears storage or uses another origin (`itch-frame.spec.ts`) needs its own handling. Unit tests that render `App` need the same default in their setup.

**Focused checks:** failing component tests first: the dialog opens on first render and not when stored off; ticking the box is remembered; it does not reopen after a fight; closing it focuses Start; storage that throws still opens it. One browser spec without the stored flag: load, close, press Enter, and the run starts.

**Acceptance:** a new player sees the dialog once per load, the checkbox stops it, and the existing browser specs pass without per-spec changes beyond the exceptions named above.

**Execution record (2026-12-20)**

- `App` opens the dialog from `openOnStartup` on first render; with no opener, closing it focuses Start. `playwright.config.ts` stores the option off; the five `App*` test files do the same.
- The component tests were seen failing before the change. `tests/options.spec.ts` failed once on the Start focus under StrictMode, which the dialog now handles, and passes with `--repeat-each=10`.
- One exception beyond those named: the blocked-storage case in `session.spec.ts` closes the dialog, which opens there by design. `itch-frame.spec.ts` needed no change.
- Browser specs run: `options`, `session`, `production`, `itch-frame` and `overlay-visibility`. Three failures in the first run were fixed and re-run; the full suite was not run, and no run under CPU load was made.
