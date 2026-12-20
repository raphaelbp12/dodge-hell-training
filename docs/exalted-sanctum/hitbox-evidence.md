# Hitbox evidence

"The extract" is the Exalt data and server-code extract kept outside this repository. Paths below are inside it. `EX` = `extract/source-text`. `XML` = `assets-tool/clone/server/db/data/exalt_moonlight_village_objects.xml`.

## In short

Our best evidence says a shot is a point that hits within 0.5 tiles of the player on both axes: a 1.0 x 1.0 square.

The recreation's client code confirms it (next section), and the owner considers the hitbox settled (2026-12-19), after a study of the recreation's client. It is no longer an open point. One factual note remains: Exalt's own run-time formula was not read, while its data fits the same square.

## The recreation's client (the strongest source)

The owner's study of the recreation's client code (2026-12-19; build `512c0bba0`, 7.3.1.0.0) read the code that decides the hit. This is the recreation's client, written by its author, not Exalt's. Paths are under its `client/Assets/Scripts/`.

| Point | What the code says | Place |
| --- | --- | --- |
| Square and size | `HitHalf = 0.5 x HitboxScale x CollisionMult`: a 1.0 x 1.0 tile square for a default shot, on the world axes, not turning with the camera | `Game/CombatSystem.cs` 1124-1126 |
| Point rule | `HitMe` tests the shot's centre only (a laser is tested by its own line, `InLaser`): a miss when `\|dx\| >= half` or `\|dy\| >= half`. The shot's drawn size plays no part | `Game/CombatSystem.cs` 1230-1238 |
| Edge | The edge is a miss (`>=`). Ours now follows: a shot that only touches the edge or a corner misses | same lines |
| Centre | The player's world position, which is the feet of the sprite | `Game/CombatSystem.cs` 1230-1238, `WorldView.cs` 340 |
| Shot drawn higher | `ShotZ = 0.5`: a shot is drawn 0.5 tiles above its collision point | `Game/CombatSystem.cs` 1300, 1349 |
| Sprite unit | `SpriteUnit` 0.8 tiles for an 8-pixel sprite at Size 100, so a player or an 8x8 cell sheet shot is 0.8 x 0.8 tiles (one cell 0.1 tiles); a shot sprite taller than 8 pixels is scaled by 8 / height (a 16x16 cell is 0.05 tiles) | `WorldView.cs` 340, 1626; `Game/CombatSystem.cs` 939-943, 994 |
| Area attacks | `FoesAOE`: a hit when the distance to the player's point is less than the radius (the edge misses) | `server/wServer/realm/Utils.cs` 297-310 |

