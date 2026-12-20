# Moonlight Village Plan: Three Dancers And A Review Of Umi

Written 2026-12-19, on `main` with Miko's first phase merged (pull request #12). Merging this file is the owner's approval of it.

The goal is to finish Dancer Miko, add Drummer Kaguya and Sage Genji, and review the four phases of Kitsune Umi. One session, **the orchestrator**, runs the whole plan and fans the work out to agents. The owner is away during the run and answers no questions.

How to port a phase is in [the porting guide](porting-guide.md), and what is known about this dungeon is in [its source record](moonlight-village.md). This file says what to build, in which order, and who may touch what. "The extract" is the local folder the porting guide describes; its path is in the prompt that starts the run, never here.

## Order

| Step | Units | How |
| ---- | ----- | --- |
| 1 | A1 Umi review; A2 sheets for Miko, Genji and Kaguya | four agents in parallel, documents only |
| 2 | B shared foundation | one agent at a time, on the main branch of the run |
| 3 | C1 Miko, C2 Genji, C3 Kaguya, C4 Umi fixes | four agents in parallel, each in its own worktree and branch |
| 4 | D join the lanes, compare the sizes, look at every phase. Part one: C4, C1, B. Part two: C2, C3, on a branch that starts from part one | the orchestrator |
| 5 | Critic loop | one Opus critic for each pull request, until it approves |
| 6 | Final gates, once for each pull request | the `verifier` |
| 7 | Push, two pull requests, CI (MV-18) | the orchestrator and the `verifier` |

B comes before the lanes because every lane needs the same engine and the same `projectiles.json`.

## How The Run Works

The run follows the orchestrated mode of the `implement-phase` skill. Where this file differs from that skill or from `AGENTS.md`, this file wins: these are the owner's rules for this run.

- **The orchestrator coordinates.** It holds the order, the decisions and the agents' reports. It leaves implementation to agents and does the joining itself.
- **Two branches, two pull requests (MV-18).** The first branch is `implement/moonlight-village`, made from the latest `main`, with the shared foundation, Kitsune Umi and Dancer Miko. The second is `implement/moonlight-village-2`, which starts from the first, with Sage Genji and Drummer Kaguya. Nothing can be merged to `main` during the run, so the lanes branch from it and join it again locally.
- **Lanes may run at the same time**, because each has a worktree of its own. Inside one worktree, only one agent implements at a time. Start a lane agent with `isolation: "worktree"`. Its first command is `git switch -c lane/<name> implement/moonlight-village`, because a new worktree may start from another commit; then `npm ci` in `app/`.
- **Models.** The owner's instructions during the run, 2026-12-19. `opus` studies and decides: the sheets, the Umi review, the footage studies, the design of engine changes, the critic, and a repair plan for an item that failed twice. It does not edit code or data. `sonnet` at low effort executes: engine code, shots, lanes, fixes. `haiku` for the `verifier` and for mechanical edits.
- **Every brief** names the worktree's root, the unit, the files it may change and the checks it may run, and says: run long commands in the foreground, commit locally after each phase, never push, and do not stop before the unit is finished. If an agent returns early, continue the same agent.
- **Progress is written down.** After each unit and each phase, the orchestrator updates the table under "Progress" and commits, so that the run survives a full context.
- **The run never asks and never waits for the owner.** An open choice is settled by the decisions below, then by the smaller option, and recorded under "Progress". It ends only when the critic has approved, the gates have run and CI has finished.
- **Not allowed:** merging to `main`, force-pushing, deploying, or changing an acceptance criterion, a test limit or a threshold to get a pass.

## Verification: Once, At The End

| When | What runs |
| ---- | --------- |
| While building, after each phase, after joining a lane, and during the critic loop | only the focused test files (`npx vitest run <path>`) and `npx tsc -b` |
| **Once for each pull request, after its critic has approved** | `npm run verify`; then the new and changed browser specs with 10 repeats, and once under CPU load |
| **Once for each pull request, on the pushed version, in CI** | the mutation tests of the changed files, the full browser suite, the benchmark and the soak |

