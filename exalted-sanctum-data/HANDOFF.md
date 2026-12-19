# Exalted Sanctum Combat Data Archive Handoff

## Scope delivered

- Plan V62 (phases 173-176) delivered a build-independent archive of normalized combat data from the sanitized Exalted Sanctum study extract.
- Delivered: object, projectile and texture-reference catalogues; behavior registrations and shared helpers; per-world behavior timing, attacks, movements, spawns, heals, transitions, custom-behavior and unparsed records; per-world encounters with fixed-room geometry and procedural generator references; conflict, transposition-gap and unparsed reports; source inventory, manifest, provenance and license files.
- No file under `app/` was changed by this archive work. No test files were added for the archive (DC-V62-8); acceptance uses deterministic rebuild and `--check` validation. No app, runtime, UI or engine changes were made.

## Counts

### Totals

Counts labelled sum of per-world counts add each world's coverage count, so an entry used by several worlds counts once per world. Unique catalogue entry counts are listed separately.

- Worlds: 55
- Objects: 1838 (sum of per-world counts)
- Projectiles: 1598 (sum of per-world counts)
- Archetypes: 1629 (sum of per-world counts)
- Behaviors: 1629 (sum of per-world counts)
- Attacks: 4542 (sum of per-world counts)
- Rooms: 78 (45 fixed, 33 procedural; sum of per-world counts)
- Textures: 202 (sum of per-world counts)
- Unique catalogue entries: Objects 3198, Projectiles 1157, Archetypes 2179, Textures 118
- Conflicts: 5612 (1823 global, 3789 world-scoped)
- Transposition gaps: 1124
- Unparsed records: 551

### World status counts

| Status | Worlds |
| --- | ---: |
| `normalized` | 2 |
| `fixed-room-only` | 22 |
| `procedural-only` | 30 |
| `no-combat` | 1 |
| `excluded` | 0 |

### Per-world counts

