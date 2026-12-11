# Plan V52: Local Video Fight Extraction

Phases 152-154. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what these phases build and why. It is not authorization to implement them by itself.

A local Python tool reads a recorded fight and reports what happened in it: every bullet and bomb volley, the enemies that fired them, the boss's health and phases, and the player's path. The tool does all the pixel work, so an agent reads a short text summary and one image instead of video frames. The tool never ships with the game, and the game never reads its output.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): reusable process.
- The user's answers to questions 1-7 in this brainstorm (2026-12-10).
- The reference video, `https://www.youtube.com/watch?v=TFclwuPtC94`: 1280 x 720, 30 fps, 16,971 frames, fight from about 301 s. It is not committed (plan V8, T17).
- [The approved Queen study](killer-bee-queen-study-TFclwuPtC94.json): the answer key. The user approved it as correct on 2026-11-18 ([mechanics](mechanics.md)).
- [The projectile appearance source](projectile-appearance-source.md) and the gitignored PNGs in `docs/reference/projectile-sprites/`: 24 bullet and bomb images.
- [The geometry source](killer-bee-queen-geometry-source.md): an 8 x 8 ball is 0.889 tile wide, which gives the video's pixels per tile.

Six still frames were inspected during planning (312, 348, 378, 415, 440 and 505 s). They show a health number at a fixed place, a player at a nearly fixed place and a camera that rotates. No detection was run on the footage, so whether detection works is unknown until phase 152.

**RealmEye access.** On 2026-12-10, `curl` received a "This page requires JavaScript" page instead of the wiki page, also with the exact command recorded in [the Queen source extract](killer-bee-queen-source.md), which had worked on 2026-10-27. The user reports that saving the page from the browser does not work either. Image files still download with `curl`: `caT4rO5.png` matched the SHA-256 recorded in phase 41. An agent therefore reads pages in the user's own Chrome and downloads only the images with `curl` (DC-V52-6). The tool itself never fetches RealmEye.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V51](plan-v51.md) | 148-151 | O3: Celestial planning; the last plan before this one. V52 does not depend on it. |

The tagger at `app/src/research/` records volley times by hand. It does not read pixels, and V52 does not change it.

## Confirmed Design

Stated as a delta against the current repository:

- A new `tools/video/` folder holds a Python command-line tool. Nothing under `app/` changes.
- The tool takes one per-video configuration file and one folder of named sprite images.
- It finds sprites, removes camera movement and rotation, follows each object from its first to its last visible frame, and groups bullets into volleys.
- It reports timing, arm count, angles, rotation, speed and lifetime, and links each volley to the enemy that fired it.
- It also reports the paths of the boss, minions and recording player, the boss's health and the phase changes.
- Its output is a JSON data file, a Markdown summary, one image of unknown and uncertain objects, and a local HTML timeline.
- Uncertain results stay in the report, marked low confidence with a video time.
- Phase 152 is a proof on 18 seconds of footage. Nothing after it starts unless the proof passes.

## Recorded User Decisions - 2026-12-10

- **DC-V52-1. Queen video first.** It is the only footage with an approved answer key. (Question 1a.)
- **DC-V52-2. Measure timing and geometry.** Timing, angles, speed and lifetime are measured. This promotes the measurements described in D19 and D20 of [the deferred register](deferred-work.md) for this tool only; the tagger extensions they describe stay deferred. (Question 2a.)
- **DC-V52-3. The whole fight.** Bullets, bombs, boss movement, phase changes, minions, boss health and player movement. Chosen over the smaller bullets-and-boss scope. (Question 3b.)
- **DC-V52-4. Standalone report.** No study file and no tagger import. (Question 4b.)
- **DC-V52-5. Enemy images come from RealmEye.** The user names, or links to, any image that cannot be found. (Question 5a.) On 2026-12-10 the user added that minion images are not collected from a list, because the fight has more minions than any list holds: the user names a minion from a close-up when needed.
- **DC-V52-7. Summary, JSON and HTML.** The HTML page is a visual timeline for the user. Chosen over Markdown and JSON alone. (Question 6b.)
- **DC-V52-8. Uncertain results are marked, not corrected.** There is no corrections file. (Question 7a.)

These defaults were shown to the user, who did not object:

