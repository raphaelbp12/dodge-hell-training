# Deferred Work Register

Work that is **recognised, deliberately not being done now, and expected later**. This file exists so that a known gap is never mistaken for an oversight, and so that no implementation step quietly invents a mechanic that was consciously postponed.

Rules for this register:

- A deferred item is not approved work. It gains scope, rules and tuning only when it is promoted into [the active implementation plan](../implementation-plan.md) by an explicit user decision.
- Every item records **why** it is deferred and **what it is blocked on**, so promotion is a decision about prerequisites rather than a rediscovery.
- An item that leaves a visible gap between this trainer and the real game records that gap, so the fidelity limitation is documented rather than implied.
- When an item ships, move it out of this file into the plan's execution record. Do not leave a shipped item here marked done.

## Deferred - Intended Later

### D01 - Killer Honey Flooding And Hardening Tiles

**What.** The Killer Bee Queen's arena mutates mid-fight. At 90% HP (phase 2) the outer floor floods with Killer Honey, limiting the usable ground to a small ring around the Queen. At 45% HP (phase 5) the entrance tiles harden into walls that shots still travel over, and standing on a changing tile disconnects the player. Hardened honey also lowers move speed.

**Why deferred.** Deferred by explicit user decision on 2026-10-27. It is an arena-geometry feature, not an enemy feature, and the whole enemy can be authored and practised without it. The project instructions currently forbid shrinking arenas, so promoting this requires editing both mirrored instruction files.

**Blocked on.** A decision on how a mutating arena interacts with `constrainBodyToArena`, which today takes one immutable `CircularArena`. The likely shape is a time-varying inner/outer annulus plus an optional movement-speed multiplier per region, which is cheap on top of the existing containment geometry.

**Fidelity gap this leaves.** Material. The flooded ring is a large part of why phase 2 is hard: in the real fight the player loses most of the arena and must dodge a fast-chasing boss in a narrow band. Practising phases 2 and 5 on the full 19.2-tile arena is easier than the real encounter, and the trainer must not claim otherwise.

**Update (plan V10, phases 37-39).** The Nest boss room is no longer the Crystal Worm's 19.2-tile circle: it is its own octagon arena with Killer Honey authored as a *static* hazard - a centre pond and an outer-ring annulus, both present in every phase including phase 1. This is a deliberate partial pre-emption of this item (W32), not a resolution of it: the static rim and pond are a fixed approximation of where the real fight's flooding eventually settles, authored because the trainer needed some Killer Honey underfoot to test speed and damage against, not because the mutation question below was answered. D01's remaining scope is unchanged and still fully open: the progressive flood triggering at 90% HP, the hardening-tile transition at 45% HP, the disconnect-on-a-changing-tile rule, and a time-varying arena shape in general. The "blocked on" `constrainBodyToArena` question is now partly answered in passing - the arena model already dispatches on a shape union (circle/octagon) and already carries hazard regions as data separate from the containment shapes - but nothing about *time-varying* shapes or hazards exists yet.

### D02 - Plagued Nest Variant

**What.** The harder Plagued Nest version of the same boss: green enemy variants, green projectiles inflicting Sick and Unstable, a modified attack in most phases, a 3-way shot-machinegun instead of 2-way in phase 6, and a fourth Nest and Adolescent Green Beehemoth.

**Why deferred.** Deferred by explicit user decision at the start of this work. The user's stated intent is to implement it in future.

**Blocked on.** Nothing structural. Once the projectile catalog, pattern vocabulary and phase machine exist, this is additive authored data: the 20 `Plagued Nest only` projectile rows already transcribed in [the source extract](killer-bee-queen-source.md), one extra colour sub-phase in the affected phases, and one extra Nest. It is deliberately *not* authored early, because a projectile entry with no firing attack is speculative data.

**Fidelity gap this leaves.** None for The Nest. The trainer simply covers one of the boss's two locations.

### D03 - Killer Bee Nest Destruction And Beehemoth Colour Control

**What.** In phase 6 the three Nests become vulnerable and can be destroyed, which changes which Adolescent Beehemoths spawn: destroying one Nest makes another spawn two of its colour, destroying two ends the phase early and makes the last spawn three of its colour. Choosing which Beehemoths to face is a real skill in the live fight.

**Why deferred.** Requires the player to deal damage, which this project does not have (see D04).

**Blocked on.** D04.

**Fidelity gap this leaves.** Phase 6 always runs its full 29 seconds and always yields the default one-of-each Beehemoth outcome. Phase 7's three colour sub-phases therefore always appear, which is the hardest version and acceptable for training.

### D04 - Player Attacks

**What.** A player weapon, projectiles, damage, fire rate, and the ability slot.

**Promoted narrowly (plan V31, D-31-1).** Only the weapon hit zone that deals damage per second shipped under plan V31. Projectiles, fire rate, abilities and the stat surface remain deferred.

**Why deferred.** Excluded from the vertical slice since the original draft: "The character won't attack in this first version." The training goal is dodging, and every phase of this boss can be practised without attacking.

**Blocked on.** An explicit decision to widen the project's goal. This is the single largest scope change available and would pull in weapon and ability tuning, DPS modelling and a much larger stat surface.

**Fidelity gap this leaves.** Large but intentional, and it is the reason several other items here are deferred. Consequences already recorded in the plan: the Queen's HP is depleted by an authored simulated-DPS rate rather than by the player; her Stun and Daze vulnerability windows (D05) have no effect; and the six status effects that only touch attacking are authored but inert.

### D05 - Stun And Daze Vulnerability Windows

**What.** The Queen is not normally immune to Stun or Daze but gains conditional immunity during most attacks. Phases 1, 3 (while flashing white) and 8 leave her vulnerable, and stunning her there skips attacks outright. The source calls phase 8 "exceptionally easy" for this reason.

**Why deferred.** Requires player abilities, which requires D04.

**Blocked on.** D04.

**Fidelity gap this leaves.** The trainer's phases 1, 3 and 8 are harder than a real group's, because a real group suppresses those attacks. For a dodge trainer this is the right direction to err in, but it should be stated.

### D06 - Boss Adaptive HP Scaling

**What.** The real Queen's 112,500 base HP scales with the number of players in the dungeon.

**Why deferred.** Meaningless for a single-player trainer, and the simulated-DPS progression rule makes the absolute HP figure a tuning input rather than a fidelity-critical number.

**Blocked on.** Nothing; it is unlikely ever to be promoted. Recorded so the authored `112500` is not mistaken for a complete model.

**Fidelity gap this leaves.** None that affects dodging.

### D07 - Arena Hazards From The Original Draft

**What.** The original draft's idea: "Later, it would be interesting to have a mechanic that the arena shrinks, or the floor turns to be lava or something like it."

**Why deferred.** Never scoped into any phase. It overlaps D01, which is the fidelity-driven version of the same capability, so D01 should land first and this should be reconsidered afterwards rather than designed separately.

**Blocked on.** D01.

### D09 - Outstanding Principles Review Findings

**What.** From [the principles review](../principles-review.md), recorded unfixed at the end of phase 18: **F4** the `EncounterScene` responsibility split; **F5** the simulation's remaining global `ENCOUNTER_CONFIG` reads in `advanceSimulation` and `constrainToArena`; **F6** test-only `inspect()` instrumentation and `HitAudio` counters shipping in the production bundle; **F8** the palette duplicated between CSS strings and Phaser numbers plus the unused `index.css` token system; **F9** the duplicated storage load/degrade protocol.

**Why deferred.** Each was measured and judged not worth its churn at the time.

**F5 fixed.** Step 23.1 moved the per-encounter arena/step reads onto `state.config` when it introduced encounter selection, so `advanceSimulation` and `constrainToArena` no longer read the module-level `ENCOUNTER_CONFIG`. The remaining findings below are still open.

**F8 and part of F4 promoted.** Plan V17 (H01, H02) resolves F8 through `game/config/palette.ts` and moves arena drawing out of `EncounterScene` into `game/phaser/arena-renderer.ts`. The remaining F4 split, F6 and F9 stay deferred.

**Blocked on.** Nothing for F4, F6, F8 and F9; each remains deferred on the same basis as before.

### D11 - Bearing-Aware Dodge Verification For Phases 2, 7 And 8

**What.** A scripted-movement test proving the Killer Bee Queen's phases 2, 7 and 8 are survivable with correct dodging, not just damaging when stationary.

**Why deferred.** Step 24.2 tried several scripted dodges for these phases and every one died to a stacked volley within 6-16 seconds. Writing a dodge script good enough to prove survivability needs bearing-aware movement logic (steering away from the densest incoming volley), which was out of that step's budget.

**Blocked on.** A bearing-aware scripted-dodge helper for the acceptance suite. Until one exists, these three phases are proven dangerous but not proven fair.

**Fidelity gap this leaves.** None to the shipped rules; this is a verification gap. The authored attacks themselves are unchanged from their sourced/trainer-authored cadences.

