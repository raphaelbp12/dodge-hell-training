# Plan V54: Challenge Mode - Playlists, Difficulties And A Survive Goal

Phases 156-159. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

This plan adds a second game type, Challenge, beside the existing page, which becomes Training. A challenge is a run through a playlist: an ordered list of entries, each naming an encounter and a difficulty. The player clears an entry by killing its primary monster or, when the encounter has nothing to kill, by surviving for a set time. Dying ends the run. The plan promotes part of deferred items D52 (a survive-for-N-seconds goal) and D53 (difficulty presets), for Challenge only. Training does not change.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- The user's `/brainstorm` topic and answers to questions 1-37 (2026-12-11 and 2026-12-12). Every decision below cites its question.
- [Deferred item D52](deferred-work.md) and [D53](deferred-work.md): the survive goal and the difficulty presets this plan partly promotes.
- [Deferred item D16](deferred-work.md): sub-phase drill selection, which stays deferred. A playlist entry drills top-level phases only.
- Plan V22 A12: a gameplay data edit changes its rules version and its fingerprint in the same change. This plan applies that standing rule to the new difficulty file.
- The existing one-shot drill (step 22.5, `app/src/game/config/drill.ts` and `app/src/game/simulation/phases.ts`): a non-looping drill already sets the attempt to `cleared` when its last selected phase ends.

Nothing in this plan is a ROTMG fidelity claim. Every multiplier and survive time is trainer-authored.

If this file and a recorded decision of an earlier plan disagree, stop and ask.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V53](plan-v53.md) | 155 | The Killer Bee Queen's current rules identity, `killer-bee-queen-nest-paladin-v21`, whose phase 3 the shipped playlists drill. |
| [V51](plan-v51.md) | 148-151 | The O3: Celestial encounter, the most recent of the six encounters a playlist can name. |
| [V45](plan-v45.md) | 134-136 | DC-V45-8: one fixed baseline of values and no difficulty presets. This plan keeps that for Training and adds difficulties for Challenge only. |
| [V40](plan-v40.md) | 122-125 | DC-V40-18: Loom is endless, with the time survived as its result. This plan keeps that for Training. |

State of the game this plan starts from:

- Six encounters exist: `crystal-worm`, `loom`, `miasma`, `patience`, `celestial` and `killer-bee-queen`.
- Only the Killer Bee Queen can be cleared. Her 112,500 HP is drained by the sword at 375 HP/s. The primaries of Loom, Miasma, Patience and Celestial have no health, and the Crystal Worm head respawns on death, so those five attempts end only when the player dies.
- An attempt's result is `death` or `cleared`. Attempt history is keyed by `rulesVersion`. A drill adds a suffix to it (`drillRulesVersion`).
- The rules fingerprint hashes each encounter's data from `encounter.json`, `arena.json`, `projectiles.json`, `shapes.json` and the enemy files.

## Confirmed Design

Stated as a delta against the current game:

- The page gains two modes, **Training** (everything that exists today, unchanged) and **Challenge** (new).
- A **playlist** is one JSON file listing entries in order. An entry names an encounter, a difficulty and, optionally, top-level phases to drill.
- A **difficulty** is one of `easy`, `normal` and `hard`. Every encounter defines all three in a new data file. A difficulty is three multipliers (fire rate, damage, health) and, for an encounter with nothing to kill, a survive time. `normal` is today's values: every multiplier is 1.
- A **survive goal** clears an attempt once its elapsed time reaches the difficulty's survive time. It exists only in Challenge.
- A **run** plays a playlist from its first entry. Clearing an entry leads to the next one, with full health. Dying ends the run. A run cannot be resumed and always starts at entry 1.
- Per playlist, the browser stores the furthest entry reached and whether the playlist was ever completed.
- Training, the six encounters' authored values, their rules versions and their fingerprints do not change. A difficulty is applied by transforming the built encounter configuration, never by editing the authored data.

## Recorded User Decisions - 2026-12-12

Scope:

- **DC-V54-1. Survive goal only.** Of D52, only "cleared after N seconds" is promoted. Exits, further time goals and the camera zoom stay deferred. (Question 1a.)
- **DC-V54-2. Challenge only.** Difficulties and the survive goal exist only inside playlists. Training keeps one value set and its endless encounters stay endless. (Questions 2a and 3a.)
- **DC-V54-3. No bullet speed lever.** A difficulty does not change bullet speed. (Question 5a.)

