"""Convert Exalted Sanctum projectiles (object XML) into projectiles.json entries.

    python -I tools/exalted-sanctum/convert_shot.py <objects.xml> "<object id>" <projectile id> [...] [--mirrored]

The motion maths is written from the game's rules, not copied from its client:
speed/10 tiles per second, lifetime in ms, a shot that turns or circles is
polar around its launch point (see docs for the formula). Launch angle is 0,
+x east, +y south, as in the app.
"""

import json
import math
import os
import sys
import xml.etree.ElementTree as ET

STEP = 1 / 60  # the app's fixed step, seconds
FIT_TOLERANCE_TILES = 0.05
DEVIATION_BOUND_TILES = 0.02  # app MAXIMUM_PATH_DEVIATION_TILES
EPS = 5e-5  # below this a rounded 4-decimal value counts as zero
DERIVATIVE_SECONDS = 1e-4
SNAPSHOT = "Exalted Sanctum snapshot 2026-12-18"
MIN_FINAL_SPEED = 0.05  # the app needs a final speed above zero

CONDITIONS = {
    "slowed": "slowed", "curse": "cursed", "sick": "sick", "bleeding": "bleeding",
    "exposed": "exposed", "armorbroken": "armorBroken", "paralyzed": "paralyzed",
    "quiet": "quiet", "silenced": "silenced", "dazed": "dazed", "weak": "weak",
    "unstable": "unstable", "confused": "confused",
}


class Refused(Exception):
    """This shot cannot be converted; the message says why."""


def warn(message):
    print(message, file=sys.stderr)


def r(value, digits=4):
    value = round(value, digits)
    return int(value) if value == int(value) else value


def rad(degrees):
    return math.radians(degrees)


def ramp(accel, target, start):
    """(total change, time to reach it) of a rate `accel` that stops at `target`."""
    change = (max(target, start) if accel > 0 else min(target, start)) - start
    return change, change / accel


class Shot:
    def __init__(self, element, mirrored=False):
        # The client waves with phase pi for odd bullet ids (ProjectilePath.Position): the mirror image.
        self.mirrored = mirrored

        def f(name, default=0.0):
            return float(element.findtext(name, default))

        self.tags = {child.tag for child in element}
        self.life = f("LifetimeMS", 1000)
        self.v0 = int(f("Speed", 100)) / 10
        self.amp, self.freq = f("Amplitude"), f("Frequency", 1)
        self.accel, self.accel_delay = f("Acceleration") / 10, f("AccelerationDelay") / 1000
        self.clamp = max(f("SpeedClamp"), 0) / 10
        self.turn, self.turn_delay = rad(f("TurnRate")), f("TurnRateDelay") / 1000
        self.turn_acc, self.turn_acc_delay = f("TurnAcceleration"), f("TurnAccelerationDelay") / 1000
        self.turn_clamp = rad(f("TurnClamp"))
        self.circle_delay = f("CircleTurnDelay")
        self.has_turn, self.has_circle = self.turn != 0, self.circle_delay != 0
        self.circle = self.turn if self.has_turn and self.has_circle else rad(f("CircleTurnAngle"))
        default_stop = self.circle_delay if self.has_circle else self.life
        self.stop = f("TurnStopTime") or default_stop
        self.has_stop = abs(self.stop - default_stop) > 1e-9


def distance(s, ms):
    t = ms / 1000
    d = t * s.v0
    if s.accel and t >= s.accel_delay:
        ta = t - s.accel_delay
        change, tc = ramp(s.accel, s.clamp, s.v0)
        d += 0.5 * tc * change + (ta - tc) * change if ta > tc else 0.5 * s.accel * ta * ta
    return d


def turn_at(s, ms, past_stop):
    """Bearing change (radians) of a turning shot at `ms`."""
    if not past_stop and ms > s.stop:
        return 0.0
    t, since = ms / 1000, ms
    if s.turn_delay:
        if t < s.turn_delay:
            return 0.0
        since = ms - s.turn_delay * 1000
    swept = s.turn / s.stop * since
    if not s.turn_acc or t < s.turn_acc_delay:
        return swept
    t2 = t - s.turn_acc_delay
    change, tc = ramp(s.turn_acc, s.turn_clamp, s.turn)
    return swept + (0.5 * tc * change + (t2 - tc) * change if t2 > tc else 0.5 * s.turn_acc * t2 * t2)


