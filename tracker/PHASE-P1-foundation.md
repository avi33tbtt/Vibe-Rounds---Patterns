# Phase P1: Foundation

Goal and exit: `plan/05-roadmap.md`, P1. Starts after P0.9. Sizes are first estimates; M rows are split before building.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P1.9 | Build the fixture as FHIR resources plus a loader | M | P1.8, P1.3 | §4 | SPLIT |
| P1.9a | Fixture builder, parts A to H (conditions, medications); test | S | P1.8 | §4 | TODO |
| P1.9b | Fixture parts I to N and the Bundle; expected-counts test | S | P1.9a | §4 | TODO |
| P1.9c | Fixture loader: read, check references, print; test | S | P1.9b, P1.3 | §4 | TODO |
| P1.10 | `tools/tracker.js`: `next`, `status`, `done <id> "note"`, and `check-sizes` against the size budget in `TRACKER.md` | S | P1.1 | §8 | TODO |
