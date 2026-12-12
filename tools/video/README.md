# Video Extraction Tool

A local Python tool that reads a recorded Realm of the Mad God fight and finds the bullets in it: which sprite each one is, where it is, how it moves, and when each volley was fired. It was built by [plan V52](../../docs/plan-v52.md). Phase 152 proved it on phase 3 of the Killer Bee Queen footage; the record, with every measurement, is in [the phase 152 archive](../../docs/plan-archive/phase-152.md).

The tool uses no AI model. It runs plain image processing (OpenCV, NumPy, SciPy) on your computer, so a run costs no tokens. Nothing in `app/` imports from here, and the game never reads its output.

## Setup

1. Install Python 3.13 and the pinned packages:

   ```
   python -m pip install -r tools/video/requirements.txt
   ```

2. Put the local files in `tools/video/local/`. The folder is gitignored, so nothing in it is committed, and git does not copy it into a new worktree: copy it by hand when you work in one.

   | Folder | Contents | Where it comes from |
   | --- | --- | --- |
   | `local/videos/` | The recorded fight, for example `queen.mp4` | Your own download of the video named by `sourceUrl` in the configuration |
   | `local/sprites/<encounter>/` | One PNG per bullet, bomb or enemy sprite of one encounter, in the folder its configuration's `sprites` names; the Queen's is `local/sprites/queen/` | The encounter's wiki images; for the Queen, 19 of the 24 in `docs/reference/projectile-sprites/` (also gitignored) and her own image. The 5 green images there (green ball, glaive, stingers and hive shot) belong to the encounter's hard version, not to this one, and live in `local/sprites/queen-hard/` |
   | `local/cache/` | Saved detections, one JSON file per run | Written by the tool |
   | `local/reports/` | Review images | Written by the tool |

   A sprite's name comes from its file name: `EH-Queen-Red-Stinger-Small_04dTdIt.png` becomes `red-stinger-small`. A name ending in `-bomb` is found as a trail of its colour instead of by its shape.

3. Check the setup with the tests, which need no video:

   ```
   python -m unittest discover -s tools/video
   ```

## Configuration

Each video has one committed JSON file; [`queen.json`](queen.json) is the Killer Bee Queen's. Positions are video pixels, and a rectangle is `[x, y, width, height]`.

| Field | Meaning |
| --- | --- |
| `video` | The video's path, relative to the configuration file |
| `sourceUrl` | Where the video came from, for the record |
| `sprites` | The encounter's sprite folder, relative to the configuration file. One folder per encounter, so one encounter's sprites are never searched in another's video |
| `encounter` | Optional. The encounter's key in the game's `app/src/game/data/encounter.json`; leave it out for an encounter the game does not have yet. The `sprites` command compares the sprite folder with it |
| `study` | Optional. The video's hand-tagged study (made in the app's tagger), relative to the configuration file. `score` needs it; `run` uses its phases for the timeline |
| `startSeconds`, `endSeconds` | The default time range of a run |
| `playArea` | The part of the frame that shows the arena; the side panel is outside it |
| `ignoreAreas` | Rectangles inside the play area that never hold bullets: name plates, the boss health bar, chat |
| `playerAnchor` | The player's position on the screen; the camera keeps it nearly fixed |
| `healthText` | The rectangle of the boss's health number |
| `pixelsPerTile` | The video's scale; `null` until measured |
| `spriteSets` | Optional. Time ranges, each with the sprites a person saw in it |

`spriteSets` exists because small sprites match parts of larger things: in phase 3 the red stingers matched the Queen's body and the player's pet. Listing the six sprites that phase 3 shows removed those false detections and made the run faster. Each entry is `{"startSeconds": ..., "endSeconds": ..., "sprites": [...]}`; frames outside every entry search all sprites. Write an entry only from watching the footage, never from the game data, because the game data is what the tool is meant to check.

### Measuring the scale

There is no command for this yet. Measure it from the floor: the floor pattern repeats once per tile, so the peak of the 2D autocorrelation of a plain-floor rectangle (refined at 3 tiles, over frames where the camera holds still) is `pixelsPerTile`, and its direction is the grid's angle on screen. The script used on 2026-12-12 is kept, uncommitted, in `local/scripts/floor_scale.py` of the worktree it ran in. Do not fit the scale from bullet sprites: a sprite can be drawn larger than its native pixels suggest, and in phase 152 the median of 171 ball fits gave 35.1 for a floor of 33.31, so every speed read 5.4% low. `queen.json` keeps 35.1 because its detection was tuned at that value (see Known limits).

