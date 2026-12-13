# Plan V56: Apply Phase-1 Footage Corrections To The Killer Bee Queen

Phase 161. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what this phase builds and why. It is not authorization to implement it by itself.

The user reviewed phase 1 (honey pond) of the recorded Queen fight on 2026-12-12 and confirmed corrections to its bombs and stingers (deferred item D73, "Phase 1" and "Phase 1 bomb flight times"). This plan applies them to the game data and the Queen study, with one new rules version. It adds one small pattern capability, a ring aimed at the player, because the corrected red and yellow stinger shape cannot be authored with the existing patterns. Phase 4's corrections are applied by [plan V55](plan-v55.md) and are not part of this plan.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- [Deferred item D73](deferred-work.md): the phase-1 measurements and the user's confirmations (2026-12-12).
- [Plan V53](plan-v53.md): the phase-3 corrections already applied, including `white-bomb-v3`.
- The user's answers to questions 1-10, 16 and 17 in this brainstorm (2026-12-13).
- [The approved Queen study](killer-bee-queen-study-TFclwuPtC94.json): the study the game data must stay equal to (study-game parity tests).

If this file and a measurement disagree, stop and ask.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V52](plan-v52.md) | 152-154 | The local video extraction tool whose phase-1 measurements this plan applies. |
| [V53](plan-v53.md) | 155 | The phase-3 corrections, `white-bomb-v3` and rules version `killer-bee-queen-nest-paladin-v21`. |
| [V55](plan-v55.md) | 160 | Drafted, not part of this plan's baseline: phase 4's corrections, claiming rules version v22. |

The Queen's rules identity on `main` is `killer-bee-queen-nest-paladin-v21`. Phase 1 is `phase-1-honey-pond`.

## Confirmed Design

Stated as a delta against the current data:

- A `ring` pattern may be authored with `aim: "player"`. Its first arm points at the player at the moment of the volley, and the other arms are spaced evenly around it. It behaves exactly as `aim: "front"` does, with the bearing to the player in place of the enemy's heading plus offset, and it takes no `offsetDegrees`. The game and the tagger preview resolve it through the same `resolveBearings` function, so they cannot disagree.
- `blue-bomb` takes `travelSeconds: 1.6`, up from 0.6. Its `rangeTiles` (1.8) and every other field are unchanged. The projectile is edited in place, so phase 2's `blue-bomb-ring`, its only other user, also changes.
- Phase 1's `blue-bomb-ring` has 4 arms, down from 8. Its start angle (0) and rotation (0 deg/s) are unchanged.
- Phase 1's `white-bomb-targeted` uses `white-bomb-v3` (1.6 s) instead of `white-bomb-v1`. A player-targeted bomb lands on the player and ignores `rangeTiles`, so `white-bomb-v3`'s 4.5 tiles has no effect there. `white-bomb-v1` does not change, so phase 2's white bombs are unchanged.
- Phase 1's `red-stinger-spread` and `yellow-stinger-spread` become a 3-arm ring aimed at the player, each arm a spread of 2 shots with an 11-degree arc. That gives 6 bullets per volley in 3 pairs 120 degrees apart, the first pair centred on the player.
- Phase 1's `blue-stinger-spread` stays a 3-shot spread aimed at the player, with an 18-degree arc (9 degrees between shots), down from 30.
- The duplicate phase-1 marks are removed: one of the two `red-stinger-spread` bursts at +8.1 s (309.233 s) and one of the two `blue-stinger-spread` bursts at +0.033 s (301.167 s).
- The Queen study carries the same values, as the study-game parity tests require.
- The Queen's rules version moves to the next unused version, with the rules fingerprint updated.
- Nothing else changes: no bullet speed, no mark period, no movement, no tagger editor control, and no phase other than phases 1 and 2 (phase 2 only through `blue-bomb`).

## Recorded User Decisions - 2026-12-13

- **DC-V56-1. Phase 1 now.** Phase 1's confirmed corrections are applied now, without waiting for phases 2 and 5-8 to be studied. Phase 4 is applied by plan V55 and is out of this plan. (Question 1a; the user's scope note after round 1.)
- **DC-V56-2. Study and game together.** The study and the game data change together. The only mark changes are those in DC-V56-10; phase 1 is not re-tagged from the footage. (Question 2a.)
- **DC-V56-3. No speed change.** The tool's phase-1 stinger speeds agree with the game (red 7.39 against 7.5, blue 8.02 against 8 tiles/s), and the roughly 5% speed gap stays deferred in D73. (Question 3a.)
- **DC-V56-4. Blue bomb edited in place.** `blue-bomb` takes `travelSeconds: 1.6` (the user timed 1.63, 1.60 and 1.63 s in `m5gZVbJv8R8`). Phase 2's `blue-bomb-ring` changes with it; this was chosen knowingly. (Question 4b.)
- **DC-V56-5. Blue ring 4 arms, other values unchanged.** 4 arms (user-confirmed). `rangeTiles` 1.8, start angle 0 and rotation 0 stay as trainer-authored values; nobody has measured them. (Question 5a.)
- **DC-V56-6. Targeted white bomb reuses `white-bomb-v3`.** Its 1.6 s matches the user's timing (1.63 s); its range does not apply to a targeted bomb. The tool-only landing distance (4.7-6.9 tiles) is therefore not needed. (Question 6a.)
- **DC-V56-7. Ring aimed at the player.** `RingPattern` gains `aim: "player"`, mirroring `aim: "front"` and reusing `armPattern`. No `armPattern` on `spread`. (Question 7a.)
- **DC-V56-8. Red and yellow stinger shape.** A 3-arm ring aimed at the player; each arm a 2-shot spread with an 11-degree arc, centred on the arm. The shape is user-confirmed; the 11 degrees is the tool's one red volley at 212.53 s in `m5gZVbJv8R8` (bullets at 348 and 359 degrees). Yellow copies red, as the user stated. (Question 8a.)
- **DC-V56-9. Blue stinger 9 degrees apart.** `arcDegrees: 18` for 3 shots, as the user judged from the footage (D73).
- **DC-V56-10. Duplicate marks removed.** The second `red-stinger-spread` burst at +8.1 s and the second `blue-stinger-spread` burst at +0.033 s are removed from the game and the study. (Question 9a.)
- **DC-V56-11. No volley added near 303.2 s.** The untagged stinger volley near 303.2 s stays recorded in D73 until someone confirms it in the footage. (Question 10b.)
- **DC-V56-12. Next unused rules version.** This plan takes the next unused Queen rules version and updates the fingerprint. [Plan V55](plan-v55.md) (phase 4) claims `killer-bee-queen-nest-paladin-v22`; if it is implemented first, this plan takes v23, otherwise this plan takes v22 and plan V55 rebases to v23. Whichever of the two changes merges second rebases and takes the following number. This breaks comparison with earlier runs and is recorded as such. (Question 16a.)
- **DC-V56-13. No tagger editor control.** The tagger's `AttackEditor` gains no aim control for rings; `aim: "player"` on a ring is authored in JSON only. The study loader, validator and preview accept and draw it. (Question 17a.)