| World | Status | Objects | Projectiles | Archetypes | Behaviors | Attacks | Rooms | Fixed rooms | Procedural rooms | Conflicts | Gaps | Unparsed |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| abyss-of-demons | procedural-only | 14 | 15 | 13 | 13 | 33 | 1 | 0 | 1 | 31 | 10 | 1 |
| ancient-ruins | procedural-only | 16 | 23 | 15 | 15 | 36 | 1 | 0 | 1 | 48 | 9 | 0 |
| beachzone | no-combat | 3 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 0 |
| candyland | procedural-only | 20 | 29 | 18 | 18 | 32 | 1 | 0 | 1 | 41 | 9 | 0 |
| cave-of-a-thousand-treasures | procedural-only | 17 | 9 | 14 | 14 | 12 | 1 | 0 | 1 | 25 | 9 | 0 |
| cnidarian-reef | fixed-room-only | 8 | 1 | 6 | 6 | 29 | 1 | 1 | 0 | 22 | 9 | 2 |
| crawling-depths | normalized | 33 | 15 | 29 | 29 | 60 | 2 | 1 | 1 | 56 | 22 | 3 |
| cultist-hideout | procedural-only | 24 | 16 | 23 | 23 | 22 | 1 | 0 | 1 | 44 | 11 | 0 |
| cursed-library | procedural-only | 22 | 23 | 20 | 20 | 38 | 1 | 0 | 1 | 45 | 12 | 2 |
| davy-jones-locker | procedural-only | 49 | 13 | 13 | 13 | 16 | 1 | 0 | 1 | 2 | 14 | 0 |
| deadwater-docks | procedural-only | 34 | 49 | 33 | 33 | 73 | 1 | 0 | 1 | 94 | 13 | 1 |
| forbidden-jungle | procedural-only | 21 | 20 | 13 | 13 | 27 | 1 | 0 | 1 | 1 | 7 | 4 |
| forest-maze | procedural-only | 7 | 8 | 6 | 6 | 13 | 1 | 0 | 1 | 13 | 8 | 0 |
| fungal-cavern | procedural-only | 46 | 53 | 45 | 45 | 85 | 1 | 0 | 1 | 98 | 23 | 1 |
| haunted-cemetery | fixed-room-only | 37 | 49 | 34 | 34 | 92 | 1 | 1 | 0 | 94 | 10 | 0 |
| heroic-undead-lair | procedural-only | 60 | 101 | 59 | 59 | 102 | 1 | 0 | 1 | 57 | 13 | 2 |
| hidden-interregnum | fixed-room-only | 20 | 0 | 20 | 20 | 5 | 1 | 1 | 0 | 48 | 128 | 110 |
| ice-citadel | fixed-room-only | 30 | 100 | 28 | 28 | 64 | 1 | 1 | 0 | 201 | 6 | 0 |
| infernal-abyss | procedural-only | 23 | 16 | 21 | 21 | 64 | 2 | 0 | 2 | 14 | 23 | 1 |
| infested-oryx | fixed-room-only | 61 | 53 | 57 | 57 | 80 | 3 | 3 | 0 | 140 | 21 | 5 |
| kogbold-steamworks | fixed-room-only | 34 | 1 | 32 | 32 | 12 | 2 | 2 | 0 | 151 | 23 | 1 |
| lair-of-draconis | fixed-room-only | 47 | 0 | 45 | 45 | 80 | 1 | 1 | 0 | 71 | 78 | 28 |
| lair-of-shaitan | fixed-room-only | 9 | 0 | 6 | 6 | 0 | 1 | 1 | 0 | 11 | 4 | 0 |
| legacy-heroic-dungeons | fixed-room-only | 18 | 28 | 15 | 15 | 34 | 2 | 2 | 0 | 49 | 0 | 0 |
| legacy-shatters | fixed-room-only | 111 | 134 | 98 | 98 | 846 | 2 | 2 | 0 | 190 | 24 | 14 |
| lost-halls | procedural-only | 41 | 26 | 39 | 39 | 55 | 1 | 0 | 1 | 90 | 15 | 2 |
| mad-lab | procedural-only | 21 | 25 | 14 | 14 | 18 | 1 | 0 | 1 | 5 | 7 | 2 |
| magic-woods | procedural-only | 46 | 42 | 45 | 45 | 43 | 1 | 0 | 1 | 77 | 10 | 3 |
| manor-of-the-immortals | procedural-only | 24 | 14 | 14 | 14 | 13 | 1 | 0 | 1 | 4 | 10 | 1 |
| marble-colossus | fixed-room-only | 26 | 0 | 25 | 25 | 0 | 1 | 1 | 0 | 25 | 20 | 0 |
| moonlight-village | fixed-room-only | 10 | 69 | 10 | 10 | 0 | 1 | 1 | 0 | 62 | 22 | 0 |
| ocean-trench | procedural-only | 53 | 47 | 52 | 52 | 36 | 1 | 0 | 1 | 45 | 67 | 41 |
| oryxmania | fixed-room-only | 56 | 28 | 41 | 41 | 183 | 7 | 7 | 0 | 114 | 34 | 11 |
| oryxs-castle-chamber-and-wine-cellar | fixed-room-only | 50 | 99 | 43 | 43 | 112 | 2 | 2 | 0 | 10 | 3 | 2 |
| oryxs-sanctuary | fixed-room-only | 80 | 19 | 79 | 79 | 277 | 4 | 4 | 0 | 826 | 85 | 19 |
| parasite-chambers | procedural-only | 29 | 11 | 27 | 27 | 13 | 1 | 0 | 1 | 18 | 24 | 1 |
| pirate-cave | procedural-only | 19 | 16 | 18 | 18 | 30 | 1 | 0 | 1 | 7 | 1 | 0 |
| puppet-masters-encore | fixed-room-only | 16 | 5 | 12 | 12 | 114 | 1 | 1 | 0 | 8 | 14 | 3 |
| puppet-masters-theatre | procedural-only | 36 | 47 | 32 | 32 | 59 | 1 | 0 | 1 | 89 | 13 | 5 |
| secluded-thicket-and-xolotl | fixed-room-only | 58 | 22 | 51 | 51 | 162 | 2 | 2 | 0 | 67 | 26 | 10 |
| snake-pit | procedural-only | 16 | 12 | 15 | 15 | 40 | 1 | 0 | 1 | 46 | 7 | 0 |
| spider-den | procedural-only | 20 | 9 | 17 | 17 | 12 | 1 | 0 | 1 | 34 | 11 | 2 |
| sprite-world | procedural-only | 22 | 18 | 21 | 21 | 58 | 1 | 0 | 1 | 58 | 11 | 4 |
| the-hive | procedural-only | 12 | 8 | 11 | 11 | 9 | 1 | 0 | 1 | 20 | 2 | 0 |
| the-machine-and-inner-workings | fixed-room-only | 36 | 0 | 35 | 35 | 4 | 3 | 3 | 0 | 115 | 229 | 73 |
| the-nest | procedural-only | 38 | 37 | 37 | 37 | 52 | 1 | 0 | 1 | 86 | 18 | 0 |
| the-shatters | fixed-room-only | 84 | 70 | 77 | 77 | 592 | 1 | 1 | 0 | 71 | 23 | 1 |
| the-tavern | fixed-room-only | 28 | 0 | 27 | 27 | 78 | 1 | 1 | 0 | 117 | 19 | 0 |
| the-void | fixed-room-only | 20 | 21 | 20 | 20 | 306 | 1 | 1 | 0 | 14 | 3 | 0 |
| third-dimension | procedural-only | 61 | 0 | 61 | 61 | 164 | 1 | 0 | 1 | 61 | 20 | 0 |
| tomb-of-the-ancients | normalized | 51 | 75 | 48 | 48 | 66 | 3 | 2 | 1 | 12 | 5 | 0 |
| toxic-sewers | procedural-only | 32 | 31 | 30 | 30 | 58 | 1 | 0 | 1 | 66 | 10 | 1 |
| tutorial-and-kitchen | fixed-room-only | 34 | 7 | 11 | 11 | 12 | 2 | 2 | 0 | 8 | 0 | 0 |
| undead-lair | procedural-only | 39 | 51 | 38 | 38 | 47 | 1 | 0 | 1 | 1 | 7 | 2 |
| woodland-labyrinth | procedural-only | 16 | 33 | 15 | 15 | 74 | 1 | 0 | 1 | 87 | 9 | 0 |