def position(s, ms):
    """Tiles (x, y) from the launch point at `ms`, launch angle 0."""
    if s.has_turn and s.has_circle and ms >= s.circle_delay:
        d, a = distance(s, s.circle_delay), s.circle / s.stop * ms
    elif s.has_turn:
        d = distance(s, ms)
        if s.has_stop and ms >= s.stop:  # flies straight on along the direction it had
            d0, a0 = distance(s, s.stop), turn_at(s, s.stop, True)
            nx, ny = d0 * math.cos(a0), d0 * math.sin(a0)
            d1, a1 = distance(s, s.stop + 16), turn_at(s, s.stop + 16, True)
            a = math.atan2(d1 * math.sin(a1) - ny, d1 * math.cos(a1) - nx)
            return nx + (d - d0) * math.cos(a), ny + (d - d0) * math.sin(a)
        a = turn_at(s, ms, False)
    elif s.has_circle:
        if ms >= s.circle_delay:
            d, a = distance(s, s.circle_delay), s.circle / s.stop * (ms - s.circle_delay)
        else:
            d, a = distance(s, ms), 0.0
    else:
        d, a = distance(s, ms), 0.0
        if s.amp:  # sideways wave: Amplitude * sin(phase + age / life * Frequency * 2 pi), +y is clockwise
            phase = math.pi if s.mirrored else 0.0
            return d, s.amp * math.sin(phase + ms / max(s.life, 1) * s.freq * 2 * math.pi)
    return d * math.cos(a), d * math.sin(a)


# ---- fitting the true curve with `path` legs ----


def true_pos(s, seconds):
    return position(s, min(max(seconds, 0), s.life / 1000) * 1000)


def sample(s, k, side, last):
    """(heading degrees, speed) of the true curve at step k, one-sided at kinks."""
    t, h = k * STEP, DERIVATIVE_SECONDS
    a, b = {"fwd": (t, t + h), "bwd": (t - h, t), "mid": (t - h, t + h)}[side]
    (x0, y0), (x1, y1) = true_pos(s, a), true_pos(s, b)
    vx, vy = (x1 - x0) / (b - a), (y1 - y0) / (b - a)
    speed = math.hypot(vx, vy)
    return (math.degrees(math.atan2(vy, vx)) if speed > 1e-6 else last), speed


def wrap180(degrees):
    return (degrees + 180) % 360 - 180


def build_legs(s, n, kinks, launch=0.0, v_start=None):
    """Legs in a frame turned by `launch` degrees; the first leg starts at `v_start` (default: the launch speed)."""
    v_start = s.v0 if v_start is None else v_start
    legs, heading, speed, prev = [], 0.0, r(v_start), 0.0
    for lo, hi in zip(kinks, kinks[1:]):
        cuts = sorted({lo + round(i * (hi - lo) / n) for i in range(n + 1)})
        for a, b in zip(cuts, cuts[1:]):
            if a == 0:
                start, sp_start = 0.0, v_start
            else:
                h, sp_start = sample(s, a, "fwd" if a in kinks else "mid", prev)
                start = prev + wrap180(h - launch - prev)
            prev = start
            for k in range(a + 1, b + 1):
                h, sp_end = sample(s, k, "bwd" if k == b and b in kinks else "mid", prev)
                prev += wrap180(h - launch - prev)
            seconds = round((b - a) * STEP, 10)
            leg = {"seconds": r(seconds, 10)}
            jump = wrap180(start - heading)
            if abs(jump) >= EPS and a != 0:
                leg["turnDegrees"] = r(jump)
                heading += r(jump)
            rate = r((prev - start) / seconds)
            if abs(rate) >= EPS:
                leg["turnRateDegreesPerSecond"] = rate
                heading += rate * seconds
            if a != 0 and abs(r(sp_start) - speed) >= EPS:
                leg["speedTilesPerSecond"] = speed = r(sp_start)
            if abs(r(sp_end) - speed) >= EPS:
                leg["endSpeedTilesPerSecond"] = speed = r(sp_end)
            legs.append(leg)
    return legs


def path_points(legs, v0, ages):
    """Positions of a `path` shot at the ascending `ages`: the app's leg maths."""
    x = y = heading = 0.0
    speed, t0, out = v0, 0.0, []
    for leg in legs:
        heading += rad(leg.get("turnDegrees", 0))
        speed = leg.get("speedTilesPerSecond", speed)
        end = leg.get("endSpeedTilesPerSecond", speed)
        w, seconds = rad(leg.get("turnRateDegreesPerSecond", 0)), leg["seconds"]
        acc = (end - speed) / seconds

        def at(u):
            if w == 0:
                dist = speed * u + acc * u * u / 2
                return x + math.cos(heading) * dist, y + math.sin(heading) * dist

            def anti(t):
                ang, sp = heading + w * t, speed + acc * t
                return (sp * math.sin(ang) / w + acc * math.cos(ang) / (w * w),
                        -sp * math.cos(ang) / w + acc * math.sin(ang) / (w * w))

            (ex, ey), (bx, by) = anti(u), anti(0)
            return x + ex - bx, y + ey - by

        while len(out) < len(ages) and ages[len(out)] <= t0 + seconds + 1e-9:
            out.append(at(ages[len(out)] - t0))
        x, y = at(seconds)
        heading += w * seconds
        speed, t0 = end, t0 + seconds
    return out + [(x, y)] * (len(ages) - len(out))


