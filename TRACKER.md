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

- Last delivered: P12.12a.
- **Next row: P12.12b**. P11 exit not yet recorded (ND-41). Real data stays blocked until P1.11 and P1.13 are done.
- Build order: P12 to P18 (table order). P17, P18 LOCKED.
- ACCEPTED: ND-1 to ND-26, ND-33 to ND-48. PROPOSED: ND-49. P11, P10 OPEN.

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
| P12 | Insights on the Elements tab | `tracker/PHASE-P12-insights.md` | OPEN | 23 | 0 |
| P13 | Exploring similar patients | `tracker/PHASE-P13-explore.md` | OPEN | 19 | 0 |
| P14 | Deeper pattern analytics | `tracker/PHASE-P14-patterns.md` | OPEN | 11 | 0 |
| P15 | Deeper population analytics | `tracker/PHASE-P15-population.md` | OPEN | 10 | 0 |
| P16 | Research templates | `tracker/PHASE-P16-templates.md` | OPEN | 15 | 0 |
| P17 | Agentic research | `tracker/PHASE-P17-agentic.md` | LOCKED | 15 | 0 |
| P18 | Research categories | `tracker/PHASE-P18-categories.md` | LOCKED | 11 | 0 |
| P10 | Later: trust and discovery | `tracker/PHASE-P10-trust.md` | OPEN | 16 | 14 |

Phase files for P4 to P9 are written when the phase before them is `DONE`; P5 to P7 are early drafts for owner review (`docs/roadmap-next.md`). A parallel track, **wider audit**, runs inside P0.

## Logs

`tracker/LOG.md`.
