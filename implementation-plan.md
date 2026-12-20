# Implementation Plan

Deliver a pure-frontend ROTMG-inspired training game: repeatedly survive a faithful recreation of a real ROTMG boss encounter, inspect results, and retry immediately.

This file is the reusable process for every planning effort in this repository: it does not change between plan versions and carries no gameplay content, decisions or data shapes. It is a plan, not authorization to implement anything by itself - a phase is only implemented when requested, one at a time, through `/implement-phase <phase-id>`.

## Current Plan

| Plan | Phases | Status | Decision prefix | File |
| ---- | ------ | ------ | ---------------- | ---- |
| V1 | 1-7 | archived | n/a | [`docs/implementation-plan-v1.md`](docs/implementation-plan-v1.md) |
| V2 | 8-14 | archived | n/a | [`docs/implementation-plan-v2.md`](docs/implementation-plan-v2.md) |
| V4 | 15-18 | archived | G | [`docs/implementation-plan-v4.md`](docs/implementation-plan-v4.md) |
| V5 | 19-24 | archived | K | [`docs/implementation-plan-v5.md`](docs/implementation-plan-v5.md) |
| V6 | 25-28 | archived | P | [`docs/implementation-plan-v6.md`](docs/implementation-plan-v6.md) |
| V7 | 29-32 | archived | R | [`docs/implementation-plan-v7.md`](docs/implementation-plan-v7.md) |
| V8 | 33-35 | archived | T | [`docs/plan-v8.md`](docs/plan-v8.md) |
| V9 | 36 | archived | U | [`docs/plan-v9.md`](docs/plan-v9.md) |
| V10 | 37-40 | drafted | W | [`docs/plan-v10.md`](docs/plan-v10.md) |
| V11 | 41 | archived | X | [`docs/plan-v11.md`](docs/plan-v11.md) |
| V12 | 42 | drafted | Y | [`docs/plan-v12.md`](docs/plan-v12.md) |
| V13 | 43-45 | drafted | Z | [`docs/plan-v13.md`](docs/plan-v13.md) |
| V14 | 46-48 | drafted | M | [`docs/plan-v14.md`](docs/plan-v14.md) |
| V15 | 49-55 | active | N | [`docs/plan-v15.md`](docs/plan-v15.md) |
| V16 | 56-64 | active | S | [`docs/plan-v16.md`](docs/plan-v16.md) |
| V17 | 65-72 | active | H | [docs/plan-v17.md](docs/plan-v17.md) |
| V18 | 73-78 | phases 73-75 complete; 76-78 implemented, manual checks blocked | L | [`docs/plan-v18.md`](docs/plan-v18.md) |
| V19 | 79-82 | complete (manual checks pending) | J | [`docs/plan-v19.md`](docs/plan-v19.md) |
| V20 | 83-88 | complete (manual checks pending) | E | [`docs/plan-v20.md`](docs/plan-v20.md) |
| V21 | 89 | complete | B | [`docs/plan-v21.md`](docs/plan-v21.md) |
| V22 | 90-96 | complete | A | [`docs/plan-v22.md`](docs/plan-v22.md) |
| V23 | 97-100 | 97-99 complete; 100 implemented, findings await a decision | Q | [`docs/plan-v23.md`](docs/plan-v23.md) |
| V24 | 101 | complete | D-24 | [`docs/plan-v24.md`](docs/plan-v24.md) |
| V25 | 102 | drafted | D-25 | [`docs/plan-v25.md`](docs/plan-v25.md) |
| V26 | 103 | in progress | D-26 | [`docs/plan-v26.md`](docs/plan-v26.md) |
| V27 | 104 | drafted | D-27 | [`docs/plan-v27.md`](docs/plan-v27.md) |
| V28 | 105 | drafted | D-28 | [`docs/plan-v28.md`](docs/plan-v28.md) |
| V29 | 106-107 | complete | D-29 | [`docs/plan-v29.md`](docs/plan-v29.md) |
| V30 | 108-109 | complete | D-30 | [`docs/plan-v30.md`](docs/plan-v30.md) |
| V31 | 110-112 | drafted | D-31 | [`docs/plan-v31.md`](docs/plan-v31.md) |
| V32 | 114 | drafted | D-32 | [`docs/plan-v32.md`](docs/plan-v32.md) |
| V33 | 113 | in progress | D-33 | [`docs/plan-v33.md`](docs/plan-v33.md) |
| V34 | 115 | complete | DC-V34 | [`docs/plan-v34.md`](docs/plan-v34.md) |
| V35 | 116 | in progress | DC-V35 | [`docs/plan-v35.md`](docs/plan-v35.md) |
| V36 | 117 | complete | D-36 | [`docs/plan-v36.md`](docs/plan-v36.md) |
| V37 | 118 | complete | D-37 | [`docs/plan-v37.md`](docs/plan-v37.md) |
| V38 | 119-120 | complete | D-38 | [`docs/plan-v38.md`](docs/plan-v38.md) |
| V39 | 121 | drafted | D-39 | [`docs/plan-v39.md`](docs/plan-v39.md) |
| V40 | 122-125 | drafted | DC-V40 | [`docs/plan-v40.md`](docs/plan-v40.md) |
| V41 | 126-130 | in progress | DC-V41 | [`docs/plan-v41.md`](docs/plan-v41.md) |
| V42 | 131 | complete | DC-V42 | [`docs/plan-v42.md`](docs/plan-v42.md) |
| V43 | 132 | in progress | DC-V43 | [`docs/plan-v43.md`](docs/plan-v43.md) |
| V44 | 133 | drafted | DC-V44 | [`docs/plan-v44.md`](docs/plan-v44.md) |
| V45 | 134-136 | drafted | DC-V45 | [`docs/plan-v45.md`](docs/plan-v45.md) |
| V46 | 137-138 | complete | D-46 | [`docs/plan-v46.md`](docs/plan-v46.md) |
| V47 | 141-144 | in progress | DC-V47 | [`docs/plan-v47.md`](docs/plan-v47.md) |
| V48 | 145 | complete | D-48 | [`docs/plan-v48.md`](docs/plan-v48.md) |
| V49 | 146 | complete | D-49 | [`docs/plan-v49.md`](docs/plan-v49.md) |
| V50 | 147 | drafted | D-50 | [`docs/plan-v50.md`](docs/plan-v50.md) |
| V51 | 148-151 | drafted | DC-V51 | [`docs/plan-v51.md`](docs/plan-v51.md) |
| V52 | 152-154 | in progress | DC-V52 | [`docs/plan-v52.md`](docs/plan-v52.md) |
| V53 | 155 | complete | D-53 | [`docs/plan-v53.md`](docs/plan-v53.md) |
| V54 | 156-159 | in progress | DC-V54 | [`docs/plan-v54.md`](docs/plan-v54.md) |
| V55 | 160 | complete | D-55 | [`docs/plan-v55.md`](docs/plan-v55.md) |
| V56 | 161 | complete | DC-V56 | [`docs/plan-v56.md`](docs/plan-v56.md) |
| V57 | 162 | drafted | DC-V57 | [`docs/plan-v57.md`](docs/plan-v57.md) |
| V59 | 163-167 | drafted | DC-V59 | [`docs/plan-v59.md`](docs/plan-v59.md) |
| V60 | 168-171 | 168 complete; 169-171 implemented, the owner's look and a green `verify` are pending | DC-V60 | [`docs/plan-v60.md`](docs/plan-v60.md) |
| V61 | 172-179 | complete; the owner's play test and tuning are pending | DC-V61 | [`docs/plan-v61.md`](docs/plan-v61.md) |
| V63 | 180-186 | complete | DC-V63 | [`docs/plan-v63.md`](docs/plan-v63.md) |
| V64 | 187 | complete | DC-V64 | [`docs/plan-v64.md`](docs/plan-v64.md) |

