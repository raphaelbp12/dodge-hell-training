# Phase 125: Tagger Support For The New Attack Fields

> Step prompts for phase 125 of [plan v40](../plan-v40.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 125.` for it.

The tagger edits attacks only (plan V18 L11). This phase makes the attack fields added in phase 123 editable there (DC-V40-21). Editing movement, spawns and arenas stays deferred as D39, and the tagger never writes game data. No step in this phase changes the simulation or any file under `app/src/game/data/`.

### Step 125.1 - Aim And Pattern Wrapper In The Attack Editor

Status: pending. Dependencies: phase 123.

**Implementation prompt**

Make the aim `arena-center` and the pattern kind `one-of` editable in the tagger's attack editor (DC-V40-21). Query the graphify graph for `AttackEditor`, `KINDS`, `AIMS`, `KIND_DEFAULTS`, `KIND_FIELDS`, `applyChange` and `emitterTilesOf`. Add `arena-center` to the aim choices of spread and scatter. Add `one-of` to the pattern kinds: the editor shows its list of entries, lets the user add and remove an entry and edit each entry with the controls the editor already has for that entry's kind, and refuses a nested `one-of` and a list shorter than two, with the validator's own message. Reuse the existing pattern controls for an entry; do not write a second set. The preview draws a `one-of` attack by resolving it through the same simulation code as the game, with the preview's existing seed. Every draft still passes through the game's own validator before export, as today.

**Focused checks:** a failing-first test that choosing `arena-center` produces a draft the validator accepts and the preview aims at the centre; choosing `one-of` creates a valid two-entry default; adding, removing and editing an entry produce valid drafts; removing down to one entry is refused; an exported monster file with a `one-of` attack loads in the game's loader.

**Acceptance:** focused tests and `npx tsc -b` pass; existing tagger tests pass unchanged.

### Step 125.2 - Cooldown List And Ramp In The Attack Editor

Status: pending. Dependencies: 125.1.

**Implementation prompt**

Make `cooldownChoicesSeconds` and `cooldownRamp` editable in the tagger's cadence controls (DC-V40-21). The user can switch a cadence between one fixed cooldown and a list, edit the list's entries, and add, edit or remove a ramp with its three values. Add a help text for each new field beside the existing cadence help texts. Check the study-to-game parity code and the mark-derived cadence code for any assumption that a cadence has exactly one cooldown: where a study's measured cadence is compared with a cadence that has a list or a ramp, report it as not comparable rather than comparing against a wrong single value. The preview plays the cadence through the simulation with its existing seed.

**Focused checks:** a failing-first test that switching to a list produces a valid draft with two entries and removes the fixed cooldown; switching back restores a single cooldown; a ramp that would reach zero is refused with the validator's message; an exported monster file with both fields loads in the game's loader.

**Acceptance:** focused tests and `npx tsc -b` pass; existing tagger and parity tests pass unchanged, except count and type-cast updates that follow from approved scope (accepted by the user on 2026-12-08). The parity "not comparable" check was dropped by the user on 2026-12-08: parity compares marks only and never reads a cooldown.

### Step 125.3 - Final Verification

Status: pending. Dependencies: 125.2.

**Implementation prompt**

Run `npm run verify` from `app/`, the mutation diff for the changed mutated modules and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`), all delegated to the `verifier`, and record the results in this phase's Execution and verification. Add or adjust a browser spec only if an existing tagger spec asserted the old list of aims or pattern kinds; read app-defined values from source, never copied literals.

**Focused checks:** a spec failing on deliberately changed behaviour is fixed to the recorded behaviour, never loosened.

**Acceptance:** `npm run verify`, the mutation diff and the full non-soak browser suite pass after the last change and are recorded; no file under `app/src/game/data/` or `app/src/game/simulation/` changed in this phase.

## Execution record (statuses unchanged)

- 125.1: `AttackChange` gained `aim: "arena-center"`, `patternKind: "one-of"` and `oneOfEntry` (add, remove, edit by recursing into `applyChange`); `KIND_DEFAULTS` one-of is a spread plus a scatter entry. `AttackEditor.tsx` now has `PatternControls`, reused for the attack and for each one-of entry (no second control set). The validator's own messages refuse a nested one-of and fewer than two entries. `projectilesOfVolley` passes `arenaCenterTiles` and shows a one-of's entries in turn, one per burst.
- 125.2: `cooldownMode`, `cooldownChoices` and `cooldownRamp` changes, cooldown-list and ramp controls, help texts `HELP_COOLDOWN_MODE`, `HELP_COOLDOWN_CHOICES`, `HELP_COOLDOWN_RAMP`, `HELP_ONE_OF`. Switching to a list makes two copies of the fixed cooldown; back restores the list's first entry.
- Choices: the preview has no seed, so a one-of rotates by burst index instead of drawing. The preview plays marks only, so no cadence preview change. Parity compares marks, not cooldowns, so there was no single-cooldown comparison to mark not comparable (nothing changed there).
- Finding: `studyMigrate.ts` (~line 337) spreads the matched attack's cadence and then sets `cooldownAfterLastShotSeconds` from a linked saved attack; for a shipped attack with `cooldownChoicesSeconds` that yields both forms and the validator refuses it. Not fixed (no such data is in the tree); needs a decision.
- Checks run: focused vitest over `src/research` (682 pass), `npx oxlint` on changed files, `npx tsc -b`. Not run: 125.3 (`npm run verify`, mutation diff, browser suite), exported-file loader test (the draft passes through `validateAttack`, the loader's validator).
- Critic fix: `monsterDraft.test.ts` gained loader tests (a one-of draft, and a cooldown list with a ramp, replace an attack in a shipped monster file and pass `validateArchetypes`). Parity "not comparable" not implemented: `parityReport` compares marks with the schedule the marks produce and never reads a cooldown or cadence, so there is no cadence comparison to mark; needs a decision if the plan means something else.
- Fixed: the finding above (list cadence plus linked saved attack carried both cooldown forms) is fixed in `studyMigrate.ts`; test `studyMigrate.test.ts` "a linked tag on an attack with a cooldown list keeps only the list form".
