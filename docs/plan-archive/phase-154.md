# Phase 154: Report And Timeline

> Step prompts and execution records for phase 154 of [plan V52](../plan-v52.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 154.` and read that section.

### Step 154.1 - JSON, Summary And Review Image

Status: complete. Dependencies: 153.4.

**Implementation prompt**

Add one `run` command that performs every stage for a configuration and writes the report folder under `tools/video/local/reports/`: `fight.json` in the plan's Target Data Shapes, `summary.md` and `review.png` (DC-V52-7).

The summary is for an agent or a person who has not seen the video. For each phase it gives the time range, the health range, the enemies present and one line per attack: sprite, shooter, arms, interval, rotation, speed, lifetime and confidence. It then lists low-confidence results with their reason and video time (DC-V52-8), the unknown objects, and what one video cannot show. Keep it within 20,000 characters. When it would be longer, shorten the low-confidence list first and state how many entries were left out and that `fight.json` has them all.

The review image is one sheet of at most 1280 x 720 with a labelled crop of each unknown group, then of the least certain results.

Write `tools/video/README.md`: install, get a video, collect enemy images with Claude in Chrome, write a configuration, run and score. State that an agent reads only `summary.md` and `review.png`, and queries `fight.json` for single values.

**Focused checks**

Failing-first cases: the JSON keeps `null` for values not seen; a long fight stays within the character limit and states what was left out; a fight with no unknown objects; text from a file name or page is escaped in the Markdown.

**Acceptance**

The tests pass. A full Queen run writes all three files, and the step records the summary's character count and the run's duration. An agent that has read only the summary and review image answers these from them: which attacks fire in phase 3, how often, and from whom.

**Execution record**

- Added `tools/video/report.py` (report data, summary, contact sheet), `tools/video/test_report.py` (7 tests, each seen failing first: the module did not exist), a `run` command in `extract.py` (with `find_enemies`, `read_phases` and `crop_at` pulled out of existing code, no behaviour change), and a README section. No cache-key file, sprite or `queen.json` changed.
- Command: `python tools/video/extract.py run tools/video/queen.json`. Duration 8 min 16 s; detection came from the cache in 5.1 s (the rest is the health read and crops). Output: 585 volleys, 303 attacks, 82 entities, 188 unknown. `summary.md` is 19,997 characters (rerun after the second review fix, detection from the cache in 5.2 s); `fight.json` 1.3 MB; `review.png` shows 56 unknown groups (the earliest) and 56 least certain results (the earliest low-confidence volleys), 112 of 380 candidates.
- Choices: attacks are grouped within each proposed phase; a volley's shooter is its nearest enemy with an image, else `null` (unknown groups are never a shooter id); the review sheet gives unknown groups at most half its room, the rest to the least certain results (`review_split`); the boss is the configuration's first `enemySprites` entry. Shortening rule: when over 20,000 characters only the low-confidence list shrinks (its last line states how many entries were left out and that `fight.json` has them all); every phase keeps one line per attack (303 over 28 phases), in a fixed-column format (`sprite|volleys|shooter code x count|arms|interval s|rotation deg/s|speed tiles/s|lifetime s|H/L`) with a one-time legend, and every section is always present. Review finding: the first version also halved attack lines per phase; removed. The Queen run keeps 35 low-confidence lines (169 left out). 4 tests were added across the step's rounds; the last one (`test_every_attack_keeps_its_line_within_the_limit`) was run against the old code first and failed on behaviour (108 of 303 attack lines present); the earlier tests failed only as an import error.
- Answer from `summary.md` and `review.png` alone. Phase 3 (340.833-358.833 s) spans summary phases 7 (340.8-344.6 s), 8 (344.6-356.8 s) and 9 (356.8-376.6 s). Shooter: the Killer Bee Queen (E1) for nearly every volley (two Queens present, three in phase 9); a few volleys have no shooter (`-`). Attacks, from the lines `red-ball|28|E1x26,-x2|2|0.41|+27.9|5.2|1.52|L` (2 arms, every 0.41 s, rotating +27.9 deg/s), `blue-ball|14|E1x13,-x1|12|0.82|+0.2|5.7|1.36|L` (12 arms every 0.82 s), `blue-ball|8|E1x7,-x1|6|1.63|+0.0|...` and `blue-ball|8|E1x8|3|1.63|+3.8|...` (6 and 3 arms every 1.63 s), `yellow-ball|5|E1x4,-x1|9|2.54|...` (9 arms every 2.5 s), `bee-shot|2|-x1,E1x1|10|6.10|...` and `bee-shot|2|E1x2|11|6.09|...` (10-11 arms every 6.1 s), `white-bomb|2|-x1,E1x1|3|9.70|...` and `white-bomb|2|E1x2|4|3.24|...` (3-4 arms every 3.2-9.7 s), and `red-glaive|2|E1x2|0|6.01|...` in phase 8 plus `red-glaive|3|E1x3|0|2.27|...` in phase 9 (and `red-glaive|1|-x1|0|...` in phase 7). Phase 9 adds red-ball 5 (H), blue-ball 3 at 0.81 s with 12 arms, and many yellow-glaive single volleys. All lines are low confidence except one red-ball. `review.png` shows only unknown groups and uncertain volleys, none labelled as a firing enemy.

### Step 154.2 - HTML Timeline

Status: complete. Dependencies: 154.1.

**Implementation prompt**

Write `timeline.html` into the report folder from the same data (DC-V52-7). It is one self-contained file with inline CSS and SVG that opens from disk, with no server, package or network request. It shows one time axis with the phases, the health curve, one row per attack with a mark per volley, and a row per minion's presence. Selecting a volley shows its details.

Low-confidence results differ by shape as well as colour. Each has its video time, which links to that moment when the configuration has a YouTube `sourceUrl`. The page only displays results; it has no editing controls (DC-V52-8). Escape every value that comes from a file or a page. Marks are reachable by keyboard and have text labels.

**Focused checks**

Failing-first cases: the number of marks equals the number of volleys; a name containing HTML is shown as text; a configuration without a `sourceUrl` has no links; the file references no external resource.

**Acceptance**

The tests pass. The Queen's page opens from disk, and the user confirms that it is readable.

**Execution record (step 7)**

- Command: `python tools/video/extract.py run tools/video/queen.json` (detection from the cache; it also rewrites `fight.json`, `summary.md`, `review.png`). Page: `tools/video/local/reports/queen/timeline.html`, 311,993 bytes, 585 marks against 585 volleys, no `src=`, the only `http` is the configuration's `sourceUrl`.
- Choices: one row per attack sprite (not one per attack: 303 rows), one mark per volley; low confidence is a square, high a circle; minion presence rows exist but the Queen run has no named minion; the video link is added only when `sourceUrl` starts with http(s).
- Tests: `tools/video/test_timeline.py`, seen failing first (import error), then passing; whole suite 118 tests OK.
- 2026-12-11: the user confirmed that the page is readable, and added that it is not very useful to them.
- 2026-12-11, after the user found the 28 detected phases unreadable and asked for the study's phases: the timeline's top row is now the approved study's 8 phases (`study_phases`, sub-segments merged), with a dashed divider at each through every row, and the tool's own proposals are a second row labelled "detected changes". This is display only: phase detection still reads no study (step 153.4), and `fight.json` gains a `studyPhases` list. The time axis now starts at the fight's first event instead of 0 s, with a label every 30 s. Three tests added in `test_timeline.py`, seen failing first (an `ImportError` for `study_phases` and a missing study band); whole suite OK. The Queen's page was regenerated from the existing `fight.json` without rerunning the stages.
