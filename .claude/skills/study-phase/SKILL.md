---
name: study-phase
description: "Study one phase of any recorded encounter with the local video tool (tools/video/): set up the video if it is new, run the tool on that phase only, review the attacks with the user, tune on that phase, and record confirmed differences without changing the study or game data. Use only when the user runs /study-phase <encounter> <phase>."
argument-hint: "An encounter or its configuration, and a phase: e.g. 'queen 5' or 'tools/video/queen.json phase-5-color-return'"
disable-model-invocation: true
---

Study one phase of one recorded encounter with the tool in `tools/video/`: `$ARGUMENTS`. If that reads as a literal placeholder, use the words the user typed after `/study-phase`. If the encounter or the phase is missing, list the configurations (`tools/video/*.json`) and ask. Follow [the project instructions](../../../AGENTS.md) throughout. [The tool's README](../../../tools/video/README.md) explains every command, configuration field and setting: read its section for a step before doing it, not the whole file.

This skill comes from plan V52 (phases 152-154, decision DC-V52-15). Studied so far: the Killer Bee Queen's phase 3 (`queen.json`, 340.833-358.833 s, PASSED 88 of 92) and phase 4 (358.833-370.367 s, 17 of 20; the other 3 are study tags the footage does not show), and both phases again on a second recording, `queen-m5gZVbJv8R8.json` (1080p, camera does not turn, no study; phase 3 227.167-234.600 s, phase 4 234.600-242.667 s). Phase 1 (`queen.json` 301.133-314.533 s, `queen-m5gZVbJv8R8.json` 210.800-217.933 s) is recorded but untuned: 10% found, because volleys do not form around the Queen's escort bees. Phase 3 is the reference for what a finished study looks like; D73 in the deferred register holds every finding.

## Rules

- **One phase per run.** Never run a whole fight: the Queen's took 3 h 9 min to detect and mixed phases whose settings were never checked. Never study two phases in one session.
- **Tune only on the phase being studied.** Every other phase, and every other encounter, stays held out. A setting that would help elsewhere is a question for the user, not a change.
- **Never change a study, the game data, the proof target (90% found, 10% false) or the 2-frame tolerance** to make a run pass. A difference the user confirms is recorded in the deferred register (step 8), never applied.
- **The user's eyes beat the tool and the study.** The tool sees one recording with a limited field of view; the user has watched the fight.
- **Never guess** a sprite list, an enemy name or a phase range. Ask the user.
- Run every command from the repository root. Commit only when the user asks.

## Steps

1. **Find or set up the encounter.** The configuration is `tools/video/<name>.json`. If none exists for this video, follow the README's "Using it on another encounter or phase" steps first, one at a time with the user: download the video into `tools/video/local/videos/`; collect the bullet and enemy sprites into the encounter's own folder, `local/sprites/<encounter>/` (read the RealmEye wiki through Claude in Chrome, download images with `curl`); write the configuration (`sprites` names the folder, `encounter` the game's key when the game has it) and measure `pixelsPerTile` from the floor's repeat distance, never from bullet sprites (README, "Measuring the scale"). A new layout also needs its own `playArea`, `ignoreAreas`, `playerAnchor` and `healthText`: the 1080p Queen recording has its side panel at x 1460 and the player above the vertical centre, and its boss health number is not read (`health.py` knows only 720p glyphs). Every setting in the README's "measured only on the Queen's phase 3" table is unproven on a new video: check them on the first phase studied.

   Then check the sprites against the game, for a new encounter or an old one:
   ```
   python tools/video/extract.py sprites tools/video/<name>.json
   ```
   Exit code 1 lists each mismatch: bullets and enemies the game has with no image, and images the game does not have. Show the user every line and let them resolve it (rename an image to the game's name, add or remove one, or confirm the difference); never resolve one yourself. A confirmed difference that may be a game-data error goes to step 8. An encounter the game does not have yet has nothing to compare.

2. **Find the range.** If the configuration has a `study`, print its boundaries:
   ```
   python -c "import json,sys;s=json.load(open(sys.argv[1],encoding='utf-8'));[print(f\"{b['timeSeconds']:.3f}\",b['segmentId']) for b in sorted(s['boundaries'],key=lambda b:b['timeSeconds'])]" <study path>
   ```
   A phase runs from its first segment (`phase-N-.../...` sub-segments are one phase) to the next phase's start. Ask the user when the boss dies: the last phase ends there, and only minions remain after it (the Queen dies at 512.333 s). Without a study, ask the user for the range; `run` works without one, `score` does not. Then check each attack line against a studied recording of the same encounter (for the Queen, `queen.json` and D73) and against the user's eyes; agreement between two recordings is the evidence, since neither has a score.

3. **Check the sprite list.** The configuration must have a `spriteSets` entry for exactly this range, and `enemySprites` must name the boss first. If either is missing, ask the user which bullet and enemy sprites the phase shows. Without a list, small sprites match the boss and the player's pet, and every sprite searched costs detection time.

4. **Check the cost before detecting.** About 2 minutes for an 18 s phase with 6 sprites; a cached range takes under a second, and the cache never expires. The cache key covers the exact range, the encounter's sprite images, `pipeline.py`, `camera.py`, `detect.py`, `sprites.py` and `enemies.py`, and the configuration values detection reads for that range (play area, ignore areas, player anchor, scale, enemy sprites, overlapping sprite sets): a change to any of these detects again. Adding the study, another phase's sprite list or other fields keeps it. Changes to `tracks.py`, `volleys.py`, `attacks.py`, `phases.py` and `report.py` are cheap. If memory is low (WSL or Node holding RAM), lower `pipeline.MAX_WORKERS` from a wrapper script in the scratchpad, never by editing `pipeline.py`.

5. **Score, then run.**
   ```
   python tools/video/extract.py score tools/video/<name>.json --start <start> --end <end>
   python tools/video/extract.py run tools/video/<name>.json --start <start> --end <end>
   ```
   Read only `tools/video/local/reports/<video>-<start>-<end>s/summary.md` and `review.png`. Query `fight.json` for single values; never open it whole, nor video frames or the cache. A low score on a phase never tuned is a finding, not a failure to tune away.

6. **Review with the user.** Show one line per attack (sprite, arms x bullets per arm, interval, rotation in degrees per second, volleys, confidence) next to the study's value, and the game data's from `app/src/game/data/enemies/<enemy>.json` when it differs. Ask the user to check against the footage, in one batched question:
   - arms and bullets per arm per attack;
   - rotation over a stated window, for example "from 345 to 348 s it turned about 90 degrees" (30°/s);
   - patterns that overlap or leave the screen.

7. **Tune, one setting at a time.** Write a failing test in `tools/video/test_<module>.py` first, change one named constant or rule, rerun `score` and `run`, and keep the change only if the score holds. Rerun the score of every phase studied before (the Queen's phase 3 first) so a change for one phase does not break another. Run `python -m unittest discover -s tools/video` once at the end. Record a changed setting in the README's table of measured settings.

8. **Record.** Add the corrections the user confirmed that differ from the study or the game data to the deferred register (`docs/deferred-work.md`): extend the encounter's entry (D73 for the Queen), or add one with the next free D number. Give the phase, its range, the study value, the measured value and who confirmed it. Report the score, the attack lines and the open questions.

## Lessons from the Queen's phase 3

These came from the user's review, after the score had already passed:

- **The field of view hides bullets.** The Queen always throws 4 bombs, but one usually explodes off-screen and its trail vanishes. Missing arms are not fewer arms; the tool treats a pattern as even when the missing count is below the arm count.
- **Two spirals can look like one.** The blue spirals are two 3-arm spirals turning opposite ways (about -37 and +37°/s); where they overlap, only 3 arms show. Check opposite rotations before trusting an arm count.
- **An arm can fire a fan.** Bee shots are 4 arms of 3 bullets (`4x3`), not 12 arms: a gap more than 3x the median gap separates arms. One sprite image can also be several bullets: the wiki's bee shot is two bees.
- **Measure rotation per arm.** Assign each bullet to the arm its prediction lands nearest, but measure each step from that arm's last place, or the rate drifts. Check the rate against the user's window estimate.
- **Studies can be wrong.** Hand tags can be up to 5 frames early, and phase 3's study had the red spiral at 40°/s (footage: about 28) and the yellow ring at 8 arms (footage and user: 9).
- **Timeline phases come from the study,** not from the tool's proposed changes: the tool proposed 28 phases for the Queen's 8.
- **Windows writes CRLF.** Write report files with `newline="\n"`, or a summary near its 20,000-character cap goes over it on disk.

## Lessons from the Queen's phase 4

- **Ask the user for the facts first.** Their eye facts (first shot at 361.9 s; 20 glaives per colour as 4 groups of 5; blue fastest, yellow slowest; fixed wave directions every fight) settled more than any tuning. Ask what fires, how many, how fast relative to each other, and whether the pattern repeats every fight.
- **Compression breaks small coloured sprites into specks.** Shape matching missed the blue and red glaives; `detect.colour_objects` finds them by colour on moving pixels. A colour rule is per sprite and needs its own false-positive checks: the player's purple shots passed the blue test, the red fringe on blue glaives passed the red test, and the Queen's red damage numbers still do (a colour limit that rejected them lost red waves).
- **Review per-frame marks with the user**, not only the score: they found duplicate marks, player shots marked as glaives and marks between groups, and gave the structure to check against (at most 20 per colour, groups of 5 on an arc around the boss).
- **Measure angles on a recording whose camera does not turn.** With a turning camera only directions relative to each other are reliable; the floor grid's angle gives the arena's axes. Patterns with 4 identical fans are known only modulo 90 degrees.
- **A glaive's centre is the middle of its 2x2 block** of 2 white and 2 coloured native pixels (user). Measure fan spacing at a moment when the fan has spread and nothing overlaps it (241.633 s in the 1080p recording).
- **The boss can move while firing.** The Queen circles 0.58 tile at 121 degrees per second in phase 4; the tool's enemy tracker sees her in a fifth of the frames, so per-frame template matching was needed.
- **Measuring scripts** (floor scale, fan angles, the Queen's track and circle fit) are kept uncommitted in `tools/video/local/scripts/` of the worktree they ran in, with usage notes in its README; they are throwaway code, so check a result before trusting it.