### Source categories

| Category | Total | Represented | Unrepresented with explicit reason |
| --- | ---: | ---: | ---: |
| `combat-script` | 361 | 348 | 13 |
| `combat-xml` | 155 | 111 | 44 |
| `excluded-prose` | 65 | 57 | 8 |
| `fixed-room-data` | 58 | 42 | 16 |
| `meta` | 8 | 0 | 8 |
| `presentation-only` | 73 | 0 | 73 |
| `world-flow` | 259 | 163 | 96 |

Combat-relevant source categories (`combat-script`, `combat-xml`, `fixed-room-data`): 574 files; 501 represented; 73 listed with an explicit exclusion reason. All 979 inventory files match the 979 manifest entries.

### Combat-relevant unrepresented reasons

| Reason | Files |
| --- | ---: |
| `engine-entity-rule-not-world-data` | 6 |
| `engine-runtime-rule-not-world-data` | 4 |
| `map-not-referenced-by-archive-world` | 16 |
| `scripted-fight-text-not-normalized` | 3 |
| `xml-no-object-nodes` | 3 |
| `xml-non-combat-classes-excluded` | 1 |
| `xml-template-external-placeholders-only` | 37 |
| `xml-template-non-object-elements` | 3 |

### Report counts by kind

#### Conflicts