## Architecture

One pattern capability and authored data. No new module:

- `app/src/game/config/encounter/types.ts` and `app/src/game/config/validate/pattern.ts`: `RingPattern.aim` accepts `"player"`; the ring validator stops rejecting it and rejects `offsetDegrees` with it. The cross-checks in `app/src/game/config/encounter/validate-attack.ts` and `validate.ts` that read ring `aim` handle the new value.
- `app/src/game/simulation/patterns.ts`: `resolveBearings` starts a player-aimed ring from the bearing to `context.playerPositionTiles`, computed the way `resolveAimBearingRadians` already computes it for a player-aimed spread.
- Research side, only where it reads ring `aim` (`studyMigrate.ts`, `tagging.ts`, `monsterDraft.ts`): accept and carry the value. No UI change (DC-V56-13).
- Data: `app/src/game/data/projectiles.json` (`blue-bomb`), `app/src/game/data/enemies/killer-bee-queen.json` (phase-1 attacks), `app/src/game/data/encounter.json` and `app/src/game/config/rules-fingerprint.json` (version), `docs/killer-bee-queen-study-TFclwuPtC94.json` (the same values).

## Target Data Shapes

Phase-1 red stinger (yellow is the same with its own id and projectile):

```json
{
  "id": "red-stinger-spread",
  "projectile": "red-stinger-large-v1",
  "tuningSource": "video-observation",
  "pattern": {
    "kind": "ring",
    "arms": 3,
    "aim": "player",
    "emitterRadiusTiles": 0,
    "initialPhaseDegrees": 0,
    "clockwiseDegreesPerSecond": 0,
    "armPattern": { "kind": "spread", "shots": 2, "arcDegrees": 11 }
  }
}
```

`initialPhaseDegrees` and `clockwiseDegreesPerSecond` stay present only if the ring schema still requires them; a player-aimed ring ignores them, as a front-aimed ring does.

## Approved Scope And Review Gates

In scope: DC-V56-1 through DC-V56-13.

Out of scope: phase 4 and the three 358.833 s study marks (plan V55's subject); phases 3 and 5-8; phase 2 apart from the `blue-bomb` change; `white-bomb-v1` and `white-bomb-v2`; bullet speeds; the Queen's movement; mark periods and the volley near 303.2 s; a re-tag of phase 1; the tool under `tools/video/`; any tagger editor control.

Review gates:

- A focused failing test precedes the capability and each value change.
- `app/src/game/config/rules-fingerprint.json` changes in the same change as the data edit and the version bump (plan V22 A12).
- Run `npm run verify` from `app/` once at the end.
- `patterns.ts` and the validators are in the mutation globs: delegate `npm run test:mutation:diff` to the `verifier` before reporting.
- `patterns.ts` is not one of the hot-path modules AGENTS.md names, so no benchmark is required.
- Before the pull request, delegate the non-soak browser suite to the `verifier`; a spec that reads the Queen's rules version or phase-1 shapes follows the recorded change, never a loosened assertion.
- The pull request changes `app/`, so an independent `/code-review high <number> --comment` runs before merging.
- No commit, push or later work without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 161 | Apply Phase-1 Corrections To The Queen | complete | none |

## Phase 161: Apply Phase-1 Corrections To The Queen

Status: complete. Dependencies: none. [Phase 161 record](plan-archive/phase-161.md).

Outcome: the Queen's phase 1 now uses a player-aimed ring, 1.6 s blue bombs with 4 arms, the `white-bomb-v3` targeted bomb, corrected stinger shapes and no duplicate marks, under rules version `killer-bee-queen-nest-paladin-v23`.

- 161.1 Ring Aimed At The Player - complete. A ring can be authored with `aim: "player"`, and the game and the study preview resolve it to the same bearings.
- 161.2 Phase-1 Bombs - complete. The blue bomb takes 1.6 s, phase 1's blue ring has 4 arms and its targeted white bomb uses `white-bomb-v3`.
- 161.3 Phase-1 Stingers And Duplicate Marks - complete. Red and yellow stingers are 3-arm player-aimed rings of 2-shot 11-degree arms, the blue stinger spans 18 degrees, and the duplicate marks are gone.
- 161.4 Rules Version, Fingerprint And Register - complete. Rules version is `killer-bee-queen-nest-paladin-v23` with the fingerprint, mechanics notes and register updated.
