"""Builds the report of a fight (plan V52, step 154.1): the data of the plan's Target Data Shapes, a short Markdown
summary for an agent, and one image of the unknown and least certain objects. Plain data in, plain data out."""

import html as htmllib
import json
import re
import statistics
from collections import Counter

import cv2
import numpy as np

SUMMARY_LIMIT = 20000
TILE = 80  # Side in pixels of one crop on the review sheet; the label takes LABEL more rows.
LABEL = 14
UNKNOWN_LISTED = 20  # Unknown groups named one by one in the summary; the count covers all.
CANNOT_SHOW = [
    "Arm counts, rotation rates and phase boundaries come from one recording; a second video is needed to confirm them.",
    "Only the recording player is followed, and only enemies with an image are named; others are `unknown`.",
    "A bullet that leaves the play area or is hidden has no lifetime; a volley with no shooter was not near any seen enemy.",
]


def escape(text) -> str:
    """Text safe to place in a Markdown line: one line, no markup, no table bars."""
    return re.sub(r"([\\`*_\[\]<>|#&])", r"\\\1", " ".join(str(text).split()))


def _confidence(reasons) -> str:
    return "low" if reasons else "high"


def _median(values):
    values = [v for v in values if v is not None]
    return statistics.median(values) if values else None


def build_report(source, phases, health, enemies, player, reports, shooters, attacks, strangers, rate, boss=None) -> dict:
    """`boss` is the name of the boss sprite (the configuration's first enemy sprite); other enemies are minions."""
    ids = {id(r): f"v{i}" for i, r in enumerate(reports)}
    volleys = [
        {"id": ids[id(r)], "sprite": r.family, "timeSeconds": r.frame / rate,
         "shooterId": None if s is None else f"e{s}", "origin": list(r.origin),
         "arms": r.arms, "perArm": r.per_arm, "anglesDegrees": [b.angle for b in r.bullets], "speedTilesPerSecond": _median(b.speed for b in r.bullets),
         "lifetimeSeconds": _median(b.lifetime for b in r.bullets), "confidence": _confidence(r.low_confidence + doubt),
         "reasons": r.low_confidence + doubt}
        for r, (s, doubt) in zip(reports, shooters)
    ]
    entities = [
        {"id": f"e{i}", "sprite": e.name, "kind": "boss" if e.name == boss else "minion",
         "firstSeconds": e.first_seen / rate, "lastSeconds": e.last_seen / rate,
         "path": [[f / rate, x, y] for f, (x, y) in zip(e.frames, e.points)]}
        for i, e in enumerate(enemies)
    ]
    if player:
        entities.append({"id": "player", "sprite": "player", "kind": "player", "firstSeconds": player[0][0] / rate,
                         "lastSeconds": player[-1][0] / rate, "path": [[f / rate, x, y] for f, x, y in player]})
    return {
        "source": source,
        "phases": [{"startSeconds": p.start, "endSeconds": p.end, "evidence": p.evidence, "confidence": p.confidence}
                   for p in phases],
        "health": [{"timeSeconds": t, "value": r.value, "max": r.maximum} for t, r in health],
        "entities": entities,
        "volleys": volleys,
        "attacks": [{"id": f"a{i}", "sprite": a.family, "volleyIds": [ids[id(v)] for v in a.volleys], "arms": a.arms, "perArm": a.per_arm,
                     "intervalSeconds": a.interval, "rotationDegreesPerSecond": a.rotation,
                     "confidence": _confidence(a.low_confidence)} for i, a in enumerate(attacks)],
        "unknowns": [{"id": f"u{i}", "firstSeconds": e.first_seen / rate, "count": len(e.frames)}
                     for i, e in enumerate(strangers)],
    }


def _arms(item) -> str:
    """Arm count, with the bullets of each arm's fan when there are several: 4x3."""
    return f"{item['arms']}x{item['perArm']}" if item["perArm"] > 1 else str(item["arms"])


def _num(value, digits=1, sign=False):
    return "-" if value is None else f"{value:{'+' if sign else ''}.{digits}f}"


def _concerns(report):
    """(time, text) of every low-confidence result."""
    items = [(p["startSeconds"], f"phase {p['startSeconds']:.1f}-{p['endSeconds']:.1f} s: {'; '.join(p['evidence'][:2])}")
             for p in report["phases"] if p["confidence"] == "low"]
    items += [(v["timeSeconds"], f"{v['sprite']} volley: {'; '.join(v['reasons'])}")
              for v in report["volleys"] if v["confidence"] == "low"]
    return sorted(items)