- No agent runs `npm run verify`, a mutation command or Playwright before step 6. The exception is a throwaway script that takes screenshots.
- After a failed gate, repair it and run only that gate again. If the repair changed more than a test, the critic checks the repaired lines.
- Push each pull request once, after its step 6. If CI is red, fix every failure it shows in one push and wait again, until it is green. A failure that `main` shows too is reported, not fixed.
- The full mutation suite is never run, and no mutation command runs locally: mutation tests run only in CI, for both pull requests.
- `npm run verify` can exit 1 only because the Killer Bee Queen's eight-phase test uses more than half of its time limit. Record that, run `npm run build` by itself, and do not run `verify` again.
- A heavy run has the computer to itself: no lane or critic works during step 6.

## The Critic Loop

After step 4 of each pull request the orchestrator starts a `critic` agent for it (Opus, read-only) with the repository root, this file, the sheets and the base commit. It never gives it a report or a summary of the work.

1. The critic judges every acceptance criterion of every unit of its pull request (MV-18) and returns `APPROVED` or `NOT APPROVED`.
2. For `NOT APPROVED`, the orchestrator sends each `FAIL` and each defect, in the critic's words, to an implementing agent. It commits the fixes after their focused tests pass.
3. The same critic checks the failed items and the changed lines again.
4. Repeat from 2 until the critic returns `APPROVED`. There is no limit on rounds, which replaces the single re-check in `AGENTS.md` and the skill.

An item that fails three times gets a new agent on Opus and another approach. If it still cannot be met, the one way out is to leave that single fire or effect out, record it as a difference with its reason, and let the critic judge whether "Rules For C1, C2 And C3" allow it. Never argue with the critic, hint at the answer, replace it to get another verdict, or edit a criterion.

The critic's approval does not replace the independent `/code-review high <number> --comment` that `AGENTS.md` requires before a merge. That is the owner's step after the run.

## Decisions