### D12 - Full Browser Win-Screen Coverage For The Killer Bee Queen

**What.** A Playwright case that drives a real browser through a full Killer Bee Queen fight to the win screen.

**Why deferred.** Step 24.3 found that a full Queen fight takes about six minutes of real browser time, and no existing test runs that long. The headless-simulation clear (`src/game/config/config.test.ts`, "the Killer Bee Queen's full fight clears through all eight phases") proves the cleared path exists; only the real-browser rendering/session path to the win screen is unverified.

**Blocked on.** A decision to accept a multi-minute Playwright case, or a faster way to drive a full clear (for example a debug-only HP-drain multiplier) that does not change shipped tuning.

**Fidelity gap this leaves.** None to the trainer's rules; this is a test-coverage gap. The Crystal Worm encounter's own browser win-screen path is already proven.

### D10 - Playwright Coverage For The Condition Chip Display

**What.** A browser-path (Playwright) check that step 21.4's Phaser condition chips actually render for a live, running encounter.

**Why deferred.** `tests/app.spec.ts` has no existing seam to set `conditionSeconds` on the player of a running encounter: no shipped projectile or debug control applies a condition yet (that lands with later steps and the 23.x boss authoring). Adding one now would mean inventing a debug-only injection backdoor outside step 21.4's scope. The feature is covered by focused Vitest checks on the pure `visibleConditions` function and the Controls dialog instead; only the end-to-end browser render is unverified.

**Blocked on.** A shipped projectile, enemy contact or debug control that applies a condition to the player in a running encounter, giving the e2e test a real seam instead of a purpose-built one.

**Fidelity gap this leaves.** None to the trainer's rules; this is a test-coverage gap, not a behavior gap. The chip-drawing code path is otherwise exercised by its focused unit tests.

### D13 - Killer Bee Queen Cadence Retuning After Projectile Hitbox Correction

**Status (2026-11-03): resolved for phase 3, open for the other seven phases.** Plan V9 retuned `phase-3-pond-barrage`'s seven attacks from the tagged recording committed by V8, citing [the observations](killer-bee-queen-observations.md) as the source and advancing the Queen's `rulesVersion` to `killer-bee-queen-nest-paladin-v8`; the decision and values are recorded in [the mechanics contract](mechanics.md#the-phase-3-retune-plan-v9) and [plan V9](plan-v9.md). The rest of this entry describes the scope that remains.

**What.** Re-tune the Killer Bee Queen's authored attack cadences after the sprite-derived projectile hitboxes change.

**Why deferred.** Plan V6's P13 keeps every V5 cadence and deliberately excludes retuning. Step 26.3 captures a pre-change baseline and step 28.2 measures the shift, but correcting it is a separate tuning decision.

**Blocked on.** A measurement for each remaining phase. V8 measured phase 3 only (D22); the other seven phases have no tagged run, so retuning them would again be an estimate rather than evidence.

**Fidelity gap this leaves.** Phases 1, 2 and 4-8 may be easier or harder than the real encounter. Phase 3 now follows the measured barrage.

**Note (2026-12-20): the premise changed.** The sprite-derived projectile hitboxes this entry is about are deleted; a shot is now a point that hits inside the player's 1 x 1-tile square (`killer-bee-queen-nest-paladin-v27`). The cadences of the other seven phases are still unmeasured, and their difficulty moved with the new rule. The entry stays open, neither promoted nor removed.

### D14 - Crystal Worm Shard Hitbox And Appearance Correction

**What.** Apply the same sprite-derived appearance and compound hitbox to the Crystal Worm child shard, which still uses the gold shard drawing and its 1.45 x 0.65 tile body.

**Why deferred.** Plan V6's P11 preserves V5's protected Crystal Worm behaviour. Changing it requires fetching its own wiki sprite and re-opening a V5-protected value.

**Blocked on.** A decision to re-open the Crystal Worm preset and transcribe its wiki sprite.

**Fidelity gap this leaves.** The Crystal Worm shard's visual and hitbox remain trainer approximations while the Killer Bee Queen's are sprite-derived.

**Note (2026-12-20): the hitbox half is moot.** Every shot now hits inside the player's 1 x 1-tile square, whatever its drawing, and the sprite-derived compound hitboxes are deleted. Only the appearance half (transcribing the shard's own wiki sprite) is still open. This entry is neither promoted nor removed.

### D15 - Licensing Review For Recreated Projectile Pixel Art

**What.** A licensing review of the recreated ROTMG pixel grids and palettes, the projectiles and, since 2026-12-16, the boss and portal icons of the menus ([boss art source](boss-art-source.md)), and a decision on distribution or replacement art.

**Why deferred.** The user approved exact code-generated recreation for this non-commercial trainer and said copyright can be addressed later. No third-party image file is shipped.

**Blocked on.** A distribution or permission decision, or a decision to replace the recreated grids with clearly original art.

**Fidelity gap this leaves.** None to gameplay. This is a distribution-risk item, not a rules gap; [the appearance source record](projectile-appearance-source.md) keeps the provenance.

### D16 - Sub-Phase Drill Selection

**What.** Select and loop individual colour sub-phases, for example the Queen's Phase 2 Red alone, instead of a whole top-level phase.

**Why deferred.** Plan V7's R06 selects top-level phases only. Individual sub-phases need a drill key containing both phase and sub-phase, extra selector rows and entry logic beyond `enterDrillPhase`.

**Blocked on.** A decision to extend the drill model and selector UI to sub-phases.

**Fidelity gap this leaves.** Players cannot isolate one colour sub-phase; selecting Phase 2 always cycles all three.

### D17 - Persist Phase-Selector State Across Reloads

**What.** Store the phase selector's open state, selected phases and Loop toggle in localStorage so a drill survives a reload or a Home return.

**Why deferred.** Plan V7's R10 keeps selector state session-only; returning Home or reloading resets to Full fight. A `?phase=` URL remains the explicit reload path.

**Blocked on.** A storage schema and migration decision, plus a decision to keep drill state across sessions.

**Fidelity gap this leaves.** None to gameplay. This is a training-continuity and convenience gap.

### D18 - Phase Selector On The Results Screen

**What.** Keep the phase selector available after death or clear, so a new drill can be applied directly from the results screen.

**Why deferred.** Plan V7 hides the panel once an attempt ends. Retry keeps the selection, but changing it requires Retry and then reopening the panel.

**Blocked on.** A decision to layer a persistent panel beside the results dialog and define its focus and pause semantics.

**Fidelity gap this leaves.** None to gameplay. This is a UX convenience gap.

### D19 - Despawn Tagging And Projectile Variant Disambiguation

**What.** Extend the video tagger to record a projectile's despawn frame as well as its spawn, so measured lifetime can identify which variant of a shared sprite was fired.

**Why deferred.** Plan V8's T26 records spawn tags only. Cadence, which is V8's goal, does not need lifetime, and spawn-only tagging is substantially less work per tag.

**Blocked on.** A decision that variant-level binding is worth a second tagging pass over the same footage.

**Fidelity gap this leaves.** Six sprites cover more than one projectile variant and stay bound only at sprite level: `red-stinger-large` (3 variants), `blue-ball` (3), `yellow-stinger-small`, `blue-stinger-small`, `red-glaive` and `yellow-ball` (2 each). Their variants differ sharply in speed and lifetime - `red-stinger-large` spans 1.3 s, 2.2 s and 3.0 s - so the choice among them remains an authored interpretation rather than an observation.

### D20 - Pattern Geometry Measurement

**What.** Measure arm counts, cone widths and rotation rates from video, rather than inferring them from the wiki prose.

**Why deferred.** Plan V8's T27 keeps geometry out of the tagger. An angle-measurement overlay needs its own pixel-per-tile calibration and camera-motion compensation, which is a materially different tool from timestamp tagging.

**Blocked on.** A decision to build an overlay with scale calibration, and a judgement that the authored geometry is actually wrong.

**Fidelity gap this leaves.** `coneDegrees`, ring arm counts and `clockwiseDegreesPerSecond` remain authored interpretations. V8 records an observed arm count per rotating-attack tag, which partially covers arm counts but not angles or rotation rates.

### D21 - Adopt The Current Client-XML Projectile Data

**What.** Reconcile the committed projectile data against the current game client XML (`HiddenElementGames/RotmgVersionRepo`, `TextAsset/epicHiveObjects`, commit dated 2025-09-30, Queen object id `EH King Bee`), and adopt the fields it carries that the wiki does not publish: the per-projectile `Size` scale multiplier and the projectile index per row.

**Why deferred.** Plan V8's T09 keeps it out of scope as unrelated to video tagging. Datamined client assets are also a different provenance class from the RealmEye wiki, which needs its own decision alongside the licensing review deferred as D15.

**Blocked on.** A re-check of the RealmEye page for the damage conflict below, and a decision that datamined client XML is acceptable provenance with a `tuningSource` of its own.

