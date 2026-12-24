# Phase P23: Patient journey and chat

Plan: `plan/20-journey-story.md`. New files are `journey-*`. Each row adds its own test file.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P23.1 | (YOU) Accept or change ND-59, ND-60, ND-61 | S |  | §24 | TODO |
| P23.2 | Core: section payloads and reply checks for case frame and diagnoses | S | P23.1 | §24 | TODO |
| P23.3 | Core: reply checks for medicines, labs, decisions and link sources | S | P23.2 | §24 | TODO |
| P23.4 | Migration and store: saved journey, stale hash, delete, batch delete | S | P23.1 | §24 | TODO |
| P23.5 | API: create journey as a chunked job; read, list, delete | S | P23.3, P23.4 | §24 | TODO |
| P23.6 | Web: create, progress, case frame and diagnoses with source records | S | P23.5, P22.3 | §24 | TODO |
| P23.7 | Web: medicine and diagnosis connection chart with table | S | P23.6 | §24 | TODO |
| P23.8 | Web: important lab trend charts and key decision highlights | S | P23.7 | §24 | TODO |
| P23.9 | Chat: core check and API | S | P23.5 | §24 | TODO |
| P23.10 | Web: chat box under the journey | S | P23.9, P23.6 | §24 | TODO |