## Commands

Run every command from the repository root.

### `sprites`: do the images match the game

```
python tools/video/extract.py sprites tools/video/queen.json
```

It compares the sprite folder with the game's data for the configuration's `encounter`: the enemies the encounter spawns, its minions included, and every bullet they fire. It lists bullets and enemies the game has with no image, and images the game does not have, and exits with code 1 when there is any. A person resolves each one: rename the image to the game's name, add or remove it, or confirm the difference. The Queen's wiki page also shows the green bullets of the encounter's hard version, which this encounter never fires: they were moved to their own folder. Without `encounter` there is nothing to compare, and it exits with 0. It reads no video and takes under a second.

### `detect`: what is in the footage

```
python tools/video/extract.py detect tools/video/queen.json --start 340.833 --end 358.833 --review 345.367
```

It prints how many frames have a reliable camera and, for each sprite, how many detections and tracks it found and the tracks' median speed in tiles per second. With `--review <seconds>` it also writes an image of that frame with a box and name on every detection, for example `local/reports/queen-10361.png`. Box colours: blue, red and yellow for those families, magenta for `unknown` (something that moves but matches no sprite), white for the rest.

### `score`: how well it matches the study

```
python tools/video/extract.py score tools/video/queen.json --start 340.833 --end 358.833
```

It compares the volleys it finds with the hand-tagged study named by the configuration's `study` field; for the Queen that is `docs/killer-bee-queen-study-TFclwuPtC94.json`. An event counts as found when the tool reports a volley of the same sprite within 2 frames. The output is a table per sprite, the median time offset, every miss and false volley, and `PASSED` (exit code 0) or `FAILED` (exit code 1). The proof target is at least 90% found and at most 10% false.

### `run`: one phase, as a report

```
python tools/video/extract.py run tools/video/queen.json --start 340.833 --end 358.833
```

Study one phase at a time (DC-V52-15): a phase of about 20 s runs in seconds once detected and gives a summary of about 3,000 characters, while the whole fight took over 3 hours to detect and mixes phases whose settings were never checked. A run with `--start` or `--end` reports its range as one phase, with one line per attack; the changes the tool would have proposed inside it stay in `fight.json` as that phase's evidence. It writes to `local/reports/<video name>-<start>-<end>s/`, so it never overwrites another phase's report; without them it covers the configuration's whole range and proposes phases itself.

It composes every stage (detection, camera, tracks, volleys, attacks, enemies, player path, health, phases) over the configuration's range and writes `local/reports/<video name>/`:

| File | Contents |
| --- | --- |
| `fight.json` | The full data: phases, health, entities and their paths, volleys, attacks and unknown groups. A value the footage does not show is `null`. |
| `summary.md` | At most 20,000 characters: each phase with its time range, health range, enemies and one line per attack (sprite, shooter, arms, interval, rotation, speed, lifetime, confidence), then low-confidence results with their video time, the unknown objects and what one video cannot show. A long fight shortens the low-confidence list first and says how many entries were left out. |
| `unknowns/` | One close-up per unknown group, enlarged 4x, with a magenta cross on the object, for a person to name. Rewritten on every run of the range |
| `review.png` | One sheet of at most 1280 x 720: a labelled crop of each unknown group, then of the least certain volleys. |

**An agent reads only `summary.md` and `review.png`.** It never opens video frames, the cache or the whole `fight.json`; it queries `fight.json` for single values.

### Getting from a video to a report

1. Download the video named by `sourceUrl` into `local/videos/` and the bullet sprites into the encounter's `local/sprites/<encounter>/` (see Setup).
2. Collect enemy images: an agent with Claude in Chrome (`claude --chrome`) reads the encounter's RealmEye wiki page in your own browser, then the images are downloaded with `curl` and a desktop user agent into the same folder. Run `sprites` and resolve each mismatch it lists. Only the encounter's named enemies are collected; name a minion from an `unknown` close-up when needed.
3. Write the configuration (see Configuration) and measure `pixelsPerTile`.
4. Run `score` on a phase with hand-tagged marks, then `run` on that phase.