def _phase_section(report, number, phase, codes):
    start, end = phase["startSeconds"], phase["endSeconds"]
    vols = {v["id"]: v for v in report["volleys"]}
    names = {e["id"]: e["sprite"] for e in report["entities"]}
    values = [h["value"] for h in report["health"] if start <= h["timeSeconds"] < end]
    health = f"{max(values)} to {min(values)}" if values else "not read"
    present = Counter(e["sprite"] for e in report["entities"] if e["kind"] != "player"
                      and e["firstSeconds"] < end and e["lastSeconds"] >= start)
    lines = [f"### Phase {number}: {start:.1f}-{end:.1f} s ({phase['confidence']} confidence)", f"- health: {health}",
             "- enemies: " + (", ".join(f"{escape(n)} x{c}" for n, c in present.most_common(8)) or "none named"), "- attacks:"]
    inside = [(a, [vols[i] for i in a["volleyIds"]]) for a in report["attacks"]]
    inside = [(a, m) for a, m in inside if m and start <= m[0]["timeSeconds"] < end]
    for a, mine in inside:
        who = Counter(codes.get(names.get(v["shooterId"]), "-") for v in mine).most_common(2)
        lines.append(
            f"  - {escape(a['sprite'])}|{len(mine)}|{','.join(f'{n}x{c}' for n, c in who)}|{_arms(a)}|"
            f"{_num(a['intervalSeconds'], 2)}|{_num(a['rotationDegreesPerSecond'], 1, True)}|"
            f"{_num(_median(v['speedTilesPerSecond'] for v in mine), 1)}|"
            f"{_num(_median(v['lifetimeSeconds'] for v in mine), 2)}|{a['confidence'][0].upper()}")
    return lines


