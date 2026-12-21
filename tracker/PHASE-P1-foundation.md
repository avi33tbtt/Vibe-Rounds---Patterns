# Phase P1: Foundation

Goal and exit: `plan/05-roadmap.md`, P1. Starts after P0.9. Sizes are first estimates; M rows are split before building.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P1.3a | Migration runner, own script on `pg` (no new dependency): ordered `db/migrations/*.sql`, applied list with checksum, one transaction each, lock against two runs; `npm run migrate`; test | S | P1.1 | §7, ND-8 | TODO |
| P1.3b | First migration: users and roles (admin, reviewer, user); no passwords (ND-10 uses OpenID Connect) | S | P1.3a | ND-10 | TODO |
| P1.3c | CI PostgreSQL service; database test applies all migrations to an empty database, then again with no change | S | P1.3b | §7 | TODO |
| P1.4 | Sign-in, sessions, roles (admin, reviewer, user) | M | P1.3 | §7 | TODO |
| P1.5 | Audit log table and write helper; every route writes one line | S | P1.4 | §5 ND-7 | TODO |
| P1.6 | Job runner: chunks, progress, cancel, owner-only result | M | P1.3 | rule 10 | TODO |
| P1.7 | `docs/glossary.md`: records, data points, elements, patients, classes; the one source for count words (R4) | S | P0.9 | R4 | TODO |
| P1.8 | Fixture design `docs/fixture-design.md`: one synthetic patient and what each part must trigger (R1 to R8) | S | P1.7 | §4 | TODO |
| P1.9 | Build the fixture as FHIR resources plus a loader | M | P1.8, P1.3 | §4 | TODO |
| P1.10 | `tools/tracker.js`: `next`, `status`, `done <id> "note"`, and `check-sizes` against the size budget in `TRACKER.md` | S | P1.1 | §8 | TODO |
| P1.11 | (YOU) Real-use policy answered by legal, privacy and clinical-governance advisers using `docs/real-use-policy-draft.md`, then accepted; the gate for any real data (runs in parallel, never blocks synthetic work) | L | P0.5 | plan/04 | TODO |
| P1.12 | (YOU) Approve type check and lint tools (TypeScript, ESLint); the old project had neither. Claude then adds them and a `lint` script | S | P1.1 | ND-8 | TODO |
