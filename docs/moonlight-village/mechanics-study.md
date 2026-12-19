# Moonlight Village Mechanics Study

This study lists the encounters of ROTMG's Moonlight Village, describes in our own words what each asks of the player, compares every mechanic with this game's engine, and ranks original encounters that train the same skills. It is a source of skills, not of content: nothing here is a plan to reproduce a fight, and no name, art, layout, sequence, timing or value from the real fights goes into an encounter of ours.

Kitsune Umi is already in the game and Orrery is its original, so neither is studied again here. See [the Orrery differences guide](../orrery/differences-from-the-reference-fight.md) and the Kitsune Umi section of [mechanics.md](../mechanics.md).

## Sources

All pages were read on 2026-12-18 in the owner's browser through Claude in Chrome. The short tags are used as citations below.

| Tag | Page | State of the page |
| --- | ---- | ----------------- |
| [V] | `https://www.realmeye.com/wiki/moonlight-village` | marked work in progress |
| [G] | `https://www.realmeye.com/wiki/sage-genji` | marked work in progress |
| [K] | `https://www.realmeye.com/wiki/drummer-kaguya` | |
| [M] | `https://www.realmeye.com/wiki/dancer-miko` | |
| [P] | `https://www.realmeye.com/wiki/moonlight-village-guide` | a player guide from 2023; its sections on Kaguya, Miko and the finale are unfinished |
| [F] | `https://www.realmeye.com/wiki/ethereal-fog` | |

What these pages do not say, and this study therefore marks **unknown** rather than guessing: how often any attack fires, how many shots most attacks have, where emitters stand, the lantern's radius and speed, how long a phase lasts, and the size of the arena. No footage was studied. The folder `extracted-exalted-sanctum` was not opened beyond listing its root, so nothing here comes from it.

## Encounters

| Encounter | Kind | In this study |
| --------- | ---- | ------------- |
| Sage Genji [G] | boss | yes |
| Drummer Kaguya [K] | boss | yes |
| Dancer Miko [M] | boss | yes |
| The three lantern warm-ups of the tutorial street [V] | optional, no boss | yes |
| Tutorial Skip [V] | hidden, optional, no boss | yes |
| Kitsune Umi, and the harder form the village page calls Umi, Goddess of Revelry [V] | hidden boss | no: already in the game, with Orrery as its original |

Not encounters, so not studied further [V]: the Challenge Gate bell (a permanent modifier), Leisurely mode (an easier run), the fishing minigame and the village's non-player characters. Dancers already beaten come back as helpers in the hidden boss's fight.

## Rules The Three Bosses Share

- The three bosses are met in random order. The first has the fewest phases, the second more, and the third adds a long closing phase [V] [P].
- No boss has health to empty. Every phase is a meter that fills by itself and fills faster when the player does what the phase asks [V] [P].
- A **damage phase** fills faster while the boss is being hit. It combines one random main attack with one random secondary attack, without repeats [V] [P].
- A **lantern phase** makes the boss invulnerable. The player stays close to a moving lantern. It brightens the longer somebody stays, and then speeds the meter, heals slowly and removes Bleeding [V] [P].
- During a lantern phase each boss also puts its own lasting conditions on the player; the closing phase uses all of them [V] [G] [K] [M].
- After each lantern phase the player gets a few seconds of fast healing [V].
- The arena is a square. The fog around it hurts, ignores defence and stops healing [F].
- Most shots ignore defence [G] [K] [M]. The skill in all three fights is long, precise movement in a small space while a moving safe place decides where that space is [P].
- The closing phase has four named stages. The last one fires faster [G] [K] [M].

## Sage Genji

**What the player must do, and the skill.** Read walls of shots that arrive from one side, pick the gap early, and do it again from another side while staying near the lantern. The skill is **choosing a gap early on alternating axes**.

**Shots** [G]

- Walls with gaps, crossing the arena straight or diagonally. After the boss reaches one of four compass points, thick walls come from the opposite side and a loose barrage comes the other way.
- Rings that leave the boss, rings whose openings come at regular intervals, and rings that close in on the boss's position.
- A large central emitter whose bubbles fly out and then circle.
- Vertical rain, side waves that converge, and bursts from the edges that speed up.
- Warned clusters that burst outward into spinning rings with two openings each, then appear somewhere else.
- Aimed three-way shots, dense at times.

