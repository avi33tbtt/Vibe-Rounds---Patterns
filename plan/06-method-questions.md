# Plan: working method, open questions, next steps (sections 8 to 10)

## 8. Working method

Kept from the experiment: one task row per session ("do next"), sizes S, M, L, M and L split before building, tests run only for the row, short replies. Changed: lighter tracker files (one index, one file per phase, one log), no size caps on the plan itself, decisions logged as `ND-n` rows that are never edited, only superseded.

## 9. Open questions

1. Confirm the product definition, users and MVP scope in section 2.
2. Stack and UI approach: stay with Node, Express and PostgreSQL? Add a front-end build and a UI framework? (Proposed: keep Node and PostgreSQL; add a build.)
3. Hosting and where real data may live (section 6).
4. ~~Who is the clinical content owner and the named reviewer?~~ Answered 2026-12-21: Vibe Rounds. Individual reviewer accounts come in P1.4.
5. Is the product single-organisation or multi-tenant?
6. Which two or three other patients or batches should the wider audit capture?

## 10. Next chat

Create the tracker from sections 7 and 8: `TRACKER.md` (rules, snapshot, phase table), `tracker/PHASE-P0` to `P3` with rows sized S, M or L, `tracker/LOG.md`, and `DECISIONS.md` seeded with ND-1 to ND-7. First row: P0, review of the old decisions.
