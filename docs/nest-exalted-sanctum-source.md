# The Nest - Exalted Sanctum Source Record

This record accompanies plan V61. The gameplay values in `docs/plan-v61.md` are extracted from the open-source Exalted Sanctum server snapshot (`C:\code\extracted-exalted-sanctum`, tarball sha256 `9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55`, client build `4cacd81d3`) and cross-checked against the client/server object XML and the original `epicHive*` sprite sheets.

## Authority order

1. `extract/source-text/server/wServer/logic/behaviors/TheNest.cs.txt` (`KingBeeFight`, `QueenHive`, `NestSelfHeal`, `NestScatter`, `NestRhythm`, bomb/toss helpers).
2. `extract/source-text/server/wServer/logic/db/BehaviorDb.TheNest.cs.txt` (minion registrations, `NestTps`).
3. `assets-tool/clone/server/db/data/exalt_the_nest_objects.xml` and the identical `client/Assets/StreamingAssets/Data/exalt_the_nest_objects.xml` (object stats, projectile slots, conditions, textures).
4. Shared client Data XML for projectile sprite ObjectIds not defined in the Nest XML (`exalt_encounters_b24.xml`, `exalt_encounters_b10.xml`, `exalt_oryx_sanctuary_archbishop_shots_objects.xml`, `exalt_realm_hero_bosses_objects.xml`, `exalt_items_projectiles.xml`).
5. `extract/dungeons/the-nest.md` is secondary only. It is wrong that projectile/object data are missing, and it reports One/Four circling clockwise where the signed `Circle` speed (`-8.4`, `-1.24`) is counter-clockwise on screen.

## Extracted sprite provenance

- `epicHiveChars16x16Embed_.png`: 112 x 272, 7 columns per character row, 16 x 16 cells. Rows used: 0 King Bee, 7 hives, 8 corpses, 10/11/12 Beehemoths.
- `epicHiveChars8x8Embed_.png`: 56 x 176, 7 columns per character row, 8 x 8 cells. Rows used: 0/1/2 Blue/Red/Yellow Fat Bees, 11 Small Bee.
- `epicHiveObjects8x8Embed_.png`: 128 x 224, 16 cells per row, 8 x 8 cells. Cells used: indices 4-9, 14-29, 113 for the Queen/minion/hive/corpse/Beehemoth projectiles.
- Frames are stored as palette-indexed pixel grids in repository data; no PNG is committed. Each enemy frame records its trim offset (`offsetXPixels`, `offsetYPixels`) from the original square cell's top-left corner, so the trimmed content is placed at its original cell position (for example the Small Worker Bee's 5 x 3 stand frame occupies rows 1..3, columns 1..5 of its 8 x 8 cell, offset 1,1). The 14 archetypes x 5 frame roles = 70 frames were verified against the extracted cell PNGs before transcription.
- Extracted sheet manifest summary (Exalt client build `4cacd81d3`): `epicHiveChars16x16Embed_.png` 112 x 272, 16 x 16 cells, grid 7 x 17, raw sha1 `d306a25d88f31c795338bd988a6174f6849cb04b`; `epicHiveChars8x8Embed_.png` 56 x 176, 8 x 8 cells, grid 7 x 22, raw sha1 `bd223c7606ecf9e5781df0a847acf03e669787ec`; `epicHiveObjects8x8Embed_.png` 128 x 224, 8 x 8 cells, grid 16 x 28, raw sha1 `632ba730e9065f857938250aa3b3bc2dd2d98a7d`; `epicHiveObjects16x16Embed_.png` 256 x 64, 16 x 16 cells, grid 16 x 4, raw sha1 `505ade5e716e8b202a9601ad0a159527c57afcd1`. Manifest counts: 188 sprites (21 entities, 30 projectiles, 50 walls, 38 objects, 49 ground types, 277 frame PNGs; 159 Nest object mappings, 31 projectile object IDs mapped, 18 ground types mapped). The manifest is the source of the per-frame trim boxes summarised by the repository data; no local machine path is stored.

## Discrepancies with the previous video study

- The previous `killer-bee-queen-study-TFclwuPtC94.json` recorded a live-client video; plan V61 supersedes its gameplay values with the Exalted Sanctum source values and regenerates the study from the new source-backed file so the tagger/export/parity contracts stay coherent.
- `bee-shot` is 80 damage (not 130) and Beehemoth projectile values/conditions differ from the old wiki-prose entries.
- Phase Two is a seeded 50/50 blue/red variant, not three colour sub-phases; Phase Five has no sub-phases.
- The King has no 30% phase; thresholds are 90/75/60/45/25/hive gate/12.5%.
- Hives have 400,000 HP, 5.2 s invulnerability and fall at 90% HP; Phase Six ends 2.4 s after the second fall or at 31.4 s.
- Original shift invulnerability extends into the following phase; folded values are in `docs/plan-v61.md`.