(V3 was superseded before archiving; see the V4 archive's own history if that gap matters.) The active row holds the decisions, confirmed design, data shapes, scope and phase index that are specific to that effort; read it, not this file, for what that plan's phases actually build. When no plan is active, the newest archive holds the same information.

More than one plan-vN file can exist at once. A row's status is `drafted` from the moment `/brainstorm` writes it until its first phase is actually implemented, then `active`; a drafted plan does not replace or pause the active one. Each plan version picks its own, never-reused decision-letter prefix (G, K, ...) for its recorded decisions, so a decision ID is globally unambiguous. Phase numbers are global and sequential across every plan version - a new plan continues from the highest phase number used anywhere, it never restarts at 1.

## Execution Modes

Two modes are available and the user chooses per request:

- **Single phase (default).** Run exactly one phase, then stop and report. Do not commit, push, deploy or begin the next phase. This is the mode whenever the user does not say otherwise.
- **Batch, on explicit request.** When the user explicitly asks for a batch - naming the phases - run them in dependency order, each with its own focused checks, execution record and gate run before the next begins. A failed gate stops the batch and is reported; it is never recorded as complete. Still no commit, push or deployment without separate authorization. A batch request covers only the phases named in it and does not carry to later requests.

## Phase Lifecycle And Archiving

Phases start pending. After completing a phase, replace its status with `complete` both in its phase file and on its line in the active plan-vN file's Phase Index, record the actual checks and outcomes below each step's prompt in the phase file, and note any approved deviations. Do not mark a phase complete when its required checks are blocked. Do not automatically start the next phase.

Step prompts never live in a plan-vN file: each pending phase has its own `docs/plan/phase-<n>.md`, and the plan-vN file keeps one line per phase (id, title, status, dependencies). As soon as every step in a phase is complete, move that phase file to `docs/plan-archive/phase-<n>.md` (see [`docs/plan-archive/phase-19-20.md`](docs/plan-archive/phase-19-20.md) for the format) and give the phase's line in the plan-vN file a one-sentence outcome.

When every phase in the active plan-vN file is complete, archive it as `docs/implementation-plan-v<N>.md` following the existing v1/v2/v4 convention and update the table above in the same change. Archiving a plan does not create a next-plan file: when the next effort is brainstormed, its plan is written to `docs/plan-v<N+1>.md`.

## How To Read A Phase Prompt

- **The phase prompt is the authority for what to build.** This file and the active plan-vN file are the authority for how and why. If they conflict, stop and ask rather than choosing.
- **Routine gates, scope discipline, TDD and disclosure rules** are defined once in [the project instructions](AGENTS.md) and in the `/implement-phase` skill; they are not restated here. Do not duplicate them into a new plan-vN file either.
- Never silently resolve a gameplay ambiguity or a conflict with a recorded decision. Research it, explain alternatives, and ask the user for approval before dependent implementation.

## Customization Choice

Shared engineering rules live only in `AGENTS.md`, which Copilot and other agents read directly and `CLAUDE.md` imports for Claude Code. The `/implement-phase` and `/verify` workflows live only in `.claude/skills/<name>/SKILL.md`, which both Claude Code and Copilot load. The reusable plan process lives only here; plan-specific content lives only in the active `docs/plan-v<N>.md`. Each file is the single source of truth; there are no mirrored copies to keep in sync.
