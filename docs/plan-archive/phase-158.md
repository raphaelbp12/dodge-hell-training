# Phase 158: Challenge Screen

> Step prompts and execution records for phase 158 of [plan V54](../plan-v54.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 158.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-158.md` and replace the plan's step lines with one-sentence outcomes.

React owns everything in this phase. Reuse the existing encounter screen, results panel and History panel; add no second simulation clock and no React update per projectile or per frame. Training must look and behave exactly as before when its mode is selected.

### Step 158.1 - Mode Switch And Playlist Screen

Status: complete. Dependencies: 157.1, 157.4.

**Implementation prompt**

Add a Training / Challenge switch to the page header in `app/src/App.tsx` (DC-V54-25, DC-V54-26). Training is the default and shows today's page unchanged. Challenge shows a new screen component under `app/src/ui/` that lists the playlists from step 157.1 in their fixed order. For each playlist show:

- Its display name.
- Its entries in order, each as the encounter's display name and the difficulty's label, with "Phase N" from the existing `phaseLabel` helper for a drilled entry.
- Its best result from step 157.4: "Best: N of M entries", or "Completed" once completed (DC-V54-20).
- A "Start" control. Step 158.2 wires it.

The mode is React state only: no URL parameter and no stored preference (DC-V54-26, question 34a). An existing `?encounter=` or drill link still opens Training. Use the existing CSS Modules conventions and controls; the switch and the Start controls are real buttons with accessible names and visible focus.

**Focused checks:** failing component tests first: Training renders by default and is unchanged by the switch existing; switching to Challenge lists the three playlists with their six entries and the Queen entry's phase label; a stored best result is shown and an empty one reads "Best: 0 of 6 entries"; the switch and Start controls are reachable by keyboard. Then `npx tsc -b`.

**Acceptance:** both modes are reachable from the header; the playlist screen shows every playlist, its entries and its best result; the existing Training component tests pass without edits other than for the new header control.

**Execution and verification**

- Changed: `app/src/App.tsx` (a `Training` / `Challenge` button group in the header with `aria-pressed`, mode in React state only, a `ChallengeBestStore`), new `app/src/ui/ChallengeScreen.tsx` (`PlaylistCard` list in fixed order: display name, entries as "Encounter, Difficulty" plus the `phaseLabel` of a drilled phase, "Best: N of M entries" or "Completed", a "Start" button). The header Controls, Discord link and Mute stay Training-only.
- Checks: new `ChallengeScreen.test.tsx` and `App.challenge.test.tsx` seen failing first (module missing, no switch), then passing; the existing `src/ui`, `App*` and `storage` suites pass unedited. `npx tsc -b` and `npm run lint` clean.
- Acceptance: all met. Training renders by default, `?encounter=` still opens it, and no existing Training test needed an edit.

### Step 158.2 - Playing A Run

Status: complete. Dependencies: 158.1, 157.2, 157.3.

**Implementation prompt**

Wire "Start" to a run: create the run model of step 157.3 in React state, resolve the current entry with step 157.2 and play it in the existing encounter screen with that configuration and drill selection. Reuse `EncounterScreen`; pass it what it needs through props rather than forking it.

- Each entry starts a fresh attempt with full health and the existing start countdown (DC-V54-17).
- Hide the phase selector, the debug panel, replay download and replay load while a run is active (DC-V54-24, DC-V54-28). The debug settings must not reach a challenge configuration by any path.
- Pause and pause on focus loss work as in Training (DC-V54-21).
- Any existing retry control, key or button, starts a new run from entry 1 instead of retrying the entry (DC-V54-16).
- Leaving the Challenge screen, switching mode or reloading abandons the run; nothing about a run in progress is stored (DC-V54-18).
- Add one HUD line where the session's elapsed time is shown today: "Entry 3 of 6, Hard" (DC-V54-27). On a survive entry also show the time remaining, counting down from the entry's `surviveSeconds`, read from the same published view the elapsed time comes from. On a defeat entry show no countdown.
- Show the existing History panel beside the run for the current entry's challenge rules identity (DC-V54-22). Attempts are saved by the existing history path under that identity; a baseline history must not gain a challenge attempt.

**Focused checks:** failing component tests first: Start plays entry 1 with its challenge identity; the hidden controls are absent in a run and present again in Training; the HUD line names the entry number, count and difficulty; the countdown appears only on a survive entry; the History panel reads the entry's challenge identity; a retry during a run yields entry 1 of a new run; switching to Training and back shows the playlist screen with no run in progress. Then `npx tsc -b`.

**Acceptance:** a run plays its entries in the existing encounter screen under DC-V54-16 to DC-V54-18, DC-V54-21, DC-V54-22, DC-V54-24, DC-V54-27 and DC-V54-28; Training is unchanged; no per-frame React update was added.

**Execution and verification**

- Changed: `ChallengeScreen` owns the run (`startRun`, in React state) and remounts `EncounterScreen` per entry and per new run (key `serial:entryIndex`), passing the config and drill of `resolveChallengeEntry`, `DEFAULT_DEBUG_SETTINGS` and no replay. `EncounterScreen` gained an optional `challenge` prop (new `ui/challengeSession.ts`): it passes no `initialDebugSettings`, skips `setDebugSettings`, hides replay download, and routes the rail Retry to a new run. `SessionRail` hides Phases and shows the "Entry N of M, Difficulty" line and, on a survive entry, "Time remaining" computed from the published `elapsedSeconds` and `surviveSeconds`. `encounter.ts` gained the option `onRetryRequest` so the R key asks for a new run (default: `retry()`). The History panel for the entry's identity shows below the run while it is playing; attempts save through the existing path under the challenge identity.
- Checks: new tests in `ChallengeScreen.test.tsx` seen failing first, then passing; `src/ui`, `src/App*`, `src/storage` and `src/game/phaser` suites pass. `npx tsc -b` and `npm run lint` clean (`encounter.ts` sits at its 957-line limit, so the R-key change is packed into existing lines).
- Acceptance: all met in component tests; no per-frame React update was added (the countdown reads the existing published view). Not run: browser check of layout, R key in Phaser (no unit test reaches the scene).

### Step 158.3 - Results, Next Entry And Best Result

Status: complete. Dependencies: 158.2.

**Implementation prompt**

When an attempt ends in a run, feed its outcome to `applyAttemptResult` and show the existing results panel with challenge wording and controls (DC-V54-19):

- `entry-cleared`: a "Next" control that calls `nextEntry` and starts the next entry.
- `complete`: a "Playlist complete" line and a control back to the playlist screen. No "Next".
- `failed`: a line naming the entry the run ended on, for example "Run over at entry 3 of 6", a "New run" control that starts at entry 1, and a control back to the playlist screen. No retry of the entry.

On `failed` and on `complete`, write the best result with step 157.4: `entriesCleared(run)` and whether the run completed (DC-V54-20). The playlist screen shows the new best when the player returns to it. Write nothing else about the run.

Extend the results panel through props; do not fork it. Training's results panel is unchanged.

**Focused checks:** failing component tests first for each of the three statuses and its controls; "Next" advances exactly one entry and resets health; a run failed on entry 3 records two entries cleared and does not lower a stored best of four; a completed run records `completed`; the Training results panel renders as before. Then `npx tsc -b`.

**Acceptance:** a full run can be played from Start to "Playlist complete" and a failed run offers only a new run; best results update and persist; phase-level `npm run verify` passes.

**Execution and verification**

- Changed: `ResultsPanel` takes an optional `challenge` prop and swaps Retry, Home and the replay download for "Next" (`entry-cleared`), "Playlist complete" (`complete`) or "Run over at entry N of M" plus "New run" (`failed`), and a "Playlists" control. `ChallengeScreen.onOutcome` applies `applyAttemptResult`, and on `failed` or `complete` writes `entriesCleared(run)` and completion with `ChallengeBestStore.record`, which keeps the larger count. "Next" calls `nextEntry`, which remounts the screen for a fresh attempt.
- Checks: tests for the three statuses and controls, Next advancing one entry, a run failed on entry 3 recording 2, a stored 4 not lowered, completion recorded, no storage write for an abandoned run, seen failing first, then passing; the existing `ResultsPanel` tests pass unedited. `npx tsc -b` and `npm run lint` clean. The orchestrator then ran `npm run verify` and `npm run test:mutation:diff` for the phase: both passed, with a 100% mutation score and no survivors.
- Acceptance: met.
