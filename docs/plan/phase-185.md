# Phase 185: Cleanup Without Visible Change

> Part of [plan V63](../plan-v63.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V63 is the authority for what this phase builds. Decisions cited as `DC-V63-n` are in that file.

This phase changes no behaviour (DC-V63-34). The existing tests are the proof: change a test only where it names a class that moved. If a merge needs a behaviour change, leave that part unmerged and say so in the execution record.

### Step 185.1 - One Storage Helper

Status: pending. Dependencies: 180.1.

**Implementation prompt**

- Move `ZoomPreference` (`storage/zoom.ts`), the "Custom bosses" flag (`storage/featureFlags.ts`) and `PreviewPreference` (`research/previewPreference.ts`) onto `storage/stored-preference.ts`. The storage keys and the stored text stay exactly as they are, so no player loses a setting. Do not move these values into the options object.
- The classes differ in one case: after an unreadable stored value, `ZoomPreference` stops writing for the visit and `PreviewPreference` goes on. Keep what each class's tests pin.
- `App` passes both `zoomPreference` (a ref) and `zoomStorage` through three screens for one number. Pass only the store, if the existing tests allow it.
- Leave the attempt history, the Challenge bests, the medals, the replays and the tagger sessions alone: they are versioned records, not preferences.

**Focused checks:** the existing tests of the three modules and `persistence-contract.test.ts`, unchanged in what they assert.

**Acceptance:** one implementation of "read, parse, fall back, write" serves all four preferences, and stored values from before the change still load.

### Step 185.2 - One Dialog Shell And One Table Of Fixed Keys

Status: pending. Dependencies: 184.3.

**Implementation prompt**

- The Options dialog and the tagger's `research/InfoDialog.tsx` both open, close and label a native modal. Extract one shell component with that part and use it in both. Each keeps its own styles and content. `InfoDialog` also works where `showModal` is missing; keep that.
- Put the fixed key codes next to the bindings in `key-bindings.ts`: the Options hotkey, Esc, Enter, the replay keys and the difficulty keys of the Challenge page. Use them in `useOptionsHotkey`, `ReplayTransport.tsx`, `ChallengeScreen.tsx` and the reserved list of step 184.1.
- The tagger's own shortcuts stay where they are.

**Focused checks:** the existing tests of the touched files, `npx tsc -b`, and a search that finds no `"Key` literal outside `key-bindings.ts`, the tagger and the tests.

**Acceptance:** nothing changes on screen, and both dialogs share one shell.