### Options

| Option | Meaning |
| --- | --- |
| `--start`, `--end` | Video seconds; the configuration's range by default. The tool reads 2 frames past the end. |
| `--review` | `detect` only: the second of the frame to draw |

## Time and the cache

The first run of a range decodes the video and searches every frame. The 18 seconds of phase 3 take about 2 minutes with the phase's 6 sprites, and frames that search all 22 sprites cost about 3.6 seconds each per worker, so the whole Queen fight would take over an hour. The tool uses up to 6 worker processes; more ran out of memory.

The result is saved in `local/cache/` and kept until someone deletes it; it never expires. The cache key covers the exact frame range, the video, the encounter's sprite images, the source of the modules that hold the settings (`pipeline.py`, `camera.py`, `detect.py`, `sprites.py`, `enemies.py`), and only the configuration values detection reads: the play area, ignore areas, player anchor, scale, enemy sprites and the sprite sets that overlap the range. A changed setting or file starts a new run automatically, and a repeated run takes under a second. Editing the study, another phase's sprite list or any other field keeps the cache. A new key leaves the old file unused on disk; old cache files can be deleted at any time.

## How it works

1. **Detection** (`detect.py`, `sprites.py`). Pixels near a sprite's colours mark candidate places. Each candidate is checked against the sprite drawn at the video's scale, every 10 degrees, at two sizes, and blurred like the video. Bombs are found as trails of their pure colour with a measured width and length.
2. **Camera** (`camera.py`). The camera follows the player and turns. Corner points on the floor give each frame's movement and turn against stored key frames, so every detection gets a position in arena tiles. Pixels that move against the floor but match no sprite become `unknown` objects.
3. **Tracks** (`tracks.py`). Detections in consecutive frames are linked into tracks of steady movement.
4. **Volleys** (`volleys.py`). Tracks are extended back to the point and time they came from. Bullets of one volley share an origin, a time and a speed. A bomb throw is timed by the first frame that shows the bomb's colour at the shooter.
5. **Score** (`score.py`). Volleys are matched one to one with the study's marks.

`pipeline.py` runs the first two stages across worker processes and handles the cache; `config.py` reads and checks the configuration; `extract.py` is the command line.

## Changing settings

Every setting is a named constant at the top of its module, with a comment that says what it means and what it was measured from. Plan V52 allows tuning on phase 3 (340.833-358.833 s) only; the other phases are held out to show how well the tool works on footage it was not tuned on. Never change the proof target, the 2-frame tolerance or the study to make a run pass.

A useful loop for a detection problem: run `detect` with `--review` on a frame where it goes wrong, look at the image, change one setting, and add a test in `test_detect.py` that fails before the change.

## Using it on another encounter or phase

The tool is meant for other encounters and other phases, but every measured setting so far comes from 18 seconds of one video: the Killer Bee Queen's phase 3, recorded at 1280 x 720 and 30 frames per second. Treat a new video or phase as a new proof, not as a finished tool.

### Steps

1. **Collect the sprites** of the new encounter as PNGs in its own `local/sprites/<encounter>/`, named so that their names match the game's appearance names. If the game has the encounter, run `sprites` and resolve each mismatch.
2. **Write a configuration** for the video: copy `queen.json`, point `sprites` at the encounter's folder, `encounter` at its key in the game (or remove it for an encounter the game does not have) and `study` at its study (or remove it if none exists yet), then measure the play area, ignore areas, player anchor and scale on a few frames of the new video.
3. **List the sprites per phase** in `spriteSets`, from watching the footage.
4. **Choose a tuning window** of one phase with hand-tagged marks, and keep the other phases held out.
5. **Review before scoring.** Run `detect --review` on 3-4 frames chosen for difficulty (bursts, overlaps, the boss changing phase) and check every box by eye. In phase 152 the score passed while the review still showed missed bee shots, false bombs and false stingers: a passing score does not mean the detections are right.
6. **Score** the tuning window, then the held-out phases once, without tuning on them.

### Settings measured only on the Queen's phase 3

