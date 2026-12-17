# Skin design harness

Sketch, check and compare player skins before porting one into the game (`app/src/game/phaser/fx/decor/player-look.ts`). The rules the designs follow are in [the skin art guide](../../docs/skin-art-guide.md); the code side is in [the player skins study](../../docs/player-skins.md).

| File | Role |
| ---- | ---- |
| `api.js` | The drawing kit. A design is `{ name, idea, draw(p, pose) }` pushed onto `DESIGNS`. `p` draws in the hull frame, half-extent units with u right and v down, the same frame as the game's `Pen`: `poly`, `circle`, `ellipse`, `hull`, `inset` and `pixels` (sprites on the 12 x 10 grid; `PIXEL_MASK_12x10` shows the cells inside the hitbox). `pose` is the game's `PlayerPose`: `facingX`, `facingY`, `motion` (0 to 1), `stride` (gait phase, one step per half turn), `t`. |
| `check.js` | `node check.js designs/<file>.js` draws every design in 432 poses (9 facings, 3 speeds, 16 gait phases) and fails when any point falls outside the hitbox octagon. |
| `preview.html`, `shoot.mjs` | `node shoot.mjs designs/<file>.js out.local/<name>.png` renders a contact sheet (8 poses at 9x zoom, plus zoom 1, 2 and 4 with the hitbox outline) with the Playwright installed in `app/`. |
| `Main.template.html`, `build.js` | `node build.js` assembles the animated comparison pages (Design canvas artboards) into `out.local/project/`. |
| `designs/` | The explorations of 2026-12-17: round 1 (`designs-a.js`, `designs-b.js`: shapes drawn 1:1 with the hitbox) and round 2 (`designs-c.js`, `designs-d.js`: pixel-art skins after the RotMG recipe). |

Generated pages and sheets go to `out.local/`, which git ignores. Reference sprites from RealmEye are third-party art: never add them here.
