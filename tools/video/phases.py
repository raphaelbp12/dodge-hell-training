"""Proposes phase changes from evidence only (plan V52 step 153.4). Plain data: times are video seconds."""

from collections import defaultdict
from dataclasses import dataclass

from health import Reading

# Longest gap in seconds between volleys of one family that are still one run of that attack.
ATTACK_GAP = 4.0
# Fewest volleys of a family that make a run: fewer is a stray volley, not an attack.
MIN_RUN = 3
# Health that falls by less than this over at least STALL_SECONDS has stopped falling. 1,000 is what a `K` reading rounds to.
STALL_DROP = 1000
STALL_SECONDS = 3.0
# A new bar colour counts when it stays this many seconds.
COLOUR_HOLD = 1.0
# Evidence closer together than this many seconds is one phase change.
MERGE_SECONDS = 3.0


@dataclass(frozen=True)
class Phase:
    start: float
    end: float
    evidence: list[str]
    confidence: str  # "high" with two kinds of evidence, "low" with one.


def attack_changes(volleys: list[tuple[str, float]]) -> list[tuple[float, str]]:
    """Times at which a run of volleys of one family starts or ends."""
    by_family = defaultdict(list)
    for family, t in sorted(volleys, key=lambda v: v[1]):
        by_family[family].append(t)
    changes = []
    for family, times in by_family.items():
        runs, run = [], [times[0]]
        for t in times[1:]:
            if t - run[-1] > ATTACK_GAP:
                runs.append(run)
                run = []
            run.append(t)
        runs.append(run)
        for run in runs:
            if len(run) >= MIN_RUN:
                changes += [(run[0], f"{family} starts"), (run[-1], f"{family} ends")]
    return sorted(changes)


def stalls(health: list[tuple[float, Reading]]) -> list[tuple[float, str]]:
    """Start times of stretches of at least STALL_SECONDS in which health did not fall."""
    found, i = [], 0
    while i < len(health):
        j = i
        while j + 1 < len(health) and health[i][1].value - health[j + 1][1].value < STALL_DROP:
            j += 1
        if health[j][0] - health[i][0] >= STALL_SECONDS:
            found.append((health[i][0], "health stops falling"))
            i = j + 1
        else:
            i += 1
    return found


def colour_changes(colours: list[tuple[float, str | None]]) -> list[tuple[float, str]]:
    """Times at which the bar colour changed to one that stayed for COLOUR_HOLD seconds."""
    named = [(t, c) for t, c in colours if c is not None]
    found, current = [], named[0][1] if named else None
    for i, (t, colour) in enumerate(named):
        if colour == current:
            continue
        later = [c for u, c in named[i:] if u - t <= COLOUR_HOLD]
        if later and all(c == colour for c in later) and named[i:][-1][0] - t >= COLOUR_HOLD:
            found.append((t, f"bar {current} to {colour}"))
            current = colour
    return found


def propose_phases(start: float, end: float, evidence: dict[str, list[tuple[float, str]]]) -> list[Phase]:
    """Phases of the fight, split where evidence of any kind clusters; no authored knowledge of any fight."""
    events = sorted((t, kind, what) for kind, items in evidence.items() for t, what in items if start < t < end)
    clusters = []
    for event in events:
        if clusters and event[0] - clusters[-1][-1][0] <= MERGE_SECONDS:
            clusters[-1].append(event)
        else:
            clusters.append([event])
    phases, previous = [], (start, ["start of the fight"], "high")
    for cluster in clusters:
        phases.append(Phase(previous[0], cluster[0][0], previous[1], previous[2]))
        kinds = {kind for _, kind, _ in cluster}
        previous = (cluster[0][0], [f"{kind}: {what} at {t:.2f} s" for t, kind, what in cluster], "high" if len(kinds) > 1 else "low")
    phases.append(Phase(previous[0], end, previous[1], previous[2]))
    return phases


def one_phase(start: float, end: float, proposed: list[Phase]) -> list[Phase]:
    """A run's range as one phase, when the user chose the range to cover one phase (DC-V52-15); the changes the tool
    proposes inside it stay as evidence."""
    inside = [f"tool proposed a change at {p.start:.1f} s: {'; '.join(p.evidence[:2])}" for p in proposed if start < p.start < end]
    return [Phase(start, end, ["one phase, chosen by the run's range", *inside], "high")]


# Farthest in seconds a proposed change may be from a recorded boundary and still match it.
MATCH_SECONDS = 5.0


def match_boundaries(recorded: list[float], proposed: list[float], limit: float = MATCH_SECONDS) -> list[tuple[float, float | None]]:
    """Each recorded boundary with the proposed change matched to it, nearest pairs first, or None."""
    pairs = sorted((abs(r - p), r, p) for r in recorded for p in proposed if abs(r - p) <= limit)
    matched, used = {}, set()
    for _, r, p in pairs:
        if r not in matched and p not in used:
            matched[r] = p
            used.add(p)
    return [(r, matched.get(r)) for r in recorded]
