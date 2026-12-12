# Phase 157: Playlists And The Run Model

> Step prompts and execution records for phase 157 of [plan V54](../plan-v54.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 157.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-157.md` and replace the plan's step lines with one-sentence outcomes.

This phase adds data, pure logic and one storage adapter. It adds no screen. Everything except step 157.4 stays independent of React, Phaser, the DOM and localStorage.

### Step 157.1 - Playlist Data And Validation

Status: complete. Dependencies: 156.2.

**Implementation prompt**

Create three files under `app/src/game/data/playlists/`: `easy.json`, `normal.json` and `hard.json`, in the shape given under "Target Data Shapes" in plan V54 (DC-V54-29, DC-V54-30). Each has six entries at its own difficulty, in this order: `crystal-worm`, `loom`, `killer-bee-queen` with `drillPhaseIndices: [2]`, `miasma`, `patience`, `celestial`. Display names are "Easy", "Normal" and "Hard".

Add a validator and typed accessor under `app/src/game/config/` that discovers the files with `import.meta.glob`, as the enemy files are discovered, validates them at module load and exposes them in a fixed order: easy, normal, hard, then any other by id. Rules, each rejected with the file and path of the offending value:

- `id` is a non-empty string, unique across files, and equals the file name without its extension.
- `displayName` is a non-empty string. `entries` has at least one entry.
- `encounterId` names an encounter in `encounter.json`. `difficulty` is one of the level ids exported by step 156.2.
- `drillPhaseIndices`, when present, is a non-empty list of distinct integers in increasing order, each a valid top-level phase index of that encounter's primary archetype, and the encounter is a defeat encounter by step 156.2's classification (DC-V54-15).
- No other key is accepted on an entry or a playlist.

**Focused checks:** failing tests first for each rejection rule, for the three shipped files passing, for their order and entry lists, and for index 2 of the Queen's primary archetype being the phase with id `phase-3-pond-barrage`. Then `npx tsc -b`.

**Acceptance:** the three shipped playlists validate and match DC-V54-30; each rule rejects its counterexample; adding a fourth playlist needs only a new JSON file.

**Execution and verification**

- Changed: new `app/src/game/data/playlists/{easy,normal,hard}.json` and `app/src/game/config/playlists.ts` (`validatePlaylist`, `orderPlaylists`, `loadPlaylists`, `PLAYLISTS`, `playlistOf`, discovered with `import.meta.glob`, validated at load). `data-contract.test.ts` gained a claim for the playlist files. Encounter, difficulty and drill checks reuse `isDefeatEncounter`, `DIFFICULTY_IDS` and the primary archetype's phase count; no `validateEncounterConfig` call (plan author's ruling).
- Checks: `playlists.test.ts` (each rejection rule with file and path, shipped files, order, entry lists, index 2 is `phase-3-pond-barrage`, a fourth file needs no code) seen failing first (module missing), then passing; `data-contract.test.ts` passes; `npx tsc -b` and `npm run lint` clean.
- Acceptance: all met.

### Step 157.2 - Challenge Entry Configuration And Rules Identity

Status: complete. Dependencies: 157.1, 156.5.

**Implementation prompt**

Add a pure function under `app/src/game/config/` that resolves one playlist entry to what a session needs to run it: the `EncounterConfig`, and the `DrillSelection` or `null`.

- Start from `encounterConfigOf(entry.encounterId)` and apply the entry's difficulty with the transform of phase 156.
- For a survive encounter, set `surviveSeconds` from the difficulty (DC-V54-14).
- For an entry with `drillPhaseIndices`, return `{ phaseIndices, loop: false }` passed through `normalizeDrillSelection`, so the existing one-shot drill clears the entry when the last listed phase ends (DC-V54-15). Add no new drill behaviour.
- Set the configuration's `rulesVersion` to the baseline version plus `-challenge-<difficulty>-d<difficultiesVersion>`. The drill suffix is added on top by the existing `drillRulesVersion` wherever the session already derives a drilled identity; do not duplicate that suffix logic (DC-V54-23).

The `normal` difficulty produces today's values but still gets its own challenge identity, because its goal differs from Training's.

**Focused checks:** failing tests first: a survive entry's configuration carries the difficulty's `surviveSeconds` and a defeat entry's does not; the Queen entry returns a non-looping drill of phase index 2 and, run in the fixed-step simulation with the weapon on the boss, ends `cleared` when phase 3's health segment is drained and never enters phase 4; each identity string for one survive entry and the drilled Queen entry; the identity changes when `difficultiesVersion` changes; no challenge identity equals any baseline `rulesVersion`; `encounterConfigOf` still returns the unchanged baseline object afterwards. Then `npx tsc -b`.

**Acceptance:** every entry of the three shipped playlists resolves to a validated configuration with the right goal, drill and identity; baseline configurations and identities are untouched.

**Execution and verification**

- Changed: new `app/src/game/config/challenge-entry.ts` (`resolveChallengeEntry`, `challengeRulesVersion`) and `challenge-entry.test.ts`. The entry applies `applyDifficulty`, sets `surviveSeconds` only when the difficulty row has one, and sets `rulesVersion` to `<baseline>-challenge-<difficulty>-d<difficultiesVersion>`; a drill is `normalizeDrillSelection({ phaseIndices, loop: false })`, and the simulation adds `-drill-p2-once` itself through `drillRulesVersion`. No `validateEncounterConfig` call (plan author's ruling); the transform already validates what it scales.
- Checks: `challenge-entry.test.ts` (11 tests: goal, drill, identity strings, version change, no baseline identity reused, baseline object untouched, every shipped entry, and a fixed-step Queen run that ends `cleared` in phase index 2 only) passes; the test file was written before the module existed. `npx tsc -b` and `npm run lint` clean.
- Acceptance: all met.

### Step 157.3 - Run Model

Status: complete. Dependencies: 157.1.

**Implementation prompt**

Add a pure run model with no React, DOM or storage, beside the session code or under `app/src/game/config/`, whichever fits the existing layout. It holds a playlist, the current entry index and a status, and exposes:

- `startRun(playlist)`: entry index 0, status `playing`.
- `applyAttemptResult(run, outcome)`: `cleared` on an entry that is not the last sets status `entry-cleared`; `cleared` on the last entry sets `complete`; `death` sets `failed` (DC-V54-16, DC-V54-19).
- `nextEntry(run)`: from `entry-cleared` only, moves to the next entry with status `playing`. From any other status it returns the run unchanged.
- `entriesCleared(run)`: how many entries this run has cleared, for the best result (DC-V54-20).

There is no retry-entry transition and no resume: the only way out of `failed` or `complete` is `startRun` (DC-V54-16, DC-V54-18). Values are immutable; each function returns a new run.

**Focused checks:** failing tests first for every transition above, including that `nextEntry` is refused from `playing`, `failed` and `complete`, that a death on the last entry is `failed` and not `complete`, and `entriesCleared` at each status of a three-entry playlist. Then `npx tsc -b`.

**Acceptance:** the model encodes DC-V54-16, DC-V54-18 and DC-V54-19 with no path that resumes or retries an entry; it imports nothing from React, Phaser, the DOM or storage.

**Execution and verification**

- Changed: new `app/src/game/config/challenge-run.ts` (`startRun`, `applyAttemptResult`, `nextEntry`, `entriesCleared`) and `challenge-run.test.ts` (11 tests). Choice: `applyAttemptResult` on a run that is not `playing` returns it unchanged, so no result can retry or resume an entry.
- Checks: the suite passes; written before the module existed. `npx tsc -b` and `npm run lint` clean.
- Acceptance: all met (the module imports only the `Playlist` type).

### Step 157.4 - Best-Result Storage

Status: complete. Dependencies: none.

**Implementation prompt**

Add a storage adapter in `app/src/storage/` beside `attempts.ts` and `zoom.ts`, following their pattern: an injected storage, one key (`dodge-hell-training.challenge`), a schema version and the snapshot shape given under "Target Data Shapes" in plan V54 (DC-V54-20).

- `read(playlistId)`: the stored best, or `{ entriesCleared: 0, completed: false }`.
- `record(playlistId, entriesCleared, completed)`: keeps the larger `entriesCleared` and never turns `completed` back to false.
- A missing, malformed or wrong-version value reads as empty and is overwritten by the next write. A storage that throws on read or write must not break play, matching how the existing adapters behave.

Run progress is never written here: only the best result (DC-V54-18).

**Focused checks:** failing tests first: round trip; a lower later result does not replace a higher one; `completed` is sticky; two playlists do not affect each other; malformed JSON, a wrong schema version and a throwing storage each read as empty. Extend `persistence-contract.test.ts` if it enumerates the storage keys. Then `npx tsc -b`.

**Acceptance:** best results persist per playlist as DC-V54-20 states; no other run state is stored; phase-level `npm run verify` passes; the `verifier` has run `npm run test:mutation:diff` for the changed modules.

**Execution and verification**

- Changed: new `app/src/storage/challenge.ts` (`ChallengeBestStore`, `CHALLENGE_STORAGE_KEY`, `CHALLENGE_SCHEMA_VERSION`) and `challenge.test.ts` (17 tests). The store reads once at construction and keeps the snapshot in memory, so a throwing storage degrades to a memory-only best. `persistence-contract.test.ts` does not enumerate storage keys, so it is unchanged.
- Checks: `challenge.test.ts` and the storage suites pass; written before the module existed. `npx tsc -b` and `npm run lint` clean. `npm run verify` and `npm run test:mutation:diff` were not run (not allowed in this session); the orchestrator and the `verifier` run them for the phase.
- Acceptance: met apart from the phase-level `npm run verify` and the mutation run, which are pending.
