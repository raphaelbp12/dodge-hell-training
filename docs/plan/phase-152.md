# Phase 152: Detection Proof On Queen Phase 3

> Step prompts and execution records for phase 152 of [plan V52](../plan-v52.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 152.` and read that section.

This phase answers one question: can the tool find and time volleys in real footage? It needs the Queen video in `tools/video/local/videos/` and the 24 PNGs from `docs/reference/projectile-sprites/`. Both are gitignored, so a new worktree has neither; ask the user for them if they are missing.

### Step 152.1 - Configuration And Sprite Detection

Status: pending. Dependencies: none.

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

### Step 152.2 - Camera Correction And Tracks

Status: pending. Dependencies: 152.1.

**Implementation prompt**

Estimate the camera's movement and rotation between frames from the floor, ignoring detected sprites, the player and the ignore areas. The scale is fixed. The floor pattern repeats, so limit each frame's movement to less than half the pattern's period, and correct slow drift against earlier key frames. Convert detections to the fixed arena frame in tiles. Mark frames whose estimate is unreliable instead of inventing a movement.

Link detections of one family into tracks by predicted position, one to one per frame, using SciPy's assignment solver. A track may bridge a short hidden gap. Record the first and last seen frames, the fitted path and speed, and whether the end was seen, hidden or outside the play area.

**Focused checks**

Failing-first cases on plain data: straight bullets under a moving and rotating camera keep a constant arena direction; two crossing bullets keep their identities; a short gap is bridged and a long one is not; a bullet leaving the play area has no seen end. One synthetic textured floor, moved and rotated by known amounts, returns those amounts within a stated tolerance.

**Acceptance**

The tests pass. On the proof window, record the share of frames with a reliable camera estimate, and the median fitted speed of `blue-ball` tracks beside the catalog's 6 tiles/s for `blue-ball-v2`. The speed is a sanity check of scale and camera correction, not a target to tune towards.

### Step 152.3 - Volleys And The Proof Score

Status: pending. Dependencies: 152.2.

**Implementation prompt**

Group tracks of one family into a volley when their paths, extended backwards, meet at one origin at one time. The volley's time is that shared spawn time, so a bullet first seen outside the Queen's body is still timed from its spawn. Bombs have no bullet path: time them from their first visible frame, and record in this step what the footage shows of a bomb's throw.

Add a `score` command that reads the study and `app/src/game/data/projectiles.json`, maps each attack's projectile to its `appearance`, merges marks with the same family and time, and matches them one to one with the tool's volleys as the plan's Proof Target defines. Print found, missed and false counts in total and per family, the median time offset, and the video time of every miss and false volley. Exit with an error when either target is missed.

Tune detection on this window only. Never change the target, the tolerance or the study.

**Focused checks**

Failing-first cases: a ring from one origin becomes one volley; two rings 0.4 s apart become two; two families at one time stay apart; the scorer never matches one volley to two events; the phase 3 answer key has 92 events with the plan's per-family counts; a score just below either target fails.

**Acceptance**

The tests pass and the proof score is recorded with its command and full output. If both targets are met, the phase is complete. If either is missed, record the score and the main causes, mark the step `blocked` and stop for a user decision (DC-V52-13).