**Movement and helpers** [G]. The boss chases the player, circles, walks between four compass points, or follows a diamond path while leaving shots that stand still. It launches three moving emitters that spread out and fire in four directions as they go. Turrets stand on the outer edge or at the compass points.

**Phases.** Start and end: the shared meter. Length: unknown. In the closing phase a horizontal safe band slides up and down through a full arena of shots, with waves running along it and the lantern moving slowly back and forth [G].

**Hazards and warnings** [G]. Random floor blasts are shown as red circles before they land. A border of shots narrows the arena in one lantern phase. The guide says touching the boss is lethal in another [P]. Conditions: Silenced during lantern phases [V] [G].

**Unknown:** every rate, count, position, wall speed and warning time.

## Drummer Kaguya

**What the player must do, and the skill.** Watch warned strikes land in an order, remember the order, and stand where a strike has just been. The skill is **reading a rhythm of warnings while the open part of the arena changes shape**.

**Shots** [K]

- Strikes that sweep sideways and reverse, lines of blasts that snake across the floor, and grids.
- Strikes that each release four shots, in an X or a plus.
- Spinning rings that close in on the boss with two moving openings.
- Lines that fly straight and then bend apart after a distance, and groups of arrow-shaped shots that converge.
- Shots that turn after a delay or stop turning, and shots that come back along a curve.
- Slow wheels that leave a trail of shots standing still.

**Movement and helpers** [K]. The boss spins at the centre, circles, paces, or walks between points and attacks at each stop. Three drums orbit it or stand on the rim and fire rings outward or inward.

**Phases.** Start and end: the shared meter. Length: unknown. In the closing phase the boss stops at each of three orbiting drums to play it, every stop triggers warned strikes, ring counts rise, and the lantern slows while the boss plays [K].

**Hazards and warnings** [K]. Streams of shots cut the arena to a triangle whose direction changes after a warning, seal its bottom half, or fence a ring. The lantern moves clockwise, or back and forth in the open strip. Conditions: Pet Stasis during lantern phases [V] [K].

**Unknown:** every rate, count, position and warning time.

## Dancer Miko

**What the player must do, and the skill.** Predict where a shot that curves and slows will end up, and move through shots that cross each other. The skill is **tracking curved, slowing shots**.

**Shots** [M]

- Petals that curve while they slow, fired in pairs so their paths cross, and a dense spiral of them.
- A four-pointed star of petals that flies out and then turns round the boss as one rigid shape.
- Two rings with the player between them; the outer ring's shots later speed away.
- Leaves that change direction sharply near the centre.
- Falling shots that slow down, waving shots, and slow spears that spiral in from the edges.
- Petals that stand still behind the boss and later fan out.

**Movement and helpers** [M]. The boss circles or follows the player. Flowers stand at the corners or orbit in two rings that turn opposite ways, each firing rings that converge round itself. Other flowers drift down leaving trails.

**Phases.** Start and end: the shared meter. Length: unknown. In the closing phase short pulsing rings, corner flowers and three-way shots build up, and corner flowers cover whole quarters of the arena in turn with nearly harmless shots that cause Bleeding, which the lantern cures [M].

**Hazards and warnings** [M]. Corners or edges are sealed by shots; corner spreads are warned. The lantern stands at the centre, moves clockwise, or stays near the rim. Conditions: Sick and Drought during lantern phases [V] [M]. The page says this boss prevents every form of healing in those phases [M], while the village page says lanterns heal [V]. Whether the lantern still heals in this fight is therefore unknown.

**Unknown:** every rate, count, position and warning time.

## Lantern Warm-Ups And Tutorial Skip

The three warm-ups teach the player to stay beside a moving lantern under light fire. The hidden, harder one sends three flames that fire inward at a lantern circling clockwise [V]. The skill is **keeping pace with a moving safe place**. Shot details and timings are unknown. These share their skill with every lantern phase, so they get no boss of their own.

## Comparison With The Engine

Checked against `app/src/game/config/encounter/types.ts`, the validators and the modules under `app/src/game/simulation/` at commit `d3cf229`.

### Group A: JSON Only

