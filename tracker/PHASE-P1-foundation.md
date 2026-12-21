# Phase P1: Foundation

Goal and exit: `plan/05-roadmap.md`, P1. Starts after P0.9. Sizes are first estimates; M rows are split before building.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P1.6a | Job queue in PostgreSQL: migration and store (add, claim one, progress, cancel, finish, fail), owner on each job; test | S | P1.3c | rule 10, ND-8 | TODO |
| P1.6b | Job runner: chunks with yield between, progress n of N, cancel, stale job recovery, one test job; test | S | P1.6a | rule 10 | TODO |
| P1.6c | Job routes: start the test job, status, cancel, result for its owner only; audit detail; test | S | P1.6b, P1.5 | rule 10, ND-7 | TODO |
| P1.7 | `docs/glossary.md`: records, data points, elements, patients, classes; the one source for count words (R4) | S | P0.9 | R4 | TODO |
| P1.8 | Fixture design `docs/fixture-design.md`: one synthetic patient and what each part must trigger (R1 to R8) | S | P1.7 | §4 | TODO |
| P1.9 | Build the fixture as FHIR resources plus a loader | M | P1.8, P1.3 | §4 | TODO |
| P1.10 | `tools/tracker.js`: `next`, `status`, `done <id> "note"`, and `check-sizes` against the size budget in `TRACKER.md` | S | P1.1 | §8 | TODO |
| P1.12 | (YOU) Approve type check and lint tools (TypeScript, ESLint); the old project had neither. Claude then adds them and a `lint` script | S | P1.1 | ND-8 | TODO |
