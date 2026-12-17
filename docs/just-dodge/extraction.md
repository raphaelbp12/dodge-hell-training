# Extracting level and monster data from Just Dodge

Just Dodge (Steam folder `JDL`) is the game this project is modelled on. Its levels, monsters and bullet patterns can be read from the installed game. This guide records how, so the work does not have to be rediscovered. It was first done on 2026-12-07.

**Source rule:** Just Dodge's boss levels are its author's own approximation of ROTMG fights, not ROTMG data. Any value taken from it is cited as "Just Dodge" in `tuningSource`, never as ROTMG fidelity (see `AGENTS.md`). Using a value in game data is a gameplay change and needs the user's approval and a `rulesVersion` bump. Do not commit the decompiled code or the game's assets; it is a commercial game. Record only the values used, with their source.

## 1. Find the game file

The install is `C:\Program Files (x86)\Steam\steamapps\common\JDL`. Other Steam libraries are listed in `C:\Program Files (x86)\Steam\steamapps\libraryfolders.vdf`.

The folder holds only `jdl.exe`, `data.win` (about 141 MB), two Steam DLLs and `options.ini`. It is a GameMaker game built for the VM, so `data.win` contains every room, object, script and sprite, and its `CODE` chunk holds compiled bytecode that decompiles back to readable GML.

## 2. Decompile the code

1. Download the UndertaleModTool CLI (open source, GPL) to a scratch folder outside the repository:
   ```sh
   gh release download 0.9.2.0 -R UnderminersTeam/UndertaleModTool -p 'UTMT_CLI_v0.9.2.0-Windows.zip'
   unzip UTMT_CLI_v0.9.2.0-Windows.zip -d utmt
   ```
2. Dump every code entry. The tool only reads `data.win`:
   ```sh
   utmt/UndertaleModCli.exe dump "C:\Program Files (x86)\Steam\steamapps\common\JDL\data.win" -o jdl-dump -c UMT_DUMP_ALL
   ```
   This writes about 2,800 files to `jdl-dump/CodeEntries/*.gml` in 1 to 3 minutes. `-s` also dumps strings, and `--sprites` dumps sprites.

Claude Code's auto-mode classifier refuses to run a freshly downloaded executable. The user runs step 2 themselves by typing `! <command>` in the prompt.

## 3. Read room layouts

The code dump does not include rooms, which place the player, bosses and guns. Read them with [`jdl-rooms.py`](jdl-rooms.py), which parses the `ROOM`, `OBJT` and `CODE` chunks directly:

```sh
python docs/just-dodge/jdl-rooms.py "<JDL>/data.win"                 # every room name
python docs/just-dodge/jdl-rooms.py "<JDL>/data.win" lvlO3Miasma     # instances as CSV
```

Each instance row gives its object, position in pixels, scale, rotation and the names of its creation code entries. Those entries (`gml_RoomCC_<room>_<n>_Create` or `_PreCreate`) set per-instance values such as `delay = 5`, and are in the code dump.

If the game updates and the script prints nonsense, the room format changed. UndertaleModTool's `UndertaleRoom.cs` documents the current field order.

## 4. Where things live in the dump

| What | File |
|---|---|
| Level list: name, room, music, goals, complicators | `gml_GlobalScript_Levels.gml` |
| Room-wide and per-instance setup | `gml_RoomCC_<room>_<n>_Create.gml`, `_PreCreate.gml` |
| Monster or gun behaviour | `gml_Object_<obj>_Create_0.gml` (registers states), `_Alarm_<n>.gml` (timed attacks), `_Step_0.gml` (per-frame movement) |
| Inline functions declared in an event | `gml_Script_anon@<offset>@gml_Object_<obj>_Create_0.gml` |
| Bullet defaults: speed, damage, lifetime | `gml_Object_<bullet>_PreCreate_0.gml`; base class `oBullet` |
| Difficulty presets | `gml_GlobalScript_Diffuculty.gml` (sic), `gml_GlobalScript_dM.gml` |
| Level goals and complicators | `gml_GlobalScript_Compilcator.gml` (sic), `Goal*` constructors |

An object's attack is usually a chain of alarms: the `activating` state sets `alarm[n]`, and each `Alarm_n` fires bullets and re-arms itself or another alarm. Read every `Alarm_*` file of the object to rebuild the full cycle.

To find which objects a level uses, run `jdl-rooms.py` on its room, then dump-grep the object names:

