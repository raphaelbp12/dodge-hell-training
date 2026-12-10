# Phase 152: Detection Proof On Queen Phase 3

> Step prompts and execution records for phase 152 of [plan V52](../plan-v52.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 152.` and read that section.

This phase answers one question: can the tool find and time volleys in real footage? It needs the Queen video in `tools/video/local/videos/` and the 24 PNGs from `docs/reference/projectile-sprites/`. Both are gitignored, so a new worktree has neither; ask the user for them if they are missing.

### Step 152.1 - Configuration And Sprite Detection

Status: complete. Dependencies: none.

**Implementation prompt**

Create `tools/video/` with `requirements.txt` (pinned `opencv-python-headless`, `numpy`, `scipy`) and add `/tools/video/local/` to `.gitignore` (DC-V52-9, DC-V52-10). Load the per-video configuration described in the plan's Target Data Shapes, and reject a missing file, a rectangle outside the frame or an end before the start with a message that names the field.

Write the Queen's configuration. Measure its rectangles and player anchor from the video. Measure `pixelsPerTile` from isolated ball sprites, using the recorded 0.889 tile per 8 x 8 ball, and record the sample count and spread in this step.

Detect sprites in each frame of the play area. A sprite is one named PNG: reduce a wiki upscale to its native grid, then scale it to the video. Find candidates by palette colour, then confirm them by shape over rotation, because bullets turn with their direction and with the camera. Each detection holds its frame, sprite family, pixel position, angle and match score. Keep moving candidates that match no sprite as `unknown`. Exclude the configured ignore areas.

Write the detections to a cache under `tools/video/local/`, keyed by the video, configuration, sprites and detection settings, so later stages never decode the video again.

Every threshold is a named constant with its unit and the reason for its value.

**Focused checks**

Failing-first `unittest` cases on synthetic frames drawn in the test: one sprite at a known place and angle; two sprites of the same shape in different colours; two overlapping sprites; a blurred sprite on a background of similar colour; a frame with no sprite; each invalid configuration. A changed setting must not reuse an old cache.

**Acceptance**

The tests pass. A run over 340.833-358.833 s completes and prints its duration and a detection count per family. One review image of at most 1280 x 720 with detections drawn on it shows boxes on visible red, blue and yellow balls.

**Execution record - 2026-12-10**

- **Files.** `config.py`, `sprites.py`, `detect.py`, `pipeline.py` (workers and cache), `extract.py` (command line), `queen.json`, `requirements.txt` and their tests, all in `tools/video/`.
- **Scale.** `pixelsPerTile` is 35.1: the median of 171 fits of red and blue balls in 15 frames. The 10th and 90th percentiles are 34.2 and 36.0, and the fit's step is 0.9. A one-time script outside the repository made the fits; the tool has no command for it.
- **Rectangles and anchor.** The play area's right edge is at x = 1040, as configured. The player's health bar is centred at x = 519 with its top at y = 464, which agrees with the configured anchor (520, 445) to one pixel in x. The vertical anchor and the health text rectangle were checked by eye only.
- **Sizes.** Yellow balls are drawn at about 0.84 of the size of red and blue balls, so every sprite is matched at both sizes.
- **Bombs.** The wiki's bomb image is an icon of the trail and not a sprite in the footage. Bombs are found as a trail of their pure colour with a measured width, length and area.
- **Cache.** The key covers the bytes of the video, the configuration, the sprites and the modules that hold the settings, so any changed setting makes a new cache.
- **Run.** `python tools/video/extract.py detect tools/video/queen.json --start 340.833 --end 358.833 --review 345.367`. The uncached run took 197.9 s with 6 workers. Detections: blue-ball 5,656; unknown 2,752; yellow-ball 2,608; red-ball 2,331; red-stinger-small 877; white-bomb 837; bee-shot 638; blue-stinger-small 146; yellow-stinger-small 63; hive-spiral-shot 33; 21 in six other families. Phase 3 has no stingers or hive shots, so those are false detections; none becomes a volley.
- **Review image.** 1280 x 720, with boxes on every clearly visible red, blue and yellow ball. A red ball partly under the Queen is boxed as `unknown`, and bee shots are found only in part.

### Step 152.2 - Camera Correction And Tracks

Status: complete. Dependencies: 152.1.

**Implementation prompt**

Estimate the camera's movement and rotation between frames from the floor, ignoring detected sprites, the player and the ignore areas. The scale is fixed. The floor pattern repeats, so limit each frame's movement to less than half the pattern's period, and correct slow drift against earlier key frames. Convert detections to the fixed arena frame in tiles. Mark frames whose estimate is unreliable instead of inventing a movement.

Link detections of one family into tracks by predicted position, one to one per frame, using SciPy's assignment solver. A track may bridge a short hidden gap. Record the first and last seen frames, the fitted path and speed, and whether the end was seen, hidden or outside the play area.

**Focused checks**

Failing-first cases on plain data: straight bullets under a moving and rotating camera keep a constant arena direction; two crossing bullets keep their identities; a short gap is bridged and a long one is not; a bullet leaving the play area has no seen end. One synthetic textured floor, moved and rotated by known amounts, returns those amounts within a stated tolerance.

**Acceptance**

The tests pass. On the proof window, record the share of frames with a reliable camera estimate, and the median fitted speed of `blue-ball` tracks beside the catalog's 6 tiles/s for `blue-ball-v2`. The speed is a sanity check of scale and camera correction, not a target to tune towards.

**Execution record - 2026-12-10**

- **Files.** `camera.py`, `tracks.py` and their tests. The synthetic floor returns known turns within 0.1 degree and movements within 0.5 pixel.
- **Camera.** 542 of 543 frames (99.8%) have a reliable estimate. Frame 10452 is marked unreliable: the camera turned while the player moved about half a tile, which is the limit for one frame.
- **Known limit.** After lost frames the allowed movement grows with their number. On a floor that only repeats, a movement of more than half a tile cannot be told from a shorter one; in this footage the arena's outline decides it.
- **Speed.** The median `blue-ball` track moves at 5.70 tiles/s beside the catalog's 6. Red balls (5.22 beside 5.5), yellow balls (4.27 beside 4.5) and bee shots (4.75 beside 5) are low by the same 5%, which points to one common scale or time factor. Nothing was tuned towards these values, and the cause is not known. Phase 153's speeds and distances will carry the same error until it is found.

### Step 152.3 - Volleys And The Proof Score

Status: complete. Dependencies: 152.2.

**Implementation prompt**

Group tracks of one family into a volley when their paths, extended backwards, meet at one origin at one time. The volley's time is that shared spawn time, so a bullet first seen outside the Queen's body is still timed from its spawn. Bombs have no bullet path: time them from their first visible frame, and record in this step what the footage shows of a bomb's throw.

Add a `score` command that reads the study and `app/src/game/data/projectiles.json`, maps each attack's projectile to its `appearance`, merges marks with the same family and time, and matches them one to one with the tool's volleys as the plan's Proof Target defines. Print found, missed and false counts in total and per family, the median time offset, and the video time of every miss and false volley. Exit with an error when either target is missed.

Tune detection on this window only. Never change the target, the tolerance or the study.

**Focused checks**

Failing-first cases: a ring from one origin becomes one volley; two rings 0.4 s apart become two; two families at one time stay apart; the scorer never matches one volley to two events; the phase 3 answer key has 92 events with the plan's per-family counts; a score just below either target fails.

**Acceptance**

The tests pass and the proof score is recorded with its command and full output. If both targets are met, the phase is complete. If either is missed, record the score and the main causes, mark the step `blocked` and stop for a user decision (DC-V52-13).

**Execution record - 2026-12-10**

Both targets are met. `python -m unittest discover -s tools/video` passes with 53 tests. The proof command and its full output, with exit code 0:

```text
> python tools/video/extract.py score tools/video/queen.json --start 340.833 --end 358.833
frames 10225-10767: 0.3 s from the cache
reliable camera: 542 of 543 frames
family                 events  found missed  false
bee-shot                    5      5      0      0
blue-ball                  36     35      1      0
red-ball                   36     34      2      0
red-glaive                  3      3      0      0
white-bomb                  6      5      1      1
yellow-ball                 6      6      0      0
total                      92     88      4      1
median offset: -33.3 ms
found 95.7% (target at least 90%)
false 1.1% of reported volleys (target at most 10%)
missed: white-bomb at 357.567 s
missed: red-ball at 358.433 s
missed: blue-ball at 358.833 s
missed: red-ball at 358.833 s
false: white-bomb at 357.733 s
PASSED
```

- **Tuned on this window.** The first score was 82 found and 17 false; the settings and rules were then changed over several runs on the same 18 seconds, as the step allows. The score is therefore not evidence for other footage. Phase 153 scores the phases that were not used for tuning.
- **The misses.** The two events at 358.833 s are on the last frames that the tool reads, so no path exists yet. The red pair at 358.433 s has too few sightings before the end of the window. The bomb at 357.567 s is reported 5 frames later, at 357.733 s, and is also the one false volley: the footage shows no bomb colour at the Queen until then. The study was not changed.
- **A bomb's throw.** Small white squares appear at the Queen and grow into four trails, about 90 degrees apart, that move outwards for about a second. On the screen the trails cover different distances in the same time, which fits an arc drawn above the floor, so extending them backwards gives a wrong time. The throw is timed from the first frame that shows the bomb's colour at the Queen without a break.
- **Rules beyond the prompt.** Each has a test:
  - A pair of paths counts only at the origin of a volley with three or more paths.
  - A single long path counts when it passes within 0.15 tile of such an origin, because the other bullet can be covered.
  - Bullets of one volley have the same speed within 20%.
  - The 60 overlapping glaives of a wave are not told apart. Weak matches that form a ring growing at one speed from a known origin are one volley.
  - `unknown` objects are never volleys; the report's data shape lists them separately.
- **Scorer rounding.** The study stores times rounded to a microsecond, so an offset of exactly 2 frames could read as slightly more. The scorer allows that microsecond. The tolerance is still 2 frames.

**Follow-up record - 2026-12-10: review of four frames by the user**

The user checked review images of frames 10361, 10373, 10379 and 10560 and reported these errors, each fixed with a test that failed first:

- **Bee shots missed.** Each bee burst is four groups of three `bee-shot` sprites (one sprite is two bees), 0.8 sprite apart; later frames show each group splitting into three. The video blurs the sprite's small black and white cells, so real uncovered shots score 0.42-0.59 while nothing in 67 frames without bee shots scores above 0.38. `FINE_SPRITE_SCORES` counts 0.42 as the detection score for `bee-shot`. The search also missed shots between close neighbours: rotations are now drawn every 10 degrees instead of 15, the first pass uses every second sample point instead of every fourth, the three best rotations of each candidate are refined instead of one, and candidate peaks may be a quarter of a sprite apart instead of half. On 43 frames of bursts this finds 293 of 302 shots that an exhaustive search finds, against 122 before.
- **Bee wings read as a white bomb.** When another sprite shares a bomb's colour (white: bee wings, yellow balls), at least 10% of a trail's pixels must be within 10 per channel of the pure colour. Merged bee wings reach 12%; about 90% of white trails in frames without bee shots exceed 11%. Red and blue bombs share their colour with no sprite, so the rule does not apply to them.
- **A bomb trail missed late in its throw.** The longest accepted trail is now 1.6 tiles instead of 1.2; frame 10379 has a real trail 1.43 tiles long. A short faint trail at the end of a throw in the same frame is still missed.
- **The void boxed as an unknown object.** The game sometimes skips a wall block for one frame. A pixel whose brightest channel is below 30 can no longer be part of a moving object; this removed 13 of 2,752 unknown objects.
- **Stingers on the Queen's body and on the player's pet.** Phase 3 shows no stinger sprite. By the user's decision, `queen.json` gains `spriteSets`: time ranges with the sprites a person saw in them. Phase 3 lists its six sprites from `docs/killer-bee-queen-observations.md`. Frames outside every range still search all sprites.

Not fixed: balls more than half covered by another ball score below the limit in single frames (a blue ball under a red one in 10379 scores 0.49, a yellow one 0.43); tracking spans such gaps.

`python -m unittest discover -s tools/video` passes with 59 tests. The proof still passes, with one miss and one false volley more than before:

```text
> python tools/video/extract.py score tools/video/queen.json --start 340.833 --end 358.833
frames 10225-10767: 128.4 s
reliable camera: 542 of 543 frames
family                 events  found missed  false
bee-shot                    5      5      0      0
blue-ball                  36     35      1      0
red-ball                   36     34      2      0
red-glaive                  3      3      0      0
white-bomb                  6      4      2      2
yellow-ball                 6      6      0      0
total                      92     87      5      2
median offset: -33.3 ms
found 94.6% (target at least 90%)
false 2.2% of reported volleys (target at most 10%)
missed: white-bomb at 344.667 s
missed: white-bomb at 357.567 s
missed: red-ball at 358.433 s
missed: blue-ball at 358.833 s
missed: red-ball at 358.833 s
false: white-bomb at 344.800 s
false: white-bomb at 357.733 s
PASSED
```

- **The new miss.** The bomb thrown at 344.667 s is reported 4 frames late. It is thrown during the phase change, while the Queen's body is grey and white, one frame after the first bee burst. The trail's first frames are too thin for the trail limits, as before. The shape that started the track at 344.800 s is the trail merged with bee wings, only 6% pure white, which the new rule rejects. Lowering the rule enough to keep it would readmit about half of the bee-wing shapes, so it was left.
- **Cost.** With all 22 sprites, the finer search takes about 3.6 s per frame in one worker, against about 2.2 s before. The phase 3 list searches 6 sprites, so the uncached window took 128.4 s with 6 workers, against 197.9 s before. Frames outside every sprite set pay the full cost.