**Fidelity gap this leaves.** One known defect stands in committed data: `bee-shot` is authored at 130 damage in `app/src/game/data/projectiles.json`, matching the transcribed wiki table, while the current client XML reports 80. The `Size` field is also the sourced projectile scale that the V6 sprite-derived hitboxes approximated from silhouettes, so D13 and D14 may both be resting on an avoidable approximation.

### D22 - Measure Cadences For The Remaining Seven Phases

**What.** Extend the video-tagging measurement from phase 3 to the Killer Bee Queen's other seven phases, producing measured intervals and phase-to-projectile bindings for the rest of the fight.

**Why deferred.** Plan V8's T10 reduces the first measurement to a phase-3 pilot. Phase 3 carries a wiki-verifiable anchor, exercises both tag kinds and has no sub-phases, so it tests the whole method and the write-up format at roughly an eighth of the cost. Committing to a fight-wide run before knowing whether the output is decision-useful would have been the larger bet.

**Blocked on.** The pilot's own "Was This Worth Repeating" verdict in `docs/killer-bee-queen-observations.md`, plus two capabilities the pilot deliberately does without: sub-phase attribution, which phases 1, 2, 5 and 7 need and T25 cut as unexercised, and a phase-identification aid, since across eight visually similar HP-gated phases a mis-set sticky phase would silently mislabel a whole run. Import and resume, cut by T30, would also return for a multi-session run.

**Fidelity gap this leaves.** Seven of eight phases stay unmeasured, so the large majority of the 58 `trainer-authored` attack cadences remain invented values with no external source. The phase-to-projectile bindings the wiki cannot supply stay interpretations outside phase 3.

### D23 - Per-Variant Hive Projectile Sizes

**What.** Separate authored sizes for the three hive projectile families - `hive-spiral-shot`, `hive-range-shot` and `hive-shot` - instead of the single scale plan V10 gives all three.

**Why deferred.** Deferred by explicit user decision on 2026-11-04, recorded as part of [plan V10](plan-v10.md)'s W18. V10's measurement corrected the hive grids from an apparent 49 x 28 at 1x to a 4x render of roughly 12.25 x 7, which brought every hive shot from a predicted 5.44 tiles down into the 1.07-1.44 tiles the screenshots show. Within that range the measurements fall into two clusters, about 1.9 x 1.3 tiles and about 2.9 x 2.2 tiles, and the user's own impression is that the size differs by phase. No screenshot supplied labels which cluster belongs to which variant, and the hive families fire in phases 5, 7 and 8 rather than the phase 3 that is best documented, so splitting them now would mean assigning two measured numbers to three families by guesswork.

**Blocked on.** One labelled screenshot per hive variant - a red Hive Spiral Shot, a blue Hive Range Shot and a yellow Hive Shot, each identifiable and not overlapping another shot - measured against the same 51.5 px tile. The data shape needs nothing new: each appearance can already carry its own `sourceUpscale`, so this is a data change once the evidence exists.

**Fidelity gap this leaves.** All three hive families render and collide at 1.361 x 0.778 tiles. If the two measured clusters really are two different in-game sizes, one or two of the three families is wrong by up to about 1.5x in each axis, and because V10's W19 keeps hitboxes sprite-derived, the error is in the hitbox as well as the art. It affects phases 5, 7 and 8 only.

### D24 - Player Character Sprite Appearance

**What.** Render the Paladin's 8 x 8 pixel character as the player's sprite, code-generated from the RealmEye Paladin class image, instead of the white body marker.

**Why deferred.** Declined by explicit user decision on 2026-11-05 (plan V11, X03). The request was the player body's footprint and hitbox, not its art, and project decision Q03 chose original simple art or code-generated shapes over copied sprites. No third-party image is shipped.

**Blocked on.** A decision to reopen Q03 and extend the D15 licensing review to a recreated player sprite, plus an appearance path for the player: the existing appearance catalog and pixel renderer are projectile-only.

**Fidelity gap this leaves.** The player reads as a white body marker rather than the Paladin sprite, so class identity, facing and animation are absent. The hitbox still matches the sprite-derived body, so the gap is visual only and the trainer does not misstate the player's size.

### D25 - Re-Tag And Retune The Killer Bee Queen's Phase-3 Bee Shot

**Status.** The burst's shape question is applied by plan V53 (D-53-4): a ring of 4 arms of 3 shots over 16 degrees. Rotation and cooldown stay as authored (D-53-5). The entry stays as the record.

**What.** Re-tag phase 3's `bee-shot` with the burst-capable tagger from plan V13, then decide whether `bee-shot-burst-occasional` should change its `shotsPerBurst`, `shotIntervalSeconds`, cooldown or `clockwiseDegreesPerSecond`, with a new rules version if it does.

**Why deferred.** Plan V13's Z34 keeps that plan to tooling. A retune should rest on the new evidence, which cannot exist until the tool ships, and gameplay changes should not be mixed with tooling.

**Blocked on.** Completion of plan V13's phase 43, the user's re-tagging run, and an explicit retuning decision in its own plan.

**Fidelity gap this leaves.** The encounter authors `bee-shot` as one 4-arm volley with `clockwiseDegreesPerSecond: 0` every 3.04 s, while the user reads the footage as a burst fired by rotating arms. Until this is resolved, the attack's rate and motion may differ from the real fight. Tag spacing of one video frame also means a new tagging run may not fully separate distinct volleys from one event stepped across frames.

### D26 - Tag Preview Without A Video

**What.** Let the tagger's preview play a study on its own clock (play, pause, restart) when no video is open, for example a study loaded or restored without its footage.

**Why deferred.** Plan V14's M01 chose the video's `mediaTime` as the preview's only clock, because it gives play, pause, stepping and seeking with no extra transport and keeps the preview frame-aligned with the footage. A second clock would add its own controls and break that alignment, and M15 leaves the canvas black without a video.

**Blocked on.** Completion of plan V14's phases 46-47 and an explicit user decision to add a video-free clock.

**Fidelity gap this leaves.** None for gameplay. It is a capability gap: a study opened without its video (Z14) cannot be previewed until the video is chosen.

### D27 - The Killer Bee Queen's Phase-1 Front Shot

**What.** Author the shot the user observed the Queen firing relative to her front in her first phase (phase index 0), using plan V15's `aim: "front"`.

**Why deferred.** Plan V15's N01 changes only `white-bomb-targeted`, and the observation names no shot, so there is no projectile, offset or cadence to author yet.

**Blocked on.** Completion of plan V15's phases 52-54, tagging the shot from footage, and an explicit user decision to re-author, which needs a rules-version bump.

**Fidelity gap this leaves.** The Queen's first phase has no front-relative shot, against the user's observation. The wiki does not describe one, so this rests on footage alone.

### D28 - Bombs Targeting A Fixed Position

**What.** Let a bomb's `target` name a position, not only the player, landing in its fixed travel time.

**Why deferred.** Plan V15's N28 keeps `target: "player"` only. The Queen's source document shows bombs thrown at players, in radial bursts and along directions, and none thrown at a fixed position.

**Blocked on.** An encounter or tagged footage that needs it, and a decision on whether a position is an arena tile or a named point such as the arena centre.

**Fidelity gap this leaves.** None known for the shipped encounters. It is a capability gap against the user's stated bomb model.

### D29 - Aimed Rings

**What.** Let a ring, and so a ring of spreads, point at the player or the enemy's front, with arm 0 on that bearing at firing.

**Why deferred.** Plan V15's N14 keeps rings on their absolute phase, because there is no evidence of an aimed ring yet. With N06, a ring of spreads can only be oriented by its ring's phase.

**Blocked on.** Tagged footage of an aimed ring, and a decision on how aim combines with rotation, which plan V15 would have had to forbid.

**Fidelity gap this leaves.** Any real attack that aims a ring is authored at a fixed phase instead, so it will not track the player or the enemy's front.

### D30 - Re-Author The Queen's Phase-4 Glaive Rings As Composites

**What.** Change `yellow-glaive-spread-ring`, `red-glaive-spread-ring` and `blue-glaive-spread-ring` from plain 4-arm rings to rings of spreads.

**Why deferred.** Plan V15's N01 ships the capability without re-authoring them. The wiki says "4-directional spreads" but gives no shot count or cone width, so authoring them now would be placeholder values on a gameplay change.

**Blocked on.** Completion of plan V15's phases 51-54, tagging them from footage, an explicit retune decision, and a rules-version bump.

**Fidelity gap this leaves.** Phase index 3 fires one shot per arm where the wiki describes a spread per arm.

### D31 - Speed-Based Targeted Bombs

**What.** Let a targeted bomb fly at an authored speed, so its flight time varies with the target's distance.

**Why deferred.** Plan V15's N27 authors time only, so a targeted bomb always lands in `travelSeconds` at any distance. A speed-based bomb needs a lifetime per bomb rather than per projectile, and the wiki lists no bomb speed.

