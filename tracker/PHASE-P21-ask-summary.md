# Phase P21: Suggested questions, hidden values, patient summary

Goal and exit: `plan/18-ask-reveal-summary.md`. P21.7 to P21.9 wait for the owner to accept ND-58.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P21.1 | Core: question suggestion payload and reply check (kind, elements, lab result, days, reason) | S | - | §22, ND-21 | TODO |
| P21.2 | API: suggest a question, when AI is on, permission-checked and audited | S | P21.1 | §22, ND-32 | TODO |
| P21.3 | Ask a question: "Suggest a question" fills the form; reason and unverified label; person runs it | S | P21.2 | §22, ND-37 | TODO |
| P21.4 | Hidden values: list each masked place and split the screen work into S rows (tracker only) | S | - | §22, ND-57 | TODO |
| P21.5 | Core and API: owner-only, audited reveal flag for Population condition and treatment tables | S | P21.4 | §22, ND-57 | TODO |
| P21.6 | Web: "Show hidden values" switch, off by default, marked values, on those tables | S | P21.5 | §22, ND-57 | TODO |
| P21.7 | Core: one patient's de-identified events, and summary reply check with citations | S | - | §22, ND-58 | BLOCKED |
| P21.8 | API: patient summary and timeline on request, not stored, audited | S | P21.7 | §22, ND-58 | BLOCKED |
| P21.9 | Patient view: confirm what is sent; summary and timeline with links to source records | S | P21.8 | §22, ND-58 | BLOCKED |