| Mechanic | Bosses | Field |
| -------- | ------ | ----- |
| Straight, waving and constantly turning shots | all | projectile `motion` `linear`, `wavy`, `turning` |
| Shots that speed up, slow down, or stand still and then go | all | `motion` `accelerating`, with speed 0 and `delaySeconds` for the wait |
| Rings, spirals, rings with openings | all | pattern `ring`, `gapSectorsDegrees`, `clockwiseDegreesPerSecond`, `perBurstAdvanceDegrees` |
| Rings that converge on their centre | all | `ring` with `emitterRadiusTiles` and `shotHeadingOffsetDegrees` |
| Aimed spreads and three-way shots | all | pattern `spread`, `aim: "player"` |
| Random floor blasts shown before they land | Genji, Kaguya | a `bomb` with `rangeTiles` 0 and `volleyOrigins.selection: "random"` |
| Blasts in a fixed order (sweeping, snaking, grids) | Kaguya | the same bomb with origins taken in order |
| Walls with random gaps, random rain | all | `volleyOrigins.randomSets` |
| A warning before a burst | all | `volleyOrigins.warningSeconds` |
| Orbiting or rim helpers | Kaguya, Miko | phase `spawns` with `orbit` or `stationary` movement |
| A safe place near a moving object that speeds the meter | all | `surviveZone` and `exitAfterClockSeconds` |
| Dangerous contact in one phase only | Genji | phase `contactDamageHp` |
| Faster fire near the end | all | `cooldownRamp`, `cooldownStepRamp` |
| Conditions that last the whole fight | none exactly | encounter `permanentConditions` |

### Group B: Combinations

| Mechanic | Bosses | How |
| -------- | ------ | --- |
| A border, lane, triangle or sealed edge of shots | all | hidden stationary enemies that fire lines or turning shots, spawned per phase |
| A safe band that slides | Genji | two hidden posts on parallel `waypoint-loop` paths, each firing a line |
| A strike that releases shots | Kaguya | a bomb attack and a ring attack on the same ordered origins, the second delayed by the bomb's travel time |
| Moving emitters and trails | all | minions with `waypoint-loop` and `despawnAfterSeconds`; or a moving boss firing standing shots |
| Two rings turning opposite ways, criss-cross spirals | Miko | two attacks with opposite rates |
| Stages inside a phase | all | `marks`, `initialDelaySeconds` and ramps |
| Fog outside the arena | all | the arena's own wall; the player cannot leave |

### Group C: Engine Changes

Checked as missing: no existing field or combination produces these.

| # | Mechanic | Bosses | Smallest change | Files | Benchmark hot path |
| - | -------- | ------ | --------------- | ----- | ------------------ |
| C1 | One shot whose flight has several parts: curves while slowing, bends after a delay, flies out and then circles, stops turning, curves back | 3 of 3 | one motion kind, `path`: an ordered list of legs, each with a duration, an instant turn, a turn rate and a speed change | `encounter/types.ts`, `validate/projectile.ts`, `encounter/validate-attack.ts`, a new `simulation/path-motion.ts`, `simulation/projectiles.ts`, `research/previewModel.ts` | yes, `projectiles.ts` |
| C2 | A boss or lantern that walks between points and stops at each, with attacks tied to the stop | 2 of 3 (Genji, Kaguya) | let `move-to-point` name any point, not only the arena centre; existing sub-phases then give the order, the stops and the attack timing | `encounter/types.ts`, `validate/movement.ts`, `encounter/validate.ts`, `simulation/movement.ts` | yes, `movement.ts` |
| C3 | The meter fills faster while the boss is hit, on a boss with no health | 3 of 3 | a phase field, `strikeClockMultiplier`, read by the existing survive clock | `encounter/types.ts`, `authored.ts`, both validators, `simulation/survive-zone.ts`, `combat.ts`, `simulation.ts`, `state.ts`, `phaser/view.ts` | yes, `simulation.ts` and `combat.ts` |
| C4 | The lantern heals and cures Bleeding | 3 of 3 | two optional fields on `surviveZone` | `encounter/types.ts`, `validate/encounter-data.ts`, `encounter/validate.ts`, `simulation/health.ts`, `conditions.ts`, `simulation.ts` | yes, `simulation.ts` |
| C5 | Lasting conditions in some phases only | 3 of 3 | a phase field, `playerConditions`, beside the encounter's `permanentConditions` | `encounter/types.ts`, `authored.ts`, both validators, `models.ts`, `simulation/conditions.ts`, `simulation.ts`, `ui/ConditionList.tsx` | yes, `simulation.ts` |

