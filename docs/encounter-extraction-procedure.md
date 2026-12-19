# Encounter Extraction Procedure

Use this procedure to turn room and object data into a project-owned, implementation-ready encounter value sheet. It is a documentation workflow, not a new runtime tool or a requirement to copy assets or source code into the repository.

For a fight from the Exalted Sanctum extract (PR #8), follow [exalted-sanctum/porting-guide.md](exalted-sanctum/porting-guide.md) instead.

## 1. Roles And Boundary

Use two read-only roles:

1. **Extractor** inventories the room, traces behaviour, converts units, and writes the neutral value sheet.
2. **Independent checker** starts from the room/object data, not from the extractor's conclusions, and tries to falsify every count, position, event time, angle, random draw, and gameplay assumption.

The implementer receives only the approved value sheet and plan. Original room dumps, decompiled files, external paths, assets, and product names are not implementation inputs. The value sheet must stand on its own.

Use runtime observation only when static data cannot resolve a gameplay-relevant ambiguity. If an ambiguity remains, record the chosen deterministic assumption as authored; never present it as extracted fact.

## 2. Scope Filter

Before extracting values, classify each behaviour:

- **Fight-local:** positions, movement, attacks, projectile motion, cadence, collision and hit rules needed to dodge the fight.
- **Presentation-only:** sprite frames, animation, parallax, music, decorative particles.
- **Encounter-external:** start/completion flow, goals, score, exits, camera events, progression, unlocks and difficulty menus.

Record only approved scope in the implementation sheet. For a fight-only encounter, omit presentation-only and encounter-external behaviour rather than creating speculative engine systems for it.

## 3. Extraction Steps

### A. Room inventory

- Record room dimensions and the coordinate origin.
- List every gameplay instance in room order: neutral entity role, raw position, scale where gameplay-relevant, facing, and per-instance creation overrides.
- Record player and primary-entity positions.
- Distinguish unique entities from repeated instances of one role.
- Preserve exact coordinates in the raw table; do not infer symmetric spacing without checking every row.

### B. Object and inheritance graph

For each entity role:

- Trace parent defaults before subtype overrides.
- Identify creation, activation, per-frame, alarm/timer, collision, and destruction behaviour.
- Follow every timer chain until the complete repeat cycle is known.
- Separate gameplay state changes from visual state changes.
- Give each role a neutral name; original object and code-entry names stay out of the implementation sheet.

### C. Timing origin and event table

- Establish the exact time zero used by attacks and movement.
- Convert all timings with a stated steps-per-second rule.
- List first event, interval, next events, cycle length, and cap/stop condition.
- Check events sharing a timestamp. Record their dispatch order or mark the order as an authored assumption.
- Distinguish a delay measured from spawn from one measured from movement start or another event.

### D. Movement

- Record initial position, heading, speed, acceleration, start delay, turns, and repeat period.
- State whether values derive from an owner, arena centre, fixed point, or per-instance setting.
- Resolve derived values once or continuously exactly as the behaviour requires.
- Check partial first/last legs and steps crossing a turn or corner.
- Convert direction signs explicitly into the application's x-east, y-south, clockwise-angle convention.

### E. Attacks and patterns

- Decompose attacks into the smallest existing generic primitives: ring, spread, scatter, front/fixed/player/owner aim, and equal-choice selection.
- Record arm/shot count, phase, per-burst advance, emitter offset, and target at fire time.
- For simultaneous shots, do not use a random-choice wrapper; for alternative shots, do not use a simultaneous composite.
- Reuse one archetype for all instances. Add per-instance overrides only where the source actually varies an instance.

### F. Cadence and randomness

- Record fixed cooldowns, choice lists, initial delays, bursts, and ramps separately.
- For a ramp, identify continuous versus stepped change, start, interval, quantum, cap, and whether pending timers are affected.
- List every gameplay random draw in execution order, including target selection, angle selection, cooldown selection and spawn selection.
- Exclude decorative draws from a fight-only seeded port, and state that the resulting seeded stream is project-deterministic rather than an external replay format.

### G. Projectiles and hits

- Trace inherited defaults for speed, damage, lifetime/range, motion, reversal, body, hit policy and despawn.
- Convert speed with both the time and distance conversion rules.
- Record linear range from `speed * lifetime` where lifetime is the only expiration.
- Confirm whether a projectile persists, is consumed, or can hit again after accepted damage.
- Check room tile/collision data before carrying over a generic bullet-wall rule; an inherited rule with no triggering room geometry is not live encounter behaviour.

### H. Final application values

- Write both raw values and final application units where that helps verification.
- Show every formula and its units.
- Mark each final value as **extracted**, **derived**, **approved adaptation**, or **authored placeholder**.
- Reuse existing body/appearance language for placeholders and never label placeholders as measured geometry.
- Keep all implementation provenance local: `tuningSource: "encounter-sheet"` and a link to the owned value sheet.

## 4. Independent Cross-Check

The checker must independently verify:

- [ ] Room dimensions, player/primary positions, entity counts and all per-instance overrides.
- [ ] Every raw coordinate and every converted offset.
- [ ] Distances computed from exact positions, not simplified diagrams.
- [ ] Activation gates and the number of instances satisfying them.
- [ ] First events, subsequent events, partial intervals, caps and full repeat periods.
- [ ] Simultaneous-event ordering and residual travel across event boundaries.
- [ ] Angle conversion signs and at least one concrete direction per attack family.
- [ ] Projectile speed, damage conversion, lifetime/range and once-only hit behaviour.
- [ ] Random draw count and order for every pattern/cadence branch.
- [ ] No presentation or encounter-external system slipped into a fight-only scope.
- [ ] Every unknown is explicitly authored/placeholder rather than silently guessed.
- [ ] No external product, object, code-entry, asset or dump reference is needed by the implementer.

Run runtime observation only for a checked item that static data cannot settle. Record the observation and conclusion in the owned sheet without importing assets.

## 5. Neutral Value-Sheet Template

Copy these headings for the next encounter:

1. Scope And Conventions
2. Arena, Player, And Inventory
3. Exact Placement And Derived Instance Values
4. Movement Event Tables
5. Entity Attack Tables
6. Cadence And Seeded Draw Order
7. Projectile Values And Hit Rules
8. Body/Appearance Values
9. Approved Adaptations And Authored Placeholders
10. Independent Check Results
11. Implementation Acceptance Values

The acceptance section must be executable as focused simulation assertions. If a value cannot be tested or observed, it is not yet a useful implementation requirement.

## 6. Automation Policy

Do not build a general extraction framework during the first encounter. Reuse existing read-only extraction tools and this checklist. After a second encounter, compare repeated manual steps and promote automation only where it removes demonstrated errors or substantial repeated work.