Check each of these on a new video before trusting its results:

| Setting | Module | What it was measured from |
| --- | --- | --- |
| `pixelsPerTile` | configuration | Ball fits in this video; every video has its own |
| `VIDEO_BLUR_PX`, `PALETTE_DISTANCE` | `detect.py` | This video's compression and blur |
| `SIZE_FACTORS` | `detect.py` | Yellow balls drawn at 0.84 of their nominal size |
| `FINE_SPRITE_SCORES` | `detect.py` | Bee shots only; another fine black and white sprite needs its own measurement |
| `BOMB_AREA_TILES`, `BOMB_WIDTH_TILES`, `BOMB_LENGTH_TILES`, `BOMB_PURE_SHARE` | `detect.py` | White bomb trails and bee wings; red and blue bombs were never seen |
| `VOID_CHANNEL` | `camera.py` | The black void beside this arena's walls |
| The volley rules | `volleys.py` | Phase 3's patterns: rings, spirals, bee bursts, glaive waves and bomb throws |
| `COLOUR_SPRITES`, `BLUE_MAX_RED_OVER_GREEN`, `COLOUR_CLOSE_PX`, `COLOUR_PIXELS`, `COLOUR_MERGE_PX` | `detect.py` | Phase 4's blue and red glaives, which compression breaks into scattered squares of their colour; found by colour on moving pixels, not by shape |
| `BOSS_TOLERANCE_TILES`, `BOSS_TRAVEL_FRAMES`, `BOSS_TRAVEL_TILES` | `volleys.py` | Phase 1's stinger and white bomb paths, which pass within 1.2 tiles of the travelling Queen's tracked position; she moves at most 0.4 tile in phase 3 and 1.1 in phase 4 over the same window, so the rule leaves those phases unchanged |
| `COLOUR_PROVEN_PATHS`, `COLOUR_SAME_VOLLEY_FRAMES`, `COLOUR_SPAWN_FRAMES`, `COLOUR_SHOOTER_PATHS` | `volleys.py` | Phase 4's glaive waves: three colours fire together, so a colour's wave is timed by its distance from another colour's known shooter |

### Lessons from phase 152

- **One sprite image can be several bullets.** A wiki bee shot is two bees, and the Queen fires three side by side per arm. Count bullets in frames where they have spread apart, not at the boss.
- **Fine sprites score lower.** Small black and white cells blur in video, so their real matches score lower than solid balls. Measure the noise in frames without that sprite before choosing its limit.
- **Small sprites match parts of large ones.** Stingers matched the boss's body and the player's pet. A per-phase sprite list is the reliable fix.
- **Colours are shared.** White belongs to bombs, bee wings and yellow ball centres. A rule that tells two of them apart must not apply to colours that no other sprite shares.
- **The game draws glitches.** A wall block skipped for one frame showed the void as a moving object.
- **Bombs fly on an arc.** Their trails cover different distances in the same time, so extending them backwards gives a wrong time; the first frame at the boss is better.
- **Hand tags can be early.** One study mark is 5 frames before the footage shows its bomb. Check a disagreement in the footage before changing a rule.

## Known limits

- Measured speeds in the first Queen video are 5.4% low. Its `pixelsPerTile` of 35.1 was fitted from balls, but the floor repeats every 33.31 px; multiply its speeds and distances by 1.054 to get tiles. The scale is not corrected in `queen.json` because detection was tuned at 35.1: at 33.31, phase 4 dropped from 17 to 15 of 20 found, with 5 false. The second Queen video's 58.4 px/tile was measured from the floor, so its speeds need no correction.
- Phase 4's dense glaive waves score 17 of 20 study events; the other 3 are study tags of balls at 358.833 s that the footage does not show. The 5 glaives inside one fan merge into one band about 40 degrees wide, so their spacing is not measured. The Queen's red damage numbers are marked as red glaives, because near her they have the same colour.
- A ball more than half covered by another scores below the limit in that frame; tracking spans short gaps.
- A bomb trail mixed with bee wings, or faint at the end of its throw, can be missed in single frames.
- Without a `spriteSets` entry, small stinger sprites match parts of the boss and of the player's pet.
- Findings that should change the game's data are recorded in the deferred register as D73, not applied.