State: C1 to C5 are available, built in plan V61 (phases 172 to 178) and in use by Switchyard; the three encounters that follow need data only. [The mechanics reference](../mechanics.md) lists the shipped fields.

Two alternatives were rejected for size. A separate motion kind for each curved shot would need five kinds where C1 needs one. A rest time on `waypoint-loop` would not work for C2 either: that path counts from the enemy's spawn, so a phase that ends early would leave the attacks out of step with the stops.

### Group D: Conflicts With A Rule Or The Deferred Register

| Mechanic | Bosses | Conflict | What we do instead |
| -------- | ------ | -------- | ------------------ |
| Random order of phases and attacks | all | D46 | a fixed order |
| Shots that fire shots of their own | Kaguya, Miko | D47 | minions, or a strike with a matching ring |
| An arena that really shrinks | Genji, Kaguya | `AGENTS.md` scope list (shrinking arenas), D07 | fences of shots |
| Player abilities, potions and pets that some conditions switch off | all | `AGENTS.md` scope list (accounts, abilities), D04 | those conditions stay without effect |
| Scaling with the number of players | all | single player only, no backend | none |

A few seconds of fast healing after a lantern phase has no engine rule either. It is left out because C4 already gives the player a way to recover, and no skill depends on it.

## Roadmap

The owner asked for one boss that contains every new mechanic. That boss comes first and carries every engine change, so the three that follow need data only. Each follows one studied boss's skill and gets its own plan. Their names, themes and phases are proposals made with the owner's delegation of 2026-12-18 and stay open to change until each plan is written.

| Rank | Encounter | Skill | From | Engine work | State |
| ---- | --------- | ----- | ---- | ----------- | ----- |
| 1 | Switchyard | all of the below, at a moderate level | all three and the warm-ups | C1 to C5 | built, [plan V61](../plan-v61.md) |
| 2 | Centrifuge | tracking curved, slowing shots | Miko | none after V61 | roadmap |
| 3 | Relay | reading a rhythm of warnings | Kaguya | none after V61 | roadmap |
| 4 | Quarry | choosing a gap early on alternating axes | Genji | none after V61 | roadmap |

Why this order: no shipped encounter trains the Centrifuge skill, because until C1 no shot could curve and slow together. Warned strikes in an order are partly trained by Orrery. Walls with gaps are already trained by Orrery and Kitsune Umi, so Quarry adds the least.

### 1. Switchyard

A railway yard at night: shots bend at points, rings turn like turntables, and a signal lamp is the safe place. Four phases alternate between striking a boss that travels between platforms and staying with the lamp. Uses C1 to C5. It differs from all three inspirations in theme, arena shape, phase order, shot arrangement and every value. Details are in the plan.

### 2. Centrifuge

A laboratory rotor that throws grains outward.

1. **Spin-up.** Single curved grains that slow down and settle, with wide spaces.
2. **Separation.** Two streams that curve opposite ways and cross at a fixed distance.
3. **Sediment.** Settled grains stay as obstacles, then leave outward in the order they arrived.
4. **Balance.** Two counterweights orbit and bend the streams' crossing point round the arena.

Uses C1 and C3. Clear difference: one fixed rotor at the centre, no lamp, no star shapes, no corner emitters, and the settled grains are the lesson, not a decoration.

### 3. Relay

A switchboard whose contacts close one after another.

1. **Sequence.** Four floor contacts fire in a fixed order that repeats.
2. **Longer sequence.** Six contacts, each releasing four shots when it closes.
3. **Crossed lines.** Two sequences at once on different beats.
4. **Open line.** The lamp visits each contact just after it has fired, so following the order is the safe route.

Uses C2 and C4. Clear difference: the pattern is memorised from a fixed board, with no boss walking to instruments and no change in the arena's shape.

### 4. Quarry

Stone slabs cut and slid across a floor.

1. **First cut.** Single walls from the north with one wide gap.
2. **Cross cut.** Walls from the north and west in turn.
3. **Wedge.** Walls that split at their middle, so the gap moves after it has been chosen.
4. **Deep cut.** The order of phase 2, faster, with a ring from the saw between walls.

Uses C1 for the splitting walls and C3. Clear difference: no lamp, no safe band, no boss at compass points, and gaps that move by design.
