# Boss And Portal Art Source

Provenance record for the pixel grids in `app/src/ui/art/pixel-art.json`, drawn by `PixelArt` on the Training page and the Challenge landing.

On 2026-12-16 the owner asked for the RotMG icons from the game's wiki in the menus and chose "redraw in code": each sprite is a grid of palette indexes at its native resolution, as the projectiles are ([projectile appearance source](projectile-appearance-source.md)). No third-party image file is committed or shipped. The licensing review of recreated art stays deferred ([D15](deferred-work.md#d15---licensing-review-for-recreated-projectile-pixel-art)) and now covers these grids too.

On 2026-12-19 the owner replaced the boss copies with drawings made for this game, and asked for them in the fights too. The portals are still copies. The characters, where they are RotMG's, stay DECA's; "drawn for this game" claims no more than the drawing.

## Bosses

| Grid | Drawn for | Shape | Size in cells |
| --- | --- | --- | --- |
| `killer-bee-queen` | Killer Bee Queen | new | 17 x 16 |
| `kitsune-umi` | Kitsune Umi | new | 19 x 17 |
| `dancer-miko` | Dancer Miko | new | 15 x 16 |
| `sage-genji` | Sage Genji | new | 13 x 16 |
| `drummer-kaguya` | Drummer Kaguya | new | 9 x 16 |
| `miasma` | Chancellor Dammah | new | 17 x 16 |
| `crystal-worm` | Crystal Worm, its head only: the head is the monster (owner, 2026-12-19) | new | 15 x 14 |
| `patience` | The Forgotten King | the wiki sprite's outline | 22 x 26 |
| `celestial` | Oryx the Mad God 3, exalted form | the wiki sprite's outline | 25 x 29 |
| `leucoryx` | Archbishop Leucoryx | the wiki sprite's outline | 15 x 16 |
| `loom`, `orrery` | Dodge Hell originals | the hitbox | 15 x 15 |
| `foundry` | Dodge Hell original | the hitbox | 17 x 17 |
| `switchyard` | Dodge Hell original | the hitbox | 13 x 13 |

The style: no face and nothing that reads as an eye, at most nine flat colours with a light and a dark tone for each material, and no outlines.

In a fight the sprite is drawn in place of the hitbox polygon, centred on it and never smaller. Dancer Miko, who cannot be hit, is the exception: her position is near her feet ([source record](exalted-sanctum/moonlight-village.md)) (`LOOKS` in `app/src/game/phaser/fx/decor/looks.ts`). No boss deals contact damage. While a boss telegraphs a phase, a glow filter in the telegraph colour surrounds the sprite. The filter is on a copy behind it, so the sprite itself does not change (owner, 2026-12-19).

## Portals

| Grid | RealmEye wiki sprite | Size in pixels |
| --- | --- | --- |
| `the-nest` | The Nest portal | 10 x 10 |
| `oryxs-sanctuary` | Oryx's Sanctuary portal | 30 x 32 |
| `moonlight-village` | Moonlight Village portal | 8 x 8 |
| `the-shatters` | The Shatters portal | 8 x 8 |
| `crystal-cavern` | Crystal Cavern portal | 8 x 8 |

Each portal grid was sampled from the wiki image at the centre of every source pixel and trimmed, in the sprite's exact colours.

A row is one string: `.` is empty, any other character is a base-36 index into the grid's palette.
