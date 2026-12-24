# Phase P28: Time to event

Goal: compare time until a record (`plan/24-ml-time.md`). Started by the owner 2026-12-25.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P28.2 | API and web for two-group curve chart | M | P28.1 | §28 | SPLIT |
| P28.2a | API: two-group curves from one record to another, grouped by what was recorded by the start | S | P28.1 | §28, ND-2 | TODO |
| P28.2b | Web: two-group curve chart with numbers at risk | S | P28.2a | §28 | TODO |
| P28.3 | Core: Cox model, checked against reference values | M | P26.2 | §28 | SPLIT |
| P28.3a | Core: Cox model fit (Breslow ties), checked against reference values | S | P26.2 | §28 | TODO |
| P28.3b | Core: proportional-hazards check | S | P28.3a | §28 | TODO |
| P28.4 | Cox job, screen with forest plot, too-few-events refusal and assumption check | M | P28.3, P26.4 | §28 | TODO |