**Blocked on.** Tagged evidence that a real targeted bomb's flight time grows with distance.

**Fidelity gap this leaves.** If real targeted bombs fly at a fixed speed, far targets land sooner here than in the game and near targets later.

### D32 - Tagger Workflow Conveniences

**What.** Three tagger conveniences from the 2026-11-05 audit: a compact layout that keeps the controls beside the video, with hotkeys for sprite and pattern; slow playback at 0.25x and 0.5x; and undo with a delete-last-tag key.

**Why deferred.** The user chose other wins for plan V16. Frame stepping and the new timeline cover precision, and every tag row can be corrected by hand.

**Blocked on.** A user decision that tagging friction, or an accidental deletion, now costs more than these are worth.

**Fidelity gap this leaves.** None to gameplay. At 1440x900 the record button sits about 1,560 pixels down the page, and a deleted tag cannot be recovered.

### D33 - A Player Position Per Tag In The Preview

**What.** Record or type the player's position per tag, and place it by clicking the preview canvas, so each targeted bomb and player-aimed shot draws where the player actually stood.

**Why deferred.** Plan V15 excluded recorded player positions, and M08's one global slider point stands in plan V16.

**Blocked on.** A user decision that per-shot aim needs checking against footage, and a way to enter positions cheaply.

**Fidelity gap this leaves.** None to gameplay. In the preview, every targeted bomb lands on one point, so targeted throws cannot be compared with where they landed in the video.

### D34 - Choosing Which Attack A Tag Borrows From

**What.** A control that picks which authored attack a tag borrows its projectile and motion from, in place of first-match.

**Why deferred.** Plan V16's S03: first-match hides one of 60 shipped attacks, `blue-ball-spiral-ccw`, and a typed negative rate covers it.

**Blocked on.** More shipped attacks sharing a phase, sprite and pattern family, or a tag that needs a hidden attack's different projectile.

**Fidelity gap this leaves.** None to gameplay. A tag can never preview or export `blue-ball-spiral-ccw` by id.

### D35 - Typed Per-Burst Advance In The Tagger

**What.** A typed `perBurstAdvanceDegrees` on tags and saved attacks, drawn in the preview, for rotation that steps per burst rather than turning continuously.

**Why deferred.** Plan V16's S44 keeps N38: the continuous rate times a repeat's interval already displaces each volley, which covers the user's case.

**Blocked on.** A tagged attack whose displacement a continuous rate cannot reproduce.

**Fidelity gap this leaves.** None to gameplay. `white-bomb-advance` still draws every burst at one angle in the preview unless a phase is typed per tag.

### D36 - A Range Limit On Targeted Bombs

**What.** Let a targeted bomb have a maximum throw distance, so a far target's bomb lands short, and let the tagger type that limit.

**Why deferred.** Plan V15's N27 lands a targeted bomb on the player at any distance with no clamp, and plan V16's S12 keeps range disabled on targeted tags. A limit is a new gameplay rule needing a rules version.

**Blocked on.** Tagged evidence that a real targeted bomb falls short of a distant player.

**Fidelity gap this leaves.** If real targeted bombs have a limit, distant throws reach players here that they would not reach in the game.

### D37 - A Saved-Attack Library Across Studies

**What.** Keep saved attacks in a library that outlives one study, so a second video of the same fight can reuse them.

**Why deferred.** Plan V16's S30 stores saved attacks in the study, which needs no new storage.

**Blocked on.** Tagging a second video of a fight that uses attacks already saved.

**Fidelity gap this leaves.** None to gameplay. Saved attacks must be recreated, or reached through a copy of an older study, for each new video.

### D39 - Editing Phase, Sub-Phase And Monster Values In The Tagger

**What.** Let the draft editor change health gates, phase and sub-phase durations, telegraphs, movement, spawns, and monster-level values such as health, contact damage, body and blocking.

**Why deferred.** Plan V18's L11 limits the editor to attacks, which is the problem the user described. Export already keeps hand edits to these values (L30).

**Blocked on.** Hand edits to these values becoming the slow part of correcting a monster.

**Fidelity gap this leaves.** None to gameplay. These values can be wrong and must be corrected by hand in the monster's file, and the preview reads the corrected values only after that.

### D40 - Editing The Projectile Catalog In The Tagger

**What.** Let the draft editor change a projectile's speed, range, lifetime or other values, and export a matching `projectiles.json` change.

**Why deferred.** Plan V18's L12 picks from the existing catalog so there is one export target per monster. A catalog entry can be shared between attacks and monsters, so editing one is not limited to the selected monster.

**Blocked on.** Footage showing that a catalog value, rather than a pattern or cadence, is what is wrong.

**Fidelity gap this leaves.** None to gameplay. A wrong projectile speed or range must be fixed by hand in `projectiles.json`.

### D41 - Draft Controls For Per-Burst Advance, Gap Sectors And Arm Spread

**What.** Add editor controls for `perBurstAdvanceDegrees`, `gapSectorsDegrees`, `armSpreadDegreesPerSecond` and `maxArmSpreadDegrees`.

**Why deferred.** Plan V18's L13 gives controls only to the fields tags already support. Those fields appear on few Queen attacks (4, 1 and 1), and they survive export unchanged.

**Blocked on.** Footage showing one of those values is wrong, or a new attack that needs one.

**Fidelity gap this leaves.** None to gameplay. The preview draws these values, but they can be changed only by hand in the monster's file.

### D42 - A Preview Of Several Monsters With Real Positions

**What.** Draw several monsters together in the draft preview, at their real spawn positions and following their movement.

**Why deferred.** Plan V18's L16 draws only the selected monster from one fixed emitter. The game places most minions by a bearing that depends on spawn order, so their positions cannot be worked out without running the simulation.

**Blocked on.** A decision that fight-wide timing or position checks are worth a preview driven by the simulation, which also has to respect the rule against a second simulation clock.

**Fidelity gap this leaves.** None to gameplay. The preview cannot confirm where a minion fires from, how a pattern looks from a moving monster, or how several monsters' patterns combine.

### D43 - Setting A Block's Anchor From An Attack's First Shot

**What.** A "First shot here" button on each draft attack that sets its block's anchor to the presented frame's time minus the block's telegraph and that attack's `initialDelaySeconds`.

**Why deferred.** Plan V19's J10 keeps L17 and L20: an anchor marks the frame a block is entered and attacks are never anchored individually. The guide and the Starts here help text explain what to mark instead.

**Blocked on.** A user finding that block entry is too hard to see in real footage to anchor reliably, while first shots are easy to see.

**Fidelity gap this leaves.** None to gameplay. When a block's entry frame is ambiguous in a video, its anchor is the person's estimate, and the preview's timing inherits that error.

### D44 - Suggesting Boundaries From Attack Marks

**What.** Let the tagger propose a segment boundary from the marks on attack tracks: when an attack authored only in one segment is marked at a time no boundary covers, suggest that the segment started at or before that mark.

**Why deferred.** Plan V20's E04 keeps boundaries as the person's own marks on the structure track, so a boundary is always something seen in the video, never inferred from an attack. The warnings of E18 report a mark outside its segment's windows, which is the same evidence without the inference.

**Blocked on.** Real studies showing that segment entries are routinely harder to see than the attacks that follow them, so the warning alone is not enough.

**Fidelity gap this leaves.** None to gameplay. A missed boundary leaves marks outside every window, which the Reconcile step reports.

### D45 - An Attack That Stops Before Its Segment Ends

**What.** Let an authored attack stop firing before its phase or sub-phase ends, so that a video showing an attack that runs for part of a segment can be reproduced without inventing a sub-phase boundary.

**Why deferred.** Plan V20's E07 records an end mark as a diagnostic only, because the engine runs every attack until its segment ends (`createAttackClocks` is reset only at phase and sub-phase entry in `phases.ts`). Supporting an attack duration is an engine change with its own rules version and is outside the tagger plan.

**Blocked on.** A monster whose authored structure cannot express an observed attack window by adding a sub-phase, and a decision to add an attack-level duration to `AttackSpec` under a new rules version.

**Fidelity gap this leaves.** An attack that visibly stops mid-segment in the real game either keeps firing in the trainer or forces a sub-phase split that the real game does not have. The Reconcile step's warning names the case so it is never mistaken for a tagging error.

### D46 - Sub-Phase Order Taken From The Video

**What.** Let a phase with sub-phases enter them in the order a study recorded, for example the solo-nest video's phase 2 as yellow, red, yellow, its phase 5 as red, yellow, and its phase 7 as blue, red, blue, yellow, instead of cycling in authored order.

**Why deferred.** Plan V23's Q20 keeps the authored cycle so that plan changes only shot timing. One video is weak evidence for a fixed order, and the order may vary between runs of the real fight.

**Blocked on.** Two or more studies of the same monster whose recorded sub-phase orders agree, or a source that states the order, and a decision on how a fixed or a random order is authored, under a new rules version.

