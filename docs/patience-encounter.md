# Shatters: Patience Encounter Value Sheet

Status: approved implementation source, version 1. This is the sole value authority for plan V47. An implementer needs no original room/object data or external source document.

## 1. Scope And Conventions

`Shatters: Patience` is an endless single-player dodge encounter. It ends only on player death and reports elapsed seconds. All attacks continue indefinitely. There is no 30-second clear, phase transition, exit, score, camera event, difficulty preset, external progression or later King attack.

The Accursed King is the central, non-attacking, unkillable primary; its role and name come from the owner-supplied phase description, not an original object/code identifier. Four Shades chase only the player. Twelve practice-specific orbiters are not part of this encounter.

Sick, Silenced and Drought remain until death. Sick disables regeneration under the current player rules. Silenced and Drought are tracked and visible but inert because the trainer has no abilities or potions. No initial Exposed is applied.

Raw distance values use `64 px = 1 tile`; raw timings use 60 steps per second. Application coordinates have x east, y south, and headings clockwise: 0 east, 90 south, 180 west, 270 north. All final angles below use that convention.

Use `tuningSource: "encounter-sheet"` and projectile source `docs/patience-encounter.md v1 (owner decisions 2026-12-10)`. Authored placeholders are disclosed below and are not extracted collision geometry.

## 2. Arena, Player And Primary

| Item | Raw position/extent | Application value |
| --- | --- | --- |
| Playable turret perimeter | 1920 x 1920 px | square, 30 x 30 tiles, `halfWidthTiles: 15`, centre `(0,0)` |
| Player | `(2496,2992)` in a room centred at `(2464,2464)` | `playerSpawnTiles: { x: 0.5, y: 8.25 }` |
| Accursed King | centre of the turret perimeter | existing `arena-center` placement |

The 77 x 77-tile containing room is not the playable arena. The closed, inward-facing turret square at centre-relative +/-15 tiles defines the intended fight bounds. The app's square containment supplies a clear trainer boundary.

The King has no attacks, health, contact damage, contact conditions, player blocking or weapon-damage reaction. Its body is an authored 2 x 2-tile beveled octagon.

Encounter id: `patience`. Display name: `Shatters: Patience`. Rules version: `patience-paladin-v3` (bumped from v1 by the 2026-12-10 owner decisions below). Opening minions: 116 turrets + 4 Shades = 120; `maxConcurrentMinions: 120`.

Spawn the King at time zero. Spawn turrets in bottom, left, right, top order using the exact order within each group below, then Shades in lower-left, lower-right, upper-left, upper-right order. All opening clocks start at time zero.

## 3. Turret Layout

Use one `patience-turret` archetype. Every turret is stationary, unkillable, harmless on contact and non-blocking. Its body is an authored 3e-13 x 3e-13-tile rectangle (owner decision 2026-12-10): arena containment clamps a body by its half-size and would pull the 89 turrets centred on a |15| coordinate 0.5 tiles inward, but a body this small stays inside the containment roundoff tolerance (half-body at most about 2.1e-13 at |15|), so every sheet offset survives stepping exactly. The size sits in a narrow window: the renderer's body transform rejects edges shorter than the same tolerance, which rules out the beveled octagon's 0.283-wide diagonal edges at any workable size, hence the rectangle. Only the shot position matters; the turret is invisible and harmless. The King owns all offset placements, so the centre-relative coordinates below are also the offsets from the primary.

### Bottom: 29 turrets, application heading 270 (north)

- Five at `y=14.5`, with `x = {-13.5, -13, -12, -11, -10}`.
- Nineteen at `y=15`, in this exact x order: `-8.5, -8`, then `-7+k` for `k=0..15`, then `8.5`.
- Five at `y=14.5`, with `x = {10, 11, 12, 13, 13.5}`.

Raw definitions, in the same order:

- `y=3392`; `x={1600,1632,1696,1760,1824}`.
- `y=3424`; x order is `1920,1952`, then `2016+64k` for `k=0..15`, then `3008`.
- `y=3392`; `x={3104,3168,3232,3296,3328}`.

### Left: 29 turrets, application heading 0 (east)

- Twenty-three at `x=-15`, with `y=-14+k`, `k=0..22`.
- Six at `x=-14.5`, with `y={9,10,11,12,13,13.5}`.

Raw: `x=1504`, `y=1568+64k`, `k=0..22`; then `x=1536`, `y={3040,3104,3168,3232,3296,3328}`.

### Right: 29 turrets, application heading 180 (west)

