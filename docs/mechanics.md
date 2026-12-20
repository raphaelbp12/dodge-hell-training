# Vertical Slice Mechanics Contract

Status: complete under delegated decision-making on 2026-10-24; ready for user review. No application implementation is authorized by this document alone.

Initial encounter/preset rules version: `crystal-worm-child-head-paladin-v1`.

Current implementation: `crystal-worm-child-head-paladin-v3`. The user explicitly approved promoting **Load selected values** to normal defaults on 2026-10-25. See [Selected V3 Defaults](#selected-v3-defaults) for that override and [Implemented V2 Handoff](#implemented-v2-handoff) for unchanged behavior, presentation policies and acceptance limits. Earlier sections preserve dated historical evidence.

## Selected V3 Defaults

**User-defined, 2026-10-25:** the previously saved screenshot values are now the normal, scoring-eligible configuration. Player/head dimensions are 1.25x1.25 tiles, with matching enabled by default; six emitters, offset 0.35 tiles, phase zero, clockwise rotation 45 degrees/s; eleven shots per emitter at 0.19-second intervals, 3-second cooldown after the last shot and 2-second initial cooldown. Projectiles retain their pointed hexagon at 1.45x0.65 tiles, deal 160 HP before defense, move at 8 tiles/s, reverse once at 1.5 seconds and expire at 3 seconds. This supersedes prior debug-only restrictions for these specific defaults, not other debug options.

These are selected trainer values, not externally verified ROTMG dimensions or timings. Historical v2 screenshot geometry and its geometry-derived reversal/lifetime remain recorded below but no longer supply active body dimensions or projectile timings. The existing 60 Hz scheduler fires each scheduled shot on its first eligible fixed tick; 0.19 seconds is not an integral tick count. No sub-tick clock or changed collision policy was introduced. Pursuit speed, spawn, arena, Paladin stats, once-per-shard hits and lifetime-only expiration are unchanged.

Normal attempts use `crystal-worm-child-head-paladin-v3`; previous rules versions remain in history but do not contribute to the v3 best. Loading already-default values is scoring eligible. God mode, center chasing, disabled size matching or numeric deviations still taint the current attempt until a fresh default Start/Retry. Reset restores the selected v3 defaults rather than the historical v2 preset. No release/publication verification is implied by this local change.

Research/access date: 2026-10-24.

## Authority And Evidence

Read alongside the [implementation plan](../implementation-plan.md) and [original draft](../first-draft.md). Subsequent explicit user decisions take priority over the original draft. This document does not authorize scaffolding or gameplay implementation.

Labels used throughout:

- **User-defined**: explicitly requested or approved by the user; binding for this trainer, but not independently verified ROTMG behavior.
- **Verified**: supported by readable source content obtained during this research. This establishes what the cited wiki says, not independent validation of the current game client; contradictions and article age remain relevant.
- **Unknown**: not established by accessible evidence or user approval.
- **Proposed**: a recommendation awaiting approval, not a default that implementers may silently use.
- **Conditional derivation**: arithmetic under stated assumptions, not evidence that the assumptions match ROTMG.
- **Delegated decision**: selected by the agent after the user authorized autonomous decisions for later review. Binding for implementation unless changed by the user, but not an explicit endorsement of each individual value or proof of ROTMG fidelity.

### Source Access Log

Initial fetch requests and the first browser attempt returned only `Just a moment...`. On a later attempt on the same date, the VS Code browser rendered the articles successfully. Read the browser's accessibility snapshot or rendered body text, not the initial fetch response; retain the captured snapshot when a tab becomes unavailable. No challenge bypass was attempted. The log distinguishes original failures from successful browser follow-up.

| ID  | Attempted URL                                          | Intended evidence                                               | Result on 2026-10-24                                                                          |
| --- | ------------------------------------------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| S1  | https://www.realmeye.com/wiki/crystal-worm-child       | Head attack, shard stats/range/return behavior                  | Browser read succeeded; article labels last update Aug 2019                                   |
| S2  | https://www.realmeye.com/wiki/paladin                  | Starting stats and level-up gain distributions                  | Browser read succeeded; article labels last update Sep 2025                                   |
| S3  | https://www.realmeye.com/wiki/character-stats          | Movement, defense, vitality, health, collision rules/references | Browser read succeeded                                                                        |
| S4  | https://www.realmeye.com/wiki/sword-of-acclaim         | Candidate sword reference; tier/bonuses not established         | Blocked                                                                                       |
| S5  | https://www.realmeye.com/wiki/ravenheart-sword         | Alternate candidate sword reference                             | Browser read succeeded: T8, not requested T10; item navigation identifies T10 Archon Sword    |
| S6  | https://www.realmeye.com/wiki/desolation-armor         | Candidate armor reference                                       | Browser read succeeded: T9, not requested T10; item navigation identifies T10 Vengeance Armor |
| S7  | https://www.realmeye.com/wiki/seal-of-the-divine       | T4 seal passive bonuses                                         | Browser read succeeded: T4, +3 DEX on equip                                                   |
| S8  | https://www.realmeye.com/wiki/ring-of-exalted-health   | Candidate health-ring reference; tier/bonuses not established   | Blocked                                                                                       |
| S9  | https://www.realmeye.com/wiki/vital-combat             | In-combat trigger, duration, healing changes                    | Browser snapshot read succeeded; threshold descriptions conflict                              |
| S10 | https://www.realmeye.com/wiki/controls                 | Candidate controls URL                                          | Browser revealed missing page; links to S12                                                   |
| S11 | https://www.realmeye.com/wiki/ring-of-paramount-health | T4 health ring passive bonuses                                  | Browser read succeeded: T4, +100 HP and +20 MP                                                |
| S12 | https://www.realmeye.com/wiki/controls-and-commands    | Correct controls article                                        | Browser read succeeded                                                                        |
| S13 | https://www.realmeye.com/wiki/archon-sword             | Correct T10 sword                                               | Browser snapshot read succeeded: T10; no passive On Equip bonus listed                        |
| S14 | https://www.realmeye.com/wiki/vengeance-armor          | Correct T10 heavy armor                                         | Browser snapshot read succeeded: T10, +22 DEF on equip                                        |

Candidate item URLs are research leads, not a claim that those items match the requested tiers. S5's navigation identifies Sword of Acclaim as T12, not T10; S11 identifies Ring of Exalted Health as T5, not T4. S6 records that Desolation Armor changed from T10 to T9 in Nov 2024. Use current item-tier evidence, not remembered names. S13/S14 establish the correct T10 items and listed bonuses.

Browser access now resolves most of the original access gap; the user need not supply screenshots for articles already read. Continue through correct linked references for remaining gaps. Label user-provided evidence by provenance; do not present it as independently accessed. Use official linked references when available and note version differences. Do not substitute an old private-server implementation for current ROTMG rules without explicit approval of that limitation.

## Confirmed Trainer Rules

All entries in this section are **user-defined**, not claims of external verification.

| Part                     | Contract                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Objective                | Endless survival against one Crystal Worm Child Head; repeat attempts for practice                                                 |
| Character                | Fixed average unpotted level-20 Paladin; identical stats every attempt                                                             |
| Loadout                  | T10 sword, T10 heavy armor, T4 seal, T4 health ring; passive bonuses only                                                          |
| Excluded actions         | Player cannot attack or activate the seal                                                                                          |
| Visible attributes       | Health, vitality, speed, defense                                                                                                   |
| Movement                 | WASD by default, changeable (plan V63); derived speed and approved diagonal/collision rules below                                  |
| Arena                    | Circular; player at center, enemy near an edge; no shrinking or hazards                                                            |
| Enemy movement           | Slow pursuit of the player; enemy slower than Paladin                                                                              |
| Fidelity exception       | Pursuit is intentional; the draft's wiki quotation instead describes irregular wandering                                           |
| Emitters                 | Four, separated by 90 degrees; clockwise rotation; radial outward firing                                                           |
| Bursts                   | Four shots per emitter per burst group: 16 shards total; short intra-burst delays followed by cooldown                             |
| Moving emitters          | Sample emitter position/direction for every shot, not once for the entire burst                                                    |
| Initial attack state     | Cooldown, not an immediate shot                                                                                                    |
| Shard motion             | Initial velocity; one timed reversal; no stored origin or homing target; later enemy motion has no effect                          |
| Shard expiration         | Only when lifetime ends, never on collision, arena exit, or leaving the camera                                                     |
| Shard damage eligibility | Each shard hits the single player once at most; use per-shard `hasHitPlayer`                                                       |
| Camera                   | Player-centered; approved fixed north-up framing and provisional scale/zoom below; not a full reproduction of ROTMG camera options |
| Keys                     | Defaults: WASD movement; R immediate retry; O zoom out; P zoom in. Changeable in Options (plan V63)                                |
| Rendering                | Geometric placeholders acceptable; prioritize readable collision and depth ordering                                                |
| Records                  | Local attempt history/comparison; approved metrics and retention below                                                             |

## Paladin Preset: Evidence Gate

S2's current stat table supplies the following **verified wiki values**, excluding equipment and Exaltations. Its historical discussion describes older gains, so do not combine those with the current table.

| Required input                           | Unit                         | Current state                                                                                        |
| ---------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| Level-1 health, vitality, speed, defense | Stat points                  | S2: 200 HP, 23 VIT, 22 SPD, 1 DEF                                                                    |
| Level-up gains                           | Stat points per level        | S2: +25 HP, +1 VIT, +1 SPD, 0 to 1 DEF; DEF probabilities not stated                                 |
| Published average level-20 base stats    | Stat points                  | S2: 675 HP, 42 VIT, 41 SPD, 10 DEF                                                                   |
| Base stat caps                           | Stat points                  | S2: 800 HP, 60 VIT, 55 SPD, 30 DEF; no cap reached by the stated unpotted gains                      |
| T10 sword                                | Relevant passive stat points | Archon Sword, T10 (S13); no passive stat bonus listed; no attacks in this slice                      |
| T10 heavy armor                          | Relevant passive stat points | Vengeance Armor, T10: +22 DEF (S14)                                                                  |
| T4 seal                                  | Relevant passive stat points | Seal of the Divine: +3 DEX (S7); none of the four trainer stats; activation excluded                 |
| T4 health ring                           | Passive stat points          | Ring of Paramount Health: +100 HP, +20 MP (S11); mana excluded from this slice                       |
| Fractional-average rounding rule         | Stat points                  | Delegated decision: use S2's published integer average, not a reconstructed random-stat distribution |

### Average Methodology

There are 19 transitions from level 1 to level 20. For deterministic gains, add 19 times the gain to the starting stat. For a randomized stat, a mathematical expectation would require probability-weighted outcomes and applicable caps. The source does not establish the DEF probabilities. This fixed-preset trainer therefore uses S2's published integer averages directly and does not implement a random leveling system.

**Delegated decision:** use the published integer average of 10 base DEF, then add equipment. This supersedes the earlier proposal to reconstruct and floor an expected random DEF value. No additional base-stat rounding is necessary; do not invent gain probabilities.

For the read table, 200 + 19 \* 25 = 675 HP, 23 + 19 = 42 VIT, and 22 + 19 = 41 SPD. If DEF gains are equiprobable 0/1, the unrounded expected DEF would be 10.5 and flooring yields the published 10. The page does not prove that probability distribution or its average-rounding policy. A smaller, source-grounded alternative is to adopt its published integer average of 10 DEF explicitly as the fixed trainer preset, without implementing random stat rolling.

### Final Equipped Preset

These are derived from published integer averages and verified listed item bonuses. Under the user's delegation, adopt this preset with no pets, Exaltations, enchantments, consumables, or active buffs. These exclusions are trainer scope decisions, not assumptions about the user's actual ROTMG account.

| Primary stat | Published level-20 base | Relevant equipment                          | Equipped total |
| ------------ | ----------------------- | ------------------------------------------- | -------------- |
| Health       | 675 HP (S2)             | +100 HP from T4 ring (S11)                  | 775 HP         |
| Defense      | 10 DEF (S2)             | +22 DEF from T10 armor (S14)                | 32 DEF         |
| Speed        | 41 SPD (S2)             | No listed relevant bonuses (S7/S11/S13/S14) | 41 SPD         |
| Vitality     | 42 VIT (S2)             | No listed relevant bonuses (S7/S11/S13/S14) | 42 VIT         |

For this preset, ordinary defense-reduced damage from a raw 160 shard is max(160 - 32, 16) = 128 HP. The approved 1.5 tiles/second pursuit is slower than the resulting approximately 7.061333 tiles/second player speed. The delegated combat rule below gives floor(15 + (32 - 15) \* 0.75) = 27 as the combat trigger. The 128-HP damage of this shard qualifies for combat.

Do not implement mana, attack speed, damage dealt, inventory management, or ability effects for completeness. Record unused equipment facts only when they explain why a slot does not affect this training preset.

## Derived Rules: Evidence Gate

| Rule                        | Required specification                                                | Status/source target                                                                                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Player speed                | Tiles/second as a function of speed stat                              | S3: 4 + 5.6 \* SPD / 75; at 41 SPD, about 7.061333 tiles/second; use this primary expression, not the page's approximately rearranged equality                                                        |
| Incoming damage             | Defense subtraction and minimum                                       | S3: subtract DEF, with damage at least 10% of raw damage; delegated integer rounding below; no piercing projectiles in this slice                                                                     |
| Health regeneration         | HP/second as a function of vitality                                   | S3: 2 + 0.2407 \* VIT; at 42 VIT, 12.1094 HP/second; delegated integration below is not a claim about exact client ticks                                                                              |
| In-combat regeneration      | Reduction                                                             | S9: VIT/WIS regeneration operates at 50%; at 42 VIT, 6.0547 HP/second                                                                                                                                 |
| In-combat duration          | Seconds                                                               | S9: max(1, 7 - 0.04 \* VIT - exaltation reduction); at 42 VIT with zero reduction, 5.32 seconds                                                                                                       |
| Combat trigger              | Threshold, rounding, refresh                                          | S9 examples/table give DEF breakpoints 15/35/65/125; delegated rule below resolves the contradictory prose and defines equality/refresh                                                               |
| Player/projectile collision | Shapes, dimensions in tiles, position anchors, overlap/crossing rules | Authentic sizes unknown; user-approved provisional circles below, tested with swept relative-motion crossings                                                                                         |
| Camera                      | Source controls versus trainer scope                                  | S12 lists Q/E rotation, Z angle reset, X centering toggle, R Nexus escape and O options; trainer intentionally retains approved fixed rotation and R/O/P overrides; numeric scale remains provisional |

Keep source-derived formulas separate from trainer decisions. Do not replace these documented rules with remembered formulas or expand to status effects, abilities, or piercing behavior outside this encounter.

S9's worked examples give triggers 12 at DEF 12, 22 at DEF 25, 35 at DEF 45, and 48 at DEF 77. Its prose also describes differing bracket boundaries and an initial value of 1, so do not claim the entire article is internally consistent. The following delegated decision selects the worked-example interpretation; it does not independently verify the game client.

### Final Damage And Combat Rules

The user delegated the remaining decisions for later review on 2026-10-24. Adopt these explicit trainer rules:

1. Inputs are finite, nonnegative raw damage and DEF. For positive raw damage, damage received is `ceil(max(rawDamage - defense, rawDamage * 0.1))`. Zero raw damage receives zero damage. This ceiling policy is a trainer approximation; S3 establishes the reduction/minimum but not its rounding.
2. Compute the combat trigger by summing DEF contributions: first 15 DEF at 1.0, next 20 at 0.75, next 30 at 0.5, next 60 at 0.25, and any remaining DEF at 0. Floor the sum and clamp to the inclusive range 1 through 60. At 32 DEF, the trigger is 27 HP.
3. Each newly registered shard hit whose post-defense damage is at least the trigger enters or refreshes combat to `max(1, 7 - 0.04 * vitality)` seconds. For 42 VIT, this is 5.32 seconds. Subthreshold hits do not enter or refresh combat. There is no global hit immunity.
4. At each health update, apply that update's collisions/damage in stable projectile spawn order before regeneration. A qualifying hit resets the timer before regeneration integrates that update's elapsed time. Stop on lethal damage; no later hits or regeneration can resurrect the player. Death time is the simulation tick applying the lethal hit.
5. Integrate regeneration by simulation time, retaining fractional HP internally: `2 + 0.2407 * vitality` HP/second out of combat, half that in combat. When an update spans timer expiry, use the in-combat rate for the remaining timer portion and the out-of-combat rate for the rest. Clamp health to maximum. A fresh qualifying hit resets the timer before this split is computed.
6. Damage and regeneration are tick-resolved as described, not a claim of exact sub-tick ROTMG client ordering. Do not round regeneration every update. Display positive current HP rounded up in the HUD, without feeding display rounding back into gameplay; display zero when dead.
7. Retry starts at full health, out of combat, with no modifiers. No pets, Exaltations, enchantments, consumables, active buffs, or armor-piercing mechanics are part of this slice.

Regression cases: trigger values at DEF 0/12/15/25/32/35/45/65/77/125/126 are 1/12/15/22/27/30/35/45/48/60/60. At the fixed preset, a shard deals 128 damage, resets combat to 5.32 seconds, and regeneration rates are 12.1094 or 6.0547 HP/second. Tests must also cover damage exactly at the trigger, just below it, minimum damage rounding, combat refresh, partial-update timer expiry, health cap, and lethal damage before regeneration.

## Shard Range And Timing

S1's rendered attack table verifies the wiki-listed **160 damage**, **8 tiles/second**, and **19.2 tiles range** for the head's boomerang shot. It also labels the shot as hitting multiple targets and passing through obstacles. This does not establish the range convention, exact reversal time, lifetime, or repeated-hit behavior against the same target. The article labels its last update Aug 2019; this is source verification, not proof of unchanged current-client behavior.

The following are **conditional derivations**, assuming constant speed, an instantaneous reversal, and equal outbound/return durations:

| Interpretation of 19.2 tiles | Outward distance | Reversal age | Lifetime    | Total path length |
| ---------------------------- | ---------------- | ------------ | ----------- | ----------------- |
| Total traveled distance      | 9.6 tiles        | 1.2 seconds  | 2.4 seconds | 19.2 tiles        |
| Outward distance only        | 19.2 tiles       | 2.4 seconds  | 4.8 seconds | 38.4 tiles        |

Neither interpretation is verified. Returning to the origin at expiry also requires equal time at equal speed; reversal by itself does not establish that equality. The trainer's approved straight-line reversal need not match every detail of the source game's boomerang implementation.

**Decision recorded 2026-10-24:** the user selected the total-traveled-distance interpretation provisionally: reversal age 1.2 seconds, lifetime 2.4 seconds, outward distance 9.6 tiles at 8 tiles/second. This remains an approved trainer approximation, not verified ROTMG range semantics, even after the table's damage/speed/range were read successfully. Replace provisional behavior only after reviewing new evidence with the user.

Implementation invariant once approved: split movement when a simulation step crosses reversal/expiry; detect collisions along traveled segments, including the return segment. A consumed hit does not stop motion or remove the shard. Death/retry ends or resets the session, not a new projectile-specific expiration rule.

## Proposed Encounter Tuning

The user approved every value in this section as **user-defined provisional tuning** on 2026-10-24. These are starting options for playtesting, not verified estimates of authentic ROTMG values. Keep them in named configuration with units. The heading retains the proposal's name to identify the table reviewed by the user.

| Parameter                 | Proposed initial value/rule                                                            | Rationale or constraint                                                  |
| ------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Arena radius              | 16 tiles                                                                               | Initial spacious practice arena; revisit with camera/range               |
| Spawn positions           | Player (0, 0); enemy (0, -13) tiles                                                    | Deterministic north-edge start, with a 3-tile center-to-edge margin      |
| Enemy pursuit speed       | 1.5 tiles/second, only if verified Paladin speed exceeds it                            | A provisional value, not a speed derived from the enemy wiki             |
| Enemy stop distance       | 1 tile between centers; no overshoot                                                   | Avoid coincident centers during slow pursuit                             |
| Body contact              | No contact damage, no entity body blocking                                             | Focus the slice on dodging shards; fidelity limitation if source differs |
| Boundary                  | Keep player/enemy collision extents inside arena; tangential movement remains possible | Avoid clipping sprites/colliders through walls                           |
| Player collider           | Circle, radius 0.25 tile, center at ground anchor                                      | User-approved provisional approximation, not verified source size        |
| Enemy collider            | Circle, radius 0.6 tile, center at ground anchor                                       | Boundary extent; not a damage source under proposed contact rule         |
| Shard collider            | Circle, radius 0.15 tile                                                               | User-approved provisional approximation, not verified source size        |
| Emitter radius            | 0.75 tile from enemy center                                                            | Clear separation from enemy placeholder                                  |
| Initial emitter phase     | 0 radians points east                                                                  | Deterministic; other emitters add quarter turns                          |
| Angular speed             | 45 degrees/second clockwise                                                            | Tuning candidate, not a fidelity claim                                   |
| Rotation during cooldown  | Continue                                                                               | Continuous pattern phase; reset phase on retry                           |
| Intra-burst interval      | 0.15 seconds                                                                           | Four shots at offsets 0, 0.15, 0.30, 0.45 seconds                        |
| Cooldown semantics        | 2 seconds from last shot to next group's first shot                                    | Next first shot is 2.45 seconds after previous first shot                |
| Initial cooldown          | 2 seconds after gameplay becomes active                                                | No shot during optional countdown; not an immediate opening volley       |
| Diagonal movement         | Normalize; opposite inputs cancel                                                      | User-approved trainer rule; not independently verified client behavior   |
| Death                     | End at the simulation tick that applies lethal damage; no regeneration resurrection    | Tick-based survival timing, not a wall-clock interval                    |
| Damage/regeneration order | Resolve shard hits, stop if dead, otherwise apply eligible regeneration                | Final Damage And Combat Rules define eligibility and integration         |

If the verified speed is at most 1.5 tiles/second, the pursuit recommendation is invalid and needs a new user-approved value. Do not silently clamp it or change the Paladin speed. Proposed collision sizes may substantially affect fidelity and must not be advertised as authentic.

## Simulation Timing And Movement Policy

**Delegated decision recorded during step 3.2 on 2026-10-24:** fixed-step frequency, catch-up limits, and movement update order had not been selected in step 1.1. Asked to approve a recommendation, the user delegated the decision for later review: "The user is not available to respond and will review your work later. Work autonomously and make good decisions." Adopt the following trainer policy; these are not independently verified ROTMG timing values or an explicit numeric endorsement by the user.

- Fixed step: 1/60 second (60 ticks/second), named `ENCOUNTER_CONFIG.simulation.fixedStepSeconds`.
- At most 8 ticks per supplied elapsed-time update, named `maxStepsPerUpdate`. Add the previous fractional remainder to supplied active time; execute available whole ticks up to that limit, discard excess whole ticks, and retain only the sub-tick remainder. Return discarded seconds explicitly. There is no delayed backlog, movement, or survival credit for discarded time.
- Count survival time from executed ticks only. Do not use wall-clock APIs inside simulation. The future Phaser/session adapter supplies active elapsed seconds and must not submit paused/hidden gaps for catch-up.
- Use the current sampled directional input for every tick executed by that update. Frame-schedule equivalence assumes the same per-tick input; arbitrary input changes sampled at different render times are not claimed to be equivalent.
- World axes are positive X east and positive Y south. Cancel opposite inputs independently, then normalize any remaining diagonal before applying the approved player speed.
- Move the player first, then let the enemy pursue the updated player position at its configured speed. Limit pursuit travel to the remaining distance above the 1-tile stop distance; if already within that distance, including coincident centers, do not push entities apart. Body overlap does not block movement or damage the player.
- Project an out-of-bounds candidate position radially onto the arena circle reduced by that entity's collider radius (15.75 tiles for the player; 15.4 for the enemy). This rejects outward motion while allowing tangential sliding. It introduces no contact response between entities.
- Use only a machine-precision allowance at tick boundaries to avoid losing a tick through floating-point rounding. Tests compare positions across schedules within 1e-9 tile and the retained remainder within 1e-12 second; these are numerical tolerances, not new gameplay tuning.

These choices establish the initial implementation of `crystal-worm-child-head-paladin-v1`; no earlier playable attempt/history implementation exists to compare against. Future comparison-breaking changes to the tick/movement policy require a reviewed rules-version bump, just like encounter tuning changes. Projectile scheduling, hits, regeneration integration, and session pause/retry transitions remain their separately requested steps.

## Proposed Camera And Session Policy

The user approved this entire table on 2026-10-24. Session policies are **user-defined**; camera scale, zoom, and rotation scope remain trainer choices rather than verified ROTMG behavior. The heading retains the proposal's name to identify the table reviewed by the user.

| Topic               | Proposed rule                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Camera anchor       | Exact player ground position centered in the gameplay viewport, including near the arena edge; do not clamp camera to arena bounds |
| Camera rotation     | Fixed north-up for this slice, no Q/E rotation; disclose this limitation if source fidelity would require rotation                 |
| Movement mapping    | W = world north, D = east, S = south, A = west; remains screen-aligned with fixed rotation                                         |
| Default world scale | 32 CSS pixels/tile at zoom 1, independent of device pixel ratio; provisional, not verified ROTMG scale                             |
| Zoom                | Minimum 0.75, maximum 1.5; each O/P press subtracts/adds 0.125; clamp at bounds; ignore held-key repeats                           |
| Zoom on retry       | Retain current zoom during the current app visit; reset encounter state but not viewing preference                                 |
| Resize              | Preserve pixels/tile and zoom; change visible world extent, not movement speed; no fit-entire-arena behavior                       |
| Countdown           | 3 seconds on Start; no countdown on R or results Retry to preserve immediate practice                                              |
| During countdown    | No simulation time, enemy rotation, pursuit, firing, or damage; health/positions at initial values                                 |
| Manual pause        | Escape toggles pause while playing; visible Resume action; R can restart from pause                                                |
| Focus loss          | Pause on blur/hidden; clear held inputs; require explicit resume; never advance/catch up hidden time                               |
| Timer               | Count only active simulated survival time, excluding countdown, pause, results, and discarded real-time gaps                       |
| R behavior          | One restart per press from active/countdown/paused/ended; ignore on home; clear held inputs                                        |
| Retry reset         | Reset health/combat state, spawns, inputs, projectiles/hit flags, rotation phase, burst/cooldown, elapsed time and metrics         |
| Results             | Survival duration, hits taken, compatible personal best, recent attempts; no composite skill score                                 |
| Aborted attempt     | R or Home before death discards the unfinished attempt; no record, no personal-best eligibility                                    |
| Death record        | Save once per attempt; immediate retry must not duplicate a result                                                                 |
| Comparison          | Only compare records sharing encounter/preset rules version; proposed zoom changes do not split records                            |
| Retention           | Keep latest 100 completed attempts total; personal best computed from retained compatible records, clearly labeled as such         |
| Storage failure     | Practice remains playable; no persistence guarantee when browser storage is unavailable                                            |

The retention proposal means a deleted old record can remove the retained best. If an all-time personal best is wanted, approve a separate durable per-version best record instead. Any pause/countdown/result policy different from this table needs an explicit replacement, not an implementation-time guess.

## Approval Checklist

Step 1.1 is complete using sourced values, prior explicit approvals, and the delegated decisions recorded below. This does not certify exact ROTMG fidelity or authorize automatically executing later steps.

- [x] Evidence: readable sources and dates recorded for Paladin stats, item identities/bonuses, movement, damage, regeneration, combat, and controls. Unverified details are replaced only by explicitly recorded trainer approximations or delegated decisions, not claims of source verification.
- [x] Paladin: adopt published integer averages and the calculated 775 HP / 32 DEF / 41 SPD / 42 VIT preset under delegation, excluding all listed extra modifiers. No random DEF distribution is assumed.
- [x] Shards: user selected the provisional total-path interpretation at the draft speed: reverse at 1.2 seconds and expire at 2.4 seconds. Source verification remains open.
- [x] Encounter: user approved the complete proposed tuning table provisionally, including collision approximations and conditional pursuit speed.
- [x] Camera: user approved framing, fixed rotation scope, provisional world scale, zoom bounds/increment/retention, and resize policy.
- [x] Session: user approved countdown, pause/focus behavior, death ordering, immediate retry/reset, and abort policy.
- [x] Records: user approved metrics, compatibility/versioning, latest-100 retention and best among retained compatible records, not a separately persisted all-time best.

### Approval Record

Recorded 2026-10-24 through the user's clarification answers:

- Source evidence: the user will provide excerpts/screenshots or another readable source. No new external mechanics were verified by this answer.
- Encounter: "Approve the table provisionally."
- Shard timing: "Provisional total path: reverse at 1.2 seconds, expire at 2.4 seconds."
- Camera and sessions: "Approve the table as proposed."

Research follow-up on 2026-10-24: the user suggested reading rendered VS Code browser pages. This succeeded for the enemy, Paladin, stats, Vital Combat, controls, and candidate equipment references; no replacement screenshots are needed for those readable facts. This is an access-method improvement, not new gameplay approval.

Final follow-up on 2026-10-24: when asked about the preset, combat, and health arithmetic, the user answered each question with: "The user is not available to respond and will review your work later. Work autonomously and make good decisions."

Under that delegation, the agent selected the published integer averages, calculated equipped preset, exclusion of extra modifiers, worked-example combat brackets, inclusive trigger/refresh, upward integer damage rounding, and fractional time-integrated regeneration specified above. These are decisions made under delegated authority, not explicit user endorsements of every individual number and not additional external verification.

The decision gate for step 1.1 is resolved. Retain the listed fidelity limitations for later review and tuning; change the rules version if subsequent changes invalidate comparisons. Stop after documenting/validating step 1.1. Run step 2.1 only when requested separately.

## Validation And Known Limitations

Step 1.1 was documentation-only: validate local links, required mechanics sections, evidence labels, source dates, conditional range/preset/combat arithmetic, approval checklist, and completed step status. That research did not authorize application code, a test harness, or bootstrap. Subsequent implementation and behavior checks are recorded separately in the implementation plan.

Known limitations, not implementation blockers: published stat averages do not establish the DEF roll distribution; the trainer uses the published integers instead. Vital Combat has inconsistent threshold descriptions; the trainer selects its worked-example interpretation. Authentic hitboxes, camera scale, client regeneration tick/rounding details, and shard lifetime are not established; approved or delegated trainer approximations cover them. Encounter tuning and camera/session policies retain earlier user approval. The equipped preset and final arithmetic are delegated decisions for later user review. No source gap is silently represented as current-client verification.

## Step 6.1 Technical Review

Reviewed on 2026-10-24. Technical checks passed; the user subsequently accepted the current implementation as recorded below. When initially asked about acceptance/tuning and test budgets, the user delegated autonomous decisions for later review. The agent selected five simulated minutes at each of 30/60/120 Hz, 60 seconds of browser play, and 25 consecutive retries, leaving all tuning unchanged. That initial delegation alone was not treated as personal playtesting or training-feel acceptance.

| Aspect               | Implementation compared with available evidence                                                                                | Review outcome                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Player speed         | 41 SPD yields approximately 7.061333 tiles/second using recorded S3 formula                                                    | Formula matches contract; browser movement/resize/zoom checks pass, not an independent client comparison                          |
| Camera               | Player-centered, north-up, 32 CSS pixels/tile at zoom 1; 0.75-1.5 zoom                                                         | User-approved provisional trainer scale and restricted rotation; S12 does not establish numeric scale                             |
| Rotation and cadence | Clockwise 45 degrees/second; four emitters with four shots at 0.15-second intervals; 2-second initial/after-last-shot cooldown | Matches user-defined provisional contract; S1's spiralling prose does not verify direction, angular speed, or exact cadence       |
| Shard return         | Speed 8, reversal at 1.2 seconds, lifetime 2.4 seconds, no stored origin/homing                                                | S1 reread confirms 160/8/19.2 and boomerang label; total-path interpretation and exact reversal/lifetime remain provisional       |
| Damage and recovery  | 128 HP after 32 DEF; combat trigger 27 HP for 5.32 seconds; regeneration 12.1094/6.0547 HP per second                          | Matches recorded S3/S9 formulas and delegated brackets, rounding, integration, and ordering; client tick fidelity remains unknown |
| Encounter scope      | Slow pursuit, circular arena, approximate circles, no contact damage, attacks, active seal, or other worm segments             | Intentional trainer scope; S1 describes irregular movement after only the head remains                                            |

S1 was readable again and still labels its update Aug 2019. The review does not independently verify the current ROTMG client. No stronger numeric evidence was established for authentic camera scale, hitboxes, rotation/cadence, or range semantics, so no replacement tuning was inferred.

The five-minute schedule test executes 18,000 ticks and 488 volleys (1,952 unique shards) at each schedule with equal final state, no dropped time, and a peak of 16 live shards. The lifetime (2.4 seconds) is shorter than the repeat period (2.45 seconds) of each of the four shot slots on four emitters, bounding live shards to 16. The browser soak samples this bound, lifetime, one canvas/handler, and ongoing simulation progress, then verifies 25 full resets on the same canvas and cleanup on Home.

The final full-suite soak recorded 59.9833 simulated seconds, no deaths, 16 peak shards, and 219 progressing samples during its 60-second budget. Its test-only animation-frame observer measured 3,601 frames, approximately 16.7 ms median/p95 and 16.8 ms maximum gap. These are one-machine headless Chromium observations, not guaranteed FPS or a heap/leak analysis. Separate browser tests cover real deaths, results, persistence/reload, and retry. All 194 unit tests, typecheck, lint, build, and 18 Chromium checks passed. Generated metrics/screenshots stay ignored under `app/test-results/`; the known large Phaser bundle warning remains.

**User acceptance recorded on 2026-10-24:** "let's approve for now what we have. I will make the adjustments later, after our full plan is implemented". Together with the recorded passing technical checks, this completes step 6.1. Current tuning is accepted for now; adjustment notes are deferred until after the full plan. Known trainer approximations remain provisional fidelity choices, not verified current-client behavior, and no independently observed user playtest is claimed. Rules version remains `crystal-worm-child-head-paladin-v1`; future approved comparison-breaking changes require a new version and corresponding tests. This acceptance does not automatically start deployment work.

## Approved V2 Contract - Step 8.1

Recorded 2026-10-25. This additive section defines the approved follow-up target, not implemented gameplay. It supersedes conflicting v1 tuning above only when the coordinated encounter is activated in step 10.1. Until then, the runtime remains `crystal-worm-child-head-paladin-v1`; all preceding source history, approvals and release evidence remain historical v1 records.

Authority: [the fixes decision record](fixes-plan.md#4-one-batch-decision-table) supplies Q01-Q20; [the follow-up answers](fixes-plan.md#77-follow-up-decisions-recorded---2026-10-25) supply R01-R05; [the selected calibration](fixes-plan.md#78-selected-leading-edge-calibration) supplies nominal measurements and their uncertainty. The [v2 archive](implementation-plan-v2.md#phase-8-revised-contract-and-geometry-approval) records their execution status and completed review gates. These are user-defined provisional trainer decisions, not new independent verification of ROTMG or permission to implement later steps.

### Decision Coverage And Provenance

| Approval  | Binding v2 decision and remaining precision                                                                                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q01       | Player, head and shard reference identities are confirmed; the head remains partly occluded.                                                                                                                                                                                         |
| Q02       | Derive approximate proportions from colored body measurements, not crop windows or forced equal sizes.                                                                                                                                                                               |
| Q03       | Use original simple art/code-generated shapes, not copied sprites. Source screenshot/crops remain local-only, ignored reference material outside runtime assets.                                                                                                                     |
| Q04       | Four emitters, eleven shots each: forty-four shards per group.                                                                                                                                                                                                                       |
| Q05       | Wait one second after the eleventh shot before the next group's first shot.                                                                                                                                                                                                          |
| Q06       | Keep 0.15-second shot spacing, clockwise 45 degrees/second rotation and two-second initial firing cooldown. Rotation continues during cooldown; phases remain 90 degrees apart.                                                                                                      |
| Q07 / R02 | Near-center offset is 10% of calibrated head width. Zero is a valid configuration input, not the selected offset; negative/nonfinite values are invalid.                                                                                                                             |
| Q08 / R01 | Treat the selected lower-left outer shard as maximum reach for this calibration: 19.2 tiles from head simulation center to the body's farthest leading edge, including emitter offset. This is not center travel or total path. Speed remains 8 tiles/second, not 19.2 tiles/second. |
| Q09       | At reversal the shard body only touches the 19.2-tile arena circle with a stationary head at arena center. Off-axis vertices count; a bounding circle is not proof of exact contact.                                                                                                 |
| Q10 / R03 | Player starts at center; enemy starts north with a three-tile center-to-wall margin, subject to actual polygon fit. Derive pursuit stopping separation from silhouettes; an extra nonzero gap is not approved.                                                                       |
| Q11       | Use one original convex physical silhouette with 3-8 ordered vertices per body, shared by rendering and collision with the same anchor, dimensions and transform. No hidden small-circle final hit test.                                                                             |
| Q12 / R04 | Persist O/P zoom independently of history: minimum 0.25, maximum 3.0, default 1, step 0.125. Preserve 32 CSS pixels/tile at zoom 1 independently of source-image scale and device pixel ratio.                                                                                       |
| Q13       | Always-visible Phaser health bar below the character, using authoritative HP/max HP; retain the React HUD.                                                                                                                                                                           |
| Q14       | Display the post-defense amount separately for each accepted hit, not a health-delta estimate that mixes hits, regeneration and lethal clamping. Existing damage arithmetic is unchanged.                                                                                            |
| Q15       | Separate floating hit numbers/cues with bounded mixing; lethal feedback is visible without delaying results. Effect duration, placement and numeric limits still need review.                                                                                                        |
| Q16 / R05 | Quiet original synthesized hit cue with visible user-controlled mute. Numeric gain/voice cap require audible review; persisted mute is optional, not a mandatory saved preference.                                                                                                   |
| Q17       | Superseded by [plan V63](plan-v63.md): the dialog is Options, opened by its button or K, and the fight and camera keys can be changed.                                                                                                                                               |
| Q18       | Accessible Options dialog ([plan V63](plan-v63.md)); after session closure require explicit Resume and show centered Paused text. Escape closes the dialog once without also toggling play; no background input or inactive-time catch-up.                                           |
| Q19       | Activate comparison-breaking changes together as `crystal-worm-child-head-paladin-v2`. Retain v1 records, labeled incompatible and excluded from v2 bests; do not delete or relabel them.                                                                                            |
| Q20       | Tuning is approved provisionally for this trainer. Disclose calibration assumptions, head uncertainty and remaining fidelity limits; do not claim exact client behavior.                                                                                                             |

### Cadence, Range And Geometry

Eleven emission offsets per emitter are `k * 0.15` seconds for integer `k` from 0 through 10. The group span is `(11 - 1) * 0.15 = 1.5` seconds; the last-shot cooldown makes the first-to-first period `1.5 + 1 = 2.5` seconds, with no overlapping groups. Four emitters yield `4 * 11 = 44` shards/group and a steady average `44 / 2.5 = 17.6` shards/second. The initial two-second cooldown begins with active gameplay, not during the unchanged Start countdown. Sample the moving head position and rotating direction for each shot.

R01 replaces v1's provisional total-path interpretation with head-center-to-leading-edge maximum reach. R01/Q09 set arena radius to 19.2 tiles and diameter to 38.4 tiles. This is a centered-head calibration condition, not a change to the near-edge play spawn or a rule that confines shards emitted by a pursuing head. Previously emitted shards ignore later head movement.

Use original shared convex silhouettes and fixed orientation within each motion segment. The shard is centrally symmetric, with its long axis aligned to its original firing direction; reversal does not rotate its occupied body and there is no within-tick spin. Borders must not create a materially larger apparent physical body than the collider. Shadows, bars and hit feedback are explicitly nonphysical decorations. Continuous relative-motion collision must use the existing reversal/expiry segmentation, not endpoint-only overlap; circles/AABBs may reject candidates but never establish final hits. Exact vertices/anchors and their visual acceptance belong to step 8.2; continuous collision and body-aware movement belong to steps 9.1/9.2, disconnected from gameplay until 10.1.

The nominal scale is `435.118 / 19.2 = 22.662396` source pixels/tile, from the selected farthest pixel-center distance. Source image: local-only root `image.png`, 857x700, SHA-256 `f1c9b0715e8d2b91f1eac60ea3ad9e5adc694e4e2bcbd3fc65f9426b5f9cc86b`. This identifies the reference; it is not a public asset or a recovered exact client hitbox. Measurements exclude the player's weapon/bar; pixel footprint, masks, anchor choice, head occlusion and unknown head motion limit precision.

| Nominal measurement or derivation       | Value, not a frozen runtime constant                                 |
| --------------------------------------- | -------------------------------------------------------------------- |
| Player width x height                   | 36x33 source pixels; 1.588535 x 1.456157 tiles                       |
| Visible head width x height             | 42x55 source pixels; 1.853290 x 2.426928 tiles; occluded contour     |
| Shard long x short dimensions           | 56.576x34.660 source pixels; 2.496470 x 1.529406 tiles               |
| Emitter offset                          | 10% of head width; nominally 0.185329 tile                           |
| Maximum head-to-shard centroid          | 409.973 source pixels; nominally 18.090453 tiles                     |
| Observed radial extension past centroid | 1.109547 tiles; not an assumed half-length                           |
| Center travel from emitter              | 17.905124 tiles                                                      |
| Reversal / lifetime                     | 2.238140 / 4.476281 seconds at 8 tiles/second                        |
| North enemy center                      | `(0, -16.2)` tiles from `-(19.2 - 3)`, subject to actual polygon fit |
| Conservative live-shard bound           | Nominally 88; recompute from exact lifetime                          |

Step 8.2 must derive exact timing from the approved polygon rather than retaining the asymmetric reference glyph's centroid timing. With unit firing direction `n`, transformed local shard vertices `q_i`, emitter offset `e` in tiles, radius `R = 19.2` tiles and speed `v = 8` tiles/second:

$$
p_i=q_i\cdot n,\qquad b_i^2=\|q_i\|^2-p_i^2,\qquad
C_{max}=\min_i\left(\sqrt{R^2-b_i^2}-p_i\right)
$$

$$
t_{reverse}=\frac{C_{max}-e}{v},\qquad
T=2t_{reverse},\qquad
\max_i\|C_{max}n+q_i\|=R
$$

Here `C_max` is head-to-shard-center distance, not travel from the emitter. Validate finite geometry, fit at emission, nonnegative square-root arguments and positive travel `C_max > e`. Do not change radius/proportions or round timing to simulation ticks to preserve nominal values. The conservative bound is `44 * ceil(T / 2.5)` live shards, nominally 88; it is not a required observed peak. Actual spawn fit, silhouette-derived direction-dependent pursuit separation and any explicitly proposed extra gap require step 8.2 review. The old one-tile center stopping distance is not silently retained for larger bodies.

### Presentation, Persistence And Session Boundaries

Zoom restoration must validate finite values against the approved range/step policy, read safely, write only on actual changes and retain visit-local fallback for blocked/corrupt/quota-failed storage. Preference storage must not modify or depend on attempt-history validation. Retry/Home preserve zoom; zoom and resize never change world geometry, timing or comparisons.

Accepted-hit output belongs to the pure simulation/session boundary and remains ephemeral, not a persistent event history. Phaser consumes each eligible hit once, including independent same-tick hits and lethal hits; spent returns and post-death overlap produce no feedback. Reuse existing health arithmetic and stable hit order. React must not track each projectile/effect per frame. Clear effects/audio on retry/Home and dispose owned resources. Unlock audio from a user gesture; blocked/unsupported audio, mute and voice limiting cannot change damage/time or queue stale cues. Lethal feedback must not defer results.

React owns the accessible labeled Controls dialog (now Options, with changeable keys, [plan V63](plan-v63.md)) with keyboard focus containment/restoration and actual WASD/R/O/P/Escape bindings plus existing UI actions. Opening during play/countdown freezes the relevant session state; movement, retry and zoom cannot act behind it. Closing by Escape must not also toggle the underlying session. Preserve focus-loss safety, require explicit Resume after a session dialog closes, and never advance paused/hidden time. No custom shortcut, touch controls or rebinding is added. (The owner added the `K` shortcut and removed the UI-action rows on 2026-12-18: see the note under the Controls dialog paragraph below.)

### Preserved Rules And Review Ownership

Keep the fixed 775 HP / 32 DEF / 41 SPD / 42 VIT Paladin and existing damage/regeneration/combat ordering, 1.5 tiles/second pursuit, normalized movement, sole fixed-step clock and catch-up/discard policy. Keep one velocity reversal, lifetime-only expiration, per-shard `hasHitPlayer`, no stored firing origin/homing, and no global invulnerability. Arena constraints apply to player/head bodies, never projectile lifespan. Preserve immediate retry, abort-without-record, death-record-once, latest-100 retention and version-compatible bests. No storage schema migration is required without an actual field change. No backend, accounts, attacks, seal activation, body contact damage/blocking, shrinking arena or tuning UI is authorized.

| Owning step        | Remaining review or implementation gate                                                                                                                                                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8.2                | Approve actual original vertices, anchors/orientations, aspect/dimension tolerances and common-scale collision overlay; derive exact emitter/timing, live bound, spawn fit and pursuit separation. Any extra gap needs approval. No such outputs are invented by step 8.1. |
| 9.1 / 9.2          | Test pure continuous collision, tangency/numerical tolerance and body-aware arena/pursuit helpers without activating them. Numerical tolerance is not gameplay tuning.                                                                                                     |
| 10.1 / 10.2        | Activate the coordinated v2 preset and obtain actual geometry/pattern acceptance and v1/v2 comparison isolation. Preparatory geometry must not ship as changed v1 physics.                                                                                                 |
| 11.1 / 11.2        | Implement defensive independent zoom preference storage and verify actual reload-safe rendered restoration.                                                                                                                                                                |
| 12.1               | Implement ephemeral accepted-hit output without duplicating health rules or adding an event bus.                                                                                                                                                                           |
| 12.2 / 12.3        | Review unspecified health-bar placement/style and hit-number placement/duration, then validate full/partial/zero health, simultaneous/lethal hits and cleanup.                                                                                                             |
| 12.4               | Audibly review numeric gain, voice cap and cue tuning; implement visible mute and nonfatal audio lifecycle. Mute persistence remains optional.                                                                                                                             |
| 13.1 / 13.2        | Implement accessible Home/HUD Controls and verify focus, Escape isolation, centered Paused state and explicit Resume.                                                                                                                                                      |
| 14.1 / 14.2 / 14.3 | Full repeated-practice regression, local acceptance and separately authorized publication followed by actual hosted verification. Documentation approval is not deployment evidence.                                                                                       |

No missing polygon or presentation value blocks this reconciliation step: the owning steps must obtain the necessary review before completion. Settled Q/R choices are not reopened. This section neither implements the target nor records fresh human geometry/audio acceptance, client verification, commit, push or deployment.

### Step 8.2 Geometry Candidate - Approved

Proposed and **user-approved on 2026-10-25; not activated**. In response to the combined G01-G04 review request, the user replied "approved". This explicitly approves the exact shapes, anchors/orientations, review tolerances and derived values below, including zero extra pursuit gap. It is design approval, not an independently observed playtest or verification of ROTMG client fidelity. The pure candidate configuration (`app/src/game/config/geometry-candidate.ts`, retired) owns the shared typed vertices; only the existing config tests and review generator (`app/scripts/review-geometry.mjs`, retired) import it. The playable configuration, renderer and simulation still use v1. No reference screenshot or crop is installed as artwork.

Run `node app/scripts/review-geometry.mjs` from the repository root under the pinned Node version to regenerate the ignored local review page `app/test-results/geometry-review/index.html` and exact `values.json`. The page includes a common-scale body/collision overlay, centered-head reach construction, min/default/max zoom views and actual north-spawn fit. PNG review captures are also local-only. Generated images/pages are not committed or runtime assets; a fresh clone can regenerate the page from the original vertices without the reference screenshot.

#### Approved Silhouettes And Anchors

All coordinates use X east and Y south. Each local origin `(0, 0)` is the physical body's bounding-box center and simulation position, **not feet/ground contact**, a weapon anchor or an independently offset visual center. For the partly occluded head this is an explicitly approved reconstruction, not the measured colored-pixel centroid. Player/head remain upright with zero rotation. The shard's local positive X axis follows its initial firing direction; velocity reversal does not rotate it. All three candidates are convex and centrally symmetric, with consistent clockwise screen-space vertex ordering and nonzero area.

Normalized coordinates below multiply X by full body width in tiles and Y by full body height in tiles. The full dimensions come from the common scale `435.118 / 19.2` source pixels/tile, not independent per-body resizing:

| Body   | Normalized ordered vertices                                                      | Source dimensions        |
| ------ | -------------------------------------------------------------------------------- | ------------------------ |
| Player | `(-.3,-.5),(.3,-.5),(.5,-.3),(.5,.3),(.3,.5),(-.3,.5),(-.5,.3),(-.5,-.3)`        | 36 x 33 pixels           |
| Head   | Same original beveled octagon as player, scaled only by measured head dimensions | 42 x 55 pixels; occluded |
| Shard  | `(.5,0),(.25,.5),(-.25,.5),(-.5,0),(-.25,-.5),(.25,-.5)`                         | 56.576 x 34.660 pixels   |

The octagons cut each corner by 20% of the corresponding full dimension; the shard uses tips at half-length and shoulders at quarter-length. These shape choices are approved original trainer geometry, not copied sprite contours or recovered client hitboxes. The physical fill and dashed collision-review outline use the same `verticesTiles` and parent transform. Review-only anchor marks/strokes and later health/effect decorations are nonphysical; they do not add collider padding.

| Body   | Approved dimension tolerance, source pixels | Resulting allowed aspect interval, width/height | Basis and limitation                                                                                                   |
| ------ | ------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Player | Width +/-2, height +/-2                     | 0.971429-1.225806                               | Broad 36x33 versus strict 35x32, with weapon-exclusion uncertainty                                                     |
| Head   | Width +/-2, height +/-7                     | 0.645161-0.916667                               | Broad 42x55 versus strict 42x48; occlusion leaves center/contour uncertain                                             |
| Shard  | Long dimension +/-1, short dimension +/-1   | 1.558497-1.710517                               | Broad measurements 56.576x34.660 and 55.975x35.146 differ by less than one pixel; highlight-only masks omit body color |

These are approved review tolerances, not numerical collision epsilon, randomized dimensions, invisible padding or authority to retune approved geometry without review. The actual candidate uses the nominal dimensions exactly. Each interval is `(width - widthTolerance)/(height + heightTolerance)` through `(width + widthTolerance)/(height - heightTolerance)`.

#### Candidate-Derived Calibration

Applying the already-approved leading-edge equation to the G01-G04-approved vertices gives the following finalized v2 geometry outputs. They do not change R01-R05 and do not activate the v2 encounter before step 10.1:

| Quantity                                        | Candidate value                                                   |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| Emitter offset                                  | 0.185329037181 tile, 10% of head width                            |
| Maximum head-to-shard-center distance           | 17.951764808627 tiles                                             |
| Center travel from emitter                      | 17.766435771446 tiles                                             |
| Reversal age at 8 tiles/second                  | 2.220804471431 seconds                                            |
| Lifetime                                        | 4.441608942861 seconds, twice reversal age                        |
| Conservative live bound                         | `44 * ceil(4.441608942861 / 2.5) = 88`                            |
| Play spawn                                      | Player `(0,0)`, head `(0,-16.2)` tiles                            |
| Farthest spawned head vertex                    | 17.422337611417 tiles from arena center, inside radius 19.2       |
| Pursuit center separation on east/west axis     | 1.720912488107 tiles before any extra gap                         |
| Pursuit center separation on north/south axis   | 1.941542294274 tiles before any extra gap                         |
| Pursuit center separation on 45-degree diagonal | 2.093284691954 tiles before any extra gap                         |
| Approved extra pursuit gap                      | 0 tiles; silhouette contact only, with no blocking/contact damage |

For this pointed hexagon the limiting vertex is the forward tip `(1.248235191373,0)` tiles, so `C_max = 19.2 - 1.248235191373`. All other vertices lie inside the circle at reversal. Rotating the shard and its radial center together preserves contact across firing phases; translating just `0.000001` tile farther breaches the circle. That displacement is a test probe, not a gameplay tolerance. No timing is rounded to simulation ticks. The screenshot-centroid estimate of 2.238140/4.476281 seconds is intentionally not retained: doing so would let this candidate's tip overshoot the approved reach.

Pursuit must use direction-dependent contact of the shared silhouettes, not a single axial maximum or the old one-tile center distance. For these centered, symmetric player/head polygons, let `h_body(a)` be the maximum vertex dot product with an edge normal `a`. For unit center direction `n`, the ray exits their Minkowski contact region at `min((h_player(a) + h_head(-a)) / dot(a,n))` over edge normals of both polygons with `dot(a,n) > 0`. The values above apply that construction with the approved zero extra gap. This records the intended separation derivation, not the step 9.2 movement implementation; coincident centers, no overshoot and absence of body blocking remain unchanged requirements.

#### Approval Questions

G01-G04 were presented together with the local review page and are now approved by the user's response "approved" on 2026-10-25. The questions are retained as approval scope/evidence; settled Q/R decisions are not reopened.

| ID  | Requested approval                                                                                                                                                          | Status              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| G01 | Accept the original player/head beveled octagons and symmetric pointed shard hexagon, at the exact shared-scale dimensions/vertices above?                                  | Approved 2026-10-25 |
| G02 | Accept body-center simulation/drawing anchors, upright player/head and fixed initial-firing-axis shard orientation, including the explicitly uncertain head reconstruction? | Approved 2026-10-25 |
| G03 | Accept the proposed source-pixel dimension/aspect review tolerances, without treating them as collider padding or automatic retuning permission?                            | Approved 2026-10-25 |
| G04 | Accept the exact candidate-derived offset/reversal/lifetime/live bound, fitted north spawn and silhouette-derived pursuit separation with **zero extra gap**?               | Approved 2026-10-25 |

The actual user response, not technical checks or delegated acceptance, resolves this approval gate. The reviewed vertices and derived numeric values are unchanged. Step 8.2 is complete with focused verification recorded in the active plan. Preparatory data stays disconnected; steps 9-14 remain unstarted and require separate requests. No runtime activation, commit, push or deployment is authorized by this approval.

### Step 9.1 Continuous Convex Geometry

The pure [geometry adapter](../app/src/game/simulation/geometry.ts) is preparatory, not a change to playable collision. The installed `@flatten-js/core` 1.6.14 declarations expose static polygon intersections and affine transforms, but no continuous translating-convex query. `transformBodyVertices` reuses its `Matrix` to rotate canonical local vertices about the body-center origin, then translate them into world tiles. It returns plain `Vector2` data without modifying the input. No dependency or framework is added.

`sweptConvexOverlap` accepts two world-space start polygons and their full displacements in tiles over the **same** motion segment. Both orientations must remain fixed throughout that segment. It projects onto normalized edge normals from **both** bodies, using relative displacement `firstDisplacement - secondDisplacement` and a common projection origin. For each axis, start intervals `A` and `B` and projected relative displacement `s` give:

$$
u_1 = \frac{b_{min} - a_{max} - \tau}{s}, \qquad
u_2 = \frac{b_{max} - a_{min} + \tau}{s}
$$

For nonzero `s`, intersect `[min(u1,u2), max(u1,u2)]` with the other axes' intervals and `[0,1]`. For exactly zero `s`, reject only if the initial intervals are separated by more than the numerical allowance. No near-zero velocity cutoff substitutes for motion. A nonempty common interval means contact: initial/newborn overlap, edge/corner tangency and contact exactly at segment end all count, including contact while moving apart. Disjoint endpoints do not imply a miss; overlapping swept AABBs or enclosing circles do not imply a hit. No broad-phase acceptance or endpoint-only shortcut is used.

#### Numerical Policy, Not Gameplay Tuning

- `tau = 64 * Number.EPSILON * S` tiles, where `S` is the largest absolute X/Y coordinate among both start polygons. Unit-length axes keep this allowance in world tiles. There is no fixed tile floor or adjustable collider padding. The factor 64 is an engineering roundoff budget for the small coordinate differences, normalized normals and projections, not a measured gameplay value or fidelity claim.
- Projections subtract a common start vertex before taking dot products to limit cancellation. Validation uses the same coordinate-scaled allowance per polygon. At the centered arena's approximately 19.2-tile scale, `tau` is approximately `2.73e-13` tile; it is unrelated to the source-pixel review uncertainty, the pursuit gap or shape dimensions. Separations within roundoff may count as touching; representable gaps above it remain misses. Changing world-coordinate scale also changes roundoff, not physical tuning.
- Inputs require 3-8 finite, ordered, strictly convex vertices, in either winding. Duplicate/collinear corners, zero-area shapes, concavity, self-crossing order, nonfinite transforms/motion and numerically unresolvable edges throw `RangeError`. Every non-edge vertex must lie strictly on the same interior side of every edge; a same-turn self-crossing star is not accepted as convex. Transform output is validated too, so an unrepresentable translation cannot silently collapse a body.
- The focused Node suite covers tiny/ordinary/large scales, rotated tangency and just-separation, approved shapes under common rotations, relative motion of both bodies, axial/diagonal/return crossings, mutually disjoint axis-time intervals, enclosing-circle false positives and invalid inputs. Numerical policy does not authorize changes to approved vertices, timing or rules identity.

No live simulation, configuration or drawing imports these helpers yet. Step 10.1 will reuse existing reversal/expiry segments and matching player interpolation, retaining the firing-axis orientation on reversal and the sole Phaser-driven simulation clock. Arena/pursuit helpers remain separate step 9.2 work. This step adds no collision despawn, hit state, rendering, persistence or runtime branch.

### Step 9.2 Body-Aware Arena And Pursuit Geometry

The same pure [geometry adapter](../app/src/game/simulation/geometry.ts) now owns circular containment, radial candidate constraints, silhouette contact/pursuit and exact shard timing. The preparatory candidate config (`app/src/game/config/geometry-candidate.ts`, retired) and local review generator (`app/scripts/review-geometry.mjs`, retired) reuse these derivations instead of maintaining separate timing or pursuit equations. Approved vertices, anchors, dimensions, emitter offset, spawn, reversal/lifetime and zero extra gap are unchanged. Diagonal contact remains numerically equivalent to the approved value (a one-unit-in-last-place rounding difference). No live configuration, simulation, renderer or storage integration is activated.

#### Circular Containment And Movement

`convexBodyFitsCircle` checks every actual world vertex against the arena's center and radius. Since both the polygon and disk are convex, contained vertices establish containment of the whole physical body, including its edges. Enclosing-circle overlap, body-center fit or AABB overlap is not proof of fit. Tangency is contained, with the existing `64 * Number.EPSILON` roundoff budget scaled by world coordinates, arena center and radius; no gameplay padding is added.

`maximumBodyCenterDistance` accepts already-oriented local vertices, a nonzero direction and a positive finite circle radius. The local body must fit when its anchor is at the circle center. Normalize the direction to `n`; with vertex components `p_i = dot(q_i,n)` and `b_i = cross(n,q_i)`, the exact maximum center distance along that ray is:

$$
D(n) = \min_i\left(\sqrt{R^2-b_i^2}-p_i\right)
$$

`constrainBodyToArena` preserves the existing radial candidate-projection semantics, not a new wall-response system. For candidate offset `c` from arena center, retain it when `length(c) <= D(c/length(c))`; otherwise place the anchor at distance `D` along the same candidate direction. At zero offset, keep the centered body without dividing by zero. The body orientation stays fixed. This prevents outward clipping while preserving tangential progress; it is neither a circumradius clamp nor a polygon-wall approximation. Repeated constraints retain vertex containment. No body blocking or contact response is introduced.

#### Pursuit And Shared Calibration

`convexContactDistance` uses normalized edge normals from both local bodies, testing both signs. Local center anchors must lie inside their respective silhouettes. For direction `n` from the first body's anchor to the second, it finds the ray exit of their Minkowski contact region from support values `h_first(a) + h_second(-a)` divided by `dot(a,n)` for positive alignment. This produces the approved east/west, north/south and diagonal separations rather than using a single radius or axial maximum.

`pursueBody` takes an explicit maximum travel in tiles, supplied by the caller's existing speed/time rules. It advances toward the target by at most `min(maximumTravel, distance - contactDistance)`. Coincident, already-overlapping and contact-within-roundoff placements stay unchanged: there is no push-apart correction, oscillation, extra stopping gap, contact damage or reciprocal player blocking. Circle constraints remain a separate operation on the proposed position, matching the existing movement sequence. Pursuit speed and the sole simulation clock are unchanged.

`deriveShardTiming` reuses the exact vertex ray limit: `centerTravel = D - emitterOffset`, `reversalAge = centerTravel / speed`, and `lifetime = 2 * reversalAge`. Zero emitter offset is valid; negative/nonfinite offsets, nonpositive/nonfinite speed or radius, invalid geometry, failed centered fit and nonpositive/unrepresentable travel/timing throw `RangeError`. All results use tiles/seconds without rounding to ticks. Approved exact values remain emitter `0.18532903718071878` tile, center reach `17.951764808626624` tiles, reversal `2.2208044714307382` seconds, lifetime `4.4416089428614765` seconds and conservative live bound 88.

These circle operations are available for player/head movement and centered-head calibration only. They do not constrain, despawn or otherwise alter shards in play. Step 10.1 remains responsible for coordinated runtime activation; no projectile trajectory, lifetime or rules identity changes in step 9.2.

## Implemented V2 Handoff

Implemented through steps 10-13 on 2026-10-25 under the user's explicit all-remaining-steps authorization, with tests and a separate verified commit/push per step. The current identity is `crystal-worm-child-head-paladin-v2`. Earlier v1 data and dated preparation/approval records above remain historical. Actual G01-G04 shape approval is preserved; subsequent technical presentation/release acceptance is delegated, not fresh human visual/play/listening approval.

### Active Geometry And Gameplay

- Shared source scale is `435.118 / 19.2 = 22.662395833333335` source pixels/tile, separate from 32 CSS pixels/tile at zoom 1. Source dimensions remain player 36x33, partly occluded head 42x55 and shard 56.576x34.660 pixels; exact local octagons/hexagon and body-center anchors remain in canonical geometry (`app/src/game/config/geometry-candidate.ts`, retired) and [approved silhouettes](#approved-silhouettes-and-anchors).
- Physical drawing/collision consume the same vertices and transforms: upright player/head, fixed initial-firing-axis shard orientation even after reversal. Pure translating-convex swept SAT uses both silhouettes' axes over existing reversal/expiry segments with matching player interpolation. Conservative relative broad-phase rejection never accepts a hit. Numerical roundoff is not collider padding.
- Arena radius 19.2 tiles, player `(0,0)`, head `(0,-16.2)`, actual spawned head max vertex radius 17.422337611416594. Player/head movement checks actual vertices and preserves radial/tangential semantics. Pursuit stops at silhouette contact (axial 1.7209124881066744/1.9415422942741967, diagonal approximately 2.093284691954207 tiles), zero extra gap, no blocking/contact damage.
- Four emitters, eleven shots per emitter, 0.15-second spacing, one second after the last shot, initial cooldown two seconds and clockwise 45 degrees/second continuously. First volleys 2.00 through 3.50 seconds; next group 4.50 seconds. Forty-four shards/group, period 2.5 seconds. Offset 0.18532903718071878 tile is 10% head width.
- Speed 8 tiles/second, incoming 160 HP. Exact maximum shard center distance 17.951764808626624 tiles, center travel 17.766435771445905, reversal 2.2208044714307382 seconds and lifetime 4.4416089428614765 seconds. No nominal screenshot timings or tick rounding. Leading-edge reach 19.2 tiles applies to a stationary centered head; moving emissions are not confined to the arena. Conservative live bound `44 * ceil(lifetime / 2.5) = 88`.
- Shards reverse velocity once, expire only by lifetime, retain once-per-shard hit state and never store an origin/target. No wall/offscreen/collision despawn, global immunity, homing, player attacks, contact damage, seal, touch controls, shrinking arena, accounts or backend. Paladin/stat/health formulas are unchanged.

### Feedback And Audio Policy

Presentation choices below were delegated under the batch authorization, not independently measured ROTMG values or human comfort approval. They do not alter geometry, damage, comparison identity or result timing.

| Surface          | Named Policy And Ownership                                                                                                                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health bar       | One Phaser Graphics, authoritative HP/775; 48x6 CSS pixels, 1 px dark border, 6 px gap below physical body; green `#55d6a0`, empty `#592e39`, border `#101b1b`; inverse camera scaling keeps it screen-sized                                                           |
| Floating amounts | One Phaser Text per accepted hit, exact post-defense amount (-128 now); 18 px Consolas, pink `#ff8fa3`, 3 px dark stroke; 0.9 active seconds, 28 px rise, 12 px gap above body, seven 54 px lanes, at most 16 texts; no merged or inferred HP-delta events             |
| Lethal handoff   | Immediate frozen result is not delayed; only final-advance amounts also appear individually in React's accessible Final hit amounts group until Retry/Home; no independent timer                                                                                       |
| Audio            | Original sine 440 -> 220 Hz, 5 ms attack, total 55 ms, peak gain 0.018, max four voices; borrows Phaser WebAudio context, no copied assets/new context; same accepted-hit callback                                                                                     |
| Audio fallback   | Muted/saturated/suspended/closed/unavailable cues drop, never queue. Supported gestures attempt resume; rejection is nonfatal. Pause stops voices, Retry resets, Home/disposal disconnects owned nodes/listeners; lethal cue may finish naturally while results appear |

The pure health rule returns its calculated post-defense amount independently of lethal HP clamping. Simulation output contains only current-advance accepted hits, including multi-tick/simultaneous/lethal events; session forwards each before its once-only death-result handoff. No persistent log, event bus or extra clock. Numbers age only by actual advanced simulation seconds, freeze on pause/end and clear on Retry/Home. React does not update per hit/projectile during play. Visible accessible Mute remains visit-local across Home/Start, not persisted.

### Zoom, Controls And Records

Zoom limits 0.25-3, default 1, increment 0.125. Dedicated [zoom storage](../app/src/storage/zoom.ts) key `dodge-hell-training.zoom` uses a JSON number and exact finite in-range values, including arbitrary valid fractions without snapping. Read before first scene render; write only actual O/P changes, not HUD/frame updates. Missing/invalid/blocked/quota data retains visit-local operation; unreadable data is preserved, with no history coupling. World units, collision, elapsed time and v2 compatibility are unchanged by zoom/resize.

Home/HUD use one native labeled Controls dialog (now Options, plan V63) with keyboard containment, Escape/Close and opener restoration. Actual bindings: WASD, R, O/P, Escape, Mute, Resume and standard Tab/Enter/Space UI activation. HUD opening synchronously pauses play/countdown and clears held input. Modal gate blocks gameplay keys/advance/retry/resume; existing event-identity WeakSet records rejected keys so Phaser's retained queue cannot replay them after closure. Closing leaves explicit Resume, preserved phase/countdown and first-delta skip; centered Paused uses existing overlay conventions. Results cannot resurrect a runtime; Home dialog cannot start play.

Changed on 2026-12-18 at the owner's request, because players kept asking where the keys were. The dialog now lists keys only, grouped as Fight, Camera and view, Menus and Replay playback, and it names the mouse. The rows for Mute, Resume, the screen and replay buttons and Tab/Enter/Space are removed. `K` opens and closes the dialog wherever its button is shown; in a replay `K` still plays and pauses. The countdown and the pause card show the fight's keys, read from the same list (`app/src/ui/KeyHints.tsx`). The status effects moved from the dialog to a new Help page in the navbar. The modal rules above are unchanged.

[Plan V63](plan-v63.md) replaced this dialog with Options (tabs Game, Graphics, Sounds and Keys). K and the Options button open it, the key list is its Keys tab, and the fight and camera keys can be changed there.

**Player speed (plan V63).** In Training only, Options sets the SPD stat from 0 to 75 in whole steps, default 41, applied from the next start or retry. Speed is `4 + 5.6 * SPD / 75` tiles per second (4 to 9.6). An attempt at another speed records under its rules version with the suffix `-spd<N>`, for example `-spd60`, so its records are kept apart. Challenge always plays at 41.

[Attempt storage](../app/src/storage/attempts.ts) remains schema 1, latest 100 deaths across rules, exact-version retained best. V1 records remain readable/labeled Other rules, untouched and excluded from v2 bests. Actual deaths save once; retries/aborts do not save. Malformed/future/blocked/quota data falls back without overwriting unreadable history. No migration, deletion, relabeling, all-time-best promise, cross-tab merge or cloud storage.

### Acceptance And Limits

Step 14.1 passed 292 unit/component tests, typecheck, lint, production build and 27 Chromium cases under Node 24.22.1/npm 12.2.1. Real desktop/narrow 0.25/1/3 feedback captures, production-safe actual death/records/reload/Controls/mute flows and storage/audio failures pass. Pure five-minute schedules at 30/60/120 Hz agree on 1313 volleys. The 60-second browser observation recorded three deaths, 58.95 simulated seconds, peaks 88 shards/5 texts/1 sampled voice and 25 retries with one canvas/listener. Bounds are 88/16/4; observations do not prove tighter caps, cross-device FPS or leak freedom.

Technical repeated-practice acceptance is delegated; human feel/listening comfort, Firefox/WebKit, physical mobile input, screen readers and axe remain unverified. Screenshot-based geometry/occluded-head reconstruction, pursuit, range interpretation, cadence and integration are intentional trainer approximations, not current-client fidelity. Future comparison-breaking tuning requires approval/version review. Existing ~1.72 MB Phaser bundle warning remains.

Original `image.png`, `docs/fixes-*-candidate.png` and `docs/fixes-calibration-reference.png` remain local-only/ignored. Generated review pages, screenshots, metrics and browser artifacts stay under ignored `app/test-results/`; none are runtime assets or approved for public distribution. The original SHA-256 remains `f1c9b0715e8d2b91f1eac60ea3ad9e5adc694e4e2bcbd3fc65f9426b5f9cc86b`.

The [README checklist](../README.md#v2-verification-and-handoff) supplies manual practice steps. Actual local checks/statuses and independently authorized publication/live evidence belong to [the v2 archive](implementation-plan-v2.md), especially steps 14.1-14.3; a local pass is not deployment evidence.

## Requested Debug Tools Follow-Up

On 2026-10-25 the user explicitly requested immediate live sliders for enemy parameters, a no-hit god mode and chasing the arena center. This later request authorizes a debug-only tuning interface/invulnerability/target override, superseding the earlier slice exclusions for these tools only. No new phased plan or normal-preset retuning is introduced. [Debug metadata](../app/src/game/config/debug.ts) owns the 19 typed numeric controls, units, defaults and finite exploration ranges; [usage and live-update semantics](../README.md#debug-tools) are documented separately from the historical deployed baseline.

Defaults are copied/derived from the approved v2 config. Width/height scale its existing local convex vertices; drawing and continuous collision consume the same per-simulation shapes. Spawn changes reposition/constrain the head live. Center chase is direct bounded movement to the arena center, not silhouette contact with the player. God mode rejects hits before health/combat/per-shard hit state/counts/feedback/audio, without healing existing damage or resetting already-spent hit state.

Visit-local settings flow React -> existing Phaser handle -> session -> pure simulation, using the same clock. Existing projectiles adopt changed speed/timing/shape; one reversal and lifetime-only expiration remain. Lowering lifetime removes only already-expired shards. Reversal/lifetime stay strictly ordered; cadence edits re-anchor rather than catch up. IDs are monotonic across emitter-count edits. Debug-control focus isolates gameplay input without pausing the live preview; other focus loss and Controls still require explicit Resume.

Any nondefault setting or debug flag taints the current attempt as `crystal-worm-child-head-debug` until the next fresh attempt. Debug results are displayed but not saved/compared; resetting defaults cannot launder an existing attempt. Retry/Home retain visit-local settings, result-screen edits apply on Retry without mutating frozen results, and reset plus fresh Retry/Start restores normal v2 eligibility. No history schema/migration/persistence/deployment claim is added by this local follow-up. Bounds are trainer exploration/resource choices, not measured game-client limits.

The user's later 2026-10-25 screenshot replaces the saved debug preset's cooldown with 3 seconds and projectile dimensions with 1.45x0.65 tiles; other visible values are unchanged. The user additionally requested player dimensions matching the 1.25x1.25-tile head. Loading the selected preset now enables the explicit Match player to head flag, coupling only the player's body dimensions to subsequent head-width/height edits. Both keep their original convex silhouettes. Active vertices own player drawing, swept collision, pursuit separation, immediate live-resize containment, movement and feedback placement. Turning off the flag restores the original player body; Reset defaults and a fresh attempt restore normal v2 eligibility. This is a debug-only approved size override, not a normal v2 retune or approval to replace the scored preset.

## Approved V4 Swarm Contract - Step 17.1

Additive record of the user's 2026-10-26 decisions (G01-G22 in [the active plan](../implementation-plan.md)) and their verification. This supersedes nothing in the v2 or v3 record except where stated. These are user-defined trainer decisions, not new independent ROTMG verification.

### Data Layer

Arena, enemy archetypes and encounter-wide values are authored in JSON under `app/src/game/data/` and validated at runtime by `app/src/game/config/data.ts`. The pixel-measurement geometry study is retired; the surviving approved facts are the 19.2-tile arena radius, the 3-tile enemy center-to-wall margin and the two body outlines, now normalized to a 1x1 tile box and scaled by authored dimensions. Because scaling normalizes by source extents, the retired study's source pixel sizes never affected a shipped vertex.

### Spawn Rule

| Value | Setting | Verification |
| --- | --- | --- |
| Archetype | `crystal-worm-child-head` | The only archetype; spawning adds instances, not kinds |
| Opening enemy | `t = 0` | Schedule index 0, created through the same routine as later spawns |
| `firstSpawnSeconds` | 10 | First additional spawn |
| `everySeconds` | 10 | Spawns at 10, 20, 30 seconds |
| `maxConcurrent` | 4 | Cap reached at `t = 30` seconds |
| `ringRadiusFraction` | 0.84375 | `0.84375 * 19.2 = 16.2` tiles exactly, reproducing the current spawn distance |
| Placement | Farthest from the player | Point diametrically opposite the player's bearing from the arena center |
| Undefined bearing | Seeded random among candidates | The player is exactly at the center at `t = 0`, so this is the default opening |
| Tie-break | Golden angle, 137.5 degrees | Per concurrent spawn index |
| Enemy interaction | Pass through each other | Consistent with `blocksPlayer: false`; per-tick cost stays O(shards) |
| Despawn | Never | Enemies accumulate to the cap and remain |
| Session end | Death only | No win or timeout state |

Verified arithmetic:

- **Ring fit.** The head body's farthest vertex sits 0.728869 tiles from its center, so `16.2 + 0.728869 = 16.928869 < 19.2`. `convexBodyFitsCircle` confirms the body fits at every one-degree bearing on the ring.
- **Golden-angle spread.** Four concurrent spawns land at 0, 137.5, 275.0 and 52.5 degrees, with a minimum pairwise separation of 14.3301 tiles against a 1.25-tile body. The offset is applied per concurrent spawn index, not accumulated across the run.
- **Shard budget.** `burstGroupSeconds = (11 - 1) * 0.19 + 3 = 4.9`, so the live bound per enemy is `6 * 11 * ceil(3 / 4.9) = 66`, and `264` at the cap of four. A four-enemy simulation measured a peak of exactly 264, so the bound is tight rather than loose. The existing browser assertion of 88 is a single-enemy v2-era literal and step 17.4 re-derives it.
- **Cadence against real play.** Recorded v2 deaths occur near 8 seconds, so a typical attempt meets only the opening enemy and a strong attempt meets more. The cap is reached at 30 seconds.

### Randomness And Determinism

Spawn placement is the only source of randomness, and it enters through a seeded generator injected into the simulation, in the same style as the existing audio and storage boundaries. The simulation never calls `Math.random`. Given a seed, the same elapsed time and input reproduce the same enemies at the same positions, including across a catch-up update that executes several fixed steps at once. The seed is not recorded in attempt history, so attempts are not reproducible across runs; no storage schema change is made.

### Recorded Deviations

- **The opening enemy's bearing is no longer fixed north.** Because the player stands exactly at the arena center at `t = 0`, the undefined-bearing case is the default opening rather than a rare edge case, so every attempt opens from a random direction at an unchanged distance of 16.2 tiles. This supersedes the v2 statement that the enemy starts north at `(0, -16.2)`; the v2 record is retained as history.
- **The arena stays 19.2 tiles.** The `fixes.md` request for an arena at double the enemy's reach is superseded by the v3 tuning: shipped reach is `0.35 + 8 * 1.5 = 12.35` tiles. More dodging room matters more once several enemies fire.
- **New comparison identity `crystal-worm-child-swarm-paladin-v4`.** v1, v2 and v3 records are retained, displayed as "Other rules" and excluded from the new retained best. No history schema change.
- **Approved rules are split by enforcement point.** Immutable rules - no contact damage, no body blocking, rotation during cooldown, lifetime-only expiry, once-per-shard hits - are asserted for any config. "Pursuit slower than the Paladin" is asserted only for the shipped encounter, because the debug speed slider reaches 12 tiles/second against the Paladin's 7.0613 and is meant to.

## Approved V5 Boss Encounter Contract - Step 19.1

Additive record of the user's 2026-10-27 decisions (K01-K18 in [plan v5](implementation-plan-v5.md)) for the Killer Bee Queen encounter, phases 19-24. This supersedes nothing in the v2 or v4 record except where stated.

### Source Access

[The Killer Bee Queen source extract](killer-bee-queen-source.md) is the verified transcription for this encounter, retrieved 2026-10-27 from `https://www.realmeye.com/wiki/killer-bee-queen` (secondarily `https://www.realmeye.com/wiki/status-effects`) at Exalt version 5.14.0.0. `WebFetch` returns an empty document for RealmEye pages - it renders the client shell with no content - so the access method is `curl` with a desktop user agent, followed by stripping script/style tags, converting block-level closing tags to newlines, dropping remaining inline tags and unescaping entities; a projectile's name must be read from its image `alt` attribute, not from visible text. Added to the Source Access Log below as S13.

| ID  | Attempted URL                                      | Intended evidence                                      | Result on 2026-10-27                                                        |
| --- | --------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------- |
| S13 | https://www.realmeye.com/wiki/killer-bee-queen (+ status-effects) | Stats, projectile table, phase/behaviour prose, status magnitudes | `curl` succeeded where `WebFetch` returned empty; transcribed into the source extract |

### Decisions

- **K01.** Phase progression is a simulated raid DPS of 375 HP/second (K15), plus a drill mode that starts at and loops a single chosen phase; the player has no attack, so an authored `progression` rule substitutes for raid damage.
- **K02.** Every motion kind the fight requires is implemented: `linear`, `boomerang`, `turning`, `wavy` and (superseded by plan V15 N21, see "Bombs As Their Own Shot") `lob`. This supersedes the prior rule that a projectile always reverses once and expires only by lifetime; that rule now describes the `boomerang` kind specifically.
- **K03.** Only the seven conditions that change dodging or survival are active - Paralyzed, Slowed, Confused, Armor Broken, Exposed, Curse, Sick. The remaining six - Dazed, Silenced, Quiet, Weak, Unstable, Pet Stasis - are authored and tracked but inert, because they affect attacking, abilities, mana or pets, none of which exist here.
- **K04.** Pattern cadences are trainer-authored, not wiki facts, each marked with an explicit `tuningSource`, and tuned for trainability only after every mechanic is implemented (step 24.2).
- **K05.** The arena stays static; Killer Honey flooding and tile hardening are deferred as D01, and phases 2 and 5 are practised on the full arena with that fidelity gap documented.
- **K06.** Killer Bee Nests are not destructible; phase 6 always runs its full authored duration and always produces the default one-of-each Beehemoth outcome (D03).
- **K07.** The Plagued Nest is not authored yet; only the 30 non-`Plagued Nest only` projectile rows enter `projectiles.json`, only when a phase actually fires them (D02).
- **K08.** Invulnerability pauses progression: while an enemy is invulnerable, the simulated-DPS driver drains no HP, matching the source's statement that the Queen is invulnerable between attacks and throughout phase 6.
- **K09.** A phase exits on an HP fraction or on an authored duration. Phase 6 is the only duration-exit phase. Phase order is monotonic and a phase is never re-entered except in drill mode.
- **K10.** The Killer Bee Queen ships as a second encounter, `killer-bee-queen-nest-paladin-v5`, alongside the still-playable Crystal Worm swarm. Attempt history and comparisons are recorded per encounter, never across them.
- **K11.** Randomness extends to projectile angles (`scatter`) and `wander` movement through the same injected seeded generator; `Math.random` remains absent from the simulation and determinism across step rates remains absolute.
- **K12.** The debug panel gains only encounter-level controls - jump to phase/sub-phase, pause progression, show active phase and conditions - and no per-attack sliders; Killer Bee Queen cadence tuning is done by editing `enemies.json`.
- **K13.** Every authored value carries provenance: a projectile cites its source-extract row, and an attack carries `tuningSource` of `"wiki-prose"` or `"trainer-authored"`; the loader rejects an attack with neither.

### Fidelity Limits

The encounter ships with five known gaps between this trainer and the live fight:

- **No arena mutation (D01).** Killer Honey flooding and tile hardening are omitted; phases 2 and 5 are easier here than live, because the player keeps the whole 19.2-tile arena instead of losing most of it.
- **No Plagued Nest (D02).** Only The Nest location ships; the harder green variant is deferred entirely.
- **No Nest destruction (D03).** Phase 6 always runs its full duration and always yields the default Beehemoth mix, rather than letting the player choose which Nests to destroy.
- **No player attacks, and therefore no Stun or Daze vulnerability windows (D04, D05).** Phases 1, 3 and 8 are harder here than live, because a real group suppresses those attacks by stunning the Queen during her vulnerability windows; this trainer has no mechanism to suppress anything.
- **No adaptive HP scaling (D06).** The authored 112,500 HP is a single-player tuning input, not a group-scaled figure.

In short: this trainer is easier than live play during phases 2 and 5, and harder during phases 1, 3 and 8.

### Interpretations Not Sourced

- **Phase-to-projectile-variant bindings.** The wiki's attack table does not say which phase fires which variant of a repeated sprite (for example, which stinger size appears in which phase); each phase's step authors this binding as a `trainer-authored` interpretation rather than a sourced fact.
- **Curse ordering against the minimum-damage floor.** The source states only that Curse is calculated "after defense and defense modifiers," and says nothing about this project's minimum-damage floor. The approved formula below applies Curse after the floor; this is this project's interpretation, not a sourced fact.

### The Damage Formula

Implemented exactly as written in step 21.3:

```ts
const EXPOSED_DEFENSE_PENALTY = 20;
const CURSE_DAMAGE_MULTIPLIER = 1.25;

function effectiveDefenseFor(player, armorPiercing): number {
  let defense =
    armorPiercing || hasCondition(player, "armorBroken")
      ? 0
      : PALADIN_STATS.defense;
  if (hasCondition(player, "exposed")) defense -= EXPOSED_DEFENSE_PENALTY;
  return defense;
}

// config/stats.ts
damage = Math.max(rawDamageHp - defense, rawDamageHp * minimumFraction);
if (cursed) damage *= CURSE_DAMAGE_MULTIPLIER;
return Math.ceil(damage);
```

Defence is resolved first and may go negative (Exposed stacked on armour-piercing or Armor Broken); Curse is applied last, after the minimum-damage floor. Seven worked cases for a raw 100-damage shot against the Paladin's 32 defence:

| Case | Effective defence | Damage |
| ---- | ------------------ | ------ |
| none | 32 | 68 |
| armour-piercing | 0 | 100 |
| Armor Broken | 0 | 100 |
| Exposed | 12 | 88 |
| armour-piercing + Exposed | -20 | 120 |
| Armor Broken + Exposed | -20 | 120 |
| Curse only | 32 | 85 |

The source's statement about Armor Broken against an already-negative defence cannot hold in this linear formula below a defence of 20; the only player preset has 32 defence, so that sub-20 case is explicitly not modelled.

## Implemented V5 Handoff - Step 24.4

Final record of the shipped Killer Bee Queen, `killer-bee-queen-nest-paladin-v6`, closing out the K01-K18 contract above. Nothing here overrides a decision above; it records what the fight settled on.

### Final Tuned Values

Step 24.2 tightened every `trainer-authored` cadence by 15-30% (cooldowns `x0.7`-`x0.85` floored at 0.3s, `initialDelaySeconds` at `x0.85`) across phases 1, 2, 3, 4, 5, 7 and 8; phase 6's machinegun cooldown and every sub-phase `durationSeconds` were left untouched (the machinegun was already below the floor, and durations are load-bearing for existing tick assertions). The 375 HP/second progression rate (K15) was not changed; the full fight still measures 373.43 seconds. The complete before/after table lives in [step 24.2's execution record](plan-archive/phase-24.md#step-242---tune-the-fight-for-trainability). The two sourced cadence numbers - `red-glaive-wave`'s 7-second cooldown and `white-bomb-advance`'s 15 degrees/burst - were never touched by tuning and are asserted by a regression test against the source extract.

### Sourced-Versus-Authored Split

A provenance defect was found and corrected before tuning: 76 of the Queen's 78 `wiki-prose`-tagged attack cadences were actually invented by phase 23 and had never been sourced numbers. The user approved relabelling 58 of the queen-archetype's own attacks (those whose entire cadence is invented) to `trainer-authored`, keeping only the two genuinely sourced cadences (`red-glaive-wave`, `white-bomb-advance`) as `wiki-prose`, and leaving the minion archetypes - sourced separately under K16 - untouched. Every attack still carries an explicit `tuningSource` (K13); the loader still rejects one with neither tag.

### The Two Unsourced Interpretations

- **Phase-to-projectile-variant bindings (K-era interpretation, step 23.x).** The wiki's attack table never states which phase fires which variant of a repeated sprite (for example, which stinger size appears in which phase); each phase's step authored this binding as a `trainer-authored` interpretation, not a sourced fact.
- **ROTMG "Hitbox Size" to tile width/height (step 23.1).** The mapping from the wiki's unitless hitbox size of 2 to this project's 2x2-tile body is this project's own interpretation, not a published equivalence.

### Closing Verification

Step 24.3's full matrix: four routine gates PASS (656 tests, 29.33s); full Chromium suite 36/36 passed; the pre-existing Crystal Worm regression (671 volleys, 30/60/120 Hz equivalence) unchanged; a new determinism test reproduces a full Queen fight identically at 30/60/120 Hz and under step batching; storage compatibility holds for v1-v4 Crystal Worm records and the v5->v6 Queen transition; session safety holds in both encounters and drill mode. A full real-browser Queen clear to the win screen is unverified (D12); the headless-simulation clear and the Crystal Worm's own browser win-screen path are proven instead.

## Implemented V6 Handoff - Projectile Appearance And Hitboxes

Final record of `killer-bee-queen-nest-paladin-v7`. This section adds the V6 appearance and collision contract; it does not reopen K01-K18 or the V5 handoff above.

### Appearance Catalog

- Nineteen colour families cover the 44 Killer Bee Queen projectile entries; seven code-generated pixel templates cover their shapes. The source record is [the projectile appearance source](projectile-appearance-source.md).
- The wiki projectile table has columns **Aesthetics, Damage, Condition effects, Speed, Range, Comments**. It publishes **no projectile hitbox or size column**; the sprite image is the only size evidence.
- The wiki renders the stingers, balls, glaives and bee at 5x; the hive images are 1x. Native grids are 7 x 1, 8 x 5, 8 x 8, 8 x 8, 49 x 28 and 8 x 6.
- The conversion is **12.8 native sprite pixels per world tile**, derived from the 16 x 16 player sprite over the 1.25-tile player body. This is a trainer interpretation (P04), not a client-verified hitbox.
- No ROTMG PNG is committed or shipped. The pixel grids and palettes are code and data; licensing review is D15.

### Compound Hitboxes

> **Superseded on 2026-12-20.** A shot is now a point that hits inside a 1 x 1-tile square round the player, in every fight, and the sprite-derived parts are deleted: see [A Shot That Is A Point](#a-shot-that-is-a-point-playerhitsquarehalftiles-hitcircleradiustiles). The text below is the history.

- A projectile's collision body is the union of four-vertex convex rectangles derived from its opaque horizontal pixel runs. The union exactly covers every opaque cell, and every opaque pixel is hittable (P05/P06).
- The same pixel grid drives drawing and collision, so a visible pixel and a hittable pixel cannot diverge (P03/P07).
- The simulation tests every part through the swept convex-overlap path. The largest authored template is the 49 x 28 hive shot with 58 parts; `MAXIMUM_BODY_PART_COUNT` is a fixed 58-part validation ceiling, asserted against the catalog by a focused test rather than recomputed at runtime.
- The old authored `body` values are removed from the 44 Queen entries. The Crystal Worm shard keeps `body` and its 1.45 x 0.65 tile hitbox (P11/P14).
- Bomb projectiles never body-collide in flight; their hitbox remains the sourced detonation radius of 2 or 3 tiles.

### Rendering And Bombs

- Each non-bomb appearance is pre-rendered once at native resolution and drawn from pooled nearest-neighbour images. A spent shard uses a dimmed variant of its own palette; the lob telegraph stays red.
- A bomb keeps the existing coloured 0.6 x 0.6 octagon in flight and plays a one-shot five-frame explosion at detonation, using the wiki strip's outer widths (4, 5, 7, 9, 13 px), 1 px border and family palette. The wiki frames are 4 x 4, 5 x 5, 7 x 8, 9 x 10 and 13 x 12; the runtime deliberately uses square frames as a decorative simplification scaled to the detonation radius. The frame duration is a trainer-authored placeholder (0.04 s per frame), because the wiki gives no timing.

### Rules Identity And Limits

- The Queen's rules identity is now `killer-bee-queen-nest-paladin-v7`; v6 and earlier attempts remain stored and are excluded from the v7 best.
- The hitbox sizes are derived from the sprite art, not from a wiki hitbox field. The small stinger is 0.547 x 0.078 tiles, the large stinger 0.625 x 0.391, the ball and glaive 0.625 x 0.625, the hive 3.828 x 2.188 and the bee 0.625 x 0.469. Do not describe these as verified client hitboxes.
- V5 cadences are unchanged. The hitbox-only comparison measured phase 1 at 8 hits / 7.40 s (V5) versus 8 / 7.42 s (V6), phase 3 at 11 / 5.72 s versus 8 / 5.08 s, and phase 6 at 15 / 5.30 s versus 15 / 5.30 s for the same fixed-seed idle scenario. Retuning is D13.
- The Crystal Worm shard's appearance and hitbox are unchanged (D14). No Plagued Nest content or `white-bomb-v3` was added (P10, D02).
- God mode is available on the Queen through the shared debug toggle state. It keeps the Queen config, ignores the numeric Crystal Worm tuning fields, and taints the attempt until retry, matching the existing session policy.

## Implemented V7 Handoff - Phase Selector And Drill Sets

Final record of the V7 practice selector (decisions R01-R18). It adds a training control only: no gameplay value, projectile, hitbox, condition, phase or encounter is added or retuned, and the Crystal Worm keeps its single phase while the Killer Bee Queen keeps her eight.

### The Drill-Set Contract

A drill is a sorted, unique, nonempty set of top-level phase indices plus a Loop flag (`DrillSelection`). The primary enemy starts in the first selected phase; minions keep their authored `startPhaseIndex`. Indices are 0-based top-level phase indices. An absent, null or empty drill means Full fight and stores `drill: null`. At the simulation boundary an out-of-range, negative, fractional or non-finite index is a `RangeError`; the URL parser instead rejects the whole list and falls back to Full fight. Duplicates and unsorted lists normalize before storage, so click order never matters (R03).

Only top-level phases are selectable. Selecting a phase includes its authored sub-phase cycle; an individual colour sub-phase is not a drill target (R06, D16).

### Supersession Of `?phase=N`

The old `?phase=N` behaviour is superseded. It used to start at phase N and then continue through authored progression to the encounter's real end. It now means a single-phase one-shot drill that clears when phase N exits. `loop=1` enables looping; any other `loop` value means one-shot. A malformed, repeated, fractional or out-of-range `phase` value falls back to Full fight, as does a repeated `loop` parameter. The single-value form remains valid (R07).

### Drill Semantics

| Selection        | Loop on                                                                              | Loop off                                                  |
| ---------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| Single phase N   | Re-enter N on every exit; at phase 8's health-zero exit reset to its entry fraction   | Play N once; clear when N exits; phase 8 clears at zero   |
| Group [a, b, c]  | a -> b -> c -> a; at the final phase's health-zero exit wrap to the first selected    | a -> b -> c; clear when c exits; if c is phase 8, at zero |
| Full fight       | Normal authored progression to the real end                                           | Normal authored progression to the real end              |

Every jump uses the normal phase-entry path below. There is one phase machine and one clock.

### Normal Phase-Entry Semantics

Every drill jump enters the target phase through `enterDrillPhase`. Health resets to the target phase's entry fraction, its telegraph and invulnerability window apply exactly as at an authored entry, authored minions marked `despawnOnExit` despawn when their owner leaves, and fired shards persist to their own lifetimes. When a drill leaves the last phase, which has no rest, what those minions spawned leaves with them (2026-12-20; in the shipped fights only Drummer Kaguya's finale is affected). Non-`despawnOnExit` minions stay in the fight. A drill jump is not a clean-slate clear of shards or minions (R13).

### The Primary-Only Rule

Only the primary enemy is drilled. A phase-driven minion keeps its authored monotonic progression, its own spawn cycle and its own phase transitions. A minion reaching zero health still ends the attempt as `cleared` even when the primary jumps in the same step; the primary's own drill jump does not mask it.

### The Final Phase

The final authored phase can loop only in drill mode. When a looped selection reaches phase 8's health-zero exit, its health resets to the phase entry fraction and the selection continues to the next selected phase - or back to itself for a single-phase loop - instead of clearing. With Loop off, phase 8 clears normally at zero health (R05). A one-shot group that ends before phase 8 sets `cleared` at the last selected phase's exit; it does not run on to the real end.

### Rules-Version Suffixes

Full fight keeps the encounter's base identity. Drills append (phase indices are 0-based, as in `?phase=`):

- single phase, Loop on: `-drill-p<N>`;
- single phase, Loop off: `-drill-p<N>-once`;
- group, Loop on: `-drill-p<a-b-c>`;
- group, Loop off: `-drill-p<a-b-c>-once`.

`-drill-p<N>` is unchanged from the earlier single-loop form. `-once` marks a finite drill, so a loop and a one-shot of the same set never share an identity, and different phase sets never compare (R08). `retainedBestSeconds` groups only identical rules versions. The History panel compares against the fixed Crystal Worm base version `crystal-worm-child-swarm-paladin-v4`; records from another version, including Crystal Worm drills and every Killer Bee Queen attempt, show as **Other rules** and never become the retained best.

### The Live Panel And Session Boundary

Opening the phase panel pauses through the session, not a second clock. Close resumes. Apply rebuilds the attempt at the first selected phase with a fresh seed and leaves it paused behind the open panel. A result closes the panel; Retry keeps the selection without reopening it; returning Home resets the selection to Full fight. The live panel overlays the right side of the playfield without resizing the arena or the canvas, and it reads published view data rather than driving per-frame simulation (R09, R10, R15-R17).

Selector state - open state, selected phases and Loop - is session-only. It is not stored in localStorage and resets on Home or reload; a `?phase=` URL is the explicit reload path (D17). There is no phase selector on the results screen (D18). The Debug panel is Crystal-Worm-only and no longer selects or loops phases; it keeps the Crystal Worm stat tuning, the debug toggles and the "Next sub-phase" action (R14).

### Verification

The phase 32 acceptance matrix reran the drill, phase-machine, session, view, component and App suites plus the named Chromium cases. The full fight still clears at **373.43 s** with peak **119** live shards, **1,906** peak collision parts and **13** peak enemies, identical to V6; the Queen's full fight remains deterministic at 30/60/120 Hz and under step batching; `npm run verify` passed lint, typecheck, test (818 tests) and build; five targeted Chromium cases passed. No performance bound was relaxed, and the selector adds no per-frame simulation work.

## Research Tooling - The Dev Tagger (Plan V8)

This section records V8's measurement capability, not a gameplay rule. V8 adds no projectile, phase, condition, hitbox, encounter or cadence value, and it promotes none of D13, D19, D20, D21 or D22. The later V9 retune below is a separate decision taken from V8's evidence; it promotes D13 for phase 3 only.

### The `research/` Boundary

- `app/src/research/` owns the tag model, the pure interval derivation, the export schema and its structural validator, the appearance and phase option builders, and the dev-only tagger route.
- The dependency is one-way: `research/` may import `game/config/`, and nothing under `game/` may import from `research/`.
- `research/tagging.ts` is pure: no React, DOM, video API, file access, Phaser, simulation or session import.
- `research/taggingOptions.ts` reads the encounter's authored phases and the resolved 19-entry appearance catalog through `game/config/`; it does not re-read or re-resolve authored JSON.

### The Dev-Only Route

- The tagger mounts only when `import.meta.env.DEV` is true and the URL carries `?tagger=1`. A production build contains no tagger component or chunk; the guard is the whole mechanism, with no second Vite entry point and no build-configuration change.
- A local video is chosen at runtime through a file picker and its object URL is revoked on change and unmount. The video is never uploaded, written into the repository or committed (D17 is unrelated and stays open).
- The displayed and recorded time is `requestVideoFrameCallback`'s `mediaTime`. `video.currentTime` is read only to choose a seek target for a non-recorded transport step. The typed frame rate sets the step size only.
- T37 adds coarse -5 s/+5 s and -30 s/+30 s transport jumps for navigation, with Shift+Arrow and PageUp/PageDown equivalents. A jump is still a non-recorded seek; frame stepping remains the tagging step, and every recorded time continues to come from `mediaTime`.
- Selection is sticky across tags: sprite-level appearance id, top-level phase, kind (`volley` or `rotating-arm`) and shot/arm count. Tags are spawn-only and top-level-phase-only. There is no variant picker, despawn tag, angle or rotation measurement, sub-phase field, phase-entry inference, import, resume or unload guard.
- The only correction mechanism is per-row delete. No outlier detection, running mean or sample count is shown.

### Evidence Files

- When a pilot measurement exists, `docs/killer-bee-queen-observations.json` holds the unedited tool export: the encounter id, the four provenance fields, the ISO recording date and the raw tags. `docs/killer-bee-queen-observations.md` holds the summaries and their reading.
- These files are cited evidence for a later decision, not runtime data. Nothing in the app reads them, and their validator is structural only: it does not check sprite ids, phase indices or tag times against the current configuration, so a later configuration change cannot invalidate a historically accurate observation.
- The committed JSON carries raw tags and provenance only. Derived means and standard deviations belong in the markdown. T34's schema test now reads the committed JSON and fails if it stops passing structural validation; nothing at runtime reads the file.
- The pilot is phase 3 only (D22). It made no cadence recommendation of its own; the retune below is a separate decision taken from that evidence.

### The Phase-3 Retune (Plan V9)

- Phase 3's seven attacks now cite `tuningSource: "video-observation"`, meaning their values were fitted from the tagged recording rather than estimated or taken from wiki prose. The evidence is [the observations JSON](killer-bee-queen-observations.json) and its [written reading](killer-bee-queen-observations.md).
- Blue and red volleys repeat every 0.40 s. The two 3-arm blue spirals counter-rotate at ±37.5°/s from a 0° / 60° offset, so their arms interleave into six balls and coincide into three every fourth volley, a 1.6 s beat. Red remains a clockwise 2-arm spiral at its authored 40°/s because rotation rate is not recoverable from spawn tags (D20).
- Yellow rings carry 8 balls every 2.50 s, the bee burst is a 4-way volley every 3.04 s, white bombs are 4 per volley every 3.23 s, and the Red Glaive wave is a 60-arm ring every 6.02 s.
- White bombs are the one video-versus-wiki conflict: the footage shows four, while the source extract's "cardinal/intermediate directions" implies eight. The recording is the authority for this trainer, and the conflict is recorded in the phase's authored comment and the observations markdown.
- The glaive wave's 6.02 s supersedes the wiki's "every 7 seconds" for this video. The user confirmed the footage shows about 6 s; the observation markdown and [plan V8](plan-v8.md) record the correction, and phase 33's original 7.0 s reading stays in its archive.
- All seven attacks start on the phase epoch (`initialDelaySeconds` 0), so the opening volley is the one the recording shows. Red's rotation, the zero delays and the telegraph/movement stay trainer-authored.
- The Queen's comparison identity advances to `killer-bee-queen-nest-paladin-v8`, because the denser phase invalidates time comparison with earlier attempts. Older attempts remain in history and are excluded from the new best by the existing exact-match rule.
- D13 is resolved for phase 3. Its remaining scope is the other seven phases, which stay deferred under D22 because no measurement exists for them.
- The real-browser phase-3 drill measured 3,519 frames over 60 s (sampled every 250 ms) at peak 112 live shards and 1,256 collision parts, with median 16 ms, p95 22 ms and a 76 ms maximum frame gap, against the derived encounter bounds of 1,571 shards and 91,118 parts. The pre-retune phase-3 figure was 50-52 shards / 416 parts and a 44-51 ms maximum, consistent with its old 60-shard bound, so the retune is about 2.2× the live shards. The full-fight headless run still peaks at 119 shards and 1,906 parts and clears at 373.43 s.

## The Arena Model, Killer Honey, And Centre Spawn (Plan V10)

Plan V10 (phases 37-40) gave every encounter a named, shaped arena instead of one implicit circle, added the Nest boss room's Killer Honey hazard, and fixed the Killer Bee Queen's opening spawn to start where her authored movement already expects her to be.

### The Shape Union

`app/src/game/data/arena.json` authors a map of named arenas, each with a `kind` ("circle" or "octagon"), a `centerTiles`, and zero or more hazard regions (W05). A circle is unchanged from the pre-V10 single implicit arena: `centerTiles` and `radiusTiles`. An octagon is defined by two authored numbers: `flatHalfWidthTiles`, the half-width of its four axis-aligned flat faces, and `cornerSumTiles`, the constant that fixes its four diagonal corner faces' offset from the centre (`cornerSumTiles / sqrt(2)`); `cornerSumTiles` must lie strictly between `flatHalfWidthTiles` and twice it, so the eight half-planes always bound a convex, non-degenerate octagon. `constrainBodyToArena` (`app/src/game/simulation/geometry.ts`) dispatches on `arena.shape.kind`, clamping a moving body's centre against whichever shape's half-planes apply; nothing else in the simulation needs to know a shape kind beyond "circle" or "octagon" exists.

The two named arenas: `crystal-worm-circle` (`radiusTiles` 19.2, unchanged) and `nest-boss-room`, an octagon with `flatHalfWidthTiles` 9.5 and `cornerSumTiles` 14.25 (`1.5 * 9.5`). Both numbers are measured walkable-space constants from [the Killer Bee Queen geometry source](killer-bee-queen-geometry-source.md) (W03): 9.5 tiles is the room's measured half-span between its flat walls, and 14.25 is the measured chamfer constant fixing how far the room's corners cut in from that span.

### The Hazard-Region Model

An arena's `hazards` array holds zero or more regions, each a `kind: "honey"` paired with a `region`: a `diamond` (`halfDiagonalTiles`, an axis-aligned diamond `|dx| + |dy| <= halfDiagonalTiles` centred on the arena) or an `annulus` (`innerRadiusTiles` / `outerRadiusTiles`, a ring centred on the arena). An annulus's `outerRadiusTiles` is validated against the arena's own inradius at load, so a hazard can never author itself partly outside the room. The Nest boss room carries two Killer Honey hazards, both measured from the geometry source's zones A and D (W07): a 3.5-tile half-diagonal diamond at the centre pond, and a 7.5-9.5-tile annulus at the outer ring (W32: authored from the start, in every phase including phase 1, as a deliberate partial pre-emption of the still-deferred progressive-flood mechanic - see D01 below).

`honeyAt(arena, positionTiles)` (`app/src/game/simulation/terrain.ts`) is the sole occupancy test: true when a point lies in any hazard region. It is deliberately a **centre-point test**, not a body/outline overlap (W12) - the opposite choice from `constrainBodyToArena`'s whole-body wall containment, and the two are not meant to be unified. A body can be half over a hazard's boundary; only where its centre sits decides whether honey applies.

### Killer Honey's Two Effects

Honey has two player-facing effects, each on its own evidence footing:

- **Speed**: a flat `HONEY_SPEED_MULTIPLIER` of 0.75 while standing in honey - a Killer Honey wiki fact - ramping down `HONEY_RAMP_PER_SECOND` (0.05) per second of unbroken contact, floored at `HONEY_SPEED_MULTIPLIER_FLOOR` (0.50). The wiki gives no ramp curve, so the 0.05/s ramp and the 0.50 floor are trainer-authored, not sourced; only the 0.75 starting value and the fact that honey slows movement at all are wiki facts.
- **Damage**: a flat `HONEY_DAMAGE_HP` of 60 armor-piercing damage per tick - also a wiki fact - on a `HONEY_DAMAGE_INTERVAL_SECONDS` cadence of 1.0 s. The Killer Honey wiki page gives no tick rate of its own, so the 1.0 s interval is **inferred**, not authored from scratch: it borrows Evil Water's documented cadence ("55 armor piercing damage per every second you are in Evil Water"), the nearest sourced hazard with a stated rate.

Both effects are **player-only and countdown-inert** (W13): nothing in the model applies honey's speed or damage to an enemy, and `honeyAt` is only ever evaluated once the session is in its `"playing"` phase, so a player standing in the pond during the start countdown takes no damage and suffers no slow.

### Step Ordering: A One-Step Lag

Honey occupancy is evaluated **after** a step's movement finalises the player's new position, so the speed multiplier a given step uses reflects contact accumulated **before** that step began. Concretely: entering honey slows the player starting the step after they first stood in it (the first step inside is still at full speed), and leaving resets `honeyContactSeconds`/`nextHoneyDamageAtSeconds` to zero immediately, so re-entry damages on the very first step inside (due-immediately), making dipping in and out never cheaper than standing still. This is the same one-step lag the condition model already carries for other effects, deliberately unchanged here. Over a short enough traversal (the centre pond is only 3.5 tiles across), this lag's extra full-speed step is a non-trivial share of a short sample, so a tight real-time measurement of the 0.75 multiplier reads a little high; the effect is still clearly present (see `app/tests/app.spec.ts`'s phase-40 Playwright case).

### Scale Re-Anchor

Plan V10 also re-anchored the appearance catalog's native-pixel scale: `AUTHORED_APPEARANCES.pixelsPerTile` is now 9.0 (`app/src/game/data/projectile-appearances.json`), down from the pre-V10 12.8 native sprite pixels per tile. The three hive-grid appearances (`AuthoredAppearance.sourceUpscale`) are authored at a `sourceUpscale` of 4, because those three grids are transcribed at a 4x render rather than the catalog's native 1x; an appearance's effective tile size is `pixelsPerTile * sourceUpscale`, read back down to 9.0 for every appearance that doesn't author an upscale (defaulting to 1). The player's own body was refined by plan V11 and then simplified by the 2026-11-05 follow-up. The authored body is now the symmetric 5 x 7 body core: `0.556 x 0.778` tiles (`5/9` and `7/9`), using the approved `beveled-octagon` with no lateral sword-arm bump. The Paladin 6 x 8 hull from V11 is superseded and no longer authored. Drawing and collision still share the same `verticesTiles` polygon (Q11), so the white marker remains the hitbox. ROTMG players report the real player hitbox as a 1 x 1-tile square; that is community evidence, not a wiki stat, and the trainer deliberately keeps the visible body instead. Provenance: [the player body source record](player-body-source.md). Both encounters take the follow-up comparison break: `crystal-worm-child-swarm-paladin-v7` and `killer-bee-queen-nest-paladin-v11`. The Killer Bee Queen's own 2x2-tile body is unchanged by either: her hitbox size is a separate, directly sourced RealmEye stat (Hitbox Size 2), not a derivation from the sprite/appearance pixel scale at all, so neither the pixel re-anchor nor the player's shrink gives a reason to touch it.

### Centre Spawn And Release (Step 40.1/40.2)

The encounter-level opening-spawn placement (distinct from the per-phase minion placements `AuthoredSpawnPlacement` already covered) is authored as a rule union in `encounter.json`'s `spawns.placement`: `{ "rule": "farthest-from-player", "ringRadiusFraction": ..., "goldenAngleDegrees": ... }` (the pre-V10 behaviour, kept byte-for-byte for the Crystal Worm) or `{ "rule": "arena-center" }` (new). `arena-center` authors neither ring field - an extra `ringRadiusFraction` or `goldenAngleDegrees` under that rule is rejected at load, so a stale leftover value can never look meaningful. The Killer Bee Queen now uses `arena-center`: her phase-3 `move-to-point` movement already targets the arena centre and holds it there, so starting her there removes a ~5.4 s walk-in (at her 3 tiles/s chase speed, from the old 16.2-tile farthest-from-player ring) that a phase-3 drill had no reason to make a trainer sit through. Her phase-1 orbit then approaches its own, separately retuned 8.0-tile radius (plan V10 phase 38) starting from the centre rather than from the old ring.

`resolveSpawnPosition` (`app/src/game/simulation/simulation.ts`) is the single function resolving this rule, shared by the opening `spawnEnemy` call and exported for reuse rather than a second placement computation elsewhere. A `repositionPrimaryEnemy` helper, built the same way (identifying the primary enemy exactly as `advanceSubPhase` does, by `archetypeId === config.primaryArchetypeId`, and passing the resolved position through `constrainBodyToArena`), is also exported for a future live-apply path that mutates a running attempt's enemy in place; today's `SessionController.applyDrill` already fully recreates the simulation on every call (a fresh `createSimulation`, which itself resolves this same placement rule for the freshly spawned enemy), so wiring that helper into `applyDrill` as well would be redundant for `arena-center` and would actively disturb the Crystal Worm's farthest-from-player reproducibility (a second placement resolution re-derives the opening bearing with `state.enemies.length` already incremented, and can consume an extra random draw) - see the comment on `applyDrill` for the full reasoning.

### Bombs As Their Own Shot (Plan V15 Phase 49)

A bomb is an authored projectile type: a `projectiles.json` entry with `"type": "bomb"` holds `rangeTiles`, `travelSeconds` and `detonationRadiusTiles` alongside the usual damage, conditions, appearance, source and policy fields, and rejects `speedTilesPerSecond` and `motion`. An entry without `type` is a bullet, exactly as before. The `lob` motion kind no longer exists (N21 supersedes K02's `lob`).

At runtime `state.bombs` holds `BombState`, separate from `state.shards`, with its own advance (`app/src/game/simulation/bombs.ts`), collision and drawing. A bomb never collides in flight; it hits only by detonating, once, in the step its age reaches `travelSeconds`, and a detonation that misses still reports an event. Bombs and shards share one id sequence (`nextShardId`) and each step resolves both lists merged by ascending id (N23), so hit and detonation order is identical to when both lived in one list; `bomb-split-characterization.test.ts` and its committed snapshots prove this. A bomb's velocity is `(destination - spawn) / travelSeconds`; no speed exists on a bomb (N25). Its destination is the spawn point plus the firing direction times `rangeTiles` (N24), and all five shipped bombs author `rangeTiles: 1.8` with `travelSeconds: 0.6`, exactly where the former speed 3 tiles/s x 0.6 s landed them. The wiki lists no bomb speed, so the old speed had no source.

### The Targeted White Bomb (Plan V15 Phase 50)

An attack may carry `"target": "player"` (N28-N30). Only a `spread` with `shots: 1` and `aim: "player"` that fires a bomb may; the runtime `validateAttackSpec` rejects it on a bullet, on more than one shot, on a fixed aim and on a ring. The bomb lands exactly on the player's position at fire time (captured by value, no lead and no homing, N13), in exactly `travelSeconds` at any distance, ignoring `rangeTiles` (N27). Its velocity is `(destination - spawn) / travelSeconds`, so a farther target means a faster bomb.

The Queen's phase-index-0 `white-bomb-targeted` adopts it (N02), which is the only shipped attack that changes in plan V15. Her rules identity advances from `killer-bee-queen-nest-paladin-v11` to `killer-bee-queen-nest-paladin-v12`; older attempts stay stored and are excluded from the new best. The Crystal Worm's identity is unchanged. Phase 1 is now harder, because this bomb used to land 1.8 tiles from the Queen along the bearing and now reaches the player: a standing player is hit once, and a player moving at the Paladin's speed for the bomb's 0.6 s clears the 2-tile detonation radius (both proved by `bombs.test.ts`).

Measured with the headless idle-player god-mode full-fight clear (seed 1, the same run as before the change): cleared at 373.43 s, peak 119 live projectiles (shards plus bombs) and 1,906 collision parts. These equal the pre-change figures, because god mode ignores hits and the targeted bomb's cadence and the Queen's phase timing do not depend on where it lands.

On 2026-11-18 the user approved the solo-nest video study [`killer-bee-queen-study-TFclwuPtC94.json`](killer-bee-queen-study-TFclwuPtC94.json) (recorded 2026-11-14T20:45Z) as correct and asked for it in the game. The Queen's attack lists are now that study's export, so `studyExport.test.ts` proves the committed study reproduces her shipped file. The study changes 13 attacks to `video-observation` values and adds 8. Phase 2 yellow has a one-arm `white-bomb-ring` plus a new player-targeted `target-white-bomb`. Phase 5 red has counter-rotating 4-arm Red Ball rings (`red-ball-stream-scatter`, new `ccw-red-ball-stream-scatter`), a 15-arm glaive ring, and 3-arm rings of spreads for the hive-spiral shotgun and Large Red Stingers. Phase 5 yellow has a 6-arm Bee Shot spiral and a 4-shot scatter per glaive-ring arm. In phase 6, `stinger-machinegun` starts at 0 degrees and turns 15 degrees per second counter-clockwise, and six new 2-arm `machine-gun*` rings fire 1, 3, 5, 7, 9 and 10 scattered shots per arm. Phase 7 has a 10-arm red stinger ring, a 3-arm blue glaive spiral, a rotating 6-arm blue ball ring, an 8-arm blue stinger ring and a 16-arm hive-range ring. Segment timings, telegraphs and invulnerability are unchanged, because the study accepts no segment values. An authored attack has no start or end time inside its phase, so all seven phase 6 machine guns fire for the whole phase, and the study's marks show them firing one after another. Step 23.8's guaranteed safe gap no longer exists. Her rules identity advances from `killer-bee-queen-nest-paladin-v12` to `killer-bee-queen-nest-paladin-v13`; older attempts stay stored and are excluded from the new best. The Crystal Worm's identity is unchanged.

### Composite Patterns (Plan V15 Phase 51)

A ring's arm can fire a pattern. `armPattern` is optional on the outermost ring (absent means `single`, so all 53 existing rings are byte-identical, N05) and is `single`, `spread { shots, arcDegrees }`, `scatter { shots, coneDegrees }` or an inner `ring { arms, phaseOffsetDegrees?, armPattern? }`, nested without restriction (N03). Only rings host arms (N04). An inner pattern has no aim and centres on its arm's bearing (N06); only the outermost ring has `emitterRadiusTiles`, and each shot spawns offset along its own bearing from the enemy, not from a shared arm tip (N07). An inner ring is static: it rejects rotation, per-burst advance, gap sectors and arm spread (N11). Gap sectors, per-burst advance and arm spread act on the outermost arm's bearing, so a gap removes a whole arm (N08). One attack has one projectile, one cadence and one `armPattern` for every arm (N09).

**Random draws (N12).** A volley draws one unit-random value per final scatter shot, in depth-first arm order, through `scatterDrawCount(pattern)`. A shot a gap removes still consumes its draw, so the draw count is a constant of the pattern and the generator's stream does not depend on rotation. A pattern with no scatter draws nothing, so the stream of every existing attack is unchanged.

**Accepted risk (N10).** The validator enforces no nesting depth or volley size; only the existing `safeCount` rule on each count applies. A typo can therefore author a huge volley. The user chose this knowing a ring inside a ring from a shared origin only adds bearings. `attackShardBound` multiplies by the final shots per arm, so the derived live-shard bound grows with a composite.

Nothing shipped uses a composite (N01); `armPattern` is exercised by tests and fixtures until a later decision authors one.

### Front-Relative Aim (Plan V15 Phase 52)

`spread` and `scatter` gain a third aim, `aim: "front"` with a required finite `offsetDegrees` (0 is ahead, 180 behind, any finite angle otherwise; N16), alongside `player` and `fixed`. Rings keep an absolute phase and have no aim (N14), and an inner pattern has none either (N06); the validator rejects `aim` and `offsetDegrees` on a ring and on an inner pattern. The bearing is the enemy's heading plus the offset.

**Heading (N17).** `EnemyState.headingRadians` is the direction of the enemy's last movement, in radians clockwise on screen from +x. It is updated only where movement commits a new position, when the step's displacement exceeds `HEADING_MIN_DISPLACEMENT_TILES` (1e-9 tiles, a numerical tolerance matching `orbitRingToleranceTiles`, not a gameplay value), and held otherwise: a stationary enemy and an enemy that has stopped keep their last heading. It reads no randomness. An archetype's optional `initialHeadingDegrees` sets the starting value (absent means 0) and is required, by the runtime validator, whenever one of the archetype's attacks in any phase or sub-phase aims `front`.

**Source and status (N18).** The Killer Bee Queen's first phase (phase index 0) firing a shot relative to her front is **the user's video observation, not a wiki fact**: the wiki describes that phase's stingers as "directed spreads" at nearby players, and the source document has no occurrence of "front", "ahead", "behind" or "facing". No shot was named. No shipped attack uses `front` yet; the capability is exercised by tests and fixtures only (deferred register D27).

### Tagging And Previewing Composites (Plan V15 Phases 53-55)

**Tag shape (N19, N31-N35).** The tag schema stays version 2; every new field is optional and additive, so committed evidence stays byte-identical. `TagAim` gains `front`, which records only the aim (N19). A ring tag (`rotating-arm` or `fixed-ring`) may carry `armPattern` (`spread`, `scatter` or `ring`), required `shotsPerArm`, and, for `spread` and `scatter`, a required `armArcDegrees`; one level of nesting only (N33). A `rotating-arm` tag may carry `clockwiseDegreesPerSecond` and `initialPhaseDegrees`, each independently. The cone, rate and phase are **typed estimates, not measurements** (N34, N35), superseding T27 for exactly these fields. `armPattern` joins the Z06 grouping key; rotation and arc values do not.

**Preview (N36-N40).** A tag still matches by sprite and pattern family (M03), so a composite tag matches a plain ring. `withTagGeometry(pattern, tag)` lays the tag over the matched pattern: arms, arm pattern (absent means single-shot arms, even on an authored composite), shots per arm, cone, typed rotation (each independently, else the authored value), and aim. A tag's `player` or `front` replaces the authored aim (front keeps the authored offset, else 0); a `fixed` tag changes nothing. A `rotating-arm` tag's arm 0 bearing is its phase plus its rate times the time since the first tag of its `groupKey` group (N37); a `fixed-ring` has rate 0 even on a rotating attack. This supersedes M06 for `rotating-arm`. Per-burst advance and arm spread stay excluded (N38). Scatter draws are even, `(i + 0.5) / shots`, for each scatter instance in depth-first arm order (M09). A targeted bomb lands on the slider player point, but only when the resolved pattern is one shot; with more shots the tag's count wins and the bomb uses its range (N40). The preview gains an enemy-heading slider (0-360 degrees in 1-degree steps, an approval of N20) that turns only `front`-aimed shots and shows an arrow on the emitter; it starts at the primary archetype's `initialHeadingDegrees` or 0, is not persisted (M24) and resets on reload.

**Export (N41-N43).** `authoredAttackFromTag(tag, config)` converts a matched tag to an `AuthoredAttack` shown as JSON in a read-only box with a copy button; nothing writes a file. `projectile` and `cadence` come from the matched attack, never from the tag's intervals (T08, T32, D13); the id is the attack's id plus `-tagged`; `tuningSource` is `video-observation`. The pattern is exactly the one the preview draws, with the phase written back in degrees (so `initialPhaseDegrees` is measured at the first tag, not the game's clock start, and a `fixed-ring` exports rate 0). The attack's `target` survives only while the exported pattern is still the single player-aimed shot N30 requires. A front-aimed export carries a note that its archetype needs `initialHeadingDegrees`. An unmatched tag cannot export.

### Repeating Marks (Plan V30)

Marked attacks repeat on a derived period until their segment ends: each segment's period is computed once at entry from its marked attacks, so all of them repeat together instead of firing once and stopping (the Queen's phase 1 used to go silent at about 96% HP). An attack's own `periodSeconds` and `stopAfterSeconds` still apply. This changes the Queen's rules identity to `killer-bee-queen-nest-paladin-v15`; older attempts stay stored and are excluded from the new best. The Crystal Worm's identity is unchanged.

## Square Arena And The Loom Encounter (Plan V40)

Plan V40 (phases 122-125) added the mechanics the Loom encounter needs. Every value is trainer-authored (DC-V40-4, the Loom Value Sheet); no ROTMG fidelity claim is made (DC-V40-2).

- **Arenas.** `arena.json` gains the `square` kind: `centerTiles` and `halfWidthTiles`. `loom-square` has half-width 12 (a 24-tile square) and no hazards. The player starts at (0, 7.5).
- **Spawns.** A spawn placement `offsets-from-owner` puts each instance at an exact offset in tiles from its owner with an authored heading in degrees (0 east, 90 south, y south). Loom spawns 12 shuttles and 8 posts this way when the core enters. An encounter may set `maxConcurrentMinions` (Loom: 20).
- **Movement.** A square path moves an emitter along the sides of a square at 2.5 tiles/s. The 4 inner shuttles go clockwise from (5, 0), (0, 5), (-5, 0), (0, -5); the 8 outer shuttles go counter-clockwise from the corners and side midpoints of the 10-tile square. The core and the 8 posts (1 x 1, on the walls at 11.5 tiles, facing away from the wall) are stationary.
- **Aim.** An aim may target the arena centre. Combined with a one-of pattern, a shuttle dart picks with equal chance between a dart aimed at the player and a dart aimed at the arena centre inside a 4 degree scatter cone.
- **Attack timing.** The core fires a ring of 5 arms, turning 12 degrees/s clockwise, one orb per arm every 0.5 s, first at 2 s. Shuttle cadence is a cooldown list (1.6, 2.2, 2.8 s, first at 1.5 s) that from 5 s shortens by 0.02 s per second, up to 1.0 s in total. Posts fire one bolt every 2.4 s, first at 2 s, together.
- **Bullets.** All `linear`, hit once, no conditions, not armour piercing: `loom-orb` 3 tiles/s, 14 tiles, `beveled-octagon` 0.6 x 0.6, 70 HP; `loom-dart` 4.5 tiles/s, 20 tiles, `rectangle` 0.7 x 0.2, 100 HP; `loom-bolt` 12 tiles/s, 23 tiles, `rectangle` 1.0 x 0.35, 150 HP. A projectile may carry a body together with an appearance: the body collides and the appearance only draws.
- **No boss, no win.** The core has no health (DC-V40-17) and there is no win state (DC-V40-18); a run ends only when the player dies, and the results record the survival time and show no boss health bar.
- **Rules identity.** Loom is `loom-paladin-v1`. The `rectangle` shape changed the Crystal Worm and Killer Bee Queen hashes, so they became `crystal-worm-child-solo-paladin-v3` and `killer-bee-queen-nest-paladin-v20` (DC-V40-22).

**Plan V53 (phase 155): `killer-bee-queen-nest-paladin-v21`.** Applies the phase-3 findings of plan V52 to the Queen: a new `white-bomb-v3` (1.6 s, 4.5 tiles) used only by `white-bomb-compass-ring` (`white-bomb-v1` and `white-bomb-v2` unchanged); `bee-shot-burst-occasional` is a ring of 4 arms of 3 shots over 16 degrees (8 degrees between shots); `red-ball-spiral-cw` turns 28 deg/s; `yellow-ball-ring-frequent` has 9 arms. The rules fingerprint changed with it. **This breaks comparison with v20 runs**, which are kept and shown as other rules.

**Plan V55 (phase 160): `killer-bee-queen-nest-paladin-v22`.** Applies the phase-4 findings (`phase-4-glaive-circle`, recordings `TFclwuPtC94` and `m5gZVbJv8R8`, deferred item D73) to the Queen. The three glaive rings (`yellow-`, `red-` and `blue-glaive-spread-ring`) no longer use six marked volleys: they share one 1.45 s cadence whose first wave is 3.067 s into the phase and that repeats until the phase ends. Each ring has 4 arms of 5 glaives in a `spread` fan 24 degrees wide (6 degrees apart), turns 22.5 degrees per wave counter-clockwise on screen (`perBurstAdvanceDegrees: -22.5`; the owner corrected it from clockwise; bearings are atan2 with Y south, so a larger angle is clockwise; the old 7, 11 and 13 degree advances are superseded), and starts at 0 (blue), -22.5 (red) and 45 (yellow) degrees; speeds stay 2.5, 4 and 6 tiles/s. The Queen moves in an `orbit` of radius 0.58 tile around the arena centre at 121 degrees per second counter-clockwise, about one lap in 3 s. `tuningSource` is the new `footage-measured` value (validator extended with the owner's permission; recordings `TFclwuPtC94` and `m5gZVbJv8R8` are cited in the phase comment). The study exporter keeps a track flagged `exportsCadence` with no volley mark as an attack with its cadence (volley marks still win), so the committed study exports to the shipped Queen file unchanged. The rules fingerprint changed with it. **This breaks comparison with v21 results.**

**Plan V56 (phase 161): `killer-bee-queen-nest-paladin-v23`.** Applies the confirmed phase-1 corrections of deferred item D73 (recording `m5gZVbJv8R8`) to the Queen. `RingPattern` gains `aim: "player"` (the ring's first arm starts at the bearing to the player, with no offset). `blue-bomb` takes 1.6 s (phase 2's `blue-bomb-ring` changes with it), phase 1's `blue-bomb-ring` has 4 arms, and phase 1's `white-bomb-targeted` uses `white-bomb-v3`. Phase 1's red and yellow stinger spreads become a 3-arm player-aimed ring whose arms are 2-shot spreads 11 degrees wide, the blue stinger spread is 18 degrees wide (9 degrees apart), and the duplicate red mark (+8.1 s) and blue mark (+0.033 s) are removed. The rules fingerprint changed with it. **This breaks comparison with v22 results.**

**Minion death fix (2026-12-13): `killer-bee-queen-nest-paladin-v24`.** A minion whose health the weapon brings to zero is removed from play on that step, after its `enemy-damaged` event (`killed: true`) is emitted. Before, it stayed in the enemy list at 0 HP and kept moving, firing, dealing contact damage and counting toward the minion caps. The primary enemy is unchanged: at zero HP it still clears the run or respawns. The Queen fight is the only shipped encounter with killable minions; no data value changed beyond the version. The owner approved the rule. **This breaks comparison with v23 results.**

**Player height cut (2026-12-16): every encounter.** The shared player body is cut to 60% of its height, `0.556 x 0.778` to `0.556 x 0.467` tiles, still a centred beveled octagon ([the player body source record](player-body-source.md)). The player was still drawn at `0.556 x 0.778` tiles until 2026-12-17; it is now drawn exactly at its hitbox. Every encounter's rules version moves on: `crystal-worm-child-solo-paladin-v4`, `loom-paladin-v2`, `miasma-paladin-v3`, `patience-paladin-v4`, `celestial-paladin-v3`, `killer-bee-queen-nest-paladin-v25` and `orrery-paladin-v3`. Earlier results stay in history but are not compared with the new ones.

**One hit square (2026-12-20): ten encounters.** One collision rule for shots in every fight: see "A Shot That Is A Point". The ten fights that tested a shot's outline against the player's octagon move to a new rules version: `crystal-worm-child-solo-paladin-v5`, `loom-paladin-v3`, `miasma-paladin-v4`, `patience-paladin-v5`, `celestial-paladin-v5`, `killer-bee-queen-nest-paladin-v27`, `orrery-paladin-v6`, `leucoryx-paladin-v10`, `foundry-paladin-v2` and `switchyard-paladin-v2`. The four Moonlight-style fights keep their versions, because their rule is the same. Earlier bests stay in history but are kept apart. Owner's decision. Measurement: the same bot on seeds 1 to 3, up to 90 s a run, starting each of the ten fights from the beginning, took 0 hits in nine fights under both the old and the new rule, and in Switchyard 8 hits (3, 4, 1) under the old and 9 (3, 4, 2) under the new. It shows the fights can still be dodged, not how hard they feel.

**Phase-1 drill entry spawns (2026-12-17, issue #177): `celestial-paladin-v4`, `orrery-paladin-v4`, `kitsune-umi-paladin-v4`.** A drill that starts in phase 1 (the opening phase, index 0) no longer enters that phase a second time: the opening spawn has already entered it and resolved its entry spawns. Before, Celestial's phase-1 drill started with its 4 gunners and its spawner twice, and Orrery's and Kitsune Umi's despawned and respawned their `despawnOnExit` minions under new ids. A phase-1 drill now starts in exactly the state of the full fight. Full fights are unchanged, and Loom, Miasma and Patience drills already matched. The owner chose a base version bump. **This breaks comparison with v3 drill results of those three encounters.**

**Drill loop entry minions (2026-12-17, issue #177 follow-up): `killer-bee-queen-nest-paladin-v26`.** Every drill entry (the start, a loop restart, a drill jump and the debug panel's phase jump) first removes the primary's minions of the entered phase's spawn archetypes, and every enemy those minions spawned, then spawns the phase's entry minions afresh. Before, a looped Queen drill of phase 6 added another nest and its workers on each restart, and phase 8 added another set of adolescent beehemoths, while the previous set was still alive. Full fights are unchanged, and no other shipped encounter's drill changes. The owner chose this rule. **This breaks comparison with v25 Queen drill results.**

## The Miasma Encounter (Plan V45)

Plan V45 (phases 134-136) added Miasma as a fourth encounter beside the Queen, the Worm and Loom, which stay unchanged. Every value comes from [the Miasma value sheet](miasma-encounter.md) (version 1). Timings are steps / 60 s and distances are 64 px = 1 tile, an approved assumption and not a measured claim. Angles use the application convention (0 east, 90 south, y south).

- **Inventory and arena.** One `miasma-cube`, 24 `miasma-portal` and 9 `miasma-gun`, all unkillable (no health block, no contact damage, no player blocking): 33 minions plus the cube. The arena `miasma-square` is a 60 x 60 square (`halfWidthTiles` 30, no hazards). The player starts at (-12, 9). The cube opens at (-1.5, 0.5) from the arena centre through the `arena-offset` placement, once at time 0. Rules version `miasma-paladin-v1`, capacity 33, the existing 3 s countdown and session model.
- **Portals.** Four arms of six, spawned bottom, right, top, left, near to far, at cube offsets (0, 3.5 + 2i), (4 + 2i, 0.5), (0, -3.5 - 2i), (-4 - 2i, 0.5). One archetype serves all 24: heading = bearing to the cube - 90 and speed = initial cube distance x 0.6 /s, resolved once at spawn (bottom/top arms 2.1 to 8.1 tiles/s; right/left 2.418677 to 8.405355).
- **Derived square loops.** The `square-loop` movement holds still until step 100, then moves linearly at the resolved heading and turns +90 degrees at steps 200, 400, 600 and so on (measured from spawn). The first leg is half a side (the initial distance), later legs are twice it; a step crossing a turn spends its residue on the new heading, and the loop repeats every 800 steps. It is not an axis-aligned or owner-centred square.
- **Guns.** Nine stationary guns at cube offsets (-14, -15.515625) facing 90 with a 5-step first delay, (-16..-13, 13..16) facing 0, and (13..16, -16..-13) facing 180, all others with a 1-step delay (a per-instance `initialAttackDelaySeconds` override on one shared archetype). Each fires a two-shot front spread (90 degree arc, offset -45) every 40 steps, so one laser flies at heading - 90 and one at heading.
- **Cube attacks.** Two six-arm grey rings with emitter radius 0, no continuous rotation and -10 degrees advance per volley: A at step 1 with phase 0 and B at step 25 with phase -30, both every 130 steps. The firing angles repeat after six pairs (780 steps).
- **Portal attacks and stepped cadence.** The green shot (first at step 60) picks equally between a player-aimed shot and an owner-aimed (the cube) scatter with discrete offsets 0, -1, -2 and -3 degrees. The next cooldown is drawn from [120, 160, 200] steps; the `cooldownStepRamp` (from step 90, every 60 steps, 1 step shorter, capped at 100 steps) shortens only future rearms, ending at [20, 60, 100] steps at step 6030. The blue ring (first at step 150, every 50 steps) has three arms at the current heading + 90 and is enabled only for portals whose initial cube distance exceeds 8.75 tiles (the 4th to 6th of each arm: 12 portals), through `minimumOwnerDistanceTiles`. Seeded draw order per green shot: `one-of`, the offset when owner-aimed, then the cooldown; nothing else draws.
- **Projectiles.** All have no conditions, are not armour piercing, expire by lifetime only and use `once-per-shard`: a shot that hurts the player stays and cannot hurt again. Damage is raw x 775 / 20. `miasma-grey` 77.5 HP, 3 tiles/s, linear 15 tiles; `miasma-green` 155 HP, 3 tiles/s, linear 15 tiles; `miasma-blue` 77.5 HP, 2 tiles/s, boomerang reversing at 0.75 s and expiring at 1.5 s; `miasma-laser` 232.5 HP, 15 tiles/s, linear 75 tiles. Grey, green and blue are `beveled-octagon` 0.6 x 0.6, the laser a `rectangle` 1.0 x 0.35. All use `tuningSource: "encounter-sheet"` and the source `docs/miasma-encounter.md v1`.
- **Endless result.** There is no start line, exit, timed clear, milestone, score, camera event or boss health bar; the run ends when the player dies and reports elapsed seconds.
- **Authored placeholders.** The bodies (cube 2 x 2, portal 0.8 x 0.8 and gun 1 x 1, all `beveled-octagon`), the four projectile bodies above and the four appearances (the Loom orb and bolt templates in new palettes, no image assets) are authored placeholders, not extracted collision or art data. The blue-volley-then-turn ordering (movement first, so the volley uses the post-turn heading) is an authored deterministic assumption.
- **Data-only fields, no tagger controls.** The owner aim, front-oriented ring, discrete scatter offsets, stepped cooldown ramp, `arena-offset` placement, owner-derived headings, per-instance initial attack delay, owner-distance gate and `square-loop` movement are data-only for now. The tagger gains no controls for them; its export only validates the shared catalog against the largest encounter capacity.

## The Kitsune Umi Encounter

Kitsune Umi is a survive encounter in the 15 x 19 tile `umi-room` rectangle; its player spawns at (0, 3) with `sick`, `silenced`, `drought` and `petStasis` for the whole attempt. The owner confirmed on 2026-12-16 that permission was given to use the fight, its name and the fan game's sprites, and on 2026-12-17 the same for a second fan game, Umi Practice. Since rules version `kitsune-umi-paladin-v7` every value follows one order of sources, set by the owner: the Exalted Sanctum extract, the RealmEye wiki, recordings of the real fight, Umi Practice, Umi Simulator. [The review](exalted-sanctum/umi-review.md) gives the source of each value and what still differs from the real fight; [the recordings](exalted-sanctum/umi-footage.md) give the measurements. Its goal is 288 s on the survive clock. Its `surviveZone` is the lantern: radius 2.4 tiles, charge 3 s, cap 4.5 s, clock multiplier 2. Only its Rage is in Challenge.

- **Phases.** **Procession**, **Remembrance**, **Rage**, **Finale**, each 72 s of the survive clock from its own entry (`exitAfterClockSeconds`), which is 37.5 s beside the lantern. Between two phases lies a rest of 4.5 s (`restSeconds`), in which the clock stands still. The hidden controller at the centre spawns each phase's boss and lantern and removes them when the rest after the phase ends, so the minion cap is 2; during a rest they stay where they were, idle and untouchable. Shots already in the air fly on. Attacks start with the phase, without a pause.
- **Every shot** hits within 0.5 tiles of the player on both axes, whatever its drawing (`player.hitSquareHalfTiles`), ignores defence and hits once. Its drawing has the extract's `Size`.
- **Procession.** The boss bounces between the walls at 7.5 tiles/s, left first, on a closed path of 8.609 s from (0, -10); at the start and at every bounce it fires 12 `umi-foxfire-fast` and 4 `umi-foxfire-slow`. `umi-wall` shots (80 HP, 4 tiles/s) rise from y = 10 every 0.613 s, at x = ±4.5, ±6.5 and ±8.5, and 0.4 s later at ±5.5 and ±7.5. For the first 7.5 s a row of `umi-rain-fast` falls every 0.614 s; then rows of both rains fall every 0.86 s, in two or three of the nine columns from x = -4 to 4. The lantern travels 8 tiles up and down at 2.48 tiles/s.
- **Remembrance** builds up: the cage at once, the waves at 1.3 s, the stars and scythes at 8.1 s, the spirits at 11 s. The boss stands at the centre and fires three `umi-star-spiral` every 0.408 s, each volley turned 18 deg counter-clockwise. A green flame, which is not drawn, circles her 2 tiles out and leaves three kinds of `umi-wave`, 28.95 deg further every 0.408 s: one starts at once, one waits 2.5 s, and half a beat later one waits 1.25 s. An orange flame, not drawn either, circles 5 tiles out opposite the lantern and throws ten `umi-scythe` every 0.6 s. Every 0.8 s a row of three `umi-spirit-*` comes in from outside the room, each row 1/13 of a turn counter-clockwise from the last. The lantern circles clockwise at 20 deg/s, 5 tiles out.
- **Rage.** The boss waits 1.1 s at the centre, goes 5 tiles out in a random direction at 3.2 tiles/s, rests 2.1 s, then circles counter-clockwise at 28.3 deg/s for 3.97 s, and repeats rest and circle. Every 2.02 s it fires 15 `umi-foxfire`, the first at the player. At 2.4 s and every 6.07 s it releases six rings of harmless `umi-marker-*` (122 in all), which become `umi-mine` after 2 s. From 2.3 s every 0.61 s it fires four pairs of `umi-fourway`, 15 deg apart, each volley turned 15 deg. From 7.7 s every 3.45 s two rings of 15 `umi-curse`, 0.78 s apart and half a gap turned, leave one or two random points 9.6 tiles out. The lantern stays at the centre.
- **The cage** of Remembrance and Rage has three rings, at 9, 10 and 11 tiles: four `umi-cage-*` each every 0.408 s, the middle ring the other way and half a beat later.
- **Finale.** Eight rows of `umi-row` (80 HP, 3.5 tiles/s) cross the room at 7, 8, 9 and 10 tiles north and south of the centre, neighbours in opposite directions, one shot each every 0.408 s. From 2 s six lanes of `umi-fence` on each side cross at 38 deg and fence in a diamond, each lane every 0.6 s. The boss stands at the centre and fires five `umi-spiral-five` every 0.605 s, then from 12.6 s six `umi-spiral-six` turning the other way. Every 1.16 s one `umi-star-*` comes from a random point 12 tiles out, straight at the centre, at three speeds in turn. From 11.9 s two explosions every 3.6 s, 7 tiles left and right of the centre and then below and above it, marked on the floor for 1.2 s; from the seventh on (33.5 s) eight `umi-explosion-rainbow` join them. The lantern leaves the centre after 0.5 s and circles 5 tiles out, counter-clockwise at 17.2 deg/s.
- **Paths.** The cage and spiral shots follow the extract's curves (`path` motion, fitted to within 0.05 tiles). The page's "turning" is the whole swing of a shot's bearing over its life, seen from where it started: 45 deg for the cage, 65 deg for the spirals.
- **Mechanics this fight brought.** `step` motion holds a straight shot's initial speed until `stepAfterSeconds` and then switches to `speedAfterTilesPerSecond`; an `accelerating` shot may start from rest, and slows down when its final speed is the lower one, which must stay above 0 (the explosion shots end at 0.05 tiles/s); `staged` motion is a harmless first stage that becomes another projectile in place; the ring pattern accepts `perVolleyAdvanceDegrees` and `shotHeadingOffsetDegrees`; `drift-rest-orbit-cycle` movement may wait at its spawn point first (`holdSeconds`); `waypoint-loop` movement follows a closed path of corners at a constant speed; and `volleyOrigins` may draw one place or one weighted set of places per burst group. A `linear` shot may set `spinDegreesPerSecond`: the wall, the mine and the stars spin clockwise. An appearance's `rotationOffsetDegrees` turns the sprite, and the drawing only: the hit area is the player's square and does not turn. `tintCycle` multiplies a sprite by each colour in turn.
- **Pictures.** The shot sprites are the RealmEye page's, pixel for pixel; those that the page calls rainbow or colourful keep only three shades, which `tintCycle` (frames in turn: the Firework Trail's and the Spirit Projectile's ten pictures, 0.2 s each) or `tintChoices` (one colour a shard keeps, chosen by its id: the stars' four) colours. Every drawing whose extract object has a `Rotation` spins (`spinDegreesPerSecond` on the appearance, 57295.78 / `Rotation` degrees a second clockwise, whatever the shot's motion), drawing only: the scythe 239, the wall 239, the mine and stars 159. The lantern is a hidden zone anchor: the floor disk marks the zone.

### A Place Shared By Several Attacks (`drawGroup`)

`volleyOrigins.drawGroup` is an optional name beside `randomSets` (gap E1 of [the engine gaps](exalted-sanctum/engine-gaps.md)). Attacks of one enemy with the same name share one random draw per beat, so a warning and the shots that follow it use the same random place. Two enemies of one kind each draw for themselves.

- **The beat.** Beat n is burst n of every attack of the group, counted from the start of the phase or sub-phase that lists them. With marks that repeat every 2.4 s, a warning at `[[0]]` and triples at `[[1.2, 1.6]]` belong to one beat. Beats may overlap: shots that come later than the next warning still use the place of their own warning.
- **The sets.** The draw picks set k, in proportion to the weights, and every attack fires from set k of its own list. The number of sets and their weights must be the same on every attack; the positions and indices may differ. An empty `indices` list, allowed only with a `drawGroup`, keeps that attack silent on that draw. So four attacks, each with one filled set, give each corner its own angle and its own shot.
- **Rules.** Every attack of a group needs `marks` with the same `periodSeconds` and the same number of bursts, and `jitterTiles` 0. `stopAfterSeconds` may differ. A name used by one attack only is an error, and so is a name used both by a phase's own attacks and by one of its sub-phases.
- **Randomness.** The first volley of a group takes one number from the seeded stream, and beat n is value n of a stream of its own that starts there. The number is kept with the marks of the group's first attack, so it lasts across sub-phases, is drawn afresh when the phase is entered again, and is part of every copy of the state. Draws are independent: the same place can come twice in a row. An attack without a `drawGroup` draws as before.

### Never The Same Place Twice (`drawGroup` with `neverRepeats`)

`volleyOrigins.neverRepeats: true` (gap E21 of [the engine gaps](exalted-sanctum/engine-gaps.md); only `true`, only with `randomSets` and a `drawGroup`) changes how a group draws: beat 0 draws among all sets, and beat n draws, by weight, among all sets except the one beat n-1 drew. Every attack of the group must author it alike and the group needs at least two sets (the validator rejects it otherwise). The answer for a beat is derived from the group's seed alone, replayed from beat 0, so it never depends on which attack asks first or when. Without the field the drawn places are exactly as before.

### A Shot Only With The Player In Front (`playerWithinDegrees`)

An attack may set `playerWithinDegrees` (gap E2 of [the engine gaps](exalted-sanctum/engine-gaps.md)), above 0 and below 180. At each shot of a burst the engine takes the direction from the place the shot would leave to the player. The shot leaves only if that direction is at most this many degrees, to either side, from the shot's heading. A shot held back ends its burst: the later shots of the same burst stay out even if the player comes back in front.

The cadence does not change. The next burst starts when it would have started, random waits included, and the random numbers drawn are the same. The attack needs a `cadence` with bursts (not `marks`, not `probabilistic`), a pattern of one shot and no `volleyOrigins`; a ring of four shooters is four attacks, so that each one decides for itself.

### A Hit Area Above The Enemy's Position (`body.offsetYTiles`)

An enemy's `body` may set `offsetYTiles` (gap E3 of [the engine gaps](exalted-sanctum/engine-gaps.md), ruling MV-11): the middle of the hit area lies that many tiles south of the enemy's position, so a negative value moves it up over a sprite that stands on the position. It is for a boss whose shots leave from her feet and who must be struck on her sprite. Absent or 0 is the position itself.

- **Moved:** where the sword strikes, contact damage, the drawn body, sprite, ground circle and health bar, the damage numbers, and what the practice bot aims at and avoids.
- **Not moved:** the places shots leave from and aim from, movement and chasing, the arena walls and spawn checks, owner distances and the survive zone. These use the position, so a moved hit area can reach past a wall.

The offset always points along the arena's north-south axis; it does not turn with a rotated camera. The sprite of such a boss keeps `positionShare` 0.5 in `looks.ts`, because the middle of the hit area, and not the position, is placed there: to keep her feet on the position, use minus the distance from the middle of the sprite to her feet.

### A Clock Multiplier With Fractions And An Outer Ring (`surviveZone.clockMultiplier`, `surviveZone.outer`)

Gap E17 of [the engine gaps](exalted-sanctum/engine-gaps.md). A zone's `clockMultiplier` is any finite number above 1, no longer an integer of at least 2 (a phase's `strikeClockMultiplier` keeps the integer rule). The lantern's 5/3 is authored as `1.6666666666666667`. The optional `outer` is `{ "radiusTiles", "clockMultiplier" }` with a radius above the zone's and a multiplier above 1 and below the zone's. While the player is within it and the inner zone is not lit, the clock runs at the outer multiplier at once, without charging; healing and the cure of Bleeding work within the outer radius as well as in a lit zone. The clock is still the larger of the zone's and the strike multiplier, never the product, and a resting boss stops it. The clock now adds fractions, so a length is reached within a millionth of a tick: 60 s at 5/3 ends after exactly 36.0 s. The HUD prints the multiplier that works with at most two decimals (`x2`, `x1.67`), and the outer radius is drawn as a weaker circle, twice as thick as the inner edge (so it reads on the dark floor).

### An Enemy That Ignores The Walls (`body.ignoresWalls`)

An enemy's `body` may set `"ignoresWalls": true` (gap E15 of [the engine gaps](exalted-sanctum/engine-gaps.md); only `true` is authored). The arena walls then do not hold that enemy: its movement, spawn and repositioning skip the pull back into the arena, and its authored spawn point may lie outside it. The player is always held by the walls. Its shots, weapon hits, drawing and camera work outside the arena as they do for helpers. The debug-tuned Crystal Worm config never carries the flag.

### A Shot That Is A Point (`player.hitSquareHalfTiles`, `hitCircleRadiusTiles`)

**Current rule, every fight (owner's decision, 2026-12-20).** A shot is a point. It hits while its centre is less than 0.5 tiles from the player's position on both arena axes: a 1 x 1-tile square on the arena's axes that does not turn with the shot's heading. The edge and the corners miss, as in the recreation's client (`HitMe`: a miss when |dx| or |dy| is at least the half-width): a shot that only touches the edge, stands on it, runs along it or ends on it does not hit, and one that goes inside does, including the step after it ended on the edge. The value is one number, `player.hitSquareHalfTiles` in `encounter.json`. The per-projectile field `hitSquareHalfTiles` no longer exists. The drawn size, outline and heading of a shot play no part, so the rim of a large shot can overlap the player without a hit. A projectile's `body` is only the outline drawn when it has no sprite, and a projectile has either a `body` or an `appearance`, never both. The sprite-derived compound hitboxes (`collisionPartsTiles`, `partsTiles`) are deleted. The client tests once per rendered frame; ours sweeps each fixed step, with the shot and the player both moving, so a fast shot cannot skip the area.

Two Kaguya strikes keep `hitCircleRadiusTiles`: the shot then hits less than that distance away in a straight line. A bomb hits when the player's position is less than its detonation radius from the target (before: when the player's octagon touched the circle). The player's octagon (0.556 x 0.467 tiles) remains only for the arena walls, blocking enemies and enemy contact damage. The practice bot grows the square by its margin. The player sprite fills this square and stays upright on screen, so the two coincide while the camera is not rotated; see [the player body source record](player-body-source.md).

A different `CollisionMult` in the extract (none of the ported shots has one) would need a per-shot field again.

**Effect on difficulty.** Shots narrower than about 0.44 tiles (0.53 vertically) are harder to dodge, larger ones are easier. Before 2026-12-20 only Kitsune Umi, Dancer Miko, Sage Genji and Drummer Kaguya used this rule; the other ten fights tested the shot's outline against the octagon.

A bullet with 0 damage and no condition never hits, whatever its motion (owner's request, review of pull request #15, 2026-12-20). It is the end stage of a warning or a flash, and a hit of 0 used to raise `hitsTaken` and break a no-hit clear. It applies to Sage Genji, Drummer Kaguya and Dancer Miko (`miko-spent`). `dancer-miko-paladin-v2` stays: no damage, shot or timing changes, only a rare hit of 0 is no longer counted.

The value 0.5 is the rule of the Exalted Sanctum extract; its evidence and limits are in [exalted-sanctum/hitbox-evidence.md](exalted-sanctum/hitbox-evidence.md) (rulings MV-16, MV-19). It is the recreation's client, not a reading of Exalt's own formula. The thin square outline once drawn round the character in the Moonlight fights is gone, because the sprite is the square.

### A Rest Between Two Phases (`restSeconds`)

A phase may set `restSeconds` (gap E19 of [the engine gaps](exalted-sanctum/engine-gaps.md)), above 0 and not on the last phase: when the phase ends, by any of its exits, the enemy rests that long, rounded to whole steps, before its next phase starts. A rest is not a phase. It has no name, entry, count, drill, ladder row or replay mark, and the durations shown for a phase do not include it.

- **When it starts:** marks due at the phase's end are fired. Minions with `despawnOnExit` stay where they are, drawn, but idle and untouchable like the resting enemy (no attacks, no contact damage, no movement, cannot be struck); they leave when the rest ends, just before the next phase spawns its own. Shots already in the air fly on.
- **Minions across sub-phases.** A minion with `despawnOnExit` leaves when its owner changes sub-phase, whichever scope spawned it (Killer Bee Queen's Beehemoths rely on this). A phase-level spawn that sets `staysThroughSubPhases: true` keeps its minion through those changes; it leaves when the phase ends. Helpers of a phase with sub-phases (Miko's lanterns) use it.
- **While it lasts:** the enemy stands still, fires nothing, starts no sub-phase, cannot be struck and does not hurt on contact. Minions that stay and the arena's own hazards go on. A resting owner's `spawnWaves` stop, its `despawnOnExit` minions rest with it (no attacks, invulnerable) and leave when the phase ends together with what they spawned; the volley due on the step the phase ends still leaves, from them too. When the primary's rest starts, its staged shots still in their first stage whose next stage does damage are removed unless their stage ends on that very step (the script's EndPhase clears the pending hits after running those due). A phase without a rest takes only its direct `despawnOnExit` minions: what they spawned (Orrery's stars) lives on.
- **The primary enemy's rest** also stops the survive clock and empties the survive zone, and the phase's `playerConditions` and `strikeClockMultiplier` are off.
- **After it:** the next phase is entered as usual. Its telegraph, marks, cadences and exits count from that moment.

`surviveSeconds` is therefore the sum of the `exitAfterClockSeconds` of the primary enemy's phases, without the rests. The fight lasts longer than that by the sum of its rests.

An enemy with a phase list of its own rests by its own file. To keep a helper in step with the boss, give both the same exits and the same `restSeconds`: exits on the survive clock then fall on the same step and the rests are equally long. A helper without the rest would go on firing during the boss's rest. A helper whose phase ends on the survive clock (`exitAfterClockSeconds`) and sets `restSeconds` does not need the same exit to stay in step: when the primary enemy starts a rest, that helper starts its own rest at once, for the `restSeconds` of its own phase, because the clock stands still in the primary's rest and a helper born a step later would otherwise never end its phase (Miko's walkers).

A drill of one phase starts at that phase. It rests between two drilled phases and before a loop starts again, not after the last phase of a one-shot. During a rest the HUD already shows the next phase, at the start of its progress, and the boss's health bar is hidden, as for any invulnerable enemy.

## The Orrery Encounter (Plan V59)

Plan V59 (phases 163-167) added Orrery; its rules version is `orrery-paladin-v5` since the Transit phase (DC-V59-30), which breaks comparison with v4 results. Every value below is trainer-authored (the plan's Value Sheet) and a first build awaiting its play test; nothing is a ROTMG fidelity claim.

- **Encounter.** A survive encounter in the 11.5-tile `orrery-circle` arena (no hazards); the player starts at (0, 5.5) with `sick` for the whole attempt (no regeneration). Nothing in it can be hurt. Orrery is not in Challenge and has no difficulty levels; its normal fight is cleared when the survive clock reaches 150 seconds (`surviveSeconds` on its encounter entry, DC-V59-25 and DC-V59-27), and the lit zone speeds that clock. Up to 44 minions.
- **Phases.** Two, each ending on the survive clock counted from its own entry (`exitAfterClockSeconds`, DC-V59-26), so a lit zone shortens them: **Clockwork** (90 s; the actors and bullets below) and **Eclipse** (60 s). Each phase's minions leave when it ends. A phase that ends on the clock shows a counter in the top left corner of the playfield: its name, 30 bars that fill with its clock, "Phase n of m" and the clock seconds left (DC-V59-28). In Training the full fight has no goal: Clockwork lasts 90 s and Eclipse does not end.
- **Eclipse.** Times are real seconds after its 3 s telegraph. The Sun stays at the centre and the Lamp orbits it as before. The inner cage ring stays, and the outer one starts 3 s after the phase is entered (DC-V59-33), so the strip outside the inner ring is not safe. Inside the inner ring, 16 hidden posts fire a diamond of four straight lanes a side (`orrery-lane-near` and `-far`, 100 HP, 4 tiles/s, one bullet every 0.25 s), at (9.75 + n) / sqrt 2 tiles from the centre and alternating direction; the lanes are 0.707 tiles apart, so the diamond is a wall. The Sun fires a five-arm spiral of `orrery-ember` (50 HP, `cursed` 3 s, 2.2 tiles/s, 7 tiles) every 0.5 s, turned 10 degrees a volley. Two Moons orbit at 10.5 tiles, clockwise at 18 deg/s; every 0.4 s each throws, with a chance of one half, one `orrery-moonstar` (40 HP, `exposed` 4 s, at 2, 2.6 or 3.2 tiles/s, 20 tiles) into a 60 degree cone toward the centre. From 12 s a flare every 3 s, 5 tiles east and west of the Sun and then south and north: eight `orrery-flare-slow` and eight `orrery-flare-fast` (50 HP, `accelerating`: 0.3 tiles/s for 0.8 s, then up to 2.4 and 3.8 tiles/s, over 4.5 and 6 tiles). From 24 s eight `orrery-comet` join each flare. From 36 s a second, counter-turning ember spiral and a second Moon attack double both rates.
- **Flare warning.** Each flare position is marked on the floor for 1.5 s before it fires (`warningSeconds` on the attack's `volleyOrigins`, DC-V59-29): a translucent red spot that grows more opaque with a ring closing on it; reduced motion drops the ring. The warning is read from the attack clock and changes no simulation state.
- **Actors.** The Sun (core, arena centre) spawns the Lamp (orbits counter-clockwise at radius 4, 12 deg/s), the Wanderer (orbits clockwise at radius 7, 24 deg/s; a ring of 14 comets every 2.5 s, each ring turned 9 degrees), 6 inner and 6 outer hidden cage posts (rings at 9.75 and 10.75 tiles), 12 hidden rim posts and the sky, which from 4 s places one of four 16-star patterns every 6 s (at most 16 stars). A star is harmless for 1.5 s, lit for 3 s (40 HP armour-piercing contact, no condition), fades for 0.5 s and is gone at 5 s.
- **Bullets.** All armour-piercing and hit once. `orrery-cage-inner` and `-outer` (100 HP, 4 tiles/s) use the `turning` motion with a turn rate of speed over ring radius, so they travel the cage rings. `orrery-spark` (60 HP, 3.5 tiles/s, 9.5 tiles) and `orrery-meteor` (50 HP, 3.5 tiles/s, 21 tiles, `cursed` 4 s) are `linear`. `orrery-comet` (60 HP, `exposed` 4 s) uses the new `accelerating` motion: 0.8 tiles/s for 0.6 s, then +5 tiles/s^2 up to 4.2 tiles/s, over 16 tiles.
- **Survive clock and zone.** `surviveZone` names the Lamp (radius 2.5 tiles, centre to centre, from the player to the nearest live zone enemy). Charge is a step count: it rises by one per step inside the zone and falls by one outside, between 0 and 3 s; the zone is lit once it reaches 2 s. Each step adds 1 to the integer `surviveClockTicks`, or 2 (`clockMultiplier`) while the zone is lit, and the attempt clears when `surviveClockTicks * fixedStepSeconds >= surviveSeconds`. Simulation time, cadences, phase timers and enemy ages never change speed; the Challenge HUD, rail goal, results panel, medals and best survive time read the survive clock, and the HUD shows `x2` while lit. In Training the encounter is endless and the zone charges but has no clock to speed.

## The Foundry Encounter (Plan V60)

Plan V60 (phases 168-171) added Foundry and the `exitWhenSpawnsDestroyed` phase rule; its rules version is `foundry-paladin-v1`. Every value below is trainer-authored (the plan's Value Sheet) and a first build awaiting its play test; nothing is a ROTMG fidelity claim.

- **Encounter.** A defeat encounter: the sword takes the Crucible to zero health and the attempt clears. The arena is the `foundry-octagon` (octagon, centre (0, 0), flat half width 12.5 tiles, corner sum 17, no hazards); the player starts at (0, 9). One Crucible (36,000 HP, beveled octagon 2.4 x 2.4, stationary, no contact damage) spawns at the arena centre at t=0 and is never repeated. Up to 3 minions. Foundry is in Training only, joins no Challenge playlist and has easy, normal and hard blocks in `difficulties.json` (0.75, 1 and 1.25 times fire rate, damage and health).
- **Bullets.** None pierces armour and all hit once. `foundry-cog` (90 HP, 4 tiles/s, 11 tiles, hexagon 0.45), `foundry-rivet` (100 HP, 6 tiles/s, 14 tiles, rectangle 0.6 x 0.3) and `foundry-ember` (80 HP, 3 tiles/s, 8 tiles, hexagon 0.45) are `linear`. `foundry-slag` is a bomb (120 HP, thrown at the player's position, 1.2 s to land, detonation radius 1.5 tiles).
- **Phases of the Crucible.** 1 Bellows (enters at full health, 2 s telegraph, 2 s invulnerable): a 4-arm cog wheel turning 30 deg/s, a volley every 0.25 s, and a 3-rivet fan of 40 degrees aimed at the player every 2 s. 2 Pendulum (enters at 0.65): two sub-phases of 5 s, `swing-out` (a 5-arm cog wheel at +32 deg/s) and `swing-back` (the same wheel at -32 deg/s, starting at 128 degrees, where the first ends), plus a slag bomb marked at 2 s and then every 2.5 s. 3 Furnaces (enters at 0.35): see below. 4 Last Heat (enters at 0.35 again, 2 s telegraph, 2 s invulnerable): a 3-arm cog wheel at 40 deg/s, a 3-arm ember wheel at -25 deg/s with a volley every 0.6 s, and a slag bomb every 3 s from 2 s.
- **Furnaces.** The Crucible cannot be hurt for the 36 s of phase 3 and fires a 5-rivet fan of 60 degrees every 2.4 s. It spawns three furnaces (3,000 HP each, beveled octagon 1.6 x 1.6, stationary, no contact damage) at 7.5 tiles from the centre, at bearings 90, 210 and 330 degrees, with `despawnOnExit: false`. A furnace has two phases: `stoking` (36 s, 2 s invulnerable) breathes a ring of 8 embers every 1.6 s, turned 22.5 degrees each time; `roaring` fires a 3-rivet fan of 30 degrees aimed at the player every 2 s. A furnace enters `roaring` on the step the Crucible enters Last Heat, so a furnace still burning then keeps firing in the finale. The sword needs 8 s on one furnace.
- **`exitWhenSpawnsDestroyed`.** A phase with `exitWhenSpawnsDestroyed: true` ends as soon as no enemy of an archetype in the phase's own `spawns` that the owner spawned is left (the check matches owner and archetype only, so both validators reject the field when the same boss also spawns that archetype from a sub-phase of the phase, from a spawn wave, or from an earlier phase with `despawnOnExit: false`), and otherwise at `exitAfterSeconds`, which stays the latest it can end (DC-V60-7: the field needs `exitAfterSeconds` and phase-level spawns, and the validator rejects it on the last phase and on a spawn without health). The early exit overrides the minimum dwell time of `exitAfterSeconds` and follows the same path as every other exit, in a drill too (DC-V60-9). Entering a phase replaces the invulnerability window, so ending phase 3 early does not carry its 36 s into Last Heat.
- **Drills.** A drill of Last Heat alone starts with no furnaces. A drill of phases 3 and 4 plays the choice in full (DC-V60-11).

## The Switchyard Encounter (Plan V61)

Plan V61 (phases 172-179) added Switchyard (id `switchyard`, rules version `switchyard-paladin-v1`), the `path` projectile motion, `move-to-point` to any point, the phase fields `strikeClockMultiplier` and `playerConditions`, and the survive zone fields `healHpPerSecond` and `curesBleeding`. Every value below is trainer-authored (the plan's Value Sheet) and a first build awaiting its play test; nothing is a ROTMG fidelity claim.

- **Encounter.** A survive encounter: nothing in it has health, and the attempt clears when the survive clock reaches 240 s, 60 s for each of four phases that run in a fixed order. The arena is the `switchyard-octagon` (octagon, centre (0, 0), flat half width 11.5 tiles, corner sum 16, no hazards); the player starts at (0, 8). One Shunter (beveled octagon 1.8 x 1.8, no contact damage except 200 HP in phase 2) spawns at the arena centre at t=0 and is never repeated. Up to 3 minions. Switchyard is in Training only, joins no Challenge playlist and has easy, normal and hard blocks in `difficulties.json` (0.75, 1 and 1.25 times fire rate, damage and health; `surviveSeconds` 30, 45 and 60, which nothing reads while no playlist lists it).
- **Zone.** The lamp (`switchyard-signal`, beveled octagon 0.8 x 0.8, no attacks) is the survive zone: radius 2.5 tiles, charge 2 s up to 3 s, `clockMultiplier` 2, `healHpPerSecond` 24, `curesBleeding` true.
- **`path`.** A projectile motion made of ordered legs; the bullet expires when the last leg ends. A leg lasts `seconds` (a whole number of fixed steps) and may add an instant `turnDegrees` (clockwise) at its start, a constant `turnRateDegreesPerSecond`, a `speedTilesPerSecond` at its start and an `endSpeedTilesPerSecond` reached at a constant rate. The first leg may not have `turnDegrees` or `speedTilesPerSecond`. A position is computed from the spawn pose and age, never added up step by step (DC-V61-3).
- **`move-to-point`.** Its `target` is `"arena-center"` or a point in tiles from the arena centre; the existing clamp keeps the enemy inside the arena (DC-V61-5).
- **`strikeClockMultiplier`.** A phase field: on a step in which the sword's hit zone overlaps the primary enemy and the enemy is not invulnerable, the survive clock adds this many ticks instead of 1 (2 in phases 1 and 3). When the lamp is lit on the same step the larger multiplier applies and they never multiply (DC-V61-6, DC-V61-7). Weapon damage is unchanged, and the HUD's phase counter shows `x2` while the clock runs faster.
- **`healHpPerSecond` and `curesBleeding`.** On every step the zone is lit it heals the player by the first amount and removes Bleeding, even while the player is Sick, so the lamp is the only way to recover in phases 2 and 4 (DC-V61-9, DC-V61-10).
- **`sickBlocksHealing` (optional, only `true`, only with `healHpPerSecond`).** The zone then heals nothing while the player is Sick, as the recreation's server does (`CanBeHealed` is false while Sick); curing Bleeding is not blocked. Without it the zone heals Sick or not, as above. The recreation's Healing lasts one more second after the player leaves the ring; ours stops at once (left out).
- **`playerConditions`.** A phase field: conditions the player has while the primary enemy is in that phase, kept apart from `permanentConditions`; the HUD shows "This phase" instead of a time. Phases 2 and 4 give `sick` (DC-V61-11).
- **Phases of the Shunter.** Each enters at full health, has no `exitAfterSeconds` and ends at `exitAfterClockSeconds` 60. 1 Marshalling (2 s amber telegraph, strike multiplier 2): the Shunter visits three platforms, each a 6 s sub-phase with `move-to-point` at 4 tiles/s, `platform-west` (-4.7631, -2.75), `platform-east` (4.7631, -2.75) and `platform-south` (0, 5.5); a 24-arm `switchyard-turntable` ring with 4 arms left out (first at 2.5 s, every 6 s), a 3-shot `switchyard-bolt` fan of 40 degrees aimed at the player (first at 1 s, every 2 s) and an 8-arm `switchyard-peg` ring from one of the four corner points (7, 7), (-7, 7), (-7, -7), (7, -7) in turn, one per stop, warned 1.5 s at the corner it fires from (first at 4 s, every 6 s; the timing restarts at each stop, but an ordered origin list keeps its place across the stops of one phase and starts again from (7, 7) only when the phase is entered afresh). 2 Signals (2 s cyan telegraph, `sick`, contact damage 200): the Shunter walks to the centre at 4 tiles/s; a 36-arm `switchyard-iris` ring of radius 8 with 5 arms left out, one of three turns at random (first at 1 s, every 8 s), a 6-arm `switchyard-spur` ring that advances 25 degrees each burst (first at 2 s, every 1 s) and a wall of `switchyard-wagon-shot` from 30 origins at y -11 that leaves one of three gaps (first at 5 s, every 8 s); it spawns the lamp and two wagons. 3 Points (2 s red telegraph, strike multiplier 2): the same platforms, with two 3-shot 30-degree fans aimed at the player (`switchyard-points-left` and `-right`, first at 1 s, every 2 s), 7 `switchyard-peg` shots 0.3 s apart (first at 0.2 s, every 6 s) and a `switchyard-crate` bomb marked at 2 s and every 0.8 s on a random one of 16 grid points. 4 Night Freight (3 s white telegraph, `sick`): the Shunter parks at (0, -8); a 3-shot `switchyard-flare` fan of 36 degrees aimed at the player every 2.4 s, shortened by 0.05 s per second after 10 s down to 1.2 s less, a `switchyard-crate` bomb every 1.5 s at five points on y 0 (x -8, -4, 0, 4, 8, in order) and a 4-arm `switchyard-bolt` ring from the same points 1.2 s after each; it spawns the lamp and two posts.
- **Finding under the one hit square.** Neighbouring shots of the closed part of the iris ring (36 arms) leave a 0.046-tile gap at radius 6, and the ring is closed from radius 5.7 inwards; kept as a recorded finding in `switchyard-data.test.ts`, owner decision pending.
- **Minions.** None has health. The lamp has two phases: `circuit` walks `south` (0, 6), `west` (-6, 0), `north` (0, -6), `east` (6, 0) at 2 tiles/s in sub-phases of 6 s, and `shuttle` (entered by `startPhaseIndex` 1 in phase 4) walks `east` (6, 0) and `west` (-6, 0) in sub-phases of 7.5 s. A wagon (beveled octagon 1 x 1) orbits at radius 9, 15 deg/s counter-clockwise (approach 5 tiles/s), the two starting 180 degrees apart, and fires a 6-arm `switchyard-bolt` ring that advances 30 degrees each burst (first at 3 s, every 3 s). A post (hidden, no contact damage) runs to its line at 8 tiles/s for 3 s, then slides between two points at 0.8 tiles/s in sub-phases of 5 s, firing a `switchyard-rail` eastward every 0.1 s: the upper post between (-10.9, -5) and (-10.9, -1), the lower between (-10.9, 1) and (-10.9, 5). The two lines draw a band 6 tiles high that always holds the lamp's line at y 0. The player may leave the band: crossing a line costs a hit, and outside it the lamp is out of reach (DC-V61-18).
- **Projectiles.** None pierces armour, and all hit once and expire by lifetime. `switchyard-bolt` (90 HP, 6 tiles/s, 18 tiles), `switchyard-rail` (100 HP, 6 tiles/s, 22 tiles) and `switchyard-wagon-shot` (90 HP, 3.5 tiles/s, 22 tiles) are `linear`. `switchyard-peg` (80 HP, 3 s still, then +5 tiles/s^2 up to 5 tiles/s, 12.5 tiles) is `accelerating`. `switchyard-flare` (80 HP, 5 tiles/s, 18 tiles, amplitude 0.6 tiles at 0.8 Hz) is `wavy`. `switchyard-turntable` (100 HP, 6 tiles/s: 0.5 s straight, then 6 s that start with an instant 90 degree turn at 2.0944 tiles/s and keep turning at 40 deg/s, so it circles at radius 3), `switchyard-iris` (90 HP, 8.2492 tiles/s: 5 s at 60 deg/s, slowing to 0.6 tiles/s), `switchyard-spur` (60 HP, `bleeding` 3 s at 20 HP per tick, 4.5 tiles/s: 3 s at 35 deg/s slowing to 1.2 tiles/s, then 3 s straight) and the two `switchyard-points-left` and `-right` (90 HP, 4 tiles/s: 1.2 s straight, then 3 s turned by -60 or 60 degrees) use `path`. `switchyard-crate` is a bomb (120 HP, 1.2 s to land, detonation radius 1.3 tiles).
- **A missed lamp or strike.** It costs time and never a failure: the clock always runs (DC-V61-15). The Shunter has no bot profile (DC-V61-17).

## The Dancer Miko Encounter (Exalted Sanctum Extract)

Dancer Miko (id `dancer-miko`, rules version `dancer-miko-paladin-v2`) is the first fight ported from the Exalted Sanctum extract; its source record, with every table, is [exalted-sanctum/moonlight-village.md](exalted-sanctum/moonlight-village.md). Training only, marked unpolished, in no Challenge playlist. Every value comes from that record or is trainer-authored; nothing here is a claim of ROTMG fidelity.

- **Encounter.** A survive encounter: Miko (`miko-dancer`, no health to cut down) stands at the centre of the `moonlight-courtyard` (rectangle, half width 7.5 tiles, half height 9.5: the extract's 15 x 19 floor) from t=0 and is never repeated; the player starts 4 tiles south of her. The attempt clears at 425.6 s of the survive clock (`surviveSeconds`), the sum of her eight phases' `exitAfterClockSeconds`: 4 lantern phases of 60 s and 4 damage phases of 46.4 s. The rests between phases are not on that clock, so the fight lasts 39.1 s longer (3 x 5.4 s, 3 x 5.2 s and 7.3 s before the finale).
- **Phases, in this fixed order.** 1 Beauty is Solitary, 2 Nature's Cycle, 3 Vestiges of Bygone Seasons, 4 Falling Petals, 5 Life's Everlasting Bloom, 6 Floral Burst, 7 Youthful Spring (phases 1, 3 and 5 are lantern phases, 2, 4, 6 and 7 damage phases), and 8 the finale, titled "Finale": her first phase again, with the conditions of all three dancers (Sick, Drought, Pet Stasis, Silenced), 60 s. A phase is followed by a rest (`restSeconds`): 5.4 s after a lantern phase and 5.2 s after a damage phase, except 7.3 s after phase 7 (the script waits longer before the finale), none after the finale.
- **Lantern phases** (1, 3, 5 and 8) give Sick and Drought for the whole phase (the finale all four conditions). A damage phase gives no condition, so the player is not Sick there and regenerates. **Damage phases** (2, 4, 6, 7) set `strikeClockMultiplier` 2: the clock runs twice as fast while the player's sword touches her, so the phase lasts 23.2 s of real time then, and 46.4 s otherwise. Her struck area is the extract's 2.0 x 2.0 tiles centred on her position (`body`, no `offsetYTiles`), her walls do not hold her (`ignoresWalls`) and her sprite stands with its feet 0.5 tiles below that position (the client draws her shots 0.5 tiles above their points; ours are drawn on their points).
- **Zone.** The hidden `miko-lantern` carries the survive zone: radius 1.75 tiles with `clockMultiplier` 5/3 and an `outer` ring of 3.5 tiles with 10/9, both at once (one step of charge), `curesBleeding` true, and 20 HP a second of Healing out to 3.5 tiles that Sick blocks (`sickBlocksHealing`), so nothing heals in a lantern phase. The lantern is not drawn, only its circles. Damage phases have no lantern: only her sword speeds the clock. Not built: the source's Energized for 3 s after a lantern phase, and the fog outside the floor (the edge is a wall).
- **Helpers.** Helpers (`miko-fan-caster`, `miko-wall-caster`, `miko-burst-spawner`, `miko-edge-spawner`, `miko-walker-1` and `-2`) fire the shots that do not leave from her; the fight allows 4 minions at once. A helper whose phase ends on the survive clock rests together with the primary (see "A Rest Between Two Phases").
- **Projectiles.** 53 `miko-` shots (petals, bolts named by launch speed, leaves and the later phases' shots), every one a point that hits within 0.5 tiles of the player on each axis (`player.hitSquareHalfTiles`), and drawn at 1000 / Size or 2000 / Size pixels per tile.
- **What is ours.** Her portrait, the leaf fans' bearings in steps of 2.5 degrees, the petals' curve as a chain of `path` legs and the corner draw (`neverRepeats`) are trainer-authored approximations; the record's difference tables list each one and why.

## The Sage Genji Encounter (Exalted Sanctum Extract)

Sage Genji (id `sage-genji`, rules version `sage-genji-paladin-v1`) is the second dancer of the Moonlight Village; his source record is [exalted-sanctum/moonlight-village.md](exalted-sanctum/moonlight-village.md) and his phase sheet [exalted-sanctum/sheets/genji.md](exalted-sanctum/sheets/genji.md). Training only, marked unpolished, in no Challenge playlist. He is built like Dancer Miko (above): the same `moonlight-courtyard`, the same lantern zone, the same struck area (2.0 x 2.0 tiles centred on his position), the same hit square of half a tile, shots drawn at 1000 / Size or 2000 / Size pixels per tile.

- **Clock.** Eight phases and 425.6 s of survive clock: 1 Unyielding Water on Stone, 2 Bursting Fountain, 3 Torrent of Memories, 4 Crashing Waves, 5 Downpour on the Barren Fields, 6 Converging Tides, 7 Surging Rapids and 8 the finale, Tears in the Rain. Phases 1, 3, 5 and 8 are lantern phases of 60 s; 2, 4, 6 and 7 are damage phases of 46.4 s with `strikeClockMultiplier` 2. The rest is 5.4 s after a lantern phase, 5.2 s after a damage phase, 7.3 s before the finale (the script's `WaitMs` 7300) and none after it: 39.1 s of rests in all.
- **Conditions.** Silenced in phases 1, 3 and 5; none in the damage phases; Sick, Drought, Pet Stasis and Silenced in the finale. Only Sick stops the lantern's 20 HP a second of Healing within 3.5 tiles, so the lantern heals in phases 1, 3 and 5 and not in the finale.
- **Helpers and shots.** One rig helper for each phase (`genji-rig-1` to `-8`) and the lantern fire what Genji does not; the fight allows 4 minions at once. 71 `genji-` shots. A shot's spin is its drawing's (`spinDegreesPerSecond` from the extract's Rotation, whatever the motion): Twirl 382, Spinner 318, Bubble 159 and Scythe 239 degrees a second. Bubble's random pictures are drawn as one (looks only).

## The Drummer Kaguya Encounter (Exalted Sanctum Extract)

Drummer Kaguya (id `drummer-kaguya`, rules version `drummer-kaguya-paladin-v1`) is the third dancer; her phase sheet is [exalted-sanctum/sheets/kaguya.md](exalted-sanctum/sheets/kaguya.md). She is built like Dancer Miko and Sage Genji: the same courtyard, lantern, struck area, hit square and sprite scale. Training only, marked unpolished, in no Challenge playlist.

- **Clock.** Seven phases and 365.6 s of survive clock: 1 Rhythm of an Empty Heart, 2 Thunder Dome, 3 Chorus of Thundering Drums, 4 Lightning Rod, 5 Sonic Projection, 6 Unfaltering Drums and 7 the finale, Light within the Storm. Phases 1, 3 and 7 are lantern phases of 60 s; 2, 4, 5 and 6 are damage phases of 46.4 s with `strikeClockMultiplier` 2. The rest is 5.4 s after a lantern phase, 5.2 s after a damage phase, 7.3 s before the finale and none after it: 33.7 s of rests in all.
- **Conditions.** Pet Stasis in phases 1 and 3, none in the damage phases, Sick, Drought, Pet Stasis and Silenced in the finale. The lantern heals 20 HP a second within 3.5 tiles in phases 1 and 3, and not in the finale (Sick).
- **Helpers and shots.** Each phase has its own helpers (centres, walls, drums, domes), 19 files in all with the lantern; the fight allows 5 minions at once. 57 `kaguya-` shots. Static Ball spins 159 and Small Static Ball 239 degrees a second, on every motion. Long Lightning's second random picture is not drawn (looks only).

## The Patience Encounter (Plan V47)

Plan V47 (phases 141-144) added `Shatters: Patience` (id `patience`, rules version `patience-paladin-v3`) as a fifth encounter. The other four stay unchanged. Every value comes from [the Patience value sheet](patience-encounter.md) (version 1). Timings are steps / 60 s, distances are 64 px = 1 tile, and angles use the application convention (0 east, 90 south, y south).

- **Scope and result.** An endless dodge fight: no 30-second clear, phase, exit, score, camera event or later King attack. It ends on player death and reports elapsed seconds only. Attacks use `tuningSource: "encounter-sheet"` and projectiles the source `docs/patience-encounter.md v1`.
- **Arena and inventory.** `patience-square` is a 30 x 30 square (`halfWidthTiles` 15, no hazards), not the 77 x 77 containing room. The player starts at (0.5, 8.25). One unkillable `patience-king` at the arena centre has no attack, health or contact damage and spawns, in order, 116 `patience-turret` (bottom, left, right, top, 29 each, headings 270, 0, 180, 90) and 4 `patience-shade` (lower-left, lower-right, upper-left, upper-right at (+/-8.5, +/-8)): 120 minions, the encounter's cap. Turrets and Shades are unkillable, harmless on contact and non-blocking.
- **Probabilistic draw order.** Each turret decides at step 26 and every 26 steps after, without drift, drawing once from the seeded generator; success is 1/12. A success schedules one emission exactly 12 steps later (earliest step 38); at emission colour (red or blue, equal) is drawn first, speed (2, 3 or 5 tiles/s, equal) second. A turret holds at most one pending emission. One front single-shot pattern fires on the turret's fixed heading and never aims at the player. No cosmetic draw uses the gameplay stream.
- **Shade rings and movement.** Two ordinary 16-arm rings (emitter radius 0, no rotation, one volley per burst): blue first at step 110 and red at step 290, each repeating every 360 steps, so volleys alternate every 180 steps. Each Shade holds through step 359, chases the player (only the player) at 2 tiles/s for 300 steps while strictly closer than 11.375 tiles, returns to its exact spawn home over 194 steps at a speed derived from the distance, snaps home and holds 110 steps, then repeats every 604 steps. Movement never resets a ring clock.
- **Permanent conditions.** Sick, Silenced and Drought last until death and are shown as `Until death`. Sick suppresses regeneration; Silenced and Drought are visible but inert (no abilities or potions). No initial Exposed.
- **Bleeding.** A red turret hit applies Bleeding (3 s) after its direct damage. It ticks the authored damage at effect updates 59, 119 and 179, with no immediate tick and no stacking. Refreshing resets only the duration, so ticks continue on the same phase (239, 299, ...) until the remaining duration expires. Ticks use the shared damage rules, can kill, and do not count as hits taken.
- **Projectiles.** All use linear motion, `lifetime-only` expiry and persistent `once-per-shard` hits (no destroy-on-hit). Damage values are real and unscaled, and every projectile is armour-piercing (owner decisions 2026-12-10): `patience-turret-red` 20 HP (Bleeding, tick 20), `patience-turret-blue` 45 HP, both with catalog speed 2 (only a fallback: the attack's 2/3/5 choice always overrides it) and range 36 tiles (18 s at the slowest speed); `patience-shade-red` 20 HP, 4 tiles/s, range 36 (Cursed 3 s); `patience-shade-blue` 45 HP, 4 tiles/s, range 36.
- **Adaptations and placeholders.** Practice orbiters, blocker-tile collision and wall sliding, and tile-driven bullet despawn are omitted; square containment and range expiry bound the fight. The 36-tile turret and Shade range replaces a 100,000-step lifetime. Entity and projectile bodies (King 2 x 2, Shade 1.5 x 1.5, turret 1 x 1, turret shots 0.6, Shade shots 0.8, all `beveled-octagon`) and the four appearances (the Loom orb template in new palettes) are authored placeholders, not extracted collision or art data. Arena containment also moves every body inside the arena, so turrets centred on the 15-tile perimeter sit 0.5 tiles inward after the first step.
- **Data-only fields, no tagger controls.** The probabilistic cadence, projectile and speed choices, `chase-return-cycle` movement, permanent conditions and Bleeding's `tickDamageHp` are data-only for now. The tagger gains no controls for them.

## The Celestial Encounter (Plan V51)

Plan V51 (phases 148-151) added `O3: Celestial` (id `celestial`, rules version `celestial-paladin-v2`) as a new encounter. The others stay unchanged. Every value comes from [the Celestial value sheet](celestial-encounter.md) (version 1). Timings are steps / 60 s, distances are 64 px = 1 tile, and angles use the application convention (0 east, 90 south, y south).

- **Scope and result.** An endless dodge fight: no win state, phase, exit, score or camera event. It ends on player death and reports elapsed seconds only. Attacks use `tuningSource: "encounter-sheet"` and projectiles the source `docs/celestial-encounter.md v1`.
- **Arena and inventory.** `celestial-octagon` is an octagon (`flatHalfWidthTiles` 18.5, `cornerSumTiles` 25, centred on the orbit centre, no hazards), not the 60 x 60 room. The player starts at (0, 11.3125). One unkillable prism, four unkillable gunners and one unkillable portal spawner are harmless on contact and never block the player; capacity is 36 minions (4 gunners, the spawner and at most 31 portals).
- **Prism orbit and start delay.** The prism spawns at (0, -6.5625) on its own 6.5625-tile ring, stays still through step 90 and orbits counter-clockwise at 81.8182 deg/s from step 91, starting at 270 degrees.
- **Volley origins and jitter.** From step 193 and every 24 steps, three eight-arm rings (large, medium, small) fire together: 24 shots per volley, first arm 337.5 degrees, advancing -130.909088 degrees per volley (eleven volleys make four full turns). Each ring fires from the next of 11 cycling arena-relative origins, wrapping after the eleventh, with each coordinate jittered by an integer in [-4, 4] times 0.0625 tiles. Jitter draws two values per ring attack (x then y, large, medium, small), six per volley.
- **Gunner bearings.** Four gunners orbit at 16 tiles, counter-clockwise at 34.6154 deg/s, from the phases 89.4231, 179.4231, 269.4231 and 359.4231 degrees (a per-instance override of one archetype). Each fires a four-shot 48-degree front spread at +90 degrees (outward, toward the wall) and one shot at -90 degrees (inward, toward the centre): five bearings per volley, 13 volleys 0.2 s apart from step 23, then a 37-step pause.
- **Portal waves and hazard lifetime.** The spawner places one whole pattern of portals at step 26 and every 3.2 s, chosen by one seeded equal-chance draw among four patterns of 25, 29, 31 and 27 positions (duplicates allowed), at most 31 live. A portal is harmless for 1 s, damages for 10 steps (155 HP, contact cooldown 0.25 s so it hits at most once) and fades for 37 steps, then is removed at 107 steps. It is a 2.2-tile circle on the floor (`drawAs: "ground-hazard"`): a red ring whose translucent disc shrinks until the strike, filled amber while it damages, then a fading ring. Its hitbox is the octagon of equal area. The spawner is not drawn (`drawAs: "hidden"`).
- **Projectiles.** All use linear motion, `lifetime-only` expiry and persistent `once-per-shard` hits, with damage normalized as raw x 775 / 20: `celestial-prism-large` 232.5 HP at 9 tiles/s, `-medium` 155 at 7 and `-small` 77.5 at 5, each for 3 seconds (the wiki ranges 27, 21 and 15 tiles), and `celestial-gunner` 77.5 at 4 for 5 seconds. Applied loss still passes through the current defence rules.
- **Adaptations and placeholders.** Fog, tile rendering, the starting zoom, blocker-tile collision and bullet tile despawn are omitted. Prism jitter is drawn per ring attack, not once per volley. The prism (2.5 tiles) and gunner (1.4 tiles) bodies are authored placeholders. The four projectile appearances are transcribed pixel templates of the RealmEye sprites O3 Exalted Big Wave, Big Bash, Big Spear and O3 Red Big Blast (sheet section 6, no image shipped), drawn at 14.4 sprite pixels per tile as measured from video instead of the catalogue's 9, and each shot hits with exactly its sprite's opaque pixels, as the Killer Bee Queen's shots do. The sheet's gunner spawn coordinates are rounded to five decimals; the data authors the exact points on the 16-tile ring instead (plan V51 phase 151).
- **Data-only fields, no tagger controls.** Orbit start delay and initial phase, per-instance orbit phase, volley origins, spawn waves, despawn age and the per-phase contact-damage override are data-only. The tagger gains no controls for them.

## The Leucoryx Counter Encounter (Just Dodge room lvlO3LeucCounter)

`O3: Leucoryx counter` (id `leucoryx`, rules version `leucoryx-paladin-v9`) reproduces the complete installed Just Dodge room `lvlO3LeucCounter` with the survival goal extended from the source's 15 seconds to 60 seconds at the owner's request, and its waves/tank rows/guns looping seamlessly forever independent of fight duration. Every value comes from [the Leucoryx counter value sheet](leucoryx-encounter.md) (version 7), recorded as Just Dodge provenance with `tuningSource: "encounter-sheet"` and projectile source `docs/leucoryx-encounter.md v7`; none is a ROTMG fidelity claim. Timings are steps / 60 s, distances 64 px = 1 tile, and headings follow the application convention (0 east, 90 south, y south).

- **Arena and inventory.** `leucoryx-rectangle` adds the `rectangle` arena kind to `arena.json` (`centerTiles`, `halfWidthTiles`, `halfHeightTiles`): the playable 25 x 36-tile rectangle (half-width 12.5, half-height 18, no hazards) replaces the 50 x 50-tile source room. The player starts at the source spawn (-3, -0.4375). One unkillable, harmless, non-blocking `leucoryx-cylinder` at (0, -10.5) spawns 16 `leucoryx-gun` instances at the sheet's exact offsets and headings (0 east on the left, 180 west on the right) and 25 hidden `leucoryx-tank-column` posts at offsets (i, 0) for i = -12..12; every entity has no health, zero contact damage and no player blocking. Capacity is 449 minions: 16 guns, 25 tank columns and at most 408 live portals (three overlapping 136-portal waves).
- **Cylinder portal waves.** The cylinder's single spawn wave uses the new spawn-wave field `patternSelection: "cycle"` (pattern k % 3, no seeded draw), with `firstSpawnSeconds: 1`, `everySeconds: 1` and `maxConcurrent: 408`. Its positions are authored with the new spawn-wave field `grid` instead of `patterns`: `columns` and `rows` each give `firstTiles`, `stepTiles` and `count`, and `rowGroups` splits the rows into patterns (pattern p holds the rows k with k % rowGroups = p, top row first, x ascending; positions rounded to a millionth of a tile). The loader expands it into ordinary patterns, so the runtime is unchanged. The loader also rejects any wave whose pattern has more positions than its `maxConcurrent`, and any encounter whose minion cap is below one of its waves' `maxConcurrent`, because the spawner silently skips the positions left over once a cap is reached. It has no wave cap: waves fire at steps 60, 120, 180, ... forever. The portals sit on a 17 x 24 grid filling the arena, columns `x = -11.76 + 1.47i` (i = 0..16) and rows `y = -17.25 + 1.5k` (k = 0..23); wave phase p (advancing by one each wave modulo 3) takes the 8 rows with k mod 3 = p, so each wave places 136 `leucoryx-portal` ground hazards, top row first and x ascending, 1.5 tiles south of the previous wave's rows: the rows sweep down the whole arena. The owner required the portals to be circular, not to overlap and to leave no safe area (2026-12-15); a 0.05-tile scan of every player position found none untouched by all three phases, and no two portals overlap or touch a wall. History: the source grid (13 columns 2 tiles apart, rows only to y = 12.5) was replaced in version 5 by two stripe lists with a permanent safe lane, restored in version 6 with 2 x 2-tile squares (which overlapped at the walls and left the bottom band safe), and replaced in version 7 by this grid.
- **Portal lifecycle.** A portal is idle/harmless for 85 steps, damaging for 10 steps with 232.5 HP contact damage (non-piercing, no conditions, contact cooldown 0.5 s so it can hit at most once), fading for 37 steps, then removed at age 132 steps. It uses `drawAs: "ground-hazard"` and a 1.35-tile beveled-octagon body, drawn as its equal-area circle 1.461 tiles across, narrower than the 1.47-tile column pitch.
- **Tank rows and guns.** Each tank column owns one fixed-bearing south (90 degrees) single-shot attack for each of the three 25-bit templates that selects its column, on a 3 s cadence starting at 1, 2 or 3 s; posts persist and repeat forever. The shared `leucoryx-tank-column` archetype carries six stationary phases, one per distinct template subset, and the cylinder spawns each column in the phase matching its mask. A selected column fires `leucoryx-tank` at (i, -10.5), bearing 90, 5.5 tiles/s, range 27.5 tiles (5 s), 193.75 HP and `paralyzed` 0.4 s. Each gun fires one `leucoryx-gun-bullet` along its heading at step 1 and every 38 steps, 8 tiles/s, range 40 tiles (5 s), 77.5 HP and no conditions; guns persist forever, and shards already fired persist to their own lifetime.
- **Projectiles and hit rules.** Both projectiles are linear, not armour piercing, expire by lifetime only and use the persistent `once-per-shard` policy: a shot that hurts the player stays and cannot hurt again. Applied HP loss passes through the current defence rules and rounding (`damageHp = rawDamage * 775 / 20`). The two projectile appearances are authored pixel templates in the existing pixel-appearance system, with source text naming the sheet; no Just Dodge assets or decompiled files are shipped. Other bodies (cylinder 2 x 2 and gun 1 x 1 beveled octagons, tank column tiny 3e-13 rectangle) are authored placeholders.
- **No randomness, clear and scope.** Leucoryx makes no gameplay random draws: portal patterns cycle by wave index, tank templates cycle by attack phase and gun fire has no jitter or targeting, so the seeded generator is untouched. The normal fight clears at `surviveSeconds: 60`, extended from the source's mandatory `GoalSurvival(15)` at the owner's request; the cylinder's waves, tank rows and guns loop seamlessly forever with no time-based cap, so a fight of 10 minutes or any length continues without a stop. Training keeps that same normal fight and, like Orrery, the encounter is not in the three Challenge playlists (its difficulty block remains authored only because the validator requires one). The optional no-damage goal is the game's normal hit tracking. The source's post-clear level complicator/drones (first at 40 s, unreachable in the source's 15-second goal), the two hidden edge triggers that would cancel gun removal and switch guns to a stage-1 attack, and blocker-tile collision/bullet tile despawn are omitted in favour of the existing rectangular arena boundary, range expiry and the once-per-shard rule.

## Challenge Mode (Plan V54)

Plan V54 (phases 156-159) added Challenge beside the page now called Training. Training does not change. Nothing here is a ROTMG value: every multiplier and survive time is a trainer-authored placeholder, user approval pending tuning (DC-V54-11), and not a ROTMG fact.

- **Playlists.** A playlist is a bundled JSON file under `app/src/game/data/playlists/`. Three ship (Easy, Normal, Hard), each with six entries in the order Crystal Worm, Loom, Killer Bee Queen phase 3 only, Miasma, Patience, Celestial, all at the playlist's difficulty. A player cannot load a playlist at run time, and there is no `?playlist=` link. A header switch opens the Challenge screen.
- **Difficulty levels.** `easy`, `normal` and `hard`, defined for every encounter in `app/src/game/data/difficulties.json`. Each is three multipliers over the baseline (placeholders: easy 0.75, normal 1, hard 1.25 for each of the three). `normal` equals the baseline and its multipliers equal 1. No bullet speed, shot count or spawn-wave lever exists (DC-V54-3).
- **What each multiplier changes.** Fire rate (DC-V54-6, DC-V54-7): divides the wait between volleys of a cooldown-timed attack (`cooldownAfterLastShotSeconds`, each `cooldownChoicesSeconds` entry, each duration inside `cooldownRamp` and `cooldownStepRamp`) and `attemptEverySeconds` of a probabilistic cadence; on a marked attack it time-scales the marked offsets after the earliest one in the segment, so the lead-in and telegraph do not move, and divides `periodSeconds`. It does not change `shotIntervalSeconds`, `initialDelaySeconds`, arm or shot counts, minion spawn-wave intervals or segment durations. Damage (DC-V54-8): bullet, bomb and contact damage, including a phase's contact override, rounded to the nearest whole HP; conditions and armour piercing do not change. Health (DC-V54-9): `maxHealthHp` of every archetype that has health, minions and nests included; phase thresholds are fractions and do not change. A pure transform applies the multipliers; the simulation never reads one.
- **The survive goal.** An encounter whose primary has health and does not respawn is a defeat encounter (today only the Killer Bee Queen); every other encounter is a survive encounter (DC-V54-12, DC-V54-13). A survive encounter's difficulty states `surviveSeconds` (placeholders 30, 45 and 60 s), and the attempt is `cleared` once elapsed time reaches it with the player alive; a death on the same step wins. A defeat encounter states none. Training configurations never carry it. A drill entry plays top-level phases once in order and is allowed only on a defeat encounter.
- **Run rules.** A run starts at entry 1 with full health at each entry. Clearing an entry shows the results panel with "Next", and the last shows "Playlist complete". A death ends the run: the panel reads "Run over at fight N of M" and offers "New run" from entry 1, never a retry of the entry (DC-V54-16). Run progress lives in memory only, so a reload, switching mode or leaving the screen abandons it (DC-V54-18). Pause and pause on focus loss work as in Training. The phase selector, debug panel and replay controls are hidden during a run, and no challenge replay exists (DC-V54-24, DC-V54-28).
- **Best result and history.** localStorage keeps, per playlist, the largest number of entries cleared in one run and whether it was ever completed; the playlist screen shows "Best run: N of M fights" or "Completed" (DC-V54-20). Attempts save under a challenge rules identity, the baseline `rulesVersion` plus `-challenge-<difficulty>-d<difficultiesVersion>` and the drill suffix, separate from Training's history (DC-V54-22, DC-V54-23). Raising `difficultiesVersion` breaks comparison with earlier challenge attempts.
- **What the player sees.** Each playlist card lists what its difficulty changes: fire rate, hit damage, enemy health and the survive time. During a fight the page header is hidden, in Training too, and the HUD shows "Fight N of M" with the difficulty and a goal block: "Survive 30 s" with the time remaining, or "Defeat the boss" or "Cut the boss to 60% health" with the boss's health. The History panel for the fight's challenge rules identity is on the results panel, not beside the run. These three points are approved deviations from DC-V54-22, DC-V54-26 and DC-V54-27 (user decision, 2026-12-12), recorded under those decisions in plan V54.
