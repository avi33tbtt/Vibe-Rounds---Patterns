# VibeRounds Patterns: Tracker (index)

Product build. Synthetic data only until the real-use policy is accepted (plan section 6). Plan: `plan.md`. Decisions: `DECISIONS.md`.

## READ THIS FIRST (rules for Claude)

1. Trigger: the owner says **"do next"** or **"go next"**. Do exactly one row, then stop.
2. Read only: this file, then the one phase file holding the next row, then only the one plan file `plan.md` maps that Ref to (for R-rows and ND-rows use `grep`, not the whole file). Never read other phase files, `docs/`, or a source file whole (`grep -n`, `sed -n`). `tracker/LOG.md`: `tail -n 3` only.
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

- Last delivered: P21.14h.
- **Next row: P21.15**. Real data waits on P1.11, P1.13.
- Build order: table order (owner, 2026-12-25: Journey P22 to P25 before the rest of P21).
- ACCEPTED: ND-1 to ND-26, ND-33 to ND-63. P22-P25, P21, P11, P10 OPEN.

## PHASES (release order)

| Phase | Name | File | Status | Rows | M/L |
|-------|------|------|--------|------|-----|
| P7 | Sensitive data and sharing | `tracker/PHASE-P7-sharing.md` | LOCKED | 5 | 0 |
| P8 | Hardening | `tracker/PHASE-P8-hardening.md` | LOCKED | 2 | 2 |
| P11 | Connected investigation | `tracker/PHASE-P11-investigation.md` | OPEN | 0 | 0 |
| P22 | Journey tab and Gantt | `tracker/PHASE-P22-gantt.md` | OPEN | 0 | 0 |
| P23 | Patient journey, chat | `tracker/PHASE-P23-story.md` | OPEN | 0 | 0 |
| P24 | Fingerprint comparison | `tracker/PHASE-P24-compare.md` | OPEN | 0 | 0 |
| P25 | Clinical analyst | `tracker/PHASE-P25-analyst.md` | OPEN | 0 | 0 |
| P21 | Questions, reveal, summary | `tracker/PHASE-P21-ask-summary.md` | OPEN | 3 | 0 |
| P10 | Later: trust and discovery | `tracker/PHASE-P10-trust.md` | OPEN | 19 | 13 |
| P26 | Statistics and ML foundation | `tracker/PHASE-P26-foundation.md` | LOCKED | 6 | 2 |
| P27 | Sequence mining | `tracker/PHASE-P27-sequences.md` | LOCKED | 4 | 0 |
| P28 | Time to event | `tracker/PHASE-P28-survival.md` | LOCKED | 4 | 3 |
| P29 | Patient groups and co-occurrence | `tracker/PHASE-P29-groups.md` | LOCKED | 5 | 4 |
| P30 | Similarity and pathways | `tracker/PHASE-P30-similarity.md` | LOCKED | 5 | 3 |
| P31 | Prediction and odd records | `tracker/PHASE-P31-predict.md` | LOCKED | 5 | 5 |

Done: P0-P6, P9, P12-P19, in `docs/archive/`. Drafts: `docs/roadmap-next.md`.

## Logs

`tracker/LOG.md`.