| Id | Decision | Why |
| -- | -------- | --- |
| MV-1 | Kaguya and Genji are encounters of their own, like Miko | each can be practised alone |
| MV-2 | Phases come in the fixed order of the table below | random order is deferred item D46 |
| MV-3 | **Replaced by MV-17.** Miko's finale is left out | the extract repeats one of her lantern phases, while the wiki describes a different fight |
| MV-4 | The previous dancer does not join in during damage phases | a second boss on screen is a feature of its own |
| MV-5 | Where the original draws one of several variants for a phase, each phase always uses one, and a boss's phases use different ones | the player meets most variants without an engine change |
| MV-6 | Pull request #7 (the Queen rebuild) waits until this is merged | it changes the same engine files |
| MV-7 | C4 changes only what A1 labels **wrong** | the rest of a shipped fight's tuning is the owner's choice |
| MV-8 | New bosses are Training only and marked Unpolished | the owner plays them before they enter a Challenge |
| MV-9 | Wiki sprites may be copied and the recreation's timings used for this dungeon | the owner confirmed on 2026-12-19 that permission is given |
| MV-10 | An engine change is allowed only for a row of "Suspected Gaps" or for MV-11, and only when the data-only way loses something the player would notice. Every other gap takes the data-only way | no one can approve more during the run |
| MV-11 | **Replaced by MV-17.** A boss that can be struck has a hit area that covers her sprite. B adds an optional vertical offset to an enemy's body for this | Miko's shots leave from near her feet, so a centred body misses her head |
| MV-12 | Sizes follow "Sprite Sizes" and are never chosen by eye | the owner asked for fixed ratios |
| MV-13 | In a study nothing is read as known. Every value of ours, every rule of these documents and every earlier explanation is challenged against the sources and recordings, and every difference is listed, however small | the owner's instruction during the run, 2026-12-19 |
| MV-14 | The extract is the main source of truth and the wiki complements it. Where the extract gives a value, it wins. Only where both are silent does a recording of the real fight decide, then Umi Practice, then Umi Simulator, and the row says so | the owner's instruction during the run, 2026-12-19. The extract has Umi's shots but no script of her fight |
| MV-15 | B also builds a rest between phases, `restSeconds`, as a general feature. It is never shown or counted as a phase | the owner's instruction during the run, 2026-12-19. An exception to MV-10 |
| MV-16 | The extract's hitbox is used exactly: a shot is a point that hits within 0.5 tiles of the player on both axes. B added an optional projectile field for it, `hitSquareHalfTiles`, and every harmful bullet of the four bosses used it, Beauty is Solitary included (since 2026-12-20 the field is gone: one number, `player.hitSquareHalfTiles`, serves every shot of every fight) | the owner's instruction during the run, 2026-12-19. An exception to MV-10; it replaces the 0.45-tile body. Settled: the owner considers the hitbox settled (2026-12-19) after a study of the recreation's client. Note: Exalt's own run-time formula was not read, while its data fits the same square: [hitbox-evidence.md](hitbox-evidence.md) |
| MV-17 | The extracted data is always followed. Where a recording, the wiki or an earlier decision disagrees with it, the extract wins, and the engine is changed where data cannot say what it says about how a fight plays. In this run: (a) the lantern clock runs 5/3 times within 1.75 tiles and 10/9 times within 3.5, at once, and Bleeding is cured within 3.5; (b) bosses walk where the script sends them, through the arena's wall; (c) a boss's struck area is 2.0 x 2.0 tiles centred on its position, for all three, and the 35% rule of `looks.test.ts` is replaced for these three by a test for exactly that area; (d) the corner attack never draws the same corner twice in a row; (e) Miko gets the script's finale: her first lantern phase, Beauty is Solitary, once more for 60 s with the title "Finale" and the conditions of all three dancers (Sick, Drought, Pet Stasis, Silenced), so 8 phases and 425.6 s of clock. Umi is unchanged: the extract has her shots but no script of her fight, so recordings fill only what it does not say | the owner's instruction during the run, 2026-12-19. It replaces MV-3 and MV-11 and is an exception to MV-10 for the gaps E15 and E17 and for "never the same corner twice in a row" |
| MV-18 | The work ships as two pull requests. The first has the shared foundation, Kitsune Umi and Dancer Miko, on `implement/moonlight-village`. The second has Sage Genji and Drummer Kaguya, on `implement/moonlight-village-2`, which starts from the first. Each gets its own critic, one `npm run verify` and CI. Mutation tests run only in CI, for both | the owner's instruction during the run, so that the first part can be played earlier |
| MV-19 | The recreation's client settles three points, and the data follows it. **Edge:** a shot that only touches the edge or a corner of its hit area misses (`hitSquareHalfTiles`, `hitCircleRadiusTiles`; the sweep over each fixed step stays). **Scale:** a cell of an 8x8 sheet is drawn 0.1 tiles wide at Size 100 and a cell of a 16x16 sheet 0.05 tiles, so `pixelsPerTile` is 1000 / Size and 2000 / Size, and a character has 1000 / Size cells per tile. **Feet:** the client draws a boss with its feet on its position and its shots 0.5 tiles higher, so in our picture a boss is drawn with its feet 0.5 tiles below its position | the owner's study of the hitboxes, 2026-12-19, and MV-17 |

## Sprite Sizes