- **DC-V52-9. Location.** Python in `tools/video/`, outside `app/`.
- **DC-V52-10. Git.** Code and its tests are committed. Videos, sprites and reports stay local.
- **DC-V52-11. Shooter.** Each volley is linked to the enemy it came from, or marked unknown.
- **DC-V52-12. One player.** Only the person recording is followed.
- **DC-V52-13. A failed proof stops the plan.** The user decides what happens next.

The user decided these after the first draft, which had proposed saved pages:

- **DC-V52-6. Claude in Chrome.** An agent reads RealmEye pages through the official Claude in Chrome extension, in the user's own browser. It is used only to find enemy names and image addresses, a few pages per fight; the images are then downloaded with `curl`.
- **DC-V52-15. One phase at a time (2026-12-11).** The tool is run and reviewed on one phase at a time, not the whole fight. This narrows DC-V52-3: the whole-fight run of step 153.4 stays as a record, but no later step needs one. The user also stated that the Killer Bee Queen dies at 512.333 s, after which only minions remain, so the `killer-bee-queen` tracks at about 525-563 s are minions matched against the Queen's image.
- **DC-V52-14. Own worktree.** Every phase is implemented in a git worktree separate from the main checkout. Git does not copy ignored files into a worktree, so the video and sprites are copied into its `tools/video/local/` by hand.

## Proof Target

The proof covers the study's phase 3, from 340.833 s to 358.833 s. The last marks sit exactly on the end of that range, so the tool reads 2 frames beyond it. The 128 marks are 92 distinct events, because the two blue spirals share one sprite and the same 36 times:

| Sprite family | Distinct volley times |
| ------------- | --------------------- |
| `blue-ball` | 36 (two tracks share each time) |
| `red-ball` | 36 |
| `yellow-ball` | 6 |
| `white-bomb` | 6 |
| `bee-shot` | 5 |
| `red-glaive` | 3 |

An event is found when the tool reports a volley of the same family within 2 frames (66.7 ms at 30 fps), matched one to one. The proof passes when both hold:

- at least 90% of the events are found, which is 83 of 92;
- at most 10% of the volleys the tool reports in the window match no event.

The score is also printed per family, because the two common families could hide a family that is never found. The target is never changed to make a run pass.

The study's arm counts and rotation rates are authored, not measured, so they are compared for information and are not part of the score.

## Architecture

- **Language and packages.** Python 3 with `opencv-python-headless`, `numpy` and `scipy`, pinned in `tools/video/requirements.txt`. Tests use the standard library's `unittest`. No machine-learning model, OCR package or web framework.
- **Stages.** Video to per-frame detections, to camera-corrected tracks, to volleys, to a report. Pixel work stays in the detection and camera stages; everything after them is plain data and is tested without a video.
- **Cache.** Detections are written to disk, so changing a later stage does not decode the video again.
- **Boundary.** The tool reads the study and the projectile catalog as JSON for scoring only. Nothing in `app/` imports from `tools/`, and the running game never reads a report.
- **Local data.** `tools/video/local/` is gitignored and holds videos, sprites, caches and reports.
- **Agent cost.** An agent reads only the summary and the review image. It never opens video frames, the cache or the full JSON file in bulk. The summary is at most 20,000 characters, roughly 5,000 tokens.

## Target Data Shapes

The per-video configuration, one committed JSON file per video. Rectangles are `[x, y, width, height]` in video pixels:

```json
{
  "video": "local/videos/queen.mp4",
  "sourceUrl": "https://www.youtube.com/watch?v=TFclwuPtC94",
  "startSeconds": 301.0,
  "endSeconds": 565.7,
  "playArea": [0, 0, 1040, 720],
  "ignoreAreas": [],
  "playerAnchor": [520, 445],
  "healthText": [835, 25, 150, 33],
  "pixelsPerTile": null
}
```

The rectangles and anchor above were read by eye from one frame. Step 152.1 measures them, and it measures `pixelsPerTile` from the ball sprites.

The report's JSON file. Times are seconds from the start of the video. Positions are tiles in a fixed arena frame, x east and y south in the first frame's camera orientation, and angles are clockwise degrees in that frame:

