---
name: house-sprite
description: "Redraw a RotMG boss, enemy or shot in this game's own pixel style instead of copying its art. Use when the user asks to restyle a sprite, wants our own version of a character, or adds a boss that needs a portrait or an in-fight sprite."
argument-hint: "<character, shot or wiki page> [keep-shape | new-shape] [card | fight | shot]"
---

# House Sprite

Draw our own version of `$ARGUMENTS` (if that reads as a literal placeholder, use the words the user typed). The model is **Dancer Miko** (`dancer-miko` in `app/src/ui/art/pixel-art.json`), which the owner approved on 2026-12-19. To copy the original art instead, use [`wiki-sprites`](../wiki-sprites/SKILL.md).

## Keep The Shape Or Not

Decide this first. The user's word decides; without one, use the default and say which you used.

| Option | What changes | Default for |
| ------ | ------------ | ----------- |
| `keep-shape` | Colours and everything inside the outline. Every filled cell stays filled and every empty cell stays empty. | **Shots**, always, because players read a shot by its drawn outline (it hits by its centre only, so the outline is for reading, not for collision). Enemies drawn as their hitbox. Bosses that already face the viewer with a clear outline. |
| `new-shape` | Pose, proportions and grid size too. | Bosses seen from the side, with a ragged outline, with spikes, or larger than about 30 cells. |

With `keep-shape`, the outline beats these rules of the style: facing the viewer, the prop and the size. The rest still holds, the missing face included. An outline that looks harmful when it is not is a reason to propose `new-shape`.

Examples, applied to the game at the owner's request on 2026-12-19: Patience, Celestial and Leucoryx kept their shape; the Queen, Kitsune Umi, Miasma and the Crystal Worm got a new one.

Draw what the fight's enemy is, not everything in the wiki picture: the owner had the Crystal Worm redrawn as its head only, because the head is the monster.

## The Style

| Rule | In Miko |
| ---- | ------- |
| **Faces the viewer, close to symmetrical,** with one prop that breaks the symmetry | a fan raised on one side |
| **No face.** Skin is one flat colour: no eyes, mouth or mask with eyes | a plain skin block between the hair |
| **At most 9 colours:** two tones for each material, a light and a shade, then one or two accents | robe 2, skirt 2, hair 2, skin 1, pink, gold |
| **Flat colour.** No outline, gradient or scattered single pixels | the skirt's pleats are straight two-tone columns |
| **One big shape for each part,** readable at game size | dark hair mass, wide sleeves, triangular skirt |
| **One accent repeats the colour of the boss's main shot** | the hair ornament and the fan's edge are petal pink |
| **Nothing that reads as an eye:** one bright cell in the middle of a dark head or disc, or two matching dark or bright cells side by side | none; check the small view |
| **About 15 x 16 cells** for a person; larger only for a boss that is larger in the game | 15 x 16 |

Two limits come from the owner's earlier feedback and outrank the style:

- **Adults of about 30 are the audience.** Sober, not cute: no mascots, no blinking, small emblems.
- **Nothing may look as if it hurts when it does not.** No spikes, blades or beams that stick out of the body. A weapon is drawn short and held close.

## Steps

1. **Look at the original** on the wiki page or in a screenshot of the fight. Write down at most three things players recognise it by: a garment, a prop, a colour.
2. **Make it ours.** Keep those three and redraw the rest.
   - `new-shape`: change the pose and the proportions as well as every colour value. Never start from the original's grid, trace it or recolour it.
   - `keep-shape`: start from the original's outline as one flat colour, not from its inner cells, and draw new materials inside it. For an enemy drawn as its hitbox, the outline is its `body` polygon drawn at 7.27 cells per tile.
3. **Draw** into a scratch file outside the repository, as `{"palette": [...], "rows": [...]}`: `.` is empty, any other character is a base-36 index into the palette. Start with the silhouette in one colour, then split it into materials, then add the shades, then the accents. Keep the body in the middle of the grid; leave an empty side column if the prop needs one.
4. **Check and look,** from the repository root:

   ```text
   python -P .claude/skills/house-sprite/preview_sprite.py <sprite.json> --beside dancer-miko
   python -P .claude/skills/house-sprite/preview_sprite.py <sprite.json> --keep-shape <original>
   ```

   The second form is for `keep-shape`: it fails if one cell of the outline differs. `<original>` is a grid id, a shot id from `projectile-appearances.json`, or a JSON file.

   Open the picture it names. The small row is the size in the fight: the character must still be recognisable there. Redraw until it is, usually two or three times.
5. **Show the user** the picture before wiring it in, with the three things you kept. If the user is away, go on and show it at the end.
6. **Wire it in,** below, and take a screenshot of the running game.

A warning that edge cells melt into the floor means the silhouette is lost there. Miko has it too: her hair, `#2b1b33`, barely shows on the floor, and the owner likes her as she is. In a new sprite, use a lighter tone along the edge.

## Wiring

- **Card and menus:** add the grid to `app/src/ui/art/pixel-art.json` under the encounter id, and a line in [the art record](../../../docs/boss-art-source.md) that says it was drawn for this game.
- **In the fight:** in `app/src/game/phaser/fx/decor/looks.ts`, give the enemy `boss(art, cellsPerTile, positionShare)`:
  - `art`: the grid's id.
  - `cellsPerTile`: a smaller number draws a larger boss. Most bosses use 7.5, and tall grids 10, so that cells look about the same size in every fight. To match a screenshot, measure it as `wiki-sprites` explains; that gave 7.27 for Miko.
  - `positionShare`: where the boss's position, from which its shots leave, lies on the sprite: 0 at the top, 1 at the bottom, 0.5 when left out.

  The sprite replaces the drawn hitbox. `looks.test.ts` checks that it covers the hitbox and is at most 35% larger, because a sword aimed at the sprite must hit. Only a boss that cannot be hit may use another `positionShare`, as Miko does. Ask first if the enemy deals contact damage.

  The game adds the warning before a phase by itself: a glow round the sprite. Never recolour or blur the sprite for a warning (the owner's rule).
- **Shots:** the template and the appearance go in `app/src/game/data/projectile-appearances.json`. Keep the original's size, direction and main colour, because players dodge by them, and give the shot an `appearance` and no `body`: the drawing never changes where it hits. The owner chose the original art for Miko's shots, so restyle a shot only when asked.
- **Tests:** `src/ui/art` and `src/game/phaser/fx/decor`, run from `app/`.

## Permission

A house sprite is our own drawing of somebody else's character. It avoids copying the art, though `keep-shape` still copies the outline and so is closer to the original. Either way the names and characters stay DECA's. Say "drawn for this game" in the record, and do not claim more than that.