**Fidelity gap this leaves.** The trainer's sub-phases arrive in a different order from the recorded fight. The attacks inside each sub-phase still fire as marked, but the sequence a player must read differs from the video.

### D47 - Shots That Fire Further Shots

**What.** Let a projectile fire projectiles of its own while flying or when it expires or detonates, a chain reaction whose later shots keep firing after their attack's stop mark.

**Why deferred.** Plan V23's Q21 records only the rule that shots already fired outlive a stop mark. No projectile in the engine fires further shots, and no attack in the committed study needs one.

**Blocked on.** A monster whose observed attack cannot be expressed without a chain shot, and a decision on its data shape and its once-only hit rule.

**Fidelity gap this leaves.** An attack whose real shots split or spawn more shots cannot be reproduced; it must be approximated by separate attacks fired at the observed times.

### D48 - Camera Rotation Speed Presets

**What.** Slow (1.5 rad/s), Normal (3.0 rad/s) and Fast (4.5 rad/s) camera rotation speeds with a selector, as the user's issue describes ROTMG's options.

**Promoted (plan V63, DC-V63-13).** The selector shipped in the Game tab of Options, with the value stored with the other options.

**Why deferred.** Plan V24's D-24-1 builds only Normal; a selector needs settings UI and storage.

**Blocked on.** A decision to add a player-facing settings surface and where its value is stored.

**Fidelity gap this leaves.** Players cannot pick a slower or faster camera turn than Normal.

### D49 - Movement Keys That Turn With The Camera

**What.** Make WASD relative to the rotated camera, so W always moves away from the viewer.

**Why deferred.** Plan V24's D-24-4 keeps movement tied to screen directions so rotation stays view-only and the input mapping is unchanged.

**Blocked on.** A user-supplied statement of ROTMG's movement behaviour under rotation, and a decision on the input mapping and its tests.

**Fidelity gap this leaves.** After rotating, W no longer means "away from the viewer", which may differ from ROTMG.

### D50 - Weapon Types Other Than The Sword

**What.** Dagger, bow, staff and wand weapons for the player hit zone, each with its own length (and later its own behaviour), and the classes that use them.

**Why deferred.** Plan V31 (D-31-9) authors only the sword, the paladin's weapon; the weapon block is data, so another type is a new entry rather than new code.

**Blocked on.** A second playable class, and the user's values for each weapon's length and DPS.

**Reference ranges (game documentation, recorded 2026-12-03, not implemented).** Swords (Warrior, Knight, Paladin) 3.5 tiles from the body edge, shipped for the Paladin as a 3.778-tile zone from the player centre (3.5 plus half the 0.556-tile body width; plan V32 phase 114); staves 8.55, wands 9, daggers 5.6, bows 7.04, katana 4.75 tiles. DPS values are still unknown.

**Fidelity gap this leaves.** Only the paladin's close-range sword can be practised; ranged weapons change how a player positions against a boss.

### D51 - Green Heal Numbers For Enemies

**What.** A green damage-style number shown on an enemy when it heals, built from the `enemy-healed` simulation event.

**Why deferred.** Plan V38 (D-38-6) emits the event with a positive amount but draws nothing: no heal feature in the game needs the number yet.

**Blocked on.** A game feature that heals enemies in a way a player can see, and the user's colour value for the heal number.

**Fidelity gap this leaves.** An enemy's heal is silent; only its health bar shows it.

### D52 - A Survive-For-N-Seconds Goal, Exits And Camera Zoom

**What.** A survive goal in Training, optional further time goals, an exit the player must reach afterwards, and a camera that zooms in after a set time to raise the difficulty. Plan V54 shipped the Challenge survive goal (DC-V54-1): in a playlist, a survive encounter is cleared once the player has survived its `surviveSeconds`. That part is no longer deferred.

**Why deferred.** Plan V54 (DC-V54-2) gives the survive goal to Challenge only, so Training's endless encounters, Loom among them, stay endless with the time survived as the result (plan V40, DC-V40-18). Further time goals, exits and the camera zoom were never promoted.

**Blocked on.** The user wanting a win state in Training, further goal times, an exit or a camera zoom, and the values for them.

**Fidelity gap this leaves.** None to ROTMG. In Training, Loom can never be won, only survived for longer. The Challenge survive times are trainer-authored placeholders.

### D53 - Difficulty Presets

**What.** Difficulty levels in Training, and levers beyond the three multipliers (recorded in D75). Plan V54 shipped three difficulty levels (`easy`, `normal`, `hard`) for Challenge only (DC-V54-2, DC-V54-5): each is a fire-rate, damage and health multiplier over the baseline, with its own challenge rules identity. That part is no longer deferred.

**Why deferred.** Plan V54 keeps Training on one value set. A difficulty in Training would split each encounter's attempt history by difficulty on the training page.

**Blocked on.** The user asking for an easier or harder version of an encounter in Training, and a decision on how that difficulty and `rulesVersion` interact there.

**Fidelity gap this leaves.** None to ROTMG. Training plays one set of values. The Challenge multipliers are trainer-authored placeholders pending tuning.

### D54 - Enemy Art

**What.** A drawn look for enemies, in place of the body outline in the entity colour that every enemy uses today.

**Why deferred.** Plan V40 (DC-V40-20) keeps today's look for Loom's core, shuttles and posts. Enemy art is a new art system, and Loom's three kinds of emitter are told apart by size and position.

**Blocked on.** Emitters that players cannot tell apart, or the user asking for enemy art. D24 covers the player's own sprite.

**Fidelity gap this leaves.** None to gameplay. Loom's emitters look like plain outlines.

### D55 - Loom Value Tuning After Play-Testing

**What.** A pass over Loom's values (speeds, damage, cooldowns, the ramp, track sizes, emitter counts and the arena size) after the user has played it.

**Why deferred.** Plan V40 (DC-V40-4) approves the Loom Value Sheet as placeholders: the values were proposed before anyone could play the encounter. The user asked to note that these decisions may be revisited.

**Blocked on.** Phase 124 being implemented and the user playing Loom. Each changed value is a new user decision and a `rulesVersion` bump.

**Fidelity gap this leaves.** None; Loom claims no fidelity. Its difficulty is untested until then.

### D56 - General Encounter Extraction Toolchain

**What.** Shared tooling that inventories rooms, traces object lifecycles, converts units and generates neutral encounter value sheets.

**Why deferred.** Plan V45 (DC-V45-5) uses a documented checklist, existing read-only tools and independent checking for the first encounter. A general framework would be speculative until a second extraction shows which repeated steps deserve automation.

**Blocked on.** A second completed encounter extraction and a comparison of its repeated manual work and errors.

**Fidelity gap this leaves.** None to an extracted encounter, but future extraction remains manual and requires disciplined independent checking.

### D57 - Miasma Decorative Presentation

**What.** Decorative planet/parallax behaviour, portal tails, sprite-state animation and encounter music.

**Why deferred.** Plan V45 (DC-V45-2) implements only fight-local gameplay and reuses simple project-owned visuals. These features do not change dodging and would add a separate art/audio project.

**Blocked on.** A user request for Miasma's presentation beyond the current simple renderer.

**Fidelity gap this leaves.** The fight mechanics are present, but the room does not reproduce its decorative look or sound.

### D58 - Alternate Miasma Player Combat Scale

**What.** An encounter-specific 20-HP player profile, 5.25-tile/s base movement and raw projectile damage instead of normalized Paladin damage.

**Why deferred.** Plan V45 (DC-V45-7) keeps the existing Paladin rules and normalizes damage to avoid a second player-combat system.

**Blocked on.** A user decision that encounter-specific player movement and combat rules are required.

**Fidelity gap this leaves.** Projectile geometry and cadence are preserved, but movement and damage pressure follow the Paladin rather than the alternate 20-HP profile.

### D59 - Exact Miasma Collision Geometry

**What.** Numeric entity/projectile origins and collision masks replacing the authored body dimensions in the Miasma value sheet.

**Why deferred.** Plan V45 (DC-V45-11) permits clearly disclosed placeholders where geometry was not extracted. Existing body outlines are sufficient for the fight-only trainer.

**Blocked on.** Numeric collision-geometry extraction and user approval of the resulting gameplay-data change.

**Fidelity gap this leaves.** Attack trajectories are specified, but hitbox dimensions are authored approximations rather than extracted masks.

### D60 - Miasma Destroy-On-Hit Projectiles

**What.** A projectile policy that removes a Miasma shot immediately after its accepted player hit.

**Why deferred.** Plan V45 (DC-V45-16) explicitly retains the existing persistent `once-per-shard` behaviour and adds no collision-despawn path.

**Blocked on.** Explicit user approval of a generic destroy-on-hit gameplay rule and its rules-version changes.

**Fidelity gap this leaves.** A shot can damage only once, as required by the trainer, but it remains visible until its authored expiration instead of disappearing on impact.

### D62 - Replay Ghost Overlays