- Five at `x=14.5`, with `y=-14+k`, `k=0..4`.
- Eighteen at `x=15`, with `y=-9+k`, `k=0..17`.
- Six at `x=14.5`, with `y={9,10,11,12,13,13.5}`.

Raw: `x=3392`, `y=1568+64k`, `k=0..4`; then `x=3424`, `y=1888+64k`, `k=0..17`; then `x=3392`, `y={3040,3104,3168,3232,3296,3328}`.

### Top: 29 turrets, application heading 90 (south)

Twenty-nine at `y=-15`, in this exact x order: `-14+k` for `k=0..27`, then `13.5`.

Raw: `y=1504`; x order is `1568+64k` for `k=0..27`, then `3328`.

Each volley contains one projectile at the turret centre, along its fixed heading. No turret aims at the player or moves.

## 4. Probabilistic Turret Fire

Use one generic probabilistic cadence:

```text
initialDelaySeconds = 26/60
attemptEverySeconds = 26/60
successChance = 1/12
shotDelaySeconds = 12/60
```

- The first decision is at step 26; later decisions occur every 26 steps without drift.
- A decision consumes one seeded draw and succeeds with probability 1/12.
- Success schedules one emission exactly 12 steps later. The earliest emission is step 38.
- No colour or speed draw occurs at decision time.
- At emission, draw projectile colour first (red/blue equally), then speed second (`2, 3, 5` tiles/s equally).
- A turret has at most one pending emission. Validation requires `shotDelaySeconds < attemptEverySeconds`.
- A pending emission stores only its due time; projectile and speed are resolved at emission.
- Sprite/cosmetic random draws are not implemented and do not consume the gameplay RNG stream.

## 5. Shades

Four `patience-shade` instances use one unkillable, non-contact, non-blocking archetype with an authored 1.5 x 1.5-tile beveled-octagon body.

| Shade | Raw position | Application position |
| --- | --- | --- |
| Lower-left | `(1920,2976)` | `(-8.5,8)` |
| Lower-right | `(3008,2976)` | `(8.5,8)` |
| Upper-left | `(1920,1952)` | `(-8.5,-8)` |
| Upper-right | `(3008,1952)` | `(8.5,-8)` |

### Independent alternating rings

Use two existing fixed-cadence, 16-arm ring attacks, each with emitter radius 0 and no continuous rotation. Each cadence authors `shotsPerBurst: 1` and `shotIntervalSeconds: 0.1`; the intra-burst interval has no effect because each burst is one volley.

| Attack | First volley | Cooldown | Projectile |
| --- | ---: | ---: | --- |
| Blue ring | step 110 | 360 steps | `patience-shade-blue` |
| Red ring | step 290 | 360 steps | `patience-shade-red` |

This yields blue at steps 110, 470, 830, ... and red at steps 290, 650, 1010, .... Combined volleys alternate every 180 steps without a new alternation mechanic. Every ring has 16 evenly spaced arms; the complete 22.5-degree ring is unchanged by angle convention. Firing continues independently of movement.

### Chase/return/stop movement

Use one generic self-timed `chase-return-cycle` movement, driven by spawn age and the existing simulation clock. Do not use subphases, because their transitions must not reset the ring clocks.

- Hold through steps 0-359.
- Chase from step 360 for 300 steps, through step 659.
- Return from step 660 for 194 steps, through step 853.
- Snap exactly to spawn home and hold for 110 steps, through step 963.
- Begin the next chase at step 964. The repeating chase/return/stop cycle is 604 steps.

Chase rules:

- Target only the player's current position.
- If centre distance is strictly less than 11.375 tiles, move toward the player at 2 tiles/s.
- Otherwise remain stationary.
- No nearest-entity pool, tie-breaking or orbiter target exists in this encounter.

Return rules:

- Capture each Shade's exact spawn position as home.
- At return entry, derive speed as `distanceToHome / (194/60 seconds)` and travel directly toward home.
- At return end, snap to home and stop. The hold segment then lasts 110 steps.
- No attack clock is reset by any movement segment.

## 6. Projectile Values And Conditions

All projectiles use linear motion, `expiration: "lifetime-only"`, no tile collision and persistent `hitPolicy: "once-per-shard"`. Every shot remains after its accepted hit and cannot damage the player again. No destroy-on-hit or boundary-despawn path is added.

Current Paladin HP/defence/regeneration/condition rules remain unchanged. Projectile damage values are real and unscaled (owner decision 2026-12-10, replacing the earlier `rawDamage * 775 / 900` normalization): `damageHp` is the raw value. Every Patience projectile is armour-piercing (`armorPiercing: true`) and has range 36 tiles.

