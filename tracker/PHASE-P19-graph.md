# Phase P19: Context graph and trajectory

Goal, rules and exit: `plan/16-context-graph.md`. Opened by the owner 2026-12-23.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P19.9 | Patient graph shows recorded reason and encounter edges; planted test | M | P19.6, P19.8b | §20 | SPLIT |
| P19.9a | Core and route: recorded reason and encounter edges; planted test | S | P19.6, P19.8b | §20 | TODO |
| P19.9b | Context graph tab: show the recorded edges and their source | S | P19.9a | §20 | TODO |
| P19.10 | Core and route: patient trajectory (onset, end, first treatment, source lab flag) | S | | §20, ND-5 | TODO |
| P19.11 | Patient "Trajectory" tab, unknown dates apart | S | P19.10 | §20 | TODO |
| P19.12 | Compare a patient with a chosen pattern's steps: recorded, not recorded, unknown | M | P19.11 | §20, ND-49 | SPLIT |
| P19.12a | Core and route: one patient against a pattern's steps | S | P19.11 | §20, ND-49 | TODO |
| P19.12b | Trajectory tab: pick a pattern, see each step | S | P19.12a | §20, ND-49 | TODO |
| P19.13 | Population: a pair or transition opens its Explore investigation | S | P19.1 | §20, ND-2 | TODO |
| P19.14 | (YOU) Approve which tests monitor which conditions | S | | §20, ND-6 | TODO |
| P19.15 | "Monitored by" edges from the approved list only | S | P19.6, P19.14 | §20, ND-6 | TODO |
| P19.16 | Exit check on the fixture | S | P19.2, P19.7, P19.9, P19.11, P19.13 | §20, ND-26 | TODO |
