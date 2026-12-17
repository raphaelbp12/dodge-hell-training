# Boss And Portal Art Source

Provenance record for the pixel grids in `app/src/ui/art/pixel-art.json`, drawn by `PixelArt` on the Training page and the Challenge landing.

On 2026-12-16 the owner asked for the RotMG icons from the game's wiki in the menus and chose "redraw in code": each sprite is a grid of palette indexes at its native resolution, as the projectiles are ([projectile appearance source](projectile-appearance-source.md)). No third-party image file is committed or shipped. The licensing review of recreated art stays deferred ([D15](deferred-work.md#d15---licensing-review-for-recreated-projectile-pixel-art)) and now covers these grids too.

The grids are for menus only. Enemies in a fight keep their own drawn bodies.

| Grid | RealmEye wiki sprite | Size in pixels |
| --- | --- | --- |
| `killer-bee-queen` | Killer Bee Queen | 16 x 15 |
| `kitsune-umi` | Kitsune Umi | 14 x 16 |
| `patience` | The Forgotten King | 22 x 26 |
| `celestial` | Oryx the Mad God 3, exalted form | 25 x 29 |
| `leucoryx` | Archbishop Leucoryx | 15 x 16 |
| `miasma` | Chancellor Dammah | 16 x 16 |
| `crystal-worm` | Crystal Worm | 52 x 47 |
| `the-nest` | The Nest portal | 10 x 10 |
| `oryxs-sanctuary` | Oryx's Sanctuary portal | 30 x 32 |
| `moonlight-village` | Moonlight Village portal | 8 x 8 |
| `the-shatters` | The Shatters portal | 8 x 8 |
| `crystal-cavern` | Crystal Cavern portal | 8 x 8 |

Each grid was sampled from the wiki image at the centre of every source pixel and trimmed. The Crystal Worm and Forgotten King images are anti-aliased renders, so their blended colours were snapped to the 34 most common ones; the others use the sprite's exact colours.

A row is one string: `.` is empty, any other character is a base-36 index into the grid's palette. Loom and Orrery are Dodge Hell originals and keep their line emblems (`app/src/ui/home/bossEmblems.ts`).