| Projectile | Raw damage | Authored `damageHp` (real value) | Speed | Range | Conditions/rules |
| --- | ---: | ---: | ---: | --- | --- |
| `patience-turret-red` | 20 | 20 | catalog base 2; attack selects 2/3/5 tiles/s | 36 tiles | armour-piercing; apply Bleeding after direct damage |
| `patience-turret-blue` | 45 | 45 | catalog base 2; attack selects 2/3/5 tiles/s | 36 tiles | armour-piercing; no condition |
| `patience-shade-red` | 20 | 20 | 4 tiles/s | 36 tiles (9 s) | armour-piercing; apply Bleeding for 3 s (`tickDamageHp` 20, same as the red turret shot) after direct damage |
| `patience-shade-blue` | 45 | 45 | 4 tiles/s | 36 tiles (9 s) | armour-piercing; no condition |

A turret attack authors exactly one of singular `projectile` or plural `projectileChoices`. When `speedChoicesTilesPerSecond` is present, its selected value overrides each chosen projectile's catalog speed for that attack. The turret catalog base speed 2 is therefore fallback data only and is never used by the Patience attack. Without speed choices, the selected projectile's catalog speed applies. Applied HP loss is calculated afterward by the current defence/Curse/rounding rules and is not the table's authored `damageHp`.

Range 36 tiles (owner decision 2026-12-10, replacing 77) is an approved runtime-bound adaptation of the raw 100,000-step lifetime and also applies to the Shade projectiles. The longest resulting turret lifetime is `36/2 = 18 s`; a Shade shot lives `36/4 = 9 s`, longer than the 6 s ring cooldown, so two rings of a colour can overlap and the derived Shade bound is 64 per Shade.

Owner decisions 2026-12-10 (authoritative over any earlier text here): real damage values (blue 45, red 20, no 775/900 scale); range 36; all turret projectiles ignore defence; the Shades use the same projectile values. Kept smaller choices: Shade speed stays 4; the red Shade shot applies Bleeding 3 s with `tickDamageHp` 20, the same as the red turret shot, and no longer applies Cursed (owner decision 2026-12-10, resolving the earlier open question about Cursed); the blue Shade stays unconditioned.

The four projectile appearances share one `patience-chevron` 8 x 7 pixel template derived from the owner-supplied table image (Desperation Void Tendrils projectiles): a right-pointing chevron with a black shaft on the left and a violet-pink centre dot, in blue and in crimson. The pixel layout was transcribed by hand and no image file is shipped. Turret projectile bodies are authored 0.6 x 0.6-tile beveled octagons. Shade projectile bodies are authored 0.8 x 0.8-tile beveled octagons. No image assets or new art system are added.

## 7. Permanent Phase Conditions

Add generic permanent player-condition support rather than using a very large duration or infinity in the existing decrementing duration field.

- The encounter authors `permanentConditions: ["sick", "silenced", "drought"]`.
- Permanent status is checked by `hasCondition` independently of timed remaining seconds.
- Permanent entries are displayed as `Until death`; ticking never reduces or expires them.
- Sick uses the existing regeneration suppression.
- Silenced uses the existing inert behaviour.
- Add Drought as a new inert condition with label `Drought` and description `Prevents potion use; potions are not present in this trainer.`

Do not add abilities, potions, purification, a phase timer or condition removal.

## 8. Bleeding Damage Over Time

Add `bleeding` as an active condition with label `Bleeding` and description `Deals its authored damage once per 60 effect updates; does not stack.` Author its projectile application as `{ key: "bleeding", seconds: 3, tickDamageHp: 20 }`. `conditionSeconds.bleeding` is the canonical remaining duration for ticking, visibility and `hasCondition`; separate Bleeding state stores only `updatesProcessed` and the applied `tickDamageHp`, so the two duration representations cannot diverge.

On a red turret's accepted hit:

1. Resolve and apply the direct 20 HP damage (armour-piercing) under current player rules.
2. Apply/refresh Bleeding.
3. Keep the projectile alive but permanently ineligible to hit again through `once-per-shard`.

Bleeding rules:

