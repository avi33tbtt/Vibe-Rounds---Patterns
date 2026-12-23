# VibeRounds Patterns: Tracker (index)

Product build. Synthetic data only until the real-use policy is accepted (plan section 6). Plan: `plan.md`. Decisions: `DECISIONS.md`.

## READ THIS FIRST (rules for Claude)

1. Trigger: the owner says **"do next"**. Do exactly one row, then stop.
2. Read only: this file, then the one phase file holding the next row, then only the one plan file `plan.md` maps that Ref to (for R-rows and ND-rows use `grep`, not the whole file). Never read other phase files, `docs/`, or a source file whole (`grep -n`, `sed -n`).
3. **Split rule.** Every row has a Size: `S`, `M` or `L`. `S` is built. **`M` and `L` are never built directly:** split first, in a tracker-only session. Mark the parent `SPLIT`, add children (`P1.4a`, `P1.4b`) each sized `S`, set the first child as next, stop. A `Needs` id is met when no live row has that id or a child of it.
4. **Chunk guard for an `S` row:** about 250 changed source lines and 120 of test; at most 2 source files and 1 test file; one UI section and one new endpoint family; reads at most about 400 lines of other files. A row bigger than expected is split at once, before any code. Never half-build.
5. **Pick** the first `TODO` row in phase-table order, then row order, whose Needs are `DONE` and whose phase is `OPEN`. `LOCKED` phases wait for "start phase X". Rows marked (YOU) are the owner's; never mark them `DONE`.
6. **Conventions:** the accepted principles ND-1 to ND-7 in `DECISIONS.md`; parameterised SQL only; read-only views for analysis; every route audited and permission-checked; no new dependency without the owner's OK; no `localStorage` for patient data; no invented clinical content; never weaken a safeguard to pass a test.
7. **Verify lightly:** run only the new or edited tests plus safety tests the row names. No model calls in tests. Never claim an unseen pass.
8. **Deliver** by commit to `main` with the row id in the message. Finished row: set `DONE`, add a note, add one log line (200 characters max) to `tracker/LOG.md`, update SNAPSHOT here.
9. Replies short. One row at a time.
10. **Heavy work** (scans a whole batch, imports, mines, revalidates, or calls a model) runs as a job with chunks, progress, cancel and an owner-only result, never inside one request.
11. Decisions are `ND-n` rows in `DECISIONS.md`. An accepted row is never edited; a new row supersedes it.

## Size budget (keeps context small)

This file about 5 KB; `plan.md` index 2.5 KB; each `plan/` file 5 KB; each phase file 4 KB; `DECISIONS.md` rows are read by `grep` only. A finished phase file is moved to `docs/archive/` and its row count set to 0. Done rows are removed from phase files (the log keeps one line). `npm test` checks these sizes.

Other commands: `status`, `redo|skip|split <id>`, `start phase <X>`, `unlock all`. `node tools/tracker.js next|status|done <id> "note"|check-sizes`.
Legend: TODO, IN PROGRESS, DONE, BLOCKED, SKIPPED, SPLIT, LOCKED.

## SNAPSHOT

- Last delivered: P20.3.
- **Next row: none** (graph removed). P11 exit not yet recorded (ND-41). Real data stays blocked until P1.11 and P1.13 are done.
- Build order: table order.
- ACCEPTED: ND-1 to ND-26, ND-33 to ND-56. P11, P10 OPEN. P19 closed.

## PHASES (release order)

| Phase | Name | File | Status | Rows | M/L |
|-------|------|------|--------|------|-----|
| P0 | Decide | `docs/archive/PHASE-P0-decide.md` | DONE | 0 | 0 |
| P1 | Foundation | `docs/archive/PHASE-P1-foundation.md` | DONE | 0 | 0 |
| P2 | Data in | `docs/archive/PHASE-P2-data-in.md` | DONE | 0 | 0 |
| P3 | Population and patient views | `docs/archive/PHASE-P3-views.md` | DONE | 0 | 0 |
| P4 | Patterns | `docs/archive/PHASE-P4-patterns.md` | DONE | 0 | 0 |
| P5 | Registry and review | `docs/archive/PHASE-P5-registry.md` | DONE | 0 | 0 |
| P6 | AI assist | `docs/archive/PHASE-P6-ai.md` | DONE | 0 | 0 |
| P7 | Sensitive data and sharing | `tracker/PHASE-P7-sharing.md` | LOCKED | 5 | 0 |
| P8 | Hardening | `tracker/PHASE-P8-hardening.md` | LOCKED | 2 | 2 |
| P9 | Later: exploration | `docs/archive/PHASE-P9-explore.md` | DONE | 0 | 0 |
| P11 | Connected investigation | `tracker/PHASE-P11-investigation.md` | OPEN | 0 | 0 |
| P12 | Insights on the Elements tab | `docs/archive/PHASE-P12-insights.md` | DONE | 0 | 0 |
| P13 | Exploring similar patients | `docs/archive/PHASE-P13-explore.md` | DONE | 0 | 0 |
| P14 | Deeper pattern analytics | `docs/archive/PHASE-P14-patterns.md` | DONE | 0 | 0 |
| P15 | Deeper population analytics | `docs/archive/PHASE-P15-population.md` | DONE | 0 | 0 |
| P16 | Research templates | `docs/archive/PHASE-P16-templates.md` | DONE | 0 | 0 |
| P17 | Agentic research | `docs/archive/PHASE-P17-agentic.md` | DONE | 0 | 0 |
| P18 | Research categories | `docs/archive/PHASE-P18-categories.md` | DONE | 0 | 0 |
| P19 | Context graph and trajectory | `docs/archive/PHASE-P19-graph.md` | DONE | 0 | 2 |
| P20 | A useful context graph | `tracker/PHASE-P20-graph-useful.md` | OPEN | 7 | 0 |
| P10 | Later: trust and discovery | `tracker/PHASE-P10-trust.md` | OPEN | 19 | 13 |

P5 to P7 drafts: `docs/roadmap-next.md`.

## Logs

`tracker/LOG.md`.
