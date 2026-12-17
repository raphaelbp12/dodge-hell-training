# Skin Art Guide

How Realm of the Mad God (RotMG) builds its character skins, and how this game turns that into skins that fit 1:1 inside the player's hitbox. Companion to [the player skins study](player-skins.md), which covers the code side.

## Source

- Page: `https://www.realmeye.com/wiki/character-skins`, read on 2026-12-17 through Claude in Chrome (last updated there for Exalt 6.11.0.0, Jun 2026). About 2,770 sprite images in sections: unlockable and tradable skins, exclusive skins, 14 themed collections (Slime, Stone, Oryxmas, Kingdom, Construction, Antinomy, Veteran, Syndicate Henchman, Kogbold, Glory and Insight, Cozy, Legion, 2-Bit), set tier skins and Mystery Box skins.
- Studied: a sample of 98 sprites (69 from the collections and classic skins, 29 set tier, mini and miscellaneous skins), downloaded with `curl` from `/s/a/img/wiki/`, measured with Python and PIL and viewed as contact sheets.
- The sprites are third-party art. They were studied, not copied: no sprite, pixel pattern or file from the page is in this repository, and none may be added. Our skins take the techniques below, never a RotMG design, name or character.

## What the page states

- Skins were introduced in Release 6 (Nov 2012). Unlockable skins stay on the account and can be changed freely in the Vault wardrobe, including back to the classic look.
- Classic and unlockable skins are **8x8 sprites**. Set tier skins are **16x16** and appear only while a full item set is worn; some have an 8x8 "mini" variant.
- "Though larger than other skins, special themed set skins do not change the hitbox of a character." In RotMG the drawn figure is always a billboard much larger than what can be hit. This game's Scout-style skins invert that: the figure is the hitbox.
- Dyes and cloths (recolours and textures) persist across skins, so a skin's colour regions are meant to be recoloured.

## How the sprites are made (measured)

| Topic | Finding |
| ----- | ------- |
| Grid | 8x8 native pixels, shown on the wiki at 5x or 7x with a soft drop shadow the wiki adds. Set skins 16x16. |
| Fill | The figure fills 67 to 83% of the 8x8 grid in the collections and touches all four edges; a 16x16 figure fills about 45% of its grid. |
| Outline | A one-cell near-black outline (pure black or very slightly tinted, never a hue-matched colour), drawn inside the grid. Common, not universal: several collections (Slime, Stone, Cozy) drop it and rely on contrast with the dark floor. In light areas the inner outline is left out. |
| Palette | 4 colours (2-Bit) to about 10 for the cleanest sprites; rich sets reach 25 and read muddier at small size. |
| Shading | Flat. 2 tones per material (3 at most), stepwise, no gradients, no anti-aliasing, no dithering except a deliberate texture (stone, fur). Light from the top: single highlight cells on the upper left of a shape, shadow on the lower right or bottom row. Shadows shift slightly toward blue or purple on cloth. |
| Accent | One saturated colour (gold, cyan, magenta, a white glint) on a muted body, on 2 to 6 cells. |
| Proportions | A large head: about 3 of 8 rows (40% of the height), body 4 rows, legs 1 row split into two leg cells to imply a gait. A dark row (belt or collar) separates head and body. |
| Props | A weapon or prop is a one-cell-wide line on one side (usually the right), 3 to 4 cells tall, in a colour that contrasts with the body. |
| Readability | Colour identity first, silhouette second. Dark and light masses side by side, never two mid tones. Fewer colours read better at small size. |

## How a themed family is made

A RotMG collection is cheap and coherent because it shares four things and changes one:

1. **One palette family** (Construction: hi-vis yellow and grey; Legion: red, black and blue-grey; 2-Bit: four greens).
2. **One material or texture** (mottled gel, speckled rock, faded cloth, knit).
3. **One motif on every member**, almost always on the head (a Santa hat, a hard hat, a dark visor, a mask).
4. **One shared body template**: same head, stance and prop hand.
5. Per member, only the **accent colour, the prop and 1 to 3 cells** change.

A single skin follows the same recipe at its smallest: **a theme is one palette plus one headpiece or prop**. Mini skins compress a big outfit to the garment's silhouette, one or two accent bands and a light and dark split, and drop arms, face, props and texture.

## What the page cannot teach

Animation. Every image is one standing frame, so frame counts, the walk cycle, bob height and side or back views are not on the page. The movement rules below are this game's own.

## Rules for this game's skins

These adapt the recipe to a skin that must fit 1:1 inside the hitbox and to the art direction the owner set on 2026-12-12: adult tone, no faces or eyes, nothing that looks like it deals damage, small emblems.

1. **Grid**: a 12 x 10 pixel grid over the hitbox's box (each cell about 0.046 tiles square). The octagon removes five cells at each corner; every drawn cell must lie wholly inside. Mask (`#` drawable):

   ```text
   ...######...
   ..########..
   ############
   ############
   ############
   ############
   ############
   ############
   ..########..
   ...######...
   ```

2. **A figure on a plate**: the hull is painted first as a pale tint of the skin's theme (the plate, whose edge is the hitbox edge), and an 8-column figure stands on it, with the prop in a ninth column beside it. Filling the whole grid with clothing was tried on 2026-12-17 and failed: the hull is wider than tall, so a full fill reads as horizontal bands, not a person. Layout of the front view, by row: 0 to 1 headpiece crown, 2 the headpiece's widest row (brim), 3 a dark band where a face would be, 4 shoulders, 5 to 7 body with a belt or accent row, 8 to 9 two legs with a gap between them.
3. **Outline**: one near-black cell around the figure, so it reads on the pale plate; drop it only where a light part meets the plate.
4. **Palette**: 5 to 8 colours. 2 tones per material, top light, one saturated accent on 2 to 6 cells.
5. **Head**: about 4 of 10 rows, with a dark row under it. **No faces or eyes**: where RotMG puts dot eyes, use one continuous hood shadow band, visor, veil or brim, or the back of the head. Never two light or dark single cells side by side in the upper half of a front view: at this size any such pair reads as eyes (a lamp, star or button pair did, on 2026-12-17).
6. **Theme**: one palette plus one headpiece or one prop. Props are tools, light sources or instruments, never weapons, and a prop is a one-cell line on one side.
7. **Views**: front when moving down or standing, back when moving up, side when moving left or right (left mirrors right). Choose by the larger of `|facingX|` and `|facingY|`.
8. **Walk**: two walk frames that swap the two leg cells of the bottom rows, one frame per step (`stride` crosses each half turn), plus a one-pixel body bob on each step. Standing shows the stand frame. Only whole-cell moves: pixel art does not slide.
9. **Families**: to make a set of related skins, share palette, material, motif and body template and change only the accent and the prop.

## Tools

`tools/skins/` holds the design harness used for the skin explorations: `api.js` draws in half-extent units (the same frame as the game's `Pen`) and pixel sprites on the 12 x 10 grid, `check.js` proves a design stays inside the hitbox over 432 poses, `shoot.mjs` renders a contact sheet with the app's Playwright, and `build.js` assembles the comparison page. Its README says how to run each.
