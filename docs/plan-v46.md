# Plan V46: Shareable Run Replay

Phases 137-138. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

The game can record the last attempt as a small JSON file and play that file back through the normal game screen. The file holds only the rules version, the seed, the player's input changes and a tiny header. Playback re-runs the existing simulation, so projectiles, health bars and damage numbers come from the same code and state the game already uses. Nothing in the simulation changes.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [The deferred register](deferred-work.md): D08 (seeded replay), promoted by D-46-1.
- The owner's answers to questions 1-14 in this brainstorm (issue SAFE-60).
- Current code under `app/src/game/session`, `app/src/game/simulation` (`advanceSimulation`, `random.ts`) and `app/src/game/phaser`: the architectural precedent.

No external fact or fidelity claim is involved.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V45](plan-v45.md) | 134-136 | Miasma encounter; the last plan before this one. |

The game already steps its simulation at a fixed step, takes every attempt's seed from `random.ts`, routes all player input through one call (`advanceSimulation` in `SessionController`), and draws health bars and damage numbers from simulation state.

## Confirmed Design

Stated as a delta against the current game:

- A run is recorded in memory for the latest attempt only. Nothing is persisted (no localStorage, no history schema change).
- A result screen button downloads the recording as a `.json` file. A home screen file picker loads one.
- The file holds `rulesVersion`, the encounter, the seed, input changes keyed by fixed-step number, and a tiny header (duration, hits taken). It holds no damage events and no health values.
- Playback creates a normal session from the seed and feeds the recorded input into the same path live input uses. Health bars and damage numbers appear through the existing HUD and drawing code.
- Playback has no controls except stop. It never writes attempt history or best times.
- If the file's `rulesVersion` differs from the current one, a banner shows both versions and playback continues. No comparison is made against recorded events.

## Recorded User Decisions

- **D-46-1. Promote D08 without a storage change.** The seed lives in the replay file, not in `AttemptRecord`. D08 is treated as shipped by this plan; its register entry is moved out when the first phase ships. (Question 1a, 2a.)
- **D-46-2. In-memory recording plus export.** Only the last attempt is held in memory. Export is a download button on the result screen. No storage schema change. (Question 2a.)
- **D-46-3. Input changes only.** Record the player's input when it changes, with its fixed-step number, not every step. (Question 3b.)
- **D-46-4. Re-run playback.** Playback re-runs the simulation from the seed and input. Health bars and damage taken and given are shown from live simulation state through the existing HUD and damage-number code. Nothing extra is stored for them. (Questions 4a, 9a.)
- **D-46-5. Minimal file.** The file contains no damage events and no health samples. The tooltip and bars come from the re-run. (Questions 10a, 13a, 14a; owner's size-versus-fidelity direction.)
- **D-46-6. Playback is minimal.** A load button on the home screen opens a file picker. Playback runs at normal speed through the normal game screen with stop only. No pause, speed or scrub. (Questions 5a, 6b, 8a.)
- **D-46-7. Version mismatch is shown, not blocked.** A banner names the recorded and current `rulesVersion`; playback continues; no per-event comparison. (Question 7, 11b.)
- **D-46-8. A replay is not an attempt.** Playback never writes history or best times. (Question 12a.)
- **D-46-9. Reuse over new code.** DRY, YAGNI and SOLID: the recorder wraps the existing single input call, playback implements the same input-source seam live play uses, and no second simulation clock or drawing path is added. (Owner's direction.)
- **D-46-10. Ghost overlays are a later plan.** (Owner's direction; see D62.)

## Architecture

- **Input seam.** `SessionController` already passes one input per `advanceSimulation` call. Introduce one small input-source abstraction there (live input, or a replay's next recorded input). The recorder observes the same value; it does not wrap Phaser.
- **Replay module** `app/src/game/replay/`: pure, no React, Phaser or DOM. It owns the file type, its validation, a recorder that stores input changes by step, and a player that returns the input for a given step.
- **Seed.** Reuse `SessionController`'s seed supplier so playback pins the seed; no new random source.
- **UI.** React adds a download button on the result screen, a load button on the home screen and a version banner. Phaser needs no change.
- Nothing in `simulation/` changes, so no rules version, fingerprint or benchmark gate applies.

## Target Data Shapes

```ts
// The replay file. Minimal; version the format so it can grow later.
type ReplayFile = {
  formatVersion: 1;
  rulesVersion: string;
  encounterId: string;
  seed: number;
  fixedStepSeconds: number;      // read from config; used only to sanity-check
  durationSteps: number;         // header
  hitsTaken: number;             // header
  inputs: readonly {
    step: number;                // fixed-step index where this input starts
    input: SimulationInput;      // the existing input type, unchanged
  }[];
};
```

Validation rejects a malformed file, a non-increasing step list, an unknown encounter id or a missing seed, with a readable message. A `rulesVersion` mismatch is not a rejection (D-46-7).

## Approved Scope And Review Gates

In scope: D-46-1 through D-46-10.

Out of scope: damage events or health values in the file; per-event comparison; pause, speed or scrub; ghost overlays; a replay library, local storage of recordings or history schema changes; sharing by URL; video export; any simulation, rules or tuning change; a backend.

Review gates:

- A focused failing test precedes each behaviour. A round-trip test records a fixed scripted run, serialises it and plays it back, and asserts the same final state as the live run under one seed.
- `lint/determinism.test.ts` and boundaries tests stay green: the replay module imports no React, Phaser or DOM.
- `npm run verify` from `app/` at the end of each phase; the full non-soak browser suite at the end of phase 138, following the source-import, no-fixed-sleep, repeat-each-10 and CPU-load rules.
- Delegate `npm run test:mutation:diff` for changed Stryker modules to the verifier.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 137 | Record And Export A Run | complete | none |
| 138 | Load And Play Back A Run | complete | 137 |

## Phase 137: Record And Export A Run

Status: complete. Dependencies: none. A run is recorded as inputs by fixed step and exported from the result screen by a download button. [Phase 137 prompt](plan/phase-137.md).

## Phase 138: Load And Play Back A Run

Status: complete. A replay file loads from the home screen and plays back through the normal game screen without touching history. Dependencies: 137. [Phase 138 prompt](plan/phase-138.md).

## Execution record

The seed ships in the replay file, so no storage schema changed (`AttemptRecord` is untouched). D08 was moved out of the deferred register, as D-46-1 states. Nothing under `app/src/game/simulation/` changed; replay playback advances in exact fixed-step slices in `session.ts`.

**Replaced in part on 2026-12-14 (user decision).** The user asked for a Replays screen, a saved list, a best run per encounter, a default folder, a watch button, the recorded aim, a timeline with damage marks, and pause, play, back, forth and speed controls. That request replaces D-46-2 (nothing persisted) and D-46-6 (stop only) and ships deferred item D61 (replay playback controls), which was moved out of the deferred register. D61 was blocked on a decision about seeking; it was settled as checkpoints: a background scan re-simulates the recording in slices, keeps a copy of the simulation every two seconds and collects the marks, so a seek restores the nearest copy and steps at most two seconds forward. D-46-8 (a replay is never an attempt) still holds, the file format is still version 1 with one new optional field (`outcome`), and nothing under `app/src/game/simulation/` changed. [The replay reference](replays.md) describes what shipped.