**What.** Drawing a recorded run as a ghost over a live attempt, to compare paths.

**Why deferred.** Deferred by explicit owner decision in plan V46 (D-46-10): it is a separate plan.

**Blocked on.** Plan V46 shipping the replay file and its playback. A ghost needs a second simulation or recorded positions, which is a separate design.

**Fidelity gap this leaves.** A player cannot race or compare against a previous or shared run.

### D63 - Patience Blocker Terrain And Full Projectile Lifetime

**What.** Exact blocker-tile player collision/wall sliding, tile-driven projectile despawn, and the raw 100,000-step turret-projectile lifetime.

**Why deferred.** Plan V47 (DC-V47-6 and DC-V47-10) uses a 30 x 30 square trainer boundary, ordinary range expiry and a 77-tile turret range instead of importing a blocker map and collision system.

**Blocked on.** A user decision promoting exact terrain, a compact project-owned blocker representation, and the associated rules-version/performance work.

**Fidelity gap this leaves.** Enemy trajectories are unchanged, but player wall interaction and projectile expiration outside the intended arena differ from the full terrain behaviour.

### D64 - Alternate Patience Player Combat Scale

**What.** An encounter-specific 900-HP player profile with raw direct and bleed damage instead of normalized Paladin values.

**Why deferred.** Plan V47 (DC-V47-8) preserves the current Paladin rules and normalizes raw values by 775/900.

**Blocked on.** A user decision that encounter-specific player health and combat scaling are required.

**Fidelity gap this leaves.** Attack geometry and cadence are preserved, but health/damage pressure follows the Paladin rather than the alternate 900-HP scale.

### D65 - Exact Patience Collision Geometry

**What.** Numeric King/turret/Shade and projectile origins and collision masks replacing the authored Patience body dimensions.

**Why deferred.** Plan V47 (DC-V47-17) uses clearly disclosed existing body outlines and dimensions because exact masks were not extracted.

**Blocked on.** Numeric collision-geometry extraction and user approval of the resulting gameplay-data change.

**Fidelity gap this leaves.** Attack trajectories and conditions are specified, but hitbox dimensions remain authored approximations.

### D66 - Patience Blue Projectile Despawn On Hit

**What.** Removal of blue Patience projectiles immediately after their accepted player hit.

**Why deferred.** Plan V47 (DC-V47-9) retains the existing persistent once-per-shard rule for every projectile and adds no collision-despawn path.

**Blocked on.** Explicit user approval of destroy-on-hit behaviour and its rules-version changes.

**Fidelity gap this leaves.** Blue shots remain visible until range expiry after their one accepted hit instead of disappearing on impact.

### D67 - Patience Fog And Decorative Presentation

**What.** Distance/fog visibility, tile/entity animation, encounter music and other non-gameplay presentation.

**Why deferred.** Plan V47 (DC-V47-19) uses the existing simple renderer and implements only fight-local mechanics.

**Blocked on.** A user request for Patience presentation beyond the current simple visuals.

**Fidelity gap this leaves.** The combat simulation is present, but visibility and decorative presentation differ.

### D68 - Patience Thirty-Second Boundary And Following King Phase

**What.** Ending Patience at 30 seconds, expiring its phase-long debuffs, healing opportunities and the King's subsequent attacks.

**Why deferred.** Plan V47 (DC-V47-3 and DC-V47-4) deliberately makes an endless room with attacks and Sick/Silenced/Drought continuing until death.

**Blocked on.** A user request for the multi-phase fight rather than the endless phase trainer.

**Fidelity gap this leaves.** The isolated phase is practisable indefinitely, but its transition and the following phase are not represented.

### D69 - Celestial Fog, Tiles And Starting Zoom

**What.** The reference room's distance-based visibility, its floor tile rendering and its 0.8 starting camera zoom.

**Why deferred.** Plan V51 (DC-V51-8) implements fight mechanics only and reuses the existing simple octagon rendering and default camera.

**Blocked on.** A user request for Celestial presentation or camera behaviour beyond the current renderer.

**Fidelity gap this leaves.** Every attack is present, but what the player can see and the camera framing differ from the reference room.

### D70 - Exact Celestial Collision Geometry

**What.** Measured prism, gunner, spawner, portal and projectile origins and collision masks replacing the authored body sizes.

**Why deferred.** Plan V51 (DC-V51-14) uses disclosed placeholder bodies because exact sprite masks were not measured.

**Blocked on.** Numeric geometry extraction and user approval of the resulting gameplay-data change.

**Fidelity gap this leaves.** Trajectories are specified, but hitbox and visual dimensions are authored approximations.

### D71 - Celestial Destroy-On-Hit Projectiles

**What.** Removing a Celestial projectile immediately after its accepted hit.

**Why deferred.** Plan V51 (DC-V51-12) keeps the project-wide persistent once-per-shard policy and adds no collision-despawn path.

**Blocked on.** Explicit user approval of destroy-on-hit behaviour and its rules-version changes.

**Fidelity gap this leaves.** A shot damages only once but remains visible until range expiry instead of vanishing on impact.

### D72 - Load A Video Extraction Into The Tagger

**What.** Turn the report of plan V52's video tool into a study file, so a person can check and correct its volleys over the footage in the tagger and export them as monster data.

**Why deferred.** The user chose a standalone report (plan V52, DC-V52-4) whose uncertain results are marked rather than corrected (DC-V52-8).

**Blocked on.** A completed plan V52, and a report whose errors are worth correcting by hand.

**Fidelity gap this leaves.** None to gameplay. Extraction errors stay in the report, and moving a measured value into the game remains manual.

### D73 - Apply Plan V52's Phase-3 Footage Measurements To The Killer Bee Queen

**Status.** Applied by plan V53 (rules version `killer-bee-queen-nest-paladin-v21`) for the four phase-3 findings: white bomb timing (new `white-bomb-v3`, 1.6 s and 4.5 tiles), bee burst shape, red spiral 28 deg/s and yellow ring 9 arms. Phase 4 applied by plan V55 (rules version `killer-bee-queen-nest-paladin-v22`): the three glaive rings fire 5-glaive fans 6 degrees apart (owner decision, replacing the measured 8) on one 1.45 s cadence from 3.067 s, turning 22.5 degrees counter-clockwise per wave (`perBurstAdvanceDegrees: -22.5`; the owner corrected the direction from the first clockwise delivery) from offsets blue 0, red -22.5, yellow +45, while the Queen circles the arena centre at radius 0.58 tile and 121 degrees per second counter-clockwise. Plan V56 (rules version `killer-bee-queen-nest-paladin-v23`) applied the phase-1 corrections: blue bomb timing (1.6 s) and 4 arms, targeted white bomb timing (`white-bomb-v3`), the red, yellow and blue stinger shapes, and the duplicate marks. Remaining: the volley near 303.2 s, the blue ring's range and angle, the phase-1 re-tag, the other phases' measurements and the roughly 5% bullet-speed gap, which no plan has applied.

**What.** Change the Queen's game data to match what plan V52's video tool and the user measured in phase 3 of the recorded fight (video `TFclwuPtC94`, 340.833-358.833 s), with a new rules version and a rules-fingerprint update:

- **White bomb timing and reach.** `white-bomb-v1`, used by `white-bomb-compass-ring`, is authored with `travelSeconds: 0.6` and `rangeTiles: 1.8`, both trainer-authored. In the footage the throw at 351.233 s explodes 1.60 s later: the trails are last visible at +1.57 s and every trail bursts in the frame at +1.60 s, about 4-5 tiles from the Queen. In the other five throws of the window, tracking loses the trails 1.1-1.5 s after the throw and 3.5-4.8 tiles out, which fits the same explosion time. Only one throw was checked frame by frame.
- **Bee shot burst shape.** `bee-shot-burst-occasional` is authored as one shot per arm of a 4-arm ring. In the footage each of the four arms fires three `bee-shot` sprites side by side, which spread apart as they fly (frames 10361-10379, 345.37-345.97 s). In frame 10361 the three shots of one arm are about 7-8 degrees apart as seen from the Queen; this is one rough measurement from screen positions. This overlaps D25, which asks for a re-tag of the same attack. On 2026-12-11 the tool measured the same shape over all five bursts of phase 3 (4 arms of 3 shots, gaps of about 8 degrees inside an arm, every 3.05 s), and the user confirmed it.
- **Red ball spiral rotation.** `red-ball-spiral-cw` (phase 3) is authored at `clockwiseDegreesPerSecond: 40`. The tool measures +27.9 deg/s over 34 volleys, and the user saw it turn about 90 degrees from 345 to 348 s. The user confirmed the correction on 2026-12-11.
- **Yellow ball ring arms.** `yellow-ball-ring-frequent` (phase 3) is authored with 8 arms. The tool counts 9 in every ring, and the user confirmed 9 on 2026-12-11.

The study (`docs/killer-bee-queen-study-TFclwuPtC94.json`) carries the same authored values and is kept equal to the game data by the study-game parity tests, so the study and the game change together.

