---
name: wiki-sprites
description: "Copy projectile sprites from a RealmEye wiki page into the game as exact pixel grids, at the right size. Use when a fight needs the original projectile art, or when a sprite's size, turn or edges look wrong."
argument-hint: "<wiki page URL> [phase name]"
---

# Wiki Sprites

Copy the projectile sprites of `$ARGUMENTS` (if that reads as a literal placeholder, use the words the user typed) into `app/src/game/data/projectile-appearances.json`.

## What The Wiki Is Good For

| On the wiki | Trust it? |
| ----------- | --------- |
| pixel grid and colours | yes, exactly: Dancer Miko's three sprites equal the game's own sheets in every cell |
| damage, conditions, speed, range | yes; on Miko's page they match the extract |
| **the sprite's size** | **no.** Every sprite is drawn 5 image pixels per cell, whatever its size in the game. One picture stands for Miko's bolts of sizes 100, 90 and 80, and her petals look about 27% larger beside her leaves than they are in the game |

## Steps

1. **Find the images.** Open the page through Claude in Chrome (`WebFetch` and `curl` cannot read it). In the phase's projectile table, list the first image of each row: its file name, its `alt` (the sprite's name) and the row's damage and speed. Several rows often share one image. A tool result stops at 1,000 characters, so print only those fields.
2. **Download each image once** into a scratch folder outside the repository, with a desktop user agent: `https://www.realmeye.com/s/a/img/wiki/i/<file>.png`. Never commit the images.
3. **Read the grid**, from the repository root:

   ```text
   python -P .claude/skills/wiki-sprites/read_sprite.py <image.png>
   ```

   It finds the turn (0 or 45 degrees), undoes it and prints the `template` and the `palette`. It must report 0 unclear cells. If it refuses, the image has another scale: try `--cell 4`, `8` or `10`. Large art drawn at its own size has no cells to find and needs another method.
4. **Check it.** For a fight in the Exalted Sanctum extract, compare the cells with the sprite sheet named in the object XML ([the porting guide](../../../docs/exalted-sanctum/porting-guide.md)).
5. **Find the size**, below.
6. **Add the template and the appearance** (one appearance for each size), and name the page, the sprite and the date in `source`. New counts go in `validate/appearance.ts` and its tests.
7. **Look at it** beside a screenshot of the real fight, zoomed in on one sprite: the size, the direction and the edges.

## Size

`pixelsPerTile` says how many cells make one tile; a larger number draws a smaller sprite. Use the first source that exists:

1. **The object XML's `Size`:** `1000 / Size` for a sprite of an 8x8 sheet, `2000 / Size` for a 16x16 sheet (Moonlight Village; the recreation's client draws one 8x8 cell 0.1 tiles wide at Size 100). A cell of the larger sheet is drawn half as large, which is easy to miss.
2. **A screenshot of the fight:** for a sprite that nothing overlaps, the square root of (its area in pixels / its number of art cells) is the size of one cell, whichever way it is turned. Divide the pixels of one tile by it. One tile is the width of a character without its weapon, divided by 0.556.
3. **Neither:** ask the user for a screenshot. Do not guess from the wiki.

The size of the drawing is not the hitbox: a shot hits when its centre is inside the player's 1 x 1-tile square, whatever it looks like. A projectile with an `appearance` has no `body`, so set no hit size; `body` is only the plain outline of a shot without a sprite.

## Direction And Edges

- **Turned 45 degrees on the wiki:** the sprite is stored pointing north-east, and the page turns it to fly right. Set `rotationOffsetDegrees: 45`.
- **It spins** (`Rotation` in the object XML): leave the offset out and set `spinDegreesPerSecond` on the appearance (57295.78 / `Rotation`, whatever the shot's motion).
- **Thin ghost lines beside the sprite:** a texture whose sides are both powers of two (8x8, 4x4) repeats at its edges. `createTexture` in `app/src/game/phaser/projectile-textures.ts` stops that for the id prefixes it lists: add the new fight's prefix.

## Permission

The art is DECA's, and the repository is public. Kitsune Umi's and Dancer Miko's sprites were copied because the owner asked for it. For another fight, copy only when the user asks, and leave pushing to them.