| Kind | Count |
| --- | ---: |
| `behavior-object-external-stub` | 1596 |
| `behavior-object-unresolved` | 51 |
| `behavior-projectile-unresolved` | 1927 |
| `behavior-registration-unparsed` | 12 |
| `decoded-map-unverified` | 1 |
| `duplicate-external-entry` | 34 |
| `external-object-stats-unavailable` | 268 |
| `object-type-mismatch` | 1 |
| `projectile-id-omitted` | 25 |
| `projectile-object-unresolved` | 110 |
| `rework-overrides-init` | 33 |
| `unused-fixed-map` | 1 |
| `world-map-branch` | 2 |
| `world-object-unresolved` | 1551 |

#### Transposition gaps

| Kind | Count |
| --- | ---: |
| `custom-behavior-class` | 534 |
| `procedural-map-generator` | 33 |
| `runtime-layout-mutation` | 6 |
| `unparsed-behavior-fragment` | 551 |

#### Unparsed records

| Kind | Count |
| --- | ---: |
| `expression-unparsed` | 58 |
| `helper-imperative` | 182 |
| `lambda-expression` | 285 |
| `registration-target` | 12 |
| `unknown-call` | 14 |

## Regenerate and validate

Requires Python 3 and its standard library only.

```text
python exalted-sanctum-data/scripts/normalize.py --extract <snapshot>
python exalted-sanctum-data/scripts/normalize.py --extract <snapshot> --out <temp-archive>
python exalted-sanctum-data/scripts/normalize.py --check
python exalted-sanctum-data/scripts/normalize.py --check <temp-archive>
```

A fresh rebuild into a temp directory from the same snapshot must match the committed generated files byte-for-byte. Static files (`README.md`, `PROVENANCE.md`, `LICENSE`, `NOTICE.txt`) are not generated by `--extract`.

## Known conflicts, gaps, unparsed entries and exclusions

- Conflicts are in `conflicts.json` with a readable index in `CONFLICTS.md`; they include script-vs-XML disagreements, unresolved object/projectile references, unavailable external placeholder stats and map ambiguities.
- Mechanics needing future generic engine primitives are in `transposition-gaps.json`; unparsed construct summaries referenced by behavior records are in `unparsed.json`.
- Every inventory file is either referenced by a generated archive record or listed in `data/coverage.json` under `audit.unrepresented` with an explicit reason. Unrepresented combat-relevant files are listed in the table above; no unresolved coverage gap is left without a report.
- Procedural map generators are recorded as generator references only and are not ported. Some dungeon-specific helper worlds use custom behavior classes recorded as gaps with source references rather than guessed mechanics.

## Provenance and license constraints

- Source snapshot identity: repository `raymondbweaver/exalted-sanctum`, branch `main`, snapshot date `2026-12-18`, tarball SHA-256 `9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55`, client build `4cacd81d3`. Details and hashes are in `PROVENANCE.md`, `LICENSE` and `NOTICE.txt`.
- The archive is a normalized derivative of AGPL-3.0 licensed source and of game content owned by DECA Games (Realm of the Mad God and Exalt). Nothing here claims authorship of imported material; attribution and notices must not be removed.
- `LICENSE` is the GNU Affero General Public License v3 text copied from the extract snapshot; `NOTICE.txt` is copied verbatim and retains the required Project B and Exalted Sanctum credits. Derived files remain under AGPL-3.0 and anyone sharing them must keep both files.
- The reported RotMG Discord Staff message and non-commercial fan-tool purpose are not a license, legal waiver or explicit written permission. No explicit written permission is recorded or relied on; any later permission record must be added to the archive before it is cited.
- No sprites, audio, images or other binary assets are included. `data/textures.json` contains sheet/cell references only. Generated data excludes author commentary, dialogue, external URLs and machine-specific paths.

## Deferred

- D81: sprites, audio and non-combat dungeon content (loot, dialogue, shops, quests, map generators, world flow and presentation) are deferred.
- D82: runtime transposition of the archive into app encounters and any new generic engine primitives are deferred to a later plan.
