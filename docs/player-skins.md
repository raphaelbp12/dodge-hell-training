# Player Skins Study

Study and implementation record for choosing how the player character is drawn (branch `feat/player-skins`, 2026-12-17). The owner asked for a skin choice and for one skin "that has animations when moving but that fits inside the hitbox ... 1/1 to the hitbox", and delegated every design decision.

## Where the player was drawn before

| Piece | Source | Role |
| ----- | ------ | ---- |
| Hitbox | `app/src/game/data/encounter.json` `player.body`: `beveled-octagon`, 0.556 x 0.467 tiles | What shots hit. Simulation data, part of the rules fingerprint. |
| Drawn body | `PLAYER_DRAWN_VERTICES_TILES` in `app/src/game/phaser/presentation.ts`: the same octagon at 0.556 x 0.778 tiles | The white figure. Kept taller than the hitbox since the 2026-12-16 hitbox cut ("we keep the sprite as it is"). |
| Decoration | `drawPaladinUnder` / `drawPaladinOver` in `app/src/game/phaser/fx/decor/player-look.ts`, called by `EntityDecor` | Shadow, cape and plume outside the body; visor and shield inside it. |
| Anchors | `encounter.ts` (health bar, player hit numbers), `time-counter-text.ts` | Placed from the drawn body's bottom and width. |

So the Paladin as seen is about 67% taller than what can be hit, and its cape and shadow reach further still. A player who reads the figure as the hitbox dodges more than needed.

## Decisions

1. **A skin is presentation only.** It never changes `config.player.verticesTiles`, speed, stats or any rule, so no `rulesVersion` bump, no fingerprint change, and runs, bests and replays stay comparable across skins.
2. **Two skins: Paladin (default) and Scout.** The Paladin stays the default so nobody's game changes on update.
3. **The choice lives on the Home page**, in the "Your character" card, as a "Look" radio group. There is no settings dialog in the game, and that card already describes the character.
4. **Stored in localStorage** under `dodge-hell-training.skin` (JSON string), by `SkinPreference` in `app/src/storage/skin.ts`, a copy of the zoom preference's shape: an invalid or unreadable value falls back to the Paladin.
5. **It reaches Phaser as `EncounterOptions.initialSkin`**, read once at mount like `initialZoom`. Live fights, Challenge fights and replays all mount through `EncounterScreen`, so a replay shows the viewer's chosen skin, not the recorder's. Replay files do not record a skin.
6. **Each skin names its drawn body.** `playerDrawnVerticesOf(skin, hitbox)` returns the hitbox itself for the Scout and the taller figure for the Paladin. The body fill, the decoration frame, the health bar, hit numbers and the time counter all read it, so they sit on the Scout's real edge.
7. **The Home phase preview keeps the Paladin.** It is a small static picture of the arena; passing the skin there adds plumbing for no gameplay value. Recorded here, not done.

## The Scout

Drawn exactly at the hitbox: the white body fill is the hitbox polygon itself (`state.config.player.verticesTiles`), and every detail is drawn inside it, in the hull frame (half extents of the hitbox). Nothing is drawn under or around it: no shadow, no cape.

| Detail | Behaviour |
| ------ | --------- |
| Visor band (ink, with a thin moon-blue slit) | Slides toward the horizontal movement, like the Paladin's visor glance. A band, not eyes (art direction: no faces). |
| Gold diamond emblem | Small, on the chest; moves with the body. |
| Two flat ink boots | Step in turn: each half turn of the gait lifts one boot. Planted and level while standing. Flat pads, not round: two dark circles under a visor read as a face in the first screenshots. |
| Body bob and lean | The visor and emblem rise once per step and lean toward the movement; the boots stay planted, so the body reads as walking. |

The gait phase (`PlayerPose.stride`) advances with distance walked, not time: one step per 1.25 tiles (`STEP_TILES` in `entity-decor.ts`), between five and six steps a second at the Paladin's 7 tiles per second. It stops when the player stops and is not advanced by a backward replay seek.

**Inside guarantee.** `player-look.test.ts` draws the Scout for six facings, three speeds and sixteen gait phases and checks every polygon corner and every circle (with its radius) against the octagon `|u| <= 1, |v| <= 1, |u| + |v| <= 1.6` in half-extent units. The test pen refuses ellipses and lines, whose extents it does not check, so a later edit that adds one must extend the check first.

## Adding another skin

1. Add its id, label and description to `app/src/game/config/skins.ts`.
2. Give it a drawn body in `playerDrawnVerticesOf` (`presentation.ts`) and drawing functions in `player-look.ts`.
3. Branch on it in `EntityDecor.draw` (`fx/entity-decor.ts`).

At three skins, replace the two `if` branches with a table keyed by skin id; at two it is not worth it.

## Not done

- No skin preview image in the picker; the description says what each looks like.
- No per-skin colours: both use the player white (`palette.entity.player`), which the palette tests keep clear of every shot colour.
- No replay-recorded skin (decision 5).