def render_summary(report, limit=SUMMARY_LIMIT, review=(0, 0)) -> str:
    """The Markdown summary, within `limit` characters; only the low-confidence list shrinks; every attack keeps its line."""
    concerns = _concerns(report)
    unknowns = report["unknowns"]
    codes = {n: f"E{i}" for i, n in enumerate(sorted({e["sprite"] for e in report["entities"] if e["kind"] != "player"}), 1)}

    def compose(kept):
        out = [f"# Fight summary: {escape(report['source']['video'])}", "",
               f"{len(report['volleys'])} volleys, {len(report['attacks'])} attacks, {len(report['entities'])} followed "
               "objects. Every value is in `fight.json`; `review.png` shows the unknown and least certain results.", "",
               "## Phases", "",
               "Attack line: sprite|volleys|shooter (code x volleys, - none)|arms (x bullets per arm)|interval s|rotation deg/s|"
               "speed tiles/s|lifetime s|confidence (H high, L low). Shooters: "
               + (", ".join(f"{c} = {escape(n)}" for n, c in codes.items()) or "none named") + ".", ""]
        for i, p in enumerate(report["phases"], 1):
            out += _phase_section(report, i, p, codes)
        out += ["", "## Low-confidence results", ""]
        out += [f"- {t:.1f} s: {escape(text)}" for t, text in concerns[:kept]]
        if kept < len(concerns):
            out.append(f"- {len(concerns) - kept} more low-confidence entries left out; fight.json has them all.")
        out += ["", "## Unknown objects", ""]
        if unknowns:
            out.append(f"{len(unknowns)} unknown groups; the first {min(len(unknowns), UNKNOWN_LISTED)}:")
            out += [f"- {u['id']}: from {u['firstSeconds']:.1f} s, {u['count']} sightings" for u in unknowns[:UNKNOWN_LISTED]]
        else:
            out.append("No unknown objects.")
        if review[1]:
            out.append(f"review.png shows {review[0]} of {review[1]} crops.")
        out += ["", "## What one video cannot show", ""] + [f"- {c}" for c in CANNOT_SHOW]
        return "\n".join(out) + "\n"

    kept = len(concerns)
    text = compose(kept)
    while len(text) > limit and kept > 0:
        kept = max(0, kept - max(1, (len(text) - limit) // 80))
        text = compose(kept)
    return text


def review_split(unknown, uncertain, capacity):
    """The crops that go on the sheet: at most half its room for unknown groups (the earliest), the rest for the
    least certain results (the earliest), so both kinds appear."""
    first = unknown[: max(capacity // 2, capacity - len(uncertain))]
    return first, uncertain[: capacity - len(first)]


def contact_sheet(crops, size):
    """One image of labelled crops in a grid within `size`; returns it and how many crops fit."""
    columns, rows = size[0] // TILE, size[1] // (TILE + LABEL)
    sheet = np.zeros((rows * (TILE + LABEL), columns * TILE, 3), np.uint8)
    shown = crops[: columns * rows]
    for i, (label, image) in enumerate(shown):
        y, x = divmod(i, columns)
        y, x = y * (TILE + LABEL), x * TILE
        sheet[y + LABEL : y + LABEL + TILE, x : x + TILE] = cv2.resize(image, (TILE, TILE), interpolation=cv2.INTER_NEAREST)
        cv2.putText(sheet, label[:12], (x + 1, y + LABEL - 3), cv2.FONT_HERSHEY_SIMPLEX, 0.3, (255, 255, 255), 1)
    return sheet, len(shown)


def _t(text) -> str:
    return htmllib.escape(str(text), quote=True)


def study_phases(boundaries, end: float) -> list[dict]:
    """The study's phases from its boundaries: sub-segments (`phase/segment`) of one phase merge into one band."""
    out = []
    for b in sorted(boundaries, key=lambda b: b["timeSeconds"]):
        name = b["segmentId"].split("/")[0]
        if out and out[-1]["name"] == name:
            continue
        if out:
            out[-1]["endSeconds"] = b["timeSeconds"]
        out.append({"name": name, "startSeconds": b["timeSeconds"], "endSeconds": end})
    return out


def render_timeline(report) -> str:
    """One self-contained HTML page (plan V52 step 154.2): inline CSS, SVG and a few lines of script, no network."""
    left, width, row = 170, 1400, 22
    volleys, entities = report["volleys"], [e for e in report["entities"] if e["kind"] == "minion"]
    end = max([1.0] + [v["timeSeconds"] for v in volleys] + [p["endSeconds"] for p in report["phases"]]
              + [h["timeSeconds"] for h in report["health"]] + [e["lastSeconds"] for e in entities])
    begin = min([end] + [v["timeSeconds"] for v in volleys] + [p["startSeconds"] for p in report["phases"]]
                + [h["timeSeconds"] for h in report["health"]])
    begin = min(begin, end - 1)
    x = lambda t: left + (t - begin) / (end - begin) * width
    url = report["source"].get("sourceUrl")
    url = url if isinstance(url, str) and url.startswith(("http://", "https://")) else None
    out, y = [], 0

    def label(text, y):
        out.append(f'<text x="4" y="{y + 15}" class="label">{_t(text)}</text>')

    study = report.get("studyPhases") or []
    if study:
        label("study phases", y)
        for i, p in enumerate(study):
            x0, x1 = x(p["startSeconds"]), x(p["endSeconds"])
            out.append(f'<rect x="{x0:.1f}" y="{y + 2}" width="{max(1, x1 - x0):.1f}" height="{row - 4}" class="study s{i % 2}">'
                       f'<title>{_t(p["name"])}: {p["startSeconds"]:.1f}-{p["endSeconds"]:.1f} s</title></rect>'
                       f'<text x="{x0 + 3:.1f}" y="{y + 15}" class="label">{_t(p["name"])}</text>')
        y += row
    label("detected changes" if study else "phases", y)
    for i, p in enumerate(report["phases"], 1):
        out.append(f'<rect x="{x(p["startSeconds"]):.1f}" y="{y + 2}" width="{max(1, x(p["endSeconds"]) - x(p["startSeconds"])):.1f}" '
                   f'height="{row - 4}" class="phase {_t(p["confidence"])}"><title>phase {i}: {p["startSeconds"]:.1f}-'
                   f'{p["endSeconds"]:.1f} s, {_t(p["confidence"])} confidence; {_t("; ".join(p["evidence"][:2]))}</title></rect>')
    y += row
    label("health", y)
    top = max([h["max"] for h in report["health"]] + [1])
    points = " ".join(f'{x(h["timeSeconds"]):.1f},{y + 2 + (row * 3 - 4) * (1 - h["value"] / top):.1f}' for h in report["health"])
    out.append(f'<polyline points="{points}" class="health"/>')
    y += row * 3
    by_sprite = {}
    for v in volleys:
        by_sprite.setdefault(v["sprite"], []).append(v)
    for sprite, group in sorted(by_sprite.items()):
        label(f"{sprite} ({len(group)})", y)
        for v in group:
            cx, cy, low = x(v["timeSeconds"]), y + row / 2, v["confidence"] == "low"
            text = f'{v["sprite"]} volley at {v["timeSeconds"]:.1f} s, {v["confidence"]} confidence'
            detail = {"id": v["id"], "sprite": v["sprite"], "time": f'{v["timeSeconds"]:.1f} s', "shooter": v["shooterId"] or "none",
                      "arms": _arms(v), "bullets": len(v["anglesDegrees"]), "speed": v["speedTilesPerSecond"], "lifetime": v["lifetimeSeconds"],
                      "confidence": v["confidence"], "reasons": "; ".join(v["reasons"]) or "none"}
            attrs = " ".join(f'data-{k}="{_t(d)}"' for k, d in detail.items())
            link = f' data-seconds="{int(v["timeSeconds"])}"' if url else ""
            shape = (f'<rect x="{cx - 4:.1f}" y="{cy - 4:.1f}" width="8" height="8"/>' if low
                     else f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="4"/>')
            out.append(f'<g class="mark{" low" if low else ""}" tabindex="0" role="button" aria-label="{_t(text)}" {attrs}{link}>'
                       f'<title>{_t(text)}</title>{shape}</g>')
        y += row
    for name in sorted({e["sprite"] for e in entities}):
        label(f"{name} present", y)
        for e in (e for e in entities if e["sprite"] == name):
            out.append(f'<rect x="{x(e["firstSeconds"]):.1f}" y="{y + 6}" width="{max(1, x(e["lastSeconds"]) - x(e["firstSeconds"])):.1f}" '
                       f'height="{row - 12}" class="present"><title>{_t(name)} {e["firstSeconds"]:.1f}-{e["lastSeconds"]:.1f} s</title></rect>')
        y += row
    ticks = "".join(f'<text x="{x(t):.1f}" y="{y + 14}" class="label">{t} s</text>'
                    for t in range(-(-int(begin) // 30) * 30, int(end) + 1, 30))
    ticks += "".join(f'<line x1="{x(p["startSeconds"]):.1f}" x2="{x(p["startSeconds"]):.1f}" y1="0" y2="{y}" class="divider"/>'
                     for p in study)
    link_js = ('var a=document.createElement("a");a.href=U+(U.indexOf("?")<0?"?":"&")+"t="+g.dataset.seconds;'
               'a.textContent="open video at this time";d.appendChild(document.createElement("br"));d.appendChild(a);') if url else ""
    script = ('var d=document.getElementById("detail"),U=' + (json.dumps(url).replace("<", "\\u003c") if url else '""') +
              ';function show(g){d.textContent=Object.keys(g.dataset).filter(function(k){return k!=="seconds"})'
              '.map(function(k){return k+": "+g.dataset[k]}).join(" | ");' + link_js +
              '}document.querySelectorAll(".mark").forEach(function(g){g.addEventListener("click",function(){show(g)});'
              'g.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();show(g)}})});')
    css = ("body{font:13px sans-serif;margin:8px}.label{font-size:11px;fill:#333}.mark circle{fill:#1a6}.mark rect{fill:#c40}"
           ".mark:focus,.mark:hover{outline:2px solid #05f}.phase{fill:#cde;stroke:#678}.phase.low{stroke-dasharray:4 2;fill:#eee}"
           ".study.s0{fill:#fde7b0}.study.s1{fill:#cfe3f7}.divider{stroke:#888;stroke-dasharray:3 3}"
           ".health{fill:none;stroke:#a22;stroke-width:1.5}.present{fill:#9bd}#detail{position:sticky;top:0;background:#ffd;padding:6px;min-height:1.5em}")
    return (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Fight timeline: {_t(report["source"]["video"])}</title>'
            f'<style>{css}</style></head><body><h1>Fight timeline: {_t(report["source"]["video"])}</h1>'
            f'<p>Circles are high confidence, squares low confidence. Select a mark (click, or Tab and Enter) for details. Read-only.</p>'
            f'<div id="detail" aria-live="polite">No volley selected.</div>'
            f'<svg width="{left + width + 40}" height="{y + 24}" role="group" aria-label="timeline">{"".join(out)}{ticks}</svg>'
            f'<script>{script}</script></body></html>\n')