**Why deferred.** Plan V52 builds a measuring tool and does not change gameplay. The user asked on 2026-12-10 for these findings to be recorded and applied later.

**Phase 4 (glaive circle, 358.833-370.367 s), studied 2026-12-12.** The user confirmed from the footage: nothing fires before 361.9 s (the time before is preparation); then six waves fire, each with red, blue and yellow glaives together, 20 per colour as 4 groups of 5, straight outward, blue fastest and yellow slowest. The game has 4 arms of 1 glaive per colour (`yellow-glaive-spread-ring`, `red-glaive-spread-ring`, `blue-glaive-spread-ring`, trainer-authored). The study's 2 blue-ball and 1 red-ball marks at 358.833 s are not in the footage. The tool measured, not yet confirmed by the user: speeds equal to the game's 2.5, 4 and 6 tiles per second (the tool reports 2.35, 3.8 and 5.65 at the video's 35.1 px/tile, which is 5.4% too big, since its floor repeats every 33.31 px; the second recording, `m5gZVbJv8R8`, gives 2.35-2.40, 3.90-3.95 and 5.80-5.95 at its own floor-measured scale); 4 fans per colour, blue and red about 40 degrees wide, yellow 32-40; in every wave yellow sits 45 degrees and red 22.5 degrees from blue, with jumps of 22.5 or 45 degrees between waves instead of the game's steady 7, 11 and 13 degrees. The second recording, whose camera does not turn, puts every fan on the arena's 22.5-degree grid within 2 degrees. Glaives per fan: at 241.633 s in `m5gZVbJv8R8` the south and west blue fans separate cleanly into 5 glaives each, about 8 degrees apart (glaive centres taken, as the user described, at the middle of the 2x2 block of 2 white and 2 coloured native pixels; west fan gaps 7.8-8.5 degrees, south 7.1-9.9, both 33 degrees from the first centre to the last), all 7.35 tiles from the Queen within 0.13 tile, which fits the 240.38 s wave at 6 tiles per second. The user takes this spread as the same for every fan of every colour. Between the two clean waves of `m5gZVbJv8R8` (238.91 and 240.38 s) every colour's fans turn by the same +22 degrees, clockwise on screen (blue +21.9, red +21.3, yellow +22.8; read modulo 90 because of the 4 fans), and red sits 22.5 degrees counter-clockwise of blue (measured -22.6 and -23.2) and yellow 45 degrees from blue (+45.2 and +46.1); the first video's jumps between waves are 45, 22.5, 22.5, 45 and 67.5 degrees, so the turn is not one fixed step. The user states that the waves have fixed starting directions, the same in every fight, and both recordings agree: measured against the arena's floor grid (modulo 90 degrees, clockwise on screen), the six waves' fan directions are blue 0, 45, 67.5, 0, 45, 22.5; red 67.5, 22.5, 45, 22.5, 67.5, 45; yellow 45, 0, 22.5, 45, 0, 67.5. The second recording's three waves match the first's waves 1-3 for every colour within 3 degrees (its wave 1 is partial; yellow's wave 1 reads 6-7 degrees off in both); waves 4-6 are seen in the first recording only. During the phase the Queen moves around a small circle at constant speed, counter-clockwise on screen: radius 0.58 tile (0.576-0.589 in three fits), 121 degrees per second (a lap of about 3.0 s), measured by matching her sprite in every frame of both recordings. Waves come about half a lap apart (1.39-1.58 s), but the fan directions are not tied to her position on the circle.

**Phase 1 (honey pond, 301.133-314.533 s in `TFclwuPtC94`, 210.800-217.933 s in `m5gZVbJv8R8`), studied 2026-12-12.** The user confirmed from the footage: `blue-bomb-ring` has 4 arms, not the game's 8, about every 0.8 s; `white-bomb-targeted` is one bomb aimed at the player about every 3 s; the red, blue and yellow stingers fire together about every 2 s; red and yellow stingers have the same speed and blue stingers are slightly faster. Those periods and speeds agree with the game data. Shapes differ: `red-stinger-spread` fires in 3 directions, one aimed at the player and two at 120 degrees either side of it, 2 bullets per direction, where the game has one 3-shot fan with a 30-degree arc aimed at the player; `yellow-stinger-spread` has the same shape as red (user only, the tool did not measure it); `blue-stinger-spread` is 3 bullets aimed at the player, which matches, but they are about 9 degrees apart instead of the game's 15 (30-degree arc), and the user judges 9 more accurate. The tool's evidence, all from `m5gZVbJv8R8` at its floor-measured 58.4 px/tile: one red volley at 212.53 s with bullets at 348, 359 and 123 degrees (a pair 11 degrees apart and one about 120 degrees away; the third direction is off-screen), 7.39 tiles/s and a 1.30 s lifetime (game: 7.5 tiles/s and 9.75 tiles, which is 1.30 s); one blue volley at 212.55 s at 108, 117 and 126 degrees, 8.02 tiles/s (game 8); blue-bomb volleys with 3 arms visible, which fits 4 with one off-screen. The study's phase-1 marks carry the game's values; not checked against the footage: it tags no stinger volley near 303.2 s although the period is 2 s, and tags the red volley at 309.233 s and the blue volley at 301.167 s twice each.

