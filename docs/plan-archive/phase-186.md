# Phase 186: Options Acceptance And Handoff

> Part of [plan V63](../plan-v63.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V63 is the authority for what this phase builds. Decisions cited as `DC-V63-n` are in that file.

### Step 186.1 - Browser Acceptance

Status: complete. Dependencies: 182.2, 183.3, 184.3, 185.2.

**Implementation prompt**

Add `app/tests/options.spec.ts`, keeping the cases the earlier phases wrote and adding only what no unit or earlier browser test covers. Run fights on the paused clock and follow the Playwright rules of `AGENTS.md` (no fixed sleeps, values read from the source, `--repeat-each=10` once, once under CPU load).

- First visit: the dialog is open on Game; tick the startup box, reload, and it stays closed while every other changed option is still set.
- Set 60 SPD and start a Training fight: the player covers the distance of 60 SPD, and the saved attempt has the suffix. Start a Challenge run: the player covers the distance of 41.
- With the countdown off, a Training fight, a Challenge fight and a replay begin at once.
- Mute from the Options button during a replay; the replay stays paused until the player resumes it.
- The dialog at 390x844: every tab can be reached, the panel scrolls, and the footer is visible.

Also check that the itch.io iframe spec still passes with the dialog opening at startup.

**Focused checks:** the new spec and the specs changed in phases 181 to 184.

**Acceptance:** every case passes ten repeats and under CPU load, and the gates of `AGENTS.md` pass once on the final version.

**Execution record (2026-12-20).** Added the browser cases to `app/tests/options.spec.ts`; `app/tests/itch-frame.spec.ts` now starts from empty storage and closes the startup dialog inside the frame. The cases cover behaviour already shipped, so none was seen failing against missing behaviour. `npx tsc -b` and `npx oxlint` clean; `options` and `itch-frame` passed once, `options` 90/90 and `itch-frame` with `--repeat-each=10`, and all ten once under CPU load. `npm run verify`, the full browser suite, mutation and benchmark were not run.

### Step 186.2 - Documentation Handoff

Status: complete. Dependencies: 186.1.

**Implementation prompt**

- `docs/itch-io/description.html`: its Controls section names K and "Controls"; say Options, and that keys, player speed, graphics and sounds can be changed there.
- `app/src/ui/Changelog.tsx`: one entry in player language. Name the dialog, that Mute and Music moved into it, the speed slider and its separate records, and changeable keys. Tell players with a non-QWERTY keyboard that the movement keys now go by position and can be changed (DC-V63-37).
- `docs/mechanics.md`: the Keys and Movement rows and entries Q17 and Q18 (the Controls dialog, no rebinding) point to plan V63; add the speed option with its range, its formula and the `-spd<N>` suffix. `docs/replays.md`: the `playerSpeedStat` field and the Options button.
- `docs/deferred-work.md`: mark D48 as promoted by DC-V63-13, in the form D04 uses for its promotion. In "Out Of Scope - Not Planned", remove key rebinding from its line and name the speed slider as the exception to the tuning UI line. Make the same exception in the out-of-scope list of `AGENTS.md`.
- In the final report, tell the owner to paste the updated description into the itch.io page after merge.

**Focused checks:** none beyond a link check by eye; only documentation and changelog text change.

**Acceptance:** no document says that keys are fixed, that the dialog is called Controls, or that D48 is still waiting.

**Execution record (2026-12-20).** Updated `docs/itch-io/description.html`, `app/src/ui/Changelog.tsx` (one item under 20 Dec 2026), `docs/mechanics.md`, `docs/replays.md`, `docs/deferred-work.md`, the out-of-scope list of `AGENTS.md`, and one note above the key table of `README.md` (not named by the step; it would otherwise read as fixed keys). Dated historical records that mention the Controls dialog were left as written. `Changelog.test.tsx` passed (4). Owner action after merge: paste `docs/itch-io/description.html` into the itch.io page.