Difficulty model:

- **DC-V54-4. Multipliers, not overrides.** A difficulty is a fixed set of multipliers over the baseline: fire rate, damage and health. (Question 6a.)
- **DC-V54-5. Three fixed levels.** `easy`, `normal` and `hard`, and every encounter defines all three. `normal` is the current parameters, so its three multipliers must equal 1; the other two are tuned around it. (Questions 7 and 10b.)
- **DC-V54-6. Fire rate on cooldown-timed attacks.** The fire-rate multiplier divides the wait between an attack's volleys: `cooldownAfterLastShotSeconds`, each entry of `cooldownChoicesSeconds`, and each cooldown duration inside `cooldownRamp` and `cooldownStepRamp`. For a probabilistic cadence it divides `attemptEverySeconds`. It does not change `shotIntervalSeconds`, `initialDelaySeconds`, a ramp's own timing, arm or shot counts, or the interval of minion spawn waves. (Questions 7a and 31a.)
- **DC-V54-7. Fire rate on marked attacks.** A marked attack's script is time-scaled. Within one segment (a phase or sub-phase), the anchor is the earliest marked offset among that segment's attacks, and every marked offset becomes `anchor + (offset - anchor) / fireRate`. An authored `periodSeconds` is divided by the multiplier and an authored `stopAfterSeconds` is moved like an offset. The existing derived loop period is computed from the scaled offsets, so the gaps between volleys scale and the lead-in before the first volley, and with it the telegraph, does not move. Segment durations do not change. (Question 37b.)
- **DC-V54-8. Damage covers everything that hurts the player.** The damage multiplier applies to bullet damage, bomb damage and contact damage, including a phase's contact override. Results are rounded to the nearest whole HP. Conditions and armour piercing do not change. (Question 8a.)
- **DC-V54-9. Health covers every enemy.** The health multiplier applies to `maxHealthHp` of every archetype that has health, minions and nests included. Phase thresholds are fractions and do not change. (Question 9b.)
- **DC-V54-10. A separate data file.** Difficulties live in a new file beside `encounter.json`. No baseline encounter data, rules version or fingerprint changes. (Question 11a.)
- **DC-V54-11. Placeholder values.** Every multiplier and survive time in this plan is a trainer-authored placeholder marked "user approval pending tuning", under the standing K16 policy. (Question 12a.)

Goals:

- **DC-V54-12. The encounter fixes the goal.** An encounter whose primary has health and does not respawn is a defeat encounter. Every other encounter is a survive encounter. A playlist entry cannot choose. Today that makes the Killer Bee Queen the only defeat encounter. (Question 13a.)
- **DC-V54-13. The Crystal Worm is a survive encounter.** Its head respawns, so it never clears by a kill. (Question 14a.)
- **DC-V54-14. A survive time per difficulty.** Each difficulty of a survive encounter states its own `surviveSeconds`. A defeat encounter's difficulty must not state one. (Question 15a.)
- **DC-V54-15. Drill entries.** An entry may list top-level phases, played once in order with the existing one-shot drill; the entry clears when the last listed phase ends. A drill is allowed only on a defeat encounter, because a survive encounter never finishes a phase. Sub-phase drills stay deferred (D16). (Questions 4b and 30a.)

Run rules:

- **DC-V54-16. Death ends the run.** The run is a challenge; practice belongs to Training. After a death the only way on is a new run from entry 1. Any retry control restarts the run from entry 1. (Question 16b.)
- **DC-V54-17. Full health at each entry.** (Question 17a.)
- **DC-V54-18. A run is one sitting.** Run progress lives in memory only. A reload, or leaving the Challenge screen, abandons the run, and a run always starts at entry 1. (Questions 18 and 19.)
- **DC-V54-19. Between entries.** The existing results panel appears with a "Next" control. After the last entry it shows a "playlist complete" line instead. (Questions 20a and 27a.)
- **DC-V54-20. Best result per playlist.** localStorage keeps, per playlist, the largest number of entries cleared in one run and whether the playlist was ever completed. The playlist screen shows it. Nothing else about a run is stored. (Questions 27a and 28a.)
- **DC-V54-21. Pause is unchanged.** Manual pause and pause on focus loss both work in a run. (Question 36a.)

