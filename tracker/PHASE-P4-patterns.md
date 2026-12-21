# Phase P4: Patterns

Goal and exit: `plan/05-roadmap.md`, P4 (a pattern runs end to end on the fixture). Demo rules: ND-30.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P4.7 | Evidence run as a job: chunks, cancel, masked, stored and append-only | M | P4.3, P4.4, P4.6 | ND-2, ND-18 | SPLIT |
| P4.7a | Evidence run table (append-only, migration 0011) and `evidenceOf`: states, crude statistics and masking under 5 for one run | S | P4.3, P4.4, P4.6 | ND-2, ND-18 | TODO |
| P4.7b | Evidence job: reads A and B times in patient chunks, stops on cancel, stores the masked run | S | P4.7a | ND-2, ND-18 | TODO |
| P4.7c | Evidence run routes: start a run on a pattern version, list and read stored runs, owner only | S | P4.7b | ND-11, ND-18 | TODO |
| P4.8 | Screen: define and list patterns | S | P4.3 | ND-11 | TODO |
| P4.9 | Screen: run, progress and results with limits | S | P4.7, P4.8 | ND-18, ND-19 | TODO |
| P4.10 | End-to-end test on the fixture and cohort (phase exit) | S | P4.5, P4.9 | ND-26 | TODO |