def kink_times(s):
    times = []
    if s.accel:
        times += [s.accel_delay, s.accel_delay + ramp(s.accel, s.clamp, s.v0)[1]]
    if s.has_turn:
        times += [s.turn_delay, s.stop / 1000]
        if s.turn_acc:
            times += [s.turn_acc_delay, s.turn_acc_delay + ramp(s.turn_acc, s.turn_clamp, s.turn)[1]]
    if s.has_circle:
        times.append(s.circle_delay / 1000)
    return times


def fit_path(s):
    """(legs, worst error in tiles, launch heading in degrees, launch speed). A wave starts along its tangent."""
    launch, v_start = 0.0, s.v0
    if s.amp:
        launch, v_start = sample(s, 0, "fwd", 0.0)
    turn = rad(-launch)
    total = round(s.life / 1000 / STEP)
    kinks = sorted({0, total} | {k for k in (round(t / STEP) for t in kink_times(s)) if 0 < k < total})
    ages = [k * STEP for k in range(total + 1)]
    truth = [(x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn))
             for x, y in (true_pos(s, t) for t in ages)]
    for n in range(1, max(b - a for a, b in zip(kinks, kinks[1:])) + 1):
        legs = build_legs(s, n, kinks, launch, v_start)
        error = max(math.dist(p, q) for p, q in zip(path_points(legs, r(v_start), ages), truth))
        if error <= FIT_TOLERANCE_TILES:
            return legs, error, launch, v_start
    raise Refused(f"path fit never came within {FIT_TOLERANCE_TILES} tiles (best {error:.4f})")


# ---- one projectile ----


def motion_of(s, name):
    """(speedTilesPerSecond, motion) for the shot."""
    unsupported = sorted(s.tags & {"Wavy", "Parametric", "Laser"})
    curved = s.has_turn or s.has_circle
    if s.amp and (curved or "Boomerang" in s.tags):
        unsupported += ["Amplitude"] + sorted(s.tags & {"Boomerang", "TurnRate", "CircleTurnDelay"})
    elif s.mirrored and not s.amp:
        raise Refused("nothing to mirror: the shot has no Amplitude")
    elif "Boomerang" in s.tags and not s.has_circle and (s.has_turn or s.accel):
        unsupported += ["Boomerang"] + sorted(s.tags & {"Acceleration", "TurnRate"})
    if unsupported:
        raise Refused("unsupported tags: " + ", ".join(unsupported))
    life, v0 = s.life / 1000, r(s.v0)
    if curved or (s.amp and (s.accel or s.mirrored)):
        legs, error, launch, v_start = fit_path(s)
        warn(f"{name}: path, {len(legs)} legs, max fit error {error:.4f} tiles")
        if launch:
            warn(f"{name}: launch heading {launch:+.1f} degrees from the volley's angle: add it to the attack's heading")
        v0 = speed = r(v_start)
        for leg in legs:
            speed = leg.get("speedTilesPerSecond", speed)
            end = leg.get("endSpeedTilesPerSecond", speed)
            sagitta = max(speed, end) * STEP * rad(abs(leg.get("turnRateDegreesPerSecond", 0))) * STEP / 8
            if sagitta > DEVIATION_BOUND_TILES:
                warn(f"{name}: WARNING a leg deviates {sagitta:.4f} tiles per step, over the app's {DEVIATION_BOUND_TILES} bound")
            speed = end
        return v0, {"kind": "path", "legs": legs}
    steps = round(life / STEP)
    if s.v0 == 0 and (not s.accel or s.accel_delay >= life):  # it stands still: `path` needs one moving leg
        return 0, {"kind": "path", "legs": [{"seconds": r(steps * STEP, 10), "endSpeedTilesPerSecond": 0.001}]}
    reach = r(distance(s, s.life))
    change = ramp(s.accel, s.clamp, s.v0)[0] if s.accel else 0
    if "Boomerang" in s.tags:
        return v0, {"kind": "boomerang", "reversalAgeSeconds": r(life / 2), "lifetimeSeconds": r(life)}
    if s.amp:
        sagitta = abs(s.amp) * (2 * math.pi * s.freq / life) ** 2 * STEP * STEP / 2
        if sagitta > DEVIATION_BOUND_TILES:
            warn(f"{name}: WARNING the wave deviates {sagitta:.4f} tiles per step, over the app's {DEVIATION_BOUND_TILES} bound")
        return v0, {"kind": "wavy", "rangeTiles": reach, "amplitudeTiles": r(s.amp), "frequencyHz": r(s.freq / life)}
    if change and s.accel_delay < life:
        final = s.v0 + change
        if final <= 0:  # `accelerating` ends when the shot stops; `path` keeps it standing until its life is over
            ramp_steps = round(ramp(s.accel, s.clamp, s.v0)[1] / STEP)
            delay_steps = round(s.accel_delay / STEP)
            legs = [{"seconds": r(delay_steps * STEP, 10)}] if delay_steps else []
            legs.append({"seconds": r(min(ramp_steps, steps - delay_steps) * STEP, 10), "endSpeedTilesPerSecond": 0})
            if steps - delay_steps - ramp_steps > 0:
                legs.append({"seconds": r((steps - delay_steps - ramp_steps) * STEP, 10)})
            return v0, {"kind": "path", "legs": legs}
        return v0, {"kind": "accelerating", "rangeTiles": reach, "delaySeconds": r(s.accel_delay),
                    "accelerationTilesPerSecondSquared": r(abs(s.accel)), "finalSpeedTilesPerSecond": r(final)}
    return v0, {"kind": "linear", "rangeTiles": reach}


