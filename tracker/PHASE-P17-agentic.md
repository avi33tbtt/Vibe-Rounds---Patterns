# Phase P17: Agentic research

Goal and exit: `plan/14-agentic.md`. ND-47 accepted 2026-12-22. Opened on 2026-12-22 (owner: "do next 8 tasks").
P17.2 also needs the template spec (P16.1).

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P17.1 | Core: agent step schema and reply check against the fixed operation list | S | — | §18, ND-47 | TODO |
| P17.2 | Core: operation registry with checked arguments, reusing template operations | S | P17.1, P16.1 | §18, ND-47 | TODO |
| P17.3 | Core: mask results for the model (under 5, no ids, no rows), with tests | S | P17.2 | §18, ND-47 | TODO |
| P17.4 | API and DB: agent run and step records, run as a job with cancel and resume | S | P17.2 | §18, ND-47 | TODO |
| P17.5 | API: dataset inspection step (population, coverage, elements, quality) | S | P17.3, P17.4 | §18, ND-47 | TODO |
| P17.6 | Core and API: question proposal and next-step loop with run limits | S | P17.5 | §18, ND-47 | TODO |
| P17.7 | API and DB: discovery ledger with status set by a person | S | P17.4 | §18, ND-47 | TODO |
| P17.8 | Core: candidate checks and ranking, every tried operation counted | S | P17.6, P17.7 | §18, ND-47 | TODO |
| P17.9 | Screen: Agentic tab, objective, what is sent, cost, confirm, start | S | P17.6 | §18, ND-47 | TODO |
| P17.10 | Screen: progress by step, cancel, resume | S | P17.9 | §18, ND-47 | TODO |
| P17.11 | Screen: discovery ledger, evidence, limits, open in tabs, draft pattern | S | P17.8, P17.10 | §18, ND-47 | TODO |
| P17.12 | Follow up on one discovery within the same limits | S | P17.11 | §18, ND-47 | TODO |
| P17.13 | Research report: masked, with method, dead ends and limits, audited | S | P17.11 | §18, ND-47 | TODO |
| P17.14 | Safety check: injected names, bad replies, permissions, masking | S | P17.12, P17.13 | §18, ND-47 | TODO |
| P17.15 | Exit check: planted and null fixture scored, counts agree with tabs | S | P17.14 | §18, ND-47 | TODO |