```sh
ls jdl-dump/CodeEntries | grep -E 'oCube|oGreenPortal'
```

## 5. Convert units

| Just Dodge | Rule | Our unit |
|---|---|---|
| Time | 60 steps per second; `alarm[n] = 120` is 2 s | seconds |
| Distance | Grid is 64 px per cell (`div 64` throughout the code) | tiles, **assuming 1 cell = 1 tile** |
| Bullet speed | `oBullet.setSpeed`: `dF(baseSpeed * 4, 0.2)` px per step | `baseSpeed * 4 * 60 / 64` tiles/s at Super Hard |
| Difficulty | `dF(x, k) = x + x * diffFactor * k`; HARD −0.5, SUPER HARD 0, ULTRA HARD 1 | Super Hard is the unscaled baseline |
| Bullet lifetime | `oBullet` default `lifetime = 300` steps unless a subtype overrides it | 5 s |
| Bullet damage | `oBullet` default `damage = 2`; player HP is about 20 | JDL's own scale, not ROTMG HP: do not reuse |
| Angles | GameMaker degrees, 0 = right, **90 = up** (counter-clockwise) | check our convention before converting |

The 1 cell = 1 tile assumption is unconfirmed. The player moves `baseSpeed 5.6` px per step, which is 5.25 cells/s, inside ROTMG's 4 to 9.6 tiles/s range. Prefer a measured ROTMG value whenever one exists.

## 6. Worked example: O3 Dammah Miasma (`lvlO3Miasma`)

Raw values read from the dump, converted at Super Hard with 64 px = 1 tile:

- **Level:** room 3840 × 3840 px. Player HP 20. Goals: survive 22 s (required), 33 s and 44 s (optional), then reach an exit. `LevelComplicatorZoom(2640)` zooms the camera after 44 s.
- **`oCube`** (centre, at 1824, 1952): `Alarm_0` fires a ring of 6 (60° apart) at `currAngle`; 24 steps later `Alarm_1` fires 6 more at `currAngle + 30`; 106 steps later it repeats, with `currAngle += 10` (mod 60). Bullet `oCubeShotGrey`: `baseSpeed 0.8` → 3 tiles/s.
- **`oGreenPortalFlat`** (24, in four arms of 6 around the cube, 128 px apart):
  - Moves sideways around the cube on a square path: start direction = angle to cube + 90°, speed = distance ÷ 100 px per step from step 100, turning −90° every 200 steps.
  - `Alarm_1`: one `oGreenPortalShotGreen` (3 tiles/s, damage 4), aimed at the player or at the cube (+0 to 3°) with equal chance. First at 1 s; then every 120, 160 or 200 steps at random. `Alarm_6` lowers all three by 1 step every 60 steps until the first reaches 20.
  - `Alarm_2`, only for portals more than 560 px from the cube: 3 `oGreenPortalShotBlue` 120° apart every 50 steps from step 150. `baseSpeed 0.533` → 2 tiles/s, reversing after 45 steps and removed 45 steps later (a boomerang).
- **`oCubeGun`** (9; rotations 0° and 180°): every 40 steps fires two `oCubeGunLazer` at its facing and facing + 90°. `baseSpeed 4` → 15 tiles/s, damage 6. Per-instance `delay` sets the first shot (default 1 step).
- **Decorative:** `oPlanet` (background parallax), `oBgTracker`, `oSpaceExitPoint` (opens when the required survival goal is met).

Fit with our schema, as of plan V39: the cube rings map onto two `ring` attacks and the blue shots onto `boomerang`. Square-path movement, aiming at another entity, random and accelerating cadence, and fixed-direction shots have no equivalent yet.

## 7. Other levels seen

- `lvlO3Celestial` ("O3: Celestial"): `oPrism`, 4 `oSpaceGunner`, `oPortalSpawner`, `oRotmgComplicator`, 4 exit points. Same goals as Miasma.
- `lvlShattersPatience`: 4928 × 4928 px with 139 `oDiamondTurrel`. Each turret has its own `PreCreate` entry, so its settings are per instance.
- `lvlO3LeucCounter` ("O3: Leucoryx counter"): a counter-practice room with a cylinder, 16 guns, deterministic 65-portal waves and three tank-row templates; its values and adaptations are extracted in [docs/leucoryx-encounter.md](../leucoryx-encounter.md).
- Related practice rooms in `Levels.gml`: `lvlSpaceDiamond`, `lvlSpaceCube`, `lvlSpaceCylinder`, `lvlSpacePrism`.