def conditions_of(element, name):
    out = []
    for effect in element.findall("ConditionEffect"):
        label = (effect.text or "").strip()
        key = CONDITIONS.get(label.lower().replace(" ", ""))
        if effect.get("target") == "1":
            warn(f"{name}: skipped {label} (target 1, pet only)")
        elif key is None:
            warn(f"{name}: skipped {label} (no condition key in the app)")
        else:
            entry = {"key": key, "seconds": r(float(effect.get("duration", 0)))}
            if key == "bleeding":
                entry["tickDamageHp"] = 20  # our convention
            out.append(entry)
    return out


def convert(element, object_id, projectile_id, file_name, mirrored=False):
    name = f"{object_id.lower().replace(' ', '-')}-{projectile_id}" + ("-mirrored" if mirrored else "")
    speed, motion = motion_of(Shot(element, mirrored), name)
    damage = element.findtext("Damage")
    if damage is None:
        damage = element.findtext("MinDamage")
        warn(f"{name}: no Damage, used MinDamage {damage}")
    elif element.find("MinDamage") is not None:
        warn(f"{name}: has MinDamage/MaxDamage as well as Damage; used Damage")
    return name, {
        "source": f"{SNAPSHOT}, {file_name}, {object_id} projectile {projectile_id}",
        "damageHp": r(float(damage)),
        "speedTilesPerSecond": speed,
        "armorPiercing": element.find("ArmorPiercing") is not None,
        "conditions": conditions_of(element, name),
        "appearance": "TODO",
        "expiration": "lifetime-only",
        "hitPolicy": "once-per-shard",
        "motion": motion,
    }


def main(argv):
    if len(argv) < 4:
        warn('usage: convert_shot.py <objects.xml> "<object id>" <projectile id> [...]')
        return 2
    mirrored = "--mirrored" in argv
    argv = [a for a in argv if a != "--mirrored"]
    path, object_id, wanted = argv[1], argv[2], argv[3:]
    with open(path, encoding="utf-8-sig") as handle:
        text = handle.read()
    if "<!DOCTYPE" in text.upper() or "<!ENTITY" in text.upper():
        warn("refusing a file with a DOCTYPE or ENTITY declaration")
        return 2
    root = ET.fromstring(text)
    objects = {}
    for obj in root.iter("Object"):
        objects.setdefault(obj.get("id"), obj)
    if object_id not in objects:
        warn(f"unknown object {object_id!r}; objects with projectiles: "
             + ", ".join(sorted(k for k, v in objects.items() if v.find("Projectile") is not None)))
        return 1
    shots = {p.get("id", "0"): p for p in objects[object_id].findall("Projectile")}
    missing = [i for i in wanted if i not in shots]
    if missing:
        warn(f"unknown projectile id(s) {missing} in {object_id!r}; ids that exist: " + ", ".join(shots))
        return 1
    result, failed = {}, False
    for projectile_id in wanted:
        try:
            name, entry = convert(shots[projectile_id], object_id, projectile_id, os.path.basename(path), mirrored)
            result[name] = entry
        except (Refused, ValueError) as error:
            warn(f"{object_id} projectile {projectile_id}: {error}")
            failed = True
    print(json.dumps(result, indent=2))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
