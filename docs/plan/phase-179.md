# Phase 179: Switchyard Acceptance And Handoff

> Part of [plan V61](../plan-v61.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V61 is the authority for what this phase builds. Decisions cited as `DC-V61-n` are in that file.

### Step 179.1 - Browser Acceptance

Status: pending. Dependencies: 178.1.

**Implementation prompt**

Add `app/tests/switchyard.spec.ts`, modelled on `app/tests/foundry.spec.ts`. Run the fight on the paused clock (`launch(page, false)` or `finishCountdown(page, false)`, then `stepUntil` or `page.clock.runFor`), with no fixed sleeps and with `test.setTimeout` set for a CPU-starved runner. Read every version and value from the app's source. Cover:

- Switchyard starts from its Training card with its own name and arena.
- In a fight, striking the Shunter in phase 1 shows the clock's multiplier in the HUD, and moving out of reach removes it.
- A drill of phase 2 shows Sick with "This phase", and standing at the lamp raises the player's health.

Fix any other browser spec that states the old number of bosses or the old medal name to the new behaviour; never loosen one.

Run the practice bot once, unchanged, and record how long it survives and how many hits it takes: `BOT_LAB=1 BOT_PLAYLIST=baseline BOT_MAX_SECONDS=60 BOT_ENCOUNTER=switchyard npx vitest run --project node src/game/bot/bot.lab.test.ts`. This is information for the owner's tuning and not a gate.

**Focused checks:** run the new spec with `--repeat-each=10` once, and once under CPU load as `AGENTS.md` describes. Then follow the verification rules in `AGENTS.md` for `npm run verify`, the mutation diff of the changed simulation and configuration modules, and the browser suite or CI. Repeat the benchmark only if a hot-path module changed after step 176.2.

**Acceptance:** the new spec passes ten repeats and under CPU load, `npm run verify` passes, every changed line that can be mutated is covered by a test, and the bot's result is recorded. A failure that also happens on the base commit is recorded with that evidence and does not block the step.

### Step 179.2 - Documentation Handoff

Status: pending. Dependencies: 179.1.

**Implementation prompt**

- `docs/itch-io/description.html`: name Switchyard among the bosses made for this game, raise the number of Training bosses by one, and add one sentence on striking the boss and staying with the lamp. The Challenge text does not change.
- `docs/mechanics.md`: add a Switchyard section after Foundry with the shipped values, the `path` motion and the four new fields or forms, stating that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- `docs/moonlight-village/mechanics-study.md`: mark Switchyard as built in the roadmap table and C1 to C5 as available.
- In the final report, tell the owner to paste the updated description into the itch.io page after merge, and that the values are a first build awaiting their play test.

**Focused checks:** none beyond reading the three documents against the shipped data.

**Acceptance:** the three documents match the shipped data.