**Phase 1 bomb flight times (user, 2026-12-12).** Both bombs fly about 1.6 s from throw to explosion, where the game has `travelSeconds` 0.6 for `blue-bomb` and `white-bomb-v1`. The user timed them in `m5gZVbJv8R8`: a blue ring thrown at 213.433 s explodes at 215.067 s (1.63 s), one thrown at 215.900 s at 217.500 s (1.60 s), and a white bomb thrown at 214.667 s at 216.300 s (1.63 s). The user also confirmed in `TFclwuPtC94` that the blue trail visible near 302 s was thrown at 301.200 s, and that the next ring leaves at 302.000 s, as the study tags it, though it is almost invisible. The tool agrees within its limits: a trail stops being detected 0.2-0.3 s before its explosion (1080p trails end 1.37-1.43 s after the user's throw times), and in `TFclwuPtC94` the five white trails end 1.23-1.40 s after the study's throws (median 1.37 s) and land 4.7-6.9 tiles from where the Queen threw them (game `rangeTiles` 1.8; aimed at the player, so not confirmed), and 14 of 26 blue trails end 1.17-1.40 s after a throw. A blue trail is visible only for the last 0.2-0.6 s of its flight, so extending it backwards does not find its throw.

**Phase 1 tool change (2026-12-12).** The user confirmed that in phase 1 the Queen flies around the arena's outer circle, slows down and goes to the centre, then circles the central honey and slows again; the tool tracks her at about 6 tiles/s on the outer circle. `volleys.py` gained a boss rule: a path whose line passes within 1.4 tiles of the boss's tracked position is the boss's volley even alone, applied only while she travels (more than 1.2 tiles between her median positions in the 15 frames before and after). Phase 1 on `TFclwuPtC94` goes from 10% to 20% found (yellow stingers 4 of 6), with 16 false volleys, mostly real ones timed 3-10 frames off, because her tracked position jitters by about 0.6 tiles while she moves 0.2 tiles a frame; phases 3 and 4 score exactly as before.

The tool, with a 5-sprite list the user confirmed, scores 10% found and 20% false on `TFclwuPtC94` (target 90% and 10%); phase 1 was never tuned, so this is a finding. Bullets are detected (342 blue-bomb, 105 red-stinger, 48 blue-stinger, 129 white-bomb detections) but only 6 volleys form against the study's 42 marks: in the review frames the Queen is overlapped by her escort bees, the enemy tracker names her `red-killer-bee`, shooters are assigned to the wrong enemy, the health reads "1111000 to 4000", and the honey-yellow walls give `yellow-stinger-small` false positives. In `m5gZVbJv8R8` the Queen stays at the top edge of the view for the whole phase while the player waits in the corridor below, so only the downward half of each pattern is on screen; detection there took 670 s for 217 frames, against about 60 s expected, cause unknown. Next step, in its own session: tune volley forming around a crowded shooter on `TFclwuPtC94`'s phase 1, rerunning phases 3 and 4 after each change.

**Blocked on.** A plan that changes the Queen's data, ideally after plan V52's phase 153 measures the other phases, so that one rules version carries all the changes. The white bomb change should be confirmed on more than one throw first.

**Fidelity gap this leaves.** In the trainer, phase 3's white bombs explode after 0.6 s at 1.8 tiles instead of about 1.6 s at about 4-5 tiles, and each bee arm is one shot instead of three. Not part of this item: measured bullet speeds are about 5% below the catalog for every family, with an unknown cause that may be the tool's scale or timing rather than the game; and the study's white-bomb mark at 357.567 s is about 5 frames before the footage shows the bomb. Neither is a confirmed data change.

### D74 - Challenge Replay Controls In A Run

**What.** "Watch replay", "Save replay" and "Download replay" on the results panel of a Challenge fight or of a finished run, and keeping the replay of a run that is not the best of its difficulty.

**Promoted in part (2026-12-15).** The user asked for Challenge replays on 2026-12-15: every run is recorded, the best run of each difficulty is kept and listed on the Replays screen, and a run downloads and loads as one file. [The replays page](replays.md) records it. Only the controls inside a run remain deferred.

**Why deferred.** Plan V54 (DC-V54-24) hides the replay controls in Challenge, and the 2026-12-15 request named only the best run of each difficulty and the Replays screen.

**Blocked on.** A user decision on what the results panel of a run offers.

**Fidelity gap this leaves.** None to ROTMG. A run that is not the best of its difficulty cannot be watched again.

### D75 - Difficulty Levers Beyond Fire Rate, Damage And Health

**What.** Further ways for a difficulty to change an encounter: a multiplier on the number of arms and shots per volley, a bullet speed multiplier, a multiplier on the interval of minion spawn waves, and free per-attack overrides in place of multipliers.

**Why deferred.** Plan V54 (DC-V54-3, DC-V54-4, DC-V54-6) gives a difficulty three multipliers only. A count multiplier changes pattern geometry and needs a rounding rule per pattern kind, and free overrides would be a second authored value set per encounter.

**Blocked on.** Play-testing showing that the three multipliers cannot make an encounter easy or hard enough, and a decision on rounding and on gap sectors for a count multiplier.

**Fidelity gap this leaves.** None. A harder difficulty fires the same patterns more often; it never fires denser or faster ones.

### D76 - Playlist-Chosen Goals

**What.** A playlist entry that chooses its own goal instead of taking the encounter's: surviving a killable boss for a set time, or clearing the Crystal Worm on the first kill of its head.

**Why deferred.** Plan V54 (DC-V54-12, DC-V54-13) fixes the goal by the encounter: a primary with health that does not respawn is defeated, anything else is survived. That needs no new clear rule.

**Blocked on.** The user wanting an entry such as "survive the Queen for 60 seconds", and for the Crystal Worm a decision on what a respawning head's first death means.

**Fidelity gap this leaves.** None. The Killer Bee Queen can only be a defeat entry and the other five encounters only survive entries.

### D77 - Playlist Links, Run-Time Playlists, Run History And A Ladder Panel

**What.** Four conveniences around Challenge mode: a `?playlist=<id>` link that opens a playlist directly, loading a playlist file at run time, a stored history of runs with their total time, and a panel showing every entry of the playlist and its state during a run.

**Why deferred.** Plan V54 keeps the mode minimal: a header switch and no link (DC-V54-26; plan V58 replaced the switch with navbar tabs), playlists bundled with the game (DC-V54-29), one best result per playlist and no run history (DC-V54-20), and one HUD line and a goal block (DC-V54-27, as amended on 2026-12-12).

**Blocked on.** The user asking for any of them. A run-time playlist also needs a decision on how it stays clear of the out-of-scope tuning UI, and a run history needs a decision on what a run records.

**Fidelity gap this leaves.** None. A playlist cannot be shared by link or added without a new build, and only the best result of a playlist is kept.

### D78 - Mutating A Changed Lint Rule In The Pull-Request Run

**What.** The pull-request mutation run (`npm run test:mutation:diff`) would also mutate a changed rule under `app/lint/`, or the rule beside a changed rule test, and block on a line no test runs, as it does for the modules in `MUTATE_GLOBS`.

**Why deferred.** The rules need their own Stryker run: coverage analysis off, the `lint` Vitest configuration and no incremental file (`LINT_SHARD_OPTIONS` in `app/stryker.config.mjs`). The diff run is one Stryker process with per-test coverage, and its summary reads one report. Adding the rules means a second process in `scripts/mutation-diff.mjs` and a summary that merges two reports. The scheduled `lint` shard already fails when the rules' score falls below its break value, twice a week.

**Blocked on.** A user decision to accept the second process in the pull-request job (about six minutes cold at six workers, more on a hosted runner).

**Fidelity gap this leaves.** None to the trainer's rules; this is a test-coverage gap. A pull request that weakens a lint rule or its test is caught by the next scheduled run, not by its own checks.

### D79 - Exact Per-Wave Start Angles For The Queen's Phase 4

**What.** Reproduce the footage's exact fan directions in phase 4: blue 0, 45, 67.5, 0, 45, 22.5; red 67.5, 22.5, 45, 22.5, 67.5, 45; yellow 45, 0, 22.5, 45, 0, 67.5 degrees, which repeat. This needs a list of start angles per burst on the ring pattern (a new authored field, with schema, validator and simulation changes). Red also sits +22.5 degrees from blue in waves 4-6 (one recording) against -22.5 in waves 1-3 (both).

**Why deferred.** Plan V55 (D-55-5) uses one steady turn of +22.5 degrees per wave and fixed colour offsets, which needs no new capability.

**Blocked on.** A user decision that the drift from the footage matters, and a second recording confirming waves 4-6.

**Fidelity gap this leaves.** After wave 1, the fan directions differ from the footage by up to 45 degrees; the fan shape, speeds and cadence match.

### D80 - Build The Chosen Home Screen Redesign

**What.** Rebuild the game's home screen (and the screens behind it) in one of the three design systems explored by plan V57 under `docs/design/home-v57/`: Ink Dojo (Training first), Card Table (Challenge first) or Living Diorama (both combined, full-screen canvas with every control in the game world).

**Why deferred.** Plan V57 (DC-V57-1) produces mockups only, so the user can compare the three directions before any code is planned.

**Blocked on.** The user choosing a design, or a combination of them, from the phase 162 mockups, and a new `/brainstorm` for its scope.

**Fidelity gap this leaves.** None for gameplay; the home screen keeps today's look and its Training / Challenge switch.

### D81 - Turned Sprites Drawn With Pieces Missing Under Software Rendering

**What.** Find and fix why a browser without a graphics card (software rendering, seen with SwiftShader) draws some turned projectile sprites with pieces missing. On a graphics card (NVIDIA RTX 4080, Direct3D 11) the same paused moments are whole. The cause is not proven. The same drawing path existed before the Moonlight Village branch.

**Why deferred.** It was found while reviewing the Moonlight Village screenshots; it is outside that branch, and the owner has not approved a fix.

**Blocked on.** A user decision that players without a graphics card matter, and a cause found by comparing the two renderers (the same paused moment drawn by SwiftShader shows pieces of turned sprites missing; drawn by the NVIDIA card through Direct3D 11 it is whole).

**Fidelity gap this leaves.** Players whose browser has no graphics card may see turned sprites with pieces missing; the hit areas are unchanged.

### D83 - Mouse Side Buttons As Fight Keys

**What.** Let a player assign the two side buttons of a mouse (Back and Forward) to a fight or camera action.

**Why deferred.** Plan V63 (DC-V63-28) allows only the right and middle buttons. Browsers use the side buttons for Back and Forward, and it is not established that every supported browser lets a page block that, so a press could leave the page during a fight.

**Blocked on.** A test in each supported browser, also inside the itch.io iframe, that shows the navigation can be blocked, and a user decision.

**Fidelity gap this leaves.** None for gameplay; players who use side buttons in other games must choose another key.

### D84 - Player Speed In Challenge

**What.** Let the player speed option of plan V63 apply to Challenge runs too.

**Why deferred.** Plan V63 (DC-V63-8) keeps Challenge at the Paladin's 41 SPD, so that runs, bests and medals stay comparable.

**Blocked on.** A user decision on how Challenge bests and medals are kept apart per speed.

**Fidelity gap this leaves.** A player whose character has another speed can practise at that speed only in Training.

### D85 - Closing The Tab Tour Bar

**What.** Let a player close the tab tour bar of plan V64 for good.

**Why deferred.** Plan V64 (DC-V64-6) keeps the bar looping with no close button, so nothing new is stored.

**Blocked on.** Players asking for it, and a user decision.

**Fidelity gap this leaves.** None for gameplay; a player who already knows the pages still sees a changing line on every menu page.

## Out Of Scope - Not Planned

These are standing non-goals from the original draft and the confirmed design. They are listed so a step never proposes them as an improvement.

- A backend, accounts, online leaderboards, or any server component.
- Touch controls.
- A player-facing tuning UI beyond the existing developer debug panel. The one exception is the Training player-speed slider of plan V63 (DC-V63-9).
- Seal activation and the wider ROTMG ability system.
- Multiplayer mechanics that have no single-player meaning: teleporting all players to the boss room, group-size-scaled Beehemoth healing above 5 players, and other crowd-dependent behaviour.
- Redistributing third-party artwork files. Reference screenshots stay local review material; the original ROTMG PNGs are not committed or shipped. Code-generated pixel-grid recreations derived from the wiki sprites are approved for this non-commercial trainer by P01 and P02 in [plan V6](implementation-plan-v6.md), with licensing review deferred as D15.