Everything keeps the ratio the original has between the player, the bosses and the shots. The rules come from the recreation's client (the owner's study of its code, 2026-12-19): one cell of an 8x8 sheet is drawn 0.1 tiles wide at Size 100, and one cell of a 16x16 sheet 0.05 tiles. Recordings measured the same within 0.5% ([dancers-footage.md](dancers-footage.md#sizes)). They replace the constants 1057, 2079 and 1018 that the first screenshot gave.

| What | Rule |
| ---- | ---- |
| A shot from an 8x8 sheet | `pixelsPerTile = 1000 / Size` |
| A shot from a 16x16 sheet | `pixelsPerTile = 2000 / Size` |
| A character | `cellsPerTile = 1000 / Size`, counted in the original's cells |

`Size` is in the object XML: on the projectile for a shot, on the object for a character. Miko, Kaguya and Genji all have `Size` 140 on the same 16x16 sheet, so all three use 7.14. Umi has 130 on a 32x32 sheet; A1 checks whether the character rule holds for that sheet, and what it gives against her present size.

1. **Crop first.** Cut a sprite to its opaque cells before its width in tiles is calculated.
2. **One drawing, many sizes.** The three dancers and their helpers use 141 combinations of drawing and size. Store one appearance for each combination that is really fired, with the same pixels and its own `pixelsPerTile`.
3. **A redrawn boss keeps the original's height.** If our grid has another number of rows, use `cellsPerTile = our rows / (the original's opaque rows / 7.27)`.
4. **The hit area follows its own rule.** A shot hits by MV-16, whatever its drawing. A struck boss follows MV-17: her struck area is exactly the extract's 2.0 x 2.0 tiles centred on her position, and for the three dancers a test for exactly that area replaces the 35% rule of `looks.test.ts`. The sprite is not resized to fit it.
5. **Invisible shots stay invisible.** A drawing named `Invisible` or a `Size` of 0 is not given a sprite. The sheet says what the shot is for.
6. **Prove it.** A test holds a table of each shot's sheet and `Size`, typed from the XML, and checks every `pixelsPerTile` within 1%. In step 4, one comparison image for each dancer shows the player, the boss and each of her shots at the game's scale. Measure them in pixels: each ratio to the player's width is within 5%, or one pixel, of the calculated one. If one is off, correct its number and never its pixels.
7. **The ratio wins over taste.** A shot that looks too small or too large stays as calculated and is listed in the final report.

## The Phases

A lantern phase lasts 60 s and a damage phase 46.4 s on the clock (43.5 s until A2 corrected it), or half of that when the player does what the phase asks. The kinds alternate while both remain, and the finale comes last. Miko's finale (MV-17) carries the conditions of all three dancers.

| # | Miko | Kaguya | Genji |
| - | ---- | ------ | ----- |
| 1 | Beauty is Solitary (lantern), **done** | Rhythm of an Empty Heart (lantern) | Unyielding Water on Stone (lantern) |
| 2 | Nature's Cycle (damage) | Thunder Dome (damage) | Bursting Fountain (damage) |
| 3 | Vestiges of Bygone Seasons (lantern) | Chorus of Thundering Drums (lantern) | Torrent of Memories (lantern) |
| 4 | Falling Petals (damage) | Lightning Rod (damage) | Crashing Waves (damage) |
| 5 | Life's Everlasting Bloom (lantern) | Sonic Projection (damage) | Downpour on the Barren Fields (lantern) |
| 6 | Floral Burst (damage) | Unfaltering Drums (damage) | Converging Tides (damage) |
| 7 | Youthful Spring (damage) | Light within the Storm (finale, lantern) | Surging Rapids (damage) |
| 8 | Beauty is Solitary again (finale, lantern, titled "Finale", MV-17) | - | Tears in the Rain (finale, lantern) |
| Clock | 425.6 s | 365.6 s | 425.6 s |

That is 22 phases to port: 6, 7 and 8, plus Miko's finale. The finales are counted as 60 s. If A2 finds another length, the sheet's value is used and the clock totals follow.

## Units

### A1 - Review Umi's Four Phases

Writes only `docs/exalted-sanctum/umi-review.md`.

1. Compare every `umi-` shot's damage, conditions, speed, acceleration, range and turn with the RealmEye page and with Umi's 25 shots in the extract's object XML.
2. Compare the timing, angles and positions of Procession, Rage, Remembrance and Finale with Umi Practice and Umi Simulator, as `docs/mechanics.md` and `docs/orrery/` record them. The extract has **no** attack patterns for this fight, so it cannot settle a timing.
3. Compare her size and her shots' sizes with "Sprite Sizes".
4. Take screenshots of each phase on the paused clock and compare them with the wiki's description.
5. Give each row one label: **matches**, **wrong** (a source for this fight, a recording of it or the owner gives another value) or **owner's choice** (the sources disagree or are silent). The label **known** was removed on the owner's instruction (MV-13): a document of ours that explains a difference does not excuse it.

**Accepted when** every `umi-` shot and every attack of the four phases has a row with our value, each source's value and a label, and no row states a value without naming its source.

### A2 - Phase Sheets And Engine Check

One agent for each dancer, each writing only `docs/exalted-sanctum/sheets/<miko|kaguya|genji>.md`. The orchestrator then writes `docs/exalted-sanctum/engine-gaps.md` from the three.

A sheet has one section for each phase, read from the script and not only from the dungeon document:

- a row for each fire: shooter, shot, count, gap, period, first, angle, place;
- how the boss and the lantern move, and which variant MV-5 gives the phase;
- each shot converted with `tools/exalted-sanctum/convert_shot.py`, with its sheet, its `Size`, its calculated `pixelsPerTile` and its wiki image;
- for each row, the engine field that expresses it, or **gap**.

`engine-gaps.md` lists each gap once: the phases that need it, the nearest data-only way and what that loses, the smallest engine change, and what MV-10 decides.

#### Suspected Gaps

These come from reading the dungeon document. None is proven yet.

| Suspected gap | Phases |
| ------------- | ------ |
| Lightning that runs along a line from a random or moving start | Lightning Rod, Sonic Projection, Rhythm of an Empty Heart, Light within the Storm |
| Long fixed lists of angles or of pauses between shots | Falling Petals, Surging Rapids, Unyielding Water on Stone |
| Random pauses between shots | Vestiges of Bygone Seasons |
| Walls with holes, some attached to a moving boss | Crashing Waves, Downpour on the Barren Fields |
| Helpers that appear where the boss is, or at a random corner | Thunder Dome, Bursting Fountain, Youthful Spring |
| An attack that fires only when the player is in front of it | Crashing Waves |

The Stunned condition of Sonic Projection does not exist in this game. It is left out and recorded as a difference.

**Accepted when** all 21 phases have a sheet (Miko's in the first pull request, Genji's and Kaguya's in the second), every row names an engine field or a gap, and every gap has a data-only way, an engine change and a decision.

### B - Shared Foundation

1. Build the engine changes MV-10 allows and those of MV-17 (E15, E17, the corner rule; the body offset of MV-11 is built but unused), each with a failing test first and its documentation in `docs/mechanics.md`.
2. Add every converted shot the sheets fire to `projectiles.json` and `projectile-appearances.json`, with pixel grids copied through the `wiki-sprites` skill and sizes from "Sprite Sizes". Name them `miko-`, `kaguya-` and `genji-`, and add the last two to the edge clamp in `projectile-textures.ts`.
3. Update the "Licence And Provenance" section of the porting guide to MV-9.

If Chrome or the wiki cannot be reached, copy the pixels from the extract's sprite sheets, which matched the wiki cell for cell for Miko's shots, and record that the wiki comparison was not done.

**Accepted when** each engine change has a test that fails without it, existing encounters keep their rules versions and fingerprints, the size test of "Sprite Sizes" passes for every added shot, and each shot's damage, conditions and range equal its wiki row or the difference is recorded.

### C1 - Miko, Seven More Phases

Owns `enemies/miko-*.json`. Adds phases 2 to 8 (phase 8 is the finale of MV-17), gives her the 2.0 x 2.0 struck area of MV-17, and raises `surviveSeconds` to the clock total and `rulesVersion` to `dancer-miko-paladin-v2`, once for the whole unit.

### C2 - Genji, Eight Phases

Owns `enemies/genji-*.json`. A new encounter, `sage-genji`, in the existing `moonlight-courtyard` arena, with a sprite from the `house-sprite` skill.

### C3 - Kaguya, Seven Phases

Owns `enemies/kaguya-*.json`. A new encounter, `drummer-kaguya`, in the same arena, with a sprite from the `house-sprite` skill.

### Rules For C1, C2 And C3

- **One phase at a time**, with a commit after each, because a boss's phases share one file.
- **Each phase has a simulation test** that compares the running fight with the sheet's numbers, typed into the test and not read from our data. The lane writes one browser spec, which runs in step 6.
- **Check that it can be dodged**, with the throwaway test described in the porting guide. If it cannot, look for a porting mistake first. If the port is right, keep the source's values and report it.
- **Record every difference** from the source in `moonlight-village.md`, in the lane's own section, with its reason. A difference is allowed only when the engine lacks the means, a decision above asks for it, or the game's scope rules it out.
- **Do not change the engine.** A gap found late takes the data-only way and is recorded.

**Accepted when** (judged for C1 in the first pull request, for C2 and C3 in the second) every phase of the lane is in the table's order, each fire of its sheet is either tested or recorded as an allowed difference, the encounter clears at its clock time, and the steps of the porting guide's "Adding A New Encounter" are done.

### C4 - Umi Fixes

Owns `enemies/umi-*.json` and the `umi-` shots. Changes every row A1 labelled **wrong** and nothing else, with one new rules version for all of them. If there is none, the unit is dropped.

**Accepted when** each row labelled **wrong** has a test with the source's value, and no other value changed.

### D - Join And Look

1. Join the lanes one at a time. Part one (first pull request): C4, C1. Part two (second pull request, on `implement/moonlight-village-2`): C2, C3. Keep both sides' lines, raise the counts (the all-bosses medal becomes Thirteen Crowns with Genji and Fourteen with Kaguya, both in the second pull request), let the fingerprint tests print the new hashes, and run the counting and fingerprint tests.
2. Make the comparison images of "Sprite Sizes" and correct every size that is off.
3. Take a screenshot of each phase of the bosses in the pull request (Miko's and Umi's changed phases in the first, Genji's and Kaguya's in the second) at two or more times, into `app/moonlight-shots.local/`. The orchestrator looks at every one and has what is plainly wrong fixed: a hidden boss, a wrong or missing sprite, a shot pointing the wrong way, an empty phase.
4. Update `Changelog.tsx`, `docs/mechanics.md` and `docs/itch-io/description.html` once for each pull request: a boss's documents, medals, Changelog and itch.io text go into the pull request that has the boss.

**Accepted when** (judged in both pull requests, for the bosses present) the joined branch holds every lane of its part, the size measurements are recorded in `moonlight-village.md` and within their limits, and every phase has its screenshots.

## Who May Touch What

| File | Who |
| ---- | --- |
| Engine code, `arena.json`, `projectile-textures.ts` | B only |
| `projectiles.json`, `projectile-appearances.json` | B; afterwards a lane may change only entries with its own prefix |
| `enemies/<dancer>-*.json`, the lane's tests and its section of `moonlight-village.md` | that lane only |
| `data.ts`, `encounter.json`, `difficulties.json`, both fingerprint files, `looks.ts`, `pixel-art.json`, `bossCards.ts`, the counting tests, `medals.ts` | each lane adds its own lines; D resolves the conflicts |
| `Changelog.tsx`, `docs/mechanics.md`, the itch.io description | B for its engine changes, then D |

Only one agent uses Chrome at a time: A1 in step 1 and B in step 2.

## The Pull Request And The Final Report

Each of the two pull requests follows the repository's template. It says what a player sees, lists the differences from the source and the checks with their real results, and leaves "Independent review" open. Keep one commit for each phase, so that it can be reviewed commit by commit.

The final report gives: both pull requests, how to open each boss, the folder of screenshots, the critic's verdict and its number of rounds, the checks, the decisions taken during the run, the sizes that look odd, and Umi's **owner's choice** rows.

## Progress

The orchestrator fills this in during the run.

| Unit or phase | State | Commit | Decisions taken and notes |
| ------------- | ----- | ------ | ------------------------- |
| A1, first version | rejected by the owner | 59f4e18 | It compared Umi with our own notes, not with the sources. The owner reports many differences from the real fight: sprite and hitbox sizes, shot angles, cadence, and more cage rings in Rage than the real fight has |
| A1, second version | done | 529d4d8 | Two Opus studies: the wiki and both fan games read first-hand, and recordings of the real fight (`umi-footage.md`). Nothing is read as known (MV-13) |
| A1, sources | done | 2e53d22 | 46 differences, all 41 shots and 60 attacks labelled. Where MV-14's order disagrees with the review's, MV-14 wins |
| A2 Miko, Kaguya, Genji | done | afe5f42, a7be418, 84f938d | Opus derived every number again: 83, 82 and 69 fires. Damage phases are 46.4 s, so the clock totals above changed |
| Engine gaps | done | - | [engine-gaps.md](engine-gaps.md): five engine changes (E1 shared random place, E2 player in front, E3 body offset, E19 rest between phases, E18 exact hit square), fifteen data-only ways. The hit area is the extract's exact square (MV-16). The rests do not add to the clock totals above, because the survive clock stands still during a rest; the real fight is longer by 39.1 s for Miko, 33.7 s for Kaguya and 39.1 s for Genji (5.4 s after a lantern phase, 5.2 s after a damage phase, 7.3 s before the finale) |
| A1, recordings | done | c170754 | Two 1080p60 recordings; nearly every row on which the fan games disagreed is settled |
| B, engine (E1, E2, E3, E19) | done | 799c30f on lane/foundation | Miko's corner can come twice in a row, which her script avoids: a difference |
| B, shot drawings | done | 2cdf24e on lane/foundation | - |
| B, shots | done | 813d591 on lane/foundation | 173 entries, checked against the object XML |
| B, exact hit square, arena height, Miko v2 | complete | 8fdbca5, merged | - |
| C4 study and build specification | done | 1500fdb | umi-review.md rewritten with new row numbers; umi-build-spec.md |
| C4 Umi fixes | complete | 2fd0f35 to 2ae8296, merged as fb65d8f | Nine `fix(umi)` commits: room, rest and Rage third, cage rings, shot sizes, Procession, Remembrance, Rage, Finale. Rules version `kitsune-umi-paladin-v7`. 288 s of clock |
| C1 Miko, phases 2 to 8 | complete | 5fe4392 to 0f1567d (merged d83081f), 68c528d, 10a0384, 1bb8acd (merged 3b847a2), f653576 | All eight phases, 425.6 s of clock, `dancer-miko-paladin-v2`. Each phase has its simulation test; `dancer-miko-fight.test.ts` holds the whole fight |
| C2 Genji, phases 1 to 8 | complete | up to bf6be5c (lane/genji), merged in `implement/moonlight-village-2` | All eight phases, 425.6 s of clock, `sage-genji-paladin-v1` (never on main). 7.3 s of rest before the finale. Spin per appearance from the extract (`shot-spin.test.ts` lists all 31 appearances, the still ones too); Bubble's three random pictures not built (looks only, E16). `sage-genji-fight.test.ts` holds the whole fight |
| C3 Kaguya, phases 1 to 7 | complete | up to 2121bce (lane/kaguya), merged in `implement/moonlight-village-2` | All seven phases, 365.6 s of clock, `drummer-kaguya-paladin-v1` (never on main). 7.3 s of rest before the finale. Three shots no attack fired and one appearance were removed. Spin per appearance from the extract (`shot-spin.test.ts` lists all 29, the still ones too); Long Lightning's two random pictures not built (looks only, E16). K-29 flies north at 10 tiles/s (the client reads a missing `Speed` as 100). `drummer-kaguya-fight.test.ts` holds the whole fight |
| D, step 4, second pull request | done | - | Changelog, itch.io description, `docs/mechanics.md`, the boss cards and the medal (Fourteen Crowns) for Genji and Kaguya |
| Arena height | decided | - | `moonlight-courtyard` becomes 19 tiles tall, as the extract's floor. It changes Miko's fingerprint, so it is made right after B, before the lanes start, together with C1's bump to `dancer-miko-paladin-v2`. C1 also corrects what its sheet found in Beauty is Solitary |
| Decision taken in the run | decided | - | Umi and her lantern stay visible and idle during a rest (engine change in C4), because they are helpers of a hidden controller and would otherwise vanish for 4.5 s |
| Decision taken in the run | decided | - | The test that a shot hits where its pixels are drawn is kept for the engine's rule, although no Umi shot uses that rule any more |
| Dancers' footage study | done | 03e1842 | All 21 phases seen. It disagrees with the extract's choreography in about 20 places and measures the size constants as 1000, 2000 and 1000. MV-14 keeps the extract; decisions 4, 22 and 23 of owner-decisions.md |
| MV-17: exact clock, walls, corners, finale, struck area | done | fc3c5d7, cca81ca, 23407e4, 1bb8acd, f653576 | Lantern clock 5/3 and 10/9 (E17), `ignoresWalls` (E15), `neverRepeats` (E21), the finale, the 2.0 x 2.0 struck area |
| MV-19: edge, scale, feet | done | 991e104, 2c9ea8c, ef3c09e | A shot on the edge misses; `pixelsPerTile` 1000 / Size and 2000 / Size; the boss is drawn with its feet 0.5 tiles below its position |
| Decision taken in the run | decided | b1120ba | A phase-level helper may stay through its owner's sub-phases (`staysThroughSubPhases`): Miko's lanterns |
| Decision taken in the run | decided | 812b5d7 | The lantern's Healing does not reach a Sick player (`sickBlocksHealing`), as the recreation's server does. Miko is Sick in every lantern phase, so nothing heals there |
| Decision taken in the run | decided | f90df7a | A helper whose phase ends on the survive clock rests together with the primary, for its own `restSeconds` (Miko's walkers) |
| Decision taken in the run | decided | - | C4: rows 34, 38 and 39 of umi-review.md are built, because the extract gives their values (MV-14): the scythe spins 239 degrees a second, each star keeps one of four colours, the trail shots run through ten pictures. The 17 other rows labelled wrong are differences left out, each with its reason in umi-review.md (an owner's open choice with its number, MV-2, or MV-10); none is called right, and row 50, the fog, is an unbuilt feature listed for the owner |
| Decision taken in the run | decided | - | Spin belongs to the drawing: the extract's `Rotation` is on the shot's object, so `spinDegreesPerSecond` moved from the `linear` and `accelerating` motions to the appearance (57295.78 / `Rotation` degrees a second, clockwise, heading + offset + spin x age; the recreation's client, CombatSystem.cs, ShotTurn). The motion field is gone; the hit area no longer turns; Umi, Miko, Genji and Kaguya appearances carry it |
| Decision taken in the run | decided | - | Miko's Energized, the 3 s of Healing after a lantern phase (at most 60 HP), the fog outside and the previous dancer in damage phases are not built; they are recorded in `moonlight-village.md` and `owner-decisions.md` |
| D, step 1 | done | fb65d8f, 3b847a2 | Part one joined: C4, then C1 |
| D, step 4, first pull request | done | 2201773, ee62089, 828004a | Changelog, itch.io description and `docs/mechanics.md` for Miko and Umi. Nothing a player reads announces Genji or Kaguya |
| D, step 3, screenshots | done | - | Taken into `app/moonlight-shots.local/`, on the graphics card and in software; the spin change has two more pictures in `spin/` |
| Decision taken in the run | decided | c0bb286 | What a leaving minion spawned rests and leaves only with a phase that has a rest; without one it lives on (Orrery's stars) |
| Decision taken in the run | decided | c0bb286 | The primary's rest clears the pending hits: a staged shot in its first stage whose next stage does damage is removed, unless its stage ends on that step (the script runs pending actions before EndPhase) |
| Decision taken in the run | decided | c0bb286 | `chasesCirclingPoint` on `orbit`: off the circle the dancer walks toward the point that keeps turning, as the script's `Follow` does |
| Critic, fourth round | approved | c0bb286 | The critic approved this branch at c0bb286; the gates are next |
| Step now | done | - | The critic approved at 529d4d8 and the spin change (16f281a, 2a2fc7e) is checked (`vitest` on `src/game`, `src/research`, `src/ui`, `tsc -b`, `oxlint`); the gates of the first pull request (`npm run verify`) ran there; this branch's run is the full `vitest` run, `tsc -b` and `oxlint` of the last commit |