History and replays:

- **DC-V54-22. Attempt history.** Each entry's attempts are saved under a challenge rules identity, separate from the baseline history, and the existing History panel shows the current entry's attempts beside the run. (Questions 21a and 29a.)
  - Approved deviation (user decision, 2026-12-12, pull request #136): the History panel is shown on the results panel after each fight, not beside the run. A panel beside the run made the game window smaller. Attempts are saved as stated above.
- **DC-V54-23. Challenge rules identity.** Derived from DC-V54-22 and plan V22 A12, not a new user choice: the identity is the baseline `rulesVersion`, then `-challenge-<difficulty>-d<difficultiesVersion>`, then the existing drill suffix when the entry drills. `difficultiesVersion` is an integer in the difficulty file that is raised whenever any multiplier or survive time changes, and a stored fingerprint of that file makes the test fail when one changes without the other. Raising it breaks comparison with earlier challenge attempts and is recorded as such.
- **DC-V54-24. No challenge replays.** Replay download and replay load are hidden in Challenge. The replay format does not change in this plan; the user will change it later. (Question 22a.)

Screen:

- **DC-V54-25. Names.** The new mode is "Challenge" and the existing page is "Training". "Playlist" stays the data term. (Question 33a.)
- **DC-V54-26. A separate screen behind a switch.** A Training / Challenge switch in the page header opens a separate Challenge screen that lists the playlists. There is no `?playlist=` link. (Questions 23b and 34a.)
  - Approved deviation (user decision, 2026-12-12, pull request #136): the page header, and the switch with it, is hidden while a fight is on screen, in Training and in Challenge, so the fight takes the whole window. The switch is unchanged on every other screen.
- **DC-V54-27. HUD.** One line, for example "Entry 3 of 6, Hard", and a countdown on a survive entry. No ladder panel. (Question 24a.)
  - Approved deviation (user decision, 2026-12-12, pull request #136): the one line alone did not tell a player what to do. The HUD now also shows a goal block: a title ("Survive 30 s", "Cut the boss to 60% health" or "Defeat the boss"), a one-line hint, and the progress toward the goal. Player-facing text says "fight" where this plan says "entry": "Fight 3 of 6, Hard", "Run over at fight 3 of 6", "Best run: 3 of 6 fights". Each playlist card states what its difficulty changes (fire rate, hit damage, enemy health and the survive time). There is still no ladder panel. The data and the code keep the word "entry".
- **DC-V54-28. Training controls hidden.** The phase selector, the debug panel, replay download and replay load are not available during a run. (Question 35a.)

Content:

- **DC-V54-29. Bundled playlists.** Playlists are JSON files in the repository, validated at load like other data. A player cannot load one at run time. (Question 25a.)
- **DC-V54-30. Three shipped playlists.** Easy, Normal and Hard. Each has the same six entries at its own difficulty, in this order: Crystal Worm, Loom, Killer Bee Queen phase 3 only, Miasma, Patience, Celestial. (Questions 26b and 32a.)
- **DC-V54-31. Every difficulty stays inside the existing bounds.** Each encounter at each difficulty must pass `validateEncounterConfig` and the existing projectile and collision-part bounds. A placeholder multiplier that breaks one is lowered, not the bound. **Amended (owner decision, 2026-12-12):** `easy` and `normal` stay inside the existing (baseline, i.e. the untransformed encounter's) bounds; `hard` may exceed the live-shard and collision-part ceiling. (Stated with question 27 and again with question 37; no objection.)

## Placeholder Values

All trainer-authored, user approval pending tuning (DC-V54-11). They are starting points for play-testing.

| Difficulty | Fire rate | Damage | Health | Survive time (survive encounters) |
| ---------- | --------- | ------ | ------ | --------------------------------- |
| `easy`     | 0.75      | 0.75   | 0.75   | 30 s                              |
| `normal`   | 1         | 1      | 1      | 45 s                              |
| `hard`     | 1.25      | 1.25   | 1.25   | 60 s                              |

The same row is authored for every encounter at first; each encounter can then be tuned on its own.

Derived, not authored: the Queen's phase 3 runs from 75% to 60% of her health, so on `normal` it is 16,875 HP, about 45 s of uninterrupted sword time; about 34 s on `easy` and 56 s on `hard`.

## Architecture

The existing boundaries hold: models, configuration and simulation stay independent of React, Phaser, the DOM and localStorage; React owns screens; a storage adapter owns persistence. The additions:

- **Difficulty data and validation** (`app/src/game/data/difficulties.json`, a validator under `app/src/game/config/`). Loaded and validated at module load, like the encounter data.
- **Difficulty transform** (pure, under `app/src/game/config/`). Takes a built `EncounterConfig` and a difficulty and returns a new validated `EncounterConfig`. It is the only place a multiplier is applied. The simulation never reads a multiplier. `debugEncounterConfig` is the precedent for building and validating a non-shipped configuration.
- **Survive goal** (`EncounterConfig` plus the simulation). One optional `surviveSeconds` on the configuration. When it is present, the simulation sets the attempt to `cleared` once the elapsed time reaches it and the player is alive. Training configurations never carry it. This is the plan's only change to the simulation's hot path.
- **Playlist data and validation** (`app/src/game/data/playlists/*.json`, a validator under `app/src/game/config/`). One file per playlist, discovered with `import.meta.glob` as the enemy files are.
- **Challenge entry configuration** (pure). Resolves a playlist entry to the configuration, drill selection and rules identity the session runs.
- **Run model** (pure, no React). Holds the playlist, the current entry index and the run status, and advances on an attempt result.
- **Best-result storage** (`app/src/storage/`). A third adapter beside `attempts.ts` and `zoom.ts`.
- **Challenge screen** (`app/src/ui/`). React owns it. It reuses the encounter screen, results panel and History panel; it adds no second simulation clock and no per-frame React update.

## Target Data Shapes

`app/src/game/data/difficulties.json`:

```json
{
  "comment": "Trainer-authored placeholders, user approval pending tuning (plan V54 DC-V54-11). 'normal' is the baseline: its multipliers must be 1.",
  "difficultiesVersion": 1,
  "encounters": {
    "loom": {
      "easy": { "fireRateMultiplier": 0.75, "damageMultiplier": 0.75, "healthMultiplier": 0.75, "surviveSeconds": 30 },
      "normal": { "fireRateMultiplier": 1, "damageMultiplier": 1, "healthMultiplier": 1, "surviveSeconds": 45 },
      "hard": { "fireRateMultiplier": 1.25, "damageMultiplier": 1.25, "healthMultiplier": 1.25, "surviveSeconds": 60 }
    },
    "killer-bee-queen": {
      "easy": { "fireRateMultiplier": 0.75, "damageMultiplier": 0.75, "healthMultiplier": 0.75 },
      "normal": { "fireRateMultiplier": 1, "damageMultiplier": 1, "healthMultiplier": 1 },
      "hard": { "fireRateMultiplier": 1.25, "damageMultiplier": 1.25, "healthMultiplier": 1.25 }
    }
  }
}
```

`app/src/game/data/playlists/normal.json` (one file per playlist; the file's `id` is the storage key of its best result):

```json
{
  "id": "normal",
  "displayName": "Normal",
  "entries": [
    { "encounterId": "crystal-worm", "difficulty": "normal" },
    { "encounterId": "loom", "difficulty": "normal" },
    { "encounterId": "killer-bee-queen", "difficulty": "normal", "drillPhaseIndices": [2] },
    { "encounterId": "miasma", "difficulty": "normal" },
    { "encounterId": "patience", "difficulty": "normal" },
    { "encounterId": "celestial", "difficulty": "normal" }
  ]
}
```

`drillPhaseIndices` uses the same zero-based indices as `DrillSelection.phaseIndices`; index 2 is `phase-3-pond-barrage`. A test asserts that id rather than trusting the number.

`EncounterConfig` gains one optional field:

```ts
/** Plan V54: clears the attempt once elapsed time reaches it. Absent in Training. */
surviveSeconds?: number;
```

Best-result storage, under one new localStorage key with a schema version:

```ts
type ChallengeBest = Readonly<{ entriesCleared: number; completed: boolean }>;
type ChallengeBestSnapshot = Readonly<{
  schemaVersion: 1;
  playlists: Readonly<Record<string, ChallengeBest>>;
}>;
```

Authoring rule: a playlist whose entries change takes a new `id`, because its best result is stored under the id and is not migrated.

## Approved Scope And Review Gates

In scope: DC-V54-1 through DC-V54-31.

Out of scope: any change to Training or to an encounter's authored values, rules version or fingerprint; difficulty or a survive goal in Training; bullet speed, shot count and spawn-wave levers; free per-attack overrides; a playlist entry choosing its goal; sub-phase drills (D16); resuming a run or retrying an entry inside a run; a stored run history or run summary; a playlist ladder panel; challenge replays and any replay format change; a `?playlist=` link; loading a playlist at run time; exits, further time goals and camera zoom (the rest of D52); and any tuning UI.

Review gates:

- A focused failing test precedes each behaviour.
- Baseline behaviour is identical: the existing encounter, golden and study-game parity suites pass without edits, and `app/src/game/config/rules-fingerprint.json` keeps every existing entry unchanged.
- The difficulty file's `difficultiesVersion` and its stored fingerprint change together (DC-V54-23).
- Phase 156 changes the simulation's hot path, so `npm run bench` runs against `main` with the benchmark gate before that phase is reported.
- The new modules under `app/src/game/` are expected to fall in the Stryker mutate globs; the `verifier` runs `npm run test:mutation:diff` and confirms.
- `npm run verify` from `app/` once at the end of each phase.
- The new browser spec follows the anti-flake rule, sets `test.setTimeout`, is run with `--repeat-each=10` and under CPU load, and the full non-soak browser suite runs once before a pull request.
- A pull request changes `app/`, so an independent `/code-review high <number> --comment` runs before merging.
- No commit, push or later work without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 156 | Survive Goal And Difficulty Transform | complete | none |
| 157 | Playlists And The Run Model | complete | 156 |
| 158 | Challenge Screen | complete | 157 |
| 159 | Challenge Acceptance And Handoff | complete | 158 |

## Phase 156: Survive Goal And Difficulty Transform

Status: complete. Dependencies: none. [Phase 156 record](plan-archive/phase-156.md).

- 156.1 Survive Goal In The Simulation - complete. Dependencies: none.
- 156.2 Difficulty Data, Validation And Version - complete. Dependencies: none.
- 156.3 Difficulty Transform: Damage, Health And Cooldown Fire Rate - complete. Dependencies: 156.2.
- 156.4 Difficulty Transform: Marked Attacks - complete. Dependencies: 156.3.
- 156.5 Every Difficulty Inside The Bounds - complete. Dependencies: 156.1, 156.4.

Outcome: a survive goal, a validated difficulty data file and a pure transform that scales damage, health, fire rate and marked attacks exist, and all eighteen encounter and difficulty combinations build and run inside their live bounds.

## Phase 157: Playlists And The Run Model

Status: complete. Dependencies: 156. [Phase 157 record](plan-archive/phase-157.md).

- 157.1 Playlist Data And Validation - complete. Dependencies: 156.2.
- 157.2 Challenge Entry Configuration And Rules Identity - complete. Dependencies: 157.1, 156.5.
- 157.3 Run Model - complete. Dependencies: 157.1.
- 157.4 Best-Result Storage - complete. Dependencies: none.

Outcome: three validated bundled playlists, a pure entry resolver with challenge identities, an in-memory run model and a best-result storage adapter exist, with no screen.

## Phase 158: Challenge Screen

Status: complete. Dependencies: 157. [Phase 158 record](plan-archive/phase-158.md).

- 158.1 Mode Switch And Playlist Screen - complete. Dependencies: 157.1, 157.4.
- 158.2 Playing A Run - complete. Dependencies: 158.1, 157.2, 157.3.
- 158.3 Results, Next Entry And Best Result - complete. Dependencies: 158.2.

Outcome: a Training / Challenge switch opens a playlist screen, and a run plays its entries in the existing encounter screen with a HUD line, countdown, challenge results controls and a stored best result.

## Phase 159: Challenge Acceptance And Handoff

Status: complete. Dependencies: 158. [Phase 159 record](plan-archive/phase-159.md).

- 159.1 Browser Acceptance - complete. Dependencies: 158.3.
- 159.2 Documentation And Register Handoff - complete. Dependencies: 159.1. No placeholder was lowered by step 156.5; every value stays as in the Placeholder Values table.

Outcome: a browser spec covers the Challenge screen end to end, and the mechanics document, the deferred register and the plan index record the Challenge mode.
