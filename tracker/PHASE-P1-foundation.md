# Phase P1: Foundation

Goal and exit: `plan/05-roadmap.md`, P1. Starts after P0.9. Sizes are first estimates; M rows are split before building.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P1.4a | (YOU) Choose the identity provider and approve an OpenID Connect library (suggested: Keycloak, `openid-client`) | S | P1.3b | ND-10 | TODO |
| P1.4b | Server-side sessions: migration and store (create, read, expire, revoke); only a hash of the token stored; test | S | P1.3c | ND-10 | TODO |
| P1.4c | Permission list for admin, reviewer, user; session cookie and require-permission check, deny by default; inactive or role-less accounts refused; test | S | P1.4b | ND-10 | TODO |
| P1.4d | OpenID Connect sign-in, callback, sign-out; multi-factor required for admin and reviewer; test with a fake provider | S | P1.4a, P1.4c | ND-10 | TODO |
| P1.4e | First admin and emergency admin path, documented; test (sign-in audit lines come with P1.5) | S | P1.4d | ND-10 | TODO |
| P1.5 | Audit log table and write helper; every route writes one line | S | P1.4 | §5 ND-7 | TODO |
| P1.6 | Job runner: chunks, progress, cancel, owner-only result | M | P1.3 | rule 10 | TODO |
| P1.7 | `docs/glossary.md`: records, data points, elements, patients, classes; the one source for count words (R4) | S | P0.9 | R4 | TODO |
| P1.8 | Fixture design `docs/fixture-design.md`: one synthetic patient and what each part must trigger (R1 to R8) | S | P1.7 | §4 | TODO |
| P1.9 | Build the fixture as FHIR resources plus a loader | M | P1.8, P1.3 | §4 | TODO |
| P1.10 | `tools/tracker.js`: `next`, `status`, `done <id> "note"`, and `check-sizes` against the size budget in `TRACKER.md` | S | P1.1 | §8 | TODO |
| P1.11 | (YOU) Real-use policy answered by legal, privacy and clinical-governance advisers using `docs/real-use-policy-draft.md`, then accepted; the gate for any real data (runs in parallel, never blocks synthetic work) | L | P0.5 | plan/04 | TODO |
| P1.12 | (YOU) Approve type check and lint tools (TypeScript, ESLint); the old project had neither. Claude then adds them and a `lint` script | S | P1.1 | ND-8 | TODO |