This turns the earlier inference (the point rule, the square, the player's own client deciding) into fact for the recreation. The client samples once per rendered frame; ours sweeps each fixed step, which is kept.

What the study read from Exalt's own client: `scale` of `CustomHitbox` is a multiplier on a base of 1, and its training room's text says "hitbox size 1, 1.5 and 2". That fits the 1.0 square, but Exalt's formula itself was not read, and no decompiled Exalt code was checked.

### Why our picture is equivalent

| | The recreation's client | Ours |
| --- | --- | --- |
| Player | drawn standing on its position (feet) | drawn with its middle on its position |
| Shot | drawn 0.5 tiles above its position | drawn on its position |
| Shot against body | the shot meets the body at the same height | the same height, since both are shifted by the same amount |
| Boss | feet on its position; its shots leave from 0.5 tiles above its feet | its shots leave from its position, so a boss is drawn with its feet **0.5 tiles below** its position |

## What each source is, and what it can prove

| Source | What it is | What it can prove |
| --- | --- | --- |
| (a) The object XML | Values of the real game client, build `4cacd81d3` (README line 89) | Data: which fields exist and their values. Not how code uses them |
| (b) The extract's server code | Written by the recreation's author, not by DECA | How that recreation decides a hit. Not what the real game does |
| (c) A decompiled Flash client | The game before Exalt | How the old game decided a hit |
| (d) Umi Practice | A fan game | What its author believed or measured |
| (e) Recordings | Clips of the real fight | Hit areas could not be measured from them |

## The player

Facts:

- The 19 player classes in `assets-tool/clone/client/Assets/StreamingAssets/Data/dat2.xml` have no hitbox field and no `Size`. A script count finds 0 `CustomHitbox`, 0 `Collision`, 0 `Radius`, 0 `<Size`.
- Server, `EX/server/db/Descriptors.cs.txt` lines 1506-1508:

```
HitboxScale = 1f;
if ((n = elem.Element("CustomHitbox")) != null && n.Attribute("scale") != null)
    HitboxScale = float.Parse(n.Attribute("scale").Value, ...);
```

HitboxScale is 1 unless `CustomHitbox` sets it, so a player's scale is 1.

## The shots

Facts:

- All 355 shots (`<Projectile`) in the XML. `CollisionMult` appears 0 times in that file.
- The field exists elsewhere in the real client's data: 328 `<CollisionMult>` entries across 10 XML files under `assets-tool/clone/client`. Values include 1.5 (53), 0.8 (40), 2.0 (31), 1.2 (26), 2 (26), 1.25 (23), 1.1 (16), 0 (15).
- So real shots do have a hit size of their own. This dungeon's shots use the default.
- Their `Size` is the drawing: `extract/dungeons/_framework-projectiles-and-objects.md` line 86, "Sprite size in percent (visual). Hit size is controlled by CollisionMult."
- `EX/server/db/Descriptors.cs.txt` line 466: `CollisionMult = ... : 1f;`. The default is 1.

## The 0.5

The XML holds only multipliers. The base 0.5 comes from code.

`EX/server/wServer/realm/entities/Projectile.cs.txt`:

- Line 225: `double shotHalf = 0.5 * Descriptor.CollisionMult;`
- Lines 226-233: per candidate, `half = shotHalf * HitboxScale`, hit when `xSide <= half*half && ySide <= half*half`, with `xSide`, `ySide` the squared |dx|, |dy|. That is a square of half-side 0.5 x CollisionMult x HitboxScale.
- Line 256: `HitPathSlack = 0.5f`. Lines 259-261 and 280-285: `PathMiss` uses the same half size, measured with `Math.Max(Math.Abs(dx), Math.Abs(dy)) - half`, and accepts a miss up to the slack.

**Important.** The direct loop is skipped when only players are in the list: line 222, `if (collisionMap.NotPlayers == 0) return true;`. `Collision.cs.txt` (in `EX/server/wServer/realm/`) lines 102-104 set `NotPlayer = !(obj is entities.Player)` and count it. So for ordinary players the server does not decide the hit. It has a check, `PathMiss`, which accepts up to 0.5 + 0.5 tiles.

That the player's own client decides and reports the hit was an inference from this extract, which has no client code. The recreation's client now shows it ("The recreation's client" above).

## Independent support

- Flash client, github.com/Zolmex/RotMG-Flash-Client:
  - `src/com/company/assembleegameclient/objects/GameObject.as` line 86: `public var radius_:Number = 0.5;`
  - `Projectile.as` `getHit`, lines 339-360: the target is hit unless `|dx| > radius_` or `|dy| > radius_`. That is a square of half-side 0.5.
- Umi Practice: `sim.mjs` calls `segmentBox(a,b,shot.hitHalfSize)`; `patterns.mjs` sets `hitHalfSize: hitboxes.baseHalfSize * collisionMult`. In `data.json`, `hitboxes.baseHalfSize` is **0.5** (`defaultCollisionMult` 1, `defaultTargetScale` 1). It also records a source hash for `Content/Hitboxes.luau`.

These sources may share an origin. Their agreement is support, not proof.

## The bosses

`CustomHitbox x="0" y="0" scale="2.0"` in the XML:

| Line | Boss |
| --- | --- |
| 9819 | MV Kitsune Umi (`0x500d`) |
| 10659 | MV Sage Genji (`0x4fe2`) |
| 11560 | MV Dancer Miko (`0x4fe3`) |
| 12708 | MV Drummer Kaguya (`0x4fe4`) |

With the 0.5 base that is 1.0 tile each way from the centre. The 2.0 is client data; the 0.5 is as above.

## Compared with ours

Our player is 0.556 x 0.467 tiles (`app/src/game/data/encounter.json` lines 11-12). The comment on line 2 of that file still says 0.778 tall; the data says 0.467.

Reach of a shot centre from the player centre, before a shot drawn 0.45 wide (half 0.225) is added to the body:

| Model | Sideways | Up-down |
| --- | --- | --- |
| Source: point vs square | 0.5 | 0.5 |
| Ours: body + 0.45 shot | 0.278 + 0.225 = 0.503 | 0.2335 + 0.225 = 0.458 |

Sideways the two agree. Up-down ours is about 0.04 tiles short.

## How to prove it

Record the real game: stand still while single straight shots pass at measured distances on all four sides, at camera angle 0 and 45, with a small and a large sprite. Put the clips in `app/hitbox-study.local/` (ignored by git).

- Hits at 0.5 on every side, whatever the sprite: the point-vs-square rule holds.
- Hits depend on sprite size: the client uses the drawing, and `Size` matters.
- Hits differ by side or camera angle: the area is not an axis-aligned square.
- Hits only inside 0.5 + 0.5: the server's `PathMiss` slack is what decides.

The value is one number in our data, `player.hitSquareHalfTiles` in `encounter.json`, so a correction is cheap. Since 2026-12-20 the same number serves every shot of every fight.
