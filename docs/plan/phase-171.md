# Phase 171: Foundry Acceptance And Handoff

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file.

### Step 171.1 - Browser Acceptance

Status: pending. Dependencies: 170.1.

**Implementation prompt**

Add `app/tests/foundry.spec.ts`, modelled on `app/tests/loom.spec.ts`. Run the fight on the paused clock (`launch(page, false)` or `finishCountdown(page, false)`, then `stepUntil` or `page.clock.runFor`), with no fixed sleeps and with `test.setTimeout` set for a CPU-starved runner. Read every version and value from the app's source. Cover:

- Foundry starts from its Training card with its own name and arena.
- A drill of phases 3 and 4 shows three furnaces, and destroying them moves the fight to Last Heat before the phase's time limit.

Fix any other browser spec that states the old number of bosses to the new behaviour; never loosen one.

Run the practice bot once, unchanged, and record how long it survives and how many hits it takes: `BOT_MAX_SECONDS=60 BOT_ENCOUNTER=foundry npx vitest run --project node src/game/bot/bot.lab.test.ts`. This is information for the owner's tuning and not a gate. The bot does not know about the furnaces (DC-V60-13).

**Focused checks:** run the new spec with `--repeat-each=10` once, and once under CPU load as `AGENTS.md` describes. Then follow the verification rules in `AGENTS.md` for `npm run verify`, the mutation diff of `phases.ts` and the validators, and CI.

**Acceptance:** the new spec passes ten repeats and under CPU load, `npm run verify` passes, every changed line that can be mutated is covered by a test, and the bot's result is recorded.

### Step 171.2 - Documentation Handoff

Status: pending. Dependencies: 171.1.

**Implementation prompt**

- `docs/itch-io/description.html`: name Foundry among the bosses made for this game, raise the number of Training bosses by one, and add one sentence on the furnaces. The Challenge text does not change (DC-V60-4).
- `docs/mechanics.md`: add a Foundry section after Orrery with the shipped values and the rule of `exitWhenSpawnsDestroyed`, stating that every value is trainer-authored and nothing is a ROTMG fidelity claim.
- In the final report, tell the owner to paste the updated description into the itch.io page after merge, and that the values are a first build awaiting their play test.

**Focused checks:** none beyond reading both documents against the shipped data.

**Acceptance:** both documents match the shipped data.
