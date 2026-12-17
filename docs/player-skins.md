# Player Look Study

Study and implementation record for how the player character is drawn (branch `feat/player-skins`, 2026-12-17). The owner asked for a look "that has animations when moving but that fits inside the hitbox ... 1/1 to the hitbox". A first version offered a choice between the Paladin and a Scout; after two rounds of design sketches the owner chose the Carapace: "this should be our main and only character".

## Where the player was drawn before

| Piece | Source | Role |
| ----- | ------ | ---- |
| Hitbox | `app/src/game/data/encounter.json` `player.body`: `beveled-octagon`, 0.556 x 0.467 tiles | What shots hit. Simulation data, part of the rules fingerprint. |
| Drawn body | `PLAYER_DRAWN_VERTICES_TILES` in `app/src/game/phaser/presentation.ts`: the same octagon at 0.556 x 0.778 tiles | The white figure. Kept taller than the hitbox since the 2026-12-16 hitbox cut ("we keep the sprite as it is"). |
| Decoration | `drawPaladinUnder` / `drawPaladinOver` in `app/src/game/phaser/fx/decor/player-look.ts`, called by `EntityDecor` | Shadow, cape and plume outside the body; visor and shield inside it. |
| Anchors | `encounter.ts` (health bar, player hit numbers), `time-counter-text.ts` | Placed from the drawn body's bottom and width. |

So the Paladin as seen was about 67% taller than what can be hit, and its cape and shadow reached further still. A player who reads the figure as the hitbox dodges more than needed.

## Decisions

1. **The look is presentation only.** It never changes `config.player.verticesTiles`, speed, stats or any rule, so no `rulesVersion` bump, no fingerprint change, and runs, bests and replays stay comparable.
2. **One look, the Carapace, for everyone.** No picker and no stored preference (owner decision, 2026-12-17). The Paladin figure, the Scout and the "Look" radios of the first version are removed.
3. **The drawn body is the hitbox.** `PLAYER_DRAWN_VERTICES_TILES` is gone: the body fill, the decoration frame, the health bar, hit numbers and the time counter all read `state.config.player.verticesTiles`, so they sit on the real edge in every encounter, including a custom one whose player body differs.
4. **The class stays the Paladin.** Speed, health and the sword are unchanged; only the drawing changed.

## The Carapace

Drawn exactly at the hitbox: the white body fill is the hitbox polygon, and every detail is drawn inside it, in the hull frame (half extents of the hitbox). Nothing is drawn under or around it: no shadow, no cape.

| Detail | Behaviour |
| ------ | --------- |
| Dark body (`carapaceBody`) | The octagon inset by 12%, leaving a white rim that marks the hitbox edge. |
| Two teal wing cases (`carapace`) with light ridges (`carapaceRidge`) | Split by a seam that opens while moving. Each step lifts one case and lowers the other; level while standing. They lean slightly toward vertical movement. |
| Gold diamond emblem (`gold`, not `paleGold`, which is one step from an Orrery shot colour) | On the seam; shifts toward the movement (at most 0.1 half extents). |

The gait phase (`PlayerPose.stride`) advances with distance walked, not time: half a turn per 1.25 tiles (`STEP_TILES` in `entity-decor.ts`). It stops when the player stops and is not advanced by a backward replay seek. The colours are in `fx/decor/palette.ts`, whose tests keep them clear of the shot and telegraph colours.

**Inside guarantee.** `player-look.test.ts` draws the Carapace for seven facings, three speeds and sixteen gait phases and checks every corner against the octagon `|u| <= 1, |v| <= 1, |u| + |v| <= 1.6` in half-extent units. The test pen refuses circles, ellipses and lines, whose extents it does not check, so a later edit that adds one must extend the check first.

## Designing more looks

[The skin art guide](skin-art-guide.md) records how Realm of the Mad God builds its character skins (studied from RealmEye's Character Skins page) and the rules this game's 1:1 looks follow. `tools/skins/` holds the harness that drew, checked and compared the twenty candidates; the Carapace is `designs/designs-b.js`.