```ts
type Confidence = "high" | "low";
type Report = {
  source: { video: string; sourceUrl: string | null; frameRate: number; pixelsPerTile: number };
  phases: { startSeconds: number; endSeconds: number; evidence: string[]; confidence: Confidence }[];
  health: { timeSeconds: number; value: number; max: number }[];
  entities: { id: string; sprite: string; kind: "boss" | "minion" | "player";
    firstSeconds: number; lastSeconds: number; path: [number, number, number][] }[]; // time, x, y
  volleys: { id: string; sprite: string; timeSeconds: number; shooterId: string | null;
    origin: [number, number]; anglesDegrees: number[]; speedTilesPerSecond: number | null;
    lifetimeSeconds: number | null; confidence: Confidence; reasons: string[] }[];
  attacks: { id: string; sprite: string; volleyIds: string[]; arms: number;
    intervalSeconds: number | null; rotationDegreesPerSecond: number | null; confidence: Confidence }[];
  unknowns: { id: string; firstSeconds: number; count: number }[];
};
```

A value the footage does not show is `null`, never a guess. A bullet that leaves the play area or is hidden at its end has no lifetime.

## Approved Scope And Review Gates

In scope: DC-V52-1 through DC-V52-14.

Out of scope: any change under `app/`; a study file or tagger import (D72); a corrections file; fetching RealmEye or any other site from the tool; other players; damage values, condition effects and random-versus-fixed claims, which one video cannot show; live capture; a trained model; and writing monster data from a report. Using a report to change gameplay is a separate approved change.

Just Dodge footage may be used only to study general mechanics, not to copy a level.

Review gates:

- A focused failing test precedes each testable behaviour. Tests build small synthetic frames or plain data; no test needs the video or third-party images.
- Tests run from the repository root with `python -m unittest discover -s tools/video`. `npm run verify` is not needed, because nothing under `app/` changes, and the tool is not added to CI.
- Phase 152 ends at the proof. A miss on either target stops the plan for a user decision (DC-V52-13).
- Detection settings are tuned on phase 3 only. Phases 1, 2 and 4-7 hold the study's other 476 marks and are scored once the settings are final, so their score shows how well the tool works on footage it was not tuned on. Phase 8 has no marks and cannot be scored.
- Every reported score comes from a run whose command and output are recorded in the step.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 152 | Detection Proof On Queen Phase 3 | complete | none |
| 153 | Full Fight Extraction | complete | 152 passed |
| 154 | Report And Timeline | complete | 153 |

## Phase 152: Detection Proof On Queen Phase 3

Status: complete. Dependencies: none. Finds and times volleys in 18 seconds of footage and scores them against the study. [Phase 152 record](plan-archive/phase-152.md).

Outcome: the proof passed with 88 of 92 events found (95.7%) and 1 false volley (1.1%), on the window used for tuning. After fixes from the user's review of four frames it passes with 87 found (94.6%) and 2 false (2.2%).

- 152.1 Configuration And Sprite Detection - complete. Sprites are found by palette and shape at a measured 35.1 pixels per tile.
- 152.2 Camera Correction And Tracks - complete. 542 of 543 frames have a reliable camera; measured speeds are 5% below the catalog.
- 152.3 Volleys And The Proof Score - complete. Both proof targets are met.

## Phase 153: Full Fight Extraction

Status: complete. Dependencies: phase 152 passed. Adds geometry, enemies, the player, health and phase changes over the whole fight. [Phase 153 record](plan-archive/phase-153.md).

Outcome: after the user's review of phase 3, every attack there matches the study or the user's own count; the red spiral (about 28 deg/s, not 40) and the yellow ring (9 arms, not 8) correct the study and are recorded in D73. The proof score is 88 found and 1 false. The tool is reviewed one phase at a time (DC-V52-15).

- 153.1 Volley Geometry And Attacks - complete. Attacks are grouped with arms, bullets per arm, interval and rotation; overlapping spirals of one sprite are fitted together.
- 153.2 Enemy Images From RealmEye - complete. Only the Queen has an image; every minion stays `unknown`.
- 153.3 Enemy And Player Paths - complete. In phase 3 the Queen's and the player's paths stay inside the arena; the whole fight's false Queen tracks after 525 s are minions, because the Queen dies at 512.333 s.
- 153.4 Boss Health And Phase Changes - complete. The whole fight ran in 11,332 s; volleys found per untuned study phase range from 10% to 90%, and 12 of 14 boundaries have a proposed change within 5 s.

## Phase 154: Report And Timeline

Status: complete. Dependencies: phase 153. Writes the files an agent and the user read. [Phase 154 record](plan-archive/phase-154.md).

- 154.1 JSON, Summary And Review Image - complete. One `run` command writes `fight.json`, a 19,997-character `summary.md` and `review.png` in about 8 minutes from the cache.
- 154.2 HTML Timeline - complete. The page shows the study's phases and every volley; the user found it readable but not very useful.
