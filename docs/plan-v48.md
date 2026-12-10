# Plan V48: Time Counter Over The Player

Phase 145. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

A small text label above the player shows how long the current attempt has run, for example `5.9s` or `1m 10.3s`. It reads the elapsed time the session already keeps and draws it in Phaser, upright on screen whatever the camera rotation. Nothing in the simulation changes.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- GitHub issue #105 "time counter over the player" and the owner's answers to questions 1-8 in this brainstorm (issue SAFE-64).
- Current code under `app/src/game/phaser` (`encounter.ts`, `camera-upright.ts`, `health-bar.ts`, `damage-numbers.ts`) and `app/src/game/session/session.ts`: the architectural precedent.

No external fact or fidelity claim is involved. The deferred register and the out-of-scope list were checked; nothing collides.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V47](plan-v47.md) | 141-144 | Shatters: Patience planning; the last plan before this one. V48 does not depend on it. |

The game already keeps `elapsedSeconds` in the session view (shown in the side rail as `12.3 s`), draws the player's health bar and condition chips in Phaser, and counter-rotates them with `uprightPlacement` so they stay upright when the camera rotates.

## Confirmed Design

Stated as a delta against the current game:

- Every encounter shows a time counter above the player. It has no setting, no storage and no Controls entry.
- The counter shows the session's existing `elapsedSeconds`: countdown and paused time are not counted, and no second clock is added.
- The text has one decimal, rounded down: `5.9s`, `18.0s`. From 60 s up it is `1m 10.3s`; exactly 60 s is `1m 0.0s`. Minutes keep growing (`75m 3.2s`); there is no hour unit.
- It is centred above the player, upright on screen whatever the camera rotation, and drawn by a Phaser text object in the encounter scene, in the damage numbers' style.
- The side rail and results screen are unchanged.

## Recorded User Decisions

- **D-48-1. Always on, every encounter.** No per-encounter flag. (Question 1a.)
- **D-48-2. Existing clock.** The counter reads `elapsedSeconds`; no new clock. (Question 2a.)
- **D-48-3. One decimal, rounded down.** Chosen over whole seconds. (Question 3b.)
- **D-48-4. Minute format.** `Ns` under one minute, `Mm S.Ts` from one minute, exact minute `1m 0.0s`. The decimal shows everywhere (question 8b). (Questions 4a, 8b.)
- **D-48-5. No hour unit.** Minutes grow without limit. (Question 4a follow-up.)
- **D-48-6. Placement.** Centred above the player, upright. (Question 5a.)
- **D-48-7. Phaser text.** Not React, so React is not updated per frame. (Question 6a.)
- **D-48-8. Not toggleable.** No setting or storage field. (Question 7a.)

## Architecture

- **Formatter.** One pure function in `app/src/game/phaser/` (for example `time-counter.ts`) turns seconds into the label. No Phaser, DOM or React.
- **Placement.** A pure function returns the label's local offset from the player, in world pixels from the body's top and the zoom, as `health-bar.ts` does. The scene positions the text with `uprightPlacement`, as it does for condition chips.
- **Drawing.** One Phaser text object in `EncounterScene`, updated when the label string changes, not every frame.
- Nothing in `simulation/` changes, so no rules version, fingerprint or benchmark gate applies.

## Target Data Shapes

```ts
// Pure, in app/src/game/phaser/time-counter.ts
function formatTimeCounter(elapsedSeconds: number): string; // "5.9s", "1m 10.3s"
```

No stored data changes.

## Approved Scope And Review Gates

In scope: D-48-1 through D-48-8.

Out of scope: a counter over enemies; a best-time marker; colour changes at milestones; a toggle or stored setting; an hour unit; any change to the side rail or results screen; any simulation, rules or tuning change.

Review gates:

- A focused failing test precedes each behaviour. The formatter test covers 0, 5.94 (shows `5.9s`, rounded down), 59.99, exactly 60, 70.3 and 4503.2.
- `npx tsc -b` and `lint/determinism.test.ts` and boundaries tests stay green.
- `npm run verify` from `app/` at the end of the phase; the full non-soak browser suite, following the source-import, no-fixed-sleep, repeat-each-10 and CPU-load rules.
- Delegate `npm run test:mutation:diff` for changed Stryker modules to the verifier.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 145 | Player Time Counter | complete | none |

## Phase 145: Player Time Counter

Status: complete. Dependencies: none. A text label above the player shows the elapsed time. [Phase 145 prompt](plan/phase-145.md).
