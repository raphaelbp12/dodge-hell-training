# Phase 154: Report And Timeline

> Step prompts and execution records for phase 154 of [plan V52](../plan-v52.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 154.` and read that section.

### Step 154.1 - JSON, Summary And Review Image

Status: pending. Dependencies: 153.4.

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
- Command: `python tools/video/extract.py run tools/video/queen.json`. Duration 8 min 16 s; detection came from the cache in 5.1 s (the rest is the health read and crops). Output: 585 volleys, 303 attacks, 82 entities, 188 unknown. `summary.md` is 17,555 characters (rerun after review fixes, detection from the cache in 5.2 s); `fight.json` 1.3 MB; `review.png` shows 56 unknown groups (the earliest) and 56 least certain results (the earliest low-confidence volleys), 112 of 380 candidates.
- Choices: attacks are grouped within each proposed phase; a volley's shooter is its nearest enemy with an image, else `null` (unknown groups are never a shooter id); the review sheet gives unknown groups at most half its room, the rest to the least certain results (`review_split`); the boss is the configuration's first `enemySprites` entry. Shortening rule: when over 20,000 characters the low-confidence list shrinks first (the line states how many were left out), then each phase keeps fewer attack lines, halving the count until it fits (each phase states how many were left out); every section is always present and no line is cut. The Queen run kept 0 low-confidence lines (204 left out). 3 tests added, each failing first only as an import error (the fix was written before the tests were run against it).
- Answer from `summary.md` and `review.png` alone. Study phase 3 (340.8-358.8 s) spans proposed phases 7-9. Attacks (volleys, all from the Killer Bee Queen except 1-2 with no shooter): red-ball 28 (2 arms, every 0.41 s, rotating +27.9 deg/s), blue-ball in three groups of 14, 8 and 8 (12 arms every 0.82 s; 6 arms and 3 arms every 1.63 s), yellow-ball 5 (9 arms, every 2.5 s), bee-shot 4 (10-11 arms, every 6.1 s), white-bomb 4 (3-4 arms, every 3.2-9.7 s), red-glaive 3 (no speed or arms). Almost all attack lines are low confidence. Every shooter is the Queen; two Queen entities are present, no minion was named, and `review.png` shows only unknown groups, none labelled as a firing enemy.

### Step 154.2 - HTML Timeline

Status: pending. Dependencies: 154.1.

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
- Pending: the user's confirmation that the page is readable.
