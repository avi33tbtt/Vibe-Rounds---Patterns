# Phase P4: Patterns

Goal and exit: `plan/05-roadmap.md`, P4 (a pattern runs end to end on the fixture). DRAFT: the owner reviews these rows before "start phase P4".

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P4.1 | (YOU) Decide: time window for "followed by", minimum follow-up, which statistics | S | | ND-17 | TODO |
| P4.2 | Pattern definition: A then B, window; canonical JSON, SHA-256, id and version | S | P4.1 | ND-11 | TODO |
| P4.3 | Pattern and version tables, never edited; create and list API | S | P4.2 | ND-11 | TODO |
| P4.4 | One patient's outcome state, all states kept apart | S | P4.1, P4.2 | ND-17 | TODO |
| P4.5 | Synthetic cohort: planted, null and confounded effects | S | P4.4 | ND-26 | TODO |
| P4.6 | Crude statistics with limits, checked against reference values | S | P4.1 | ND-18 | TODO |
| P4.7 | Evidence run as a job: chunks, cancel, masked, stored and append-only | S | P4.3, P4.4, P4.6 | ND-2, ND-18 | TODO |
| P4.8 | Screen: define and list patterns | S | P4.3 | ND-11 | TODO |
| P4.9 | Screen: run, progress and results with limits | S | P4.7, P4.8 | ND-18, ND-19 | TODO |
| P4.10 | End-to-end test on the fixture and cohort (phase exit) | S | P4.5, P4.9 | ND-26 | TODO |