- The authored `tickDamageHp` is the real raw tick damage 20 (no scale); the tick still passes through defence and rounding.
- No immediate tick occurs on application. Initialize `updatesProcessed` to 0 and increment it once per fixed effect update.
- Tick whenever the incremented count modulo 60 is 59. An unrefreshed application therefore ticks at updates 59, 119 and 179: `59/60`, `119/60`, `179/60` seconds.
- Remaining duration, not the absolute update count, governs expiry. An unrefreshed application expires on update 180 after exactly three ticks.
- Reapplication while active resets only `conditionSeconds.bleeding` to 3 seconds. It does not stack, reset `updatesProcessed`, or replace `tickDamageHp`.
- During a refreshed effect, the tick phase continues: later ticks occur at updates 239, 299, and every 60 updates thereafter until the refreshed remaining duration expires. A refresh can therefore extend Bleeding beyond three total ticks.
- After expiry, a later application creates fresh state with `updatesProcessed = 0` and the new application sequence.
- Each tick uses the current defence, Exposed/Cursed and other shared damage rules, and can kill the player.
- A tick triggers the normal in-combat/regeneration timing for taking damage but does not increment `hitsTaken` or create another projectile-hit record.
- Direct hits and ticks apply their own damage before any newly applied condition from that same hit.

Use one fixed-step condition update path; do not create extra projectiles to imitate bleeding.

## 9. Approved Adaptations And Placeholders

- The encounter is endless; the supplied 30-second phase boundary is not implemented. Phase debuffs persist until death.
- Practice orbiters and their moving-anchor behaviour are omitted; Shades chase the player.
- The playable arena is the measured/inferred 30 x 30-tile turret perimeter, not the 77 x 77 containing room.
- Blocker-tile player collision/wall sliding and tile-driven bullet despawn are omitted. Square arena containment and range expiry are the trainer boundaries.
- Turret and Shade bullets use 36-tile range instead of 100,000-step lifetime (owner decision 2026-12-10).
- Current Paladin rules replace an encounter-specific 900-HP profile; projectile damage values are real and unscaled (owner decision 2026-12-10).
- All shots use persistent once-per-shard hits, including blue shots.
- Entity/projectile body dimensions are authored placeholders, and the projectile appearances are hand-transcribed pixel templates from an owner-supplied table image (no image shipped); exact origins and collision masks were not extracted.
- Cosmetic animation, fog/visibility, music, start markers, exits, goals, camera events and external progression are omitted.
- Same-frame ordering uses the project's existing deterministic simulation order. Any unresolved external dispatch order is not presented as extracted fact.

## 10. Runtime Bounds And Determinism

Bound derivation must account for:

- Every probabilistic attempt succeeding.
- One pending emission per turret and no unbounded queue.
- The longest lifetime across all projectile choices and speed choices.
- Existing conservative aggregation across the 120-minion cap.
- Shade ring lifetimes across both fixed-cadence attacks.

The same seed and input sequence reproduce the same run. Preserve turret draw order (decision; later colour then speed at successful emission), Shade ring determinism, and movement without RNG. Existing encounters' draw order, data, rules versions and fingerprints remain unchanged.

## 11. Independent Check Results

- Exact room audit: 116 turrets in four groups of 29, four Shades, and 12 excluded practice orbiters.
- Turret decisions: step 26 every 26; 1/12 success; emission 12 steps later; colour then speed at emission.
- Shade rings: blue first at step 110 and red first at step 290, each colour every 360 steps; combined alternation every 180 steps, with 16 arms. Movement lead-in 360 and 300/194/110 cycle of 604 steps.
- Raw player scale: 900 HP; final damage values are the real values, unscaled (owner decision 2026-12-10).
- Effective playable perimeter: centre-relative +/-15 tiles; the containing room is not used as arena size.
- Independent checks corrected stale counts and distinguished derived timings from per-instance authored values.
- Raw layer parsing established that blocker terrain exists; its omission is an explicit approved adaptation, not a claim that no terrain existed.

## 12. Implementation Acceptance Values

A completed encounter must demonstrate:

- 1 central King, 116 exact turrets, 4 exact Shades and 120 opening minions.
- A 30 x 30 arena and player spawn `(0.5,8.25)`.
- Permanent Sick/Silenced/Drought until death with no regeneration while Sick.
- Turret decisions/emissions at the exact probabilistic cadence, including colour-then-speed draws at emission.
- All 116 turrets firing inward on their fixed headings.
- Alternating 16-arm Shade rings at steps 110 and 290, then every 180 combined steps, with every shot armour-piercing and the red ring Cursing.
- Shade movement at steps 360/660/854/964 and exact home return without ring-clock resets.
- All four authored real `damageHp` profiles (all armour-piercing), with applied HP loss tested through current Paladin rules, plus the complete non-stacking Bleeding contract (three ticks before any refresh).
- Persistent once-per-shard hits, 36-tile turret and Shade range and derived runtime bounds.
- Endless elapsed-time results and unchanged existing encounters.
