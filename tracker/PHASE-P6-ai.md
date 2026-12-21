# Phase P6: AI assist

Goal and exit: `plan/05-roadmap.md`, P6 (AI off or broken never blocks a user). Draft rows from `docs/roadmap-next.md`; LOCKED until P5 is done. No model calls in tests; the model is faked.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P6.1 | (YOU) Decide where the model call runs and who holds the key | S | P5.6 | ND-21 | TODO |
| P6.2 | Setting, off by default; test that every screen works with it off | S | P6.1 | ND-21 | TODO |
| P6.3 | Payload builder: names, codes and aggregates only; test that no patient row can reach it | S | P6.2 | ND-21 | TODO |
| P6.4 | Reply schema check, replies labelled unverified, every call audited | S | P6.3 | ND-21, ND-3 | TODO |
| P6.5 | Failures explained, one retry with stricter instructions, raw reply shown to the signed-in person | S | P6.4 | R9 | TODO |
| P6.6 | Warn before sending bundle or non-specific codes | S | P6.3 | R10 | TODO |
| P6.7 | Screen and end-to-end test with the model faked (phase exit) | S | P6.5, P6.6 | ND-3 | TODO |
