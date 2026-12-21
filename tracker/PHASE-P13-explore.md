# Phase P13: Exploring similar patients

Goal and exit: `plan/11-similar.md`. Exit: choosing what "similar" means gives a group, and every tab shows how
it varies, with the same group size everywhere. Opened by the owner on 2026-12-22.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P13.1 | Core: matcher for features with All, Any, at least k, exclude; diagnosis lens | S | — | §15, ND-38 | TODO |
| P13.2 | Core: comorbidity profile lens with overlap cut-off | S | P13.1 | §15, ND-6 | TODO |
| P13.3 | Core: variation in comorbidities, group beside batch, combinations | S | P13.1 | §15, ND-2 | TODO |
| P13.4 | API: similar group job, masked result | S | P13.2, P13.3 | §15, ND-2 | TODO |
| P13.5 | Screen: feature chips, group size, patient list with why matched | S | P13.4 | §15 | TODO |
| P13.6 | Screen: Comorbidities tab | S | P13.5 | §15, ND-2 | TODO |
| P13.7 | Core: above or below range, lab value band and lab combination lenses | S | P13.1 | §15, ND-6 | TODO |
| P13.8 | Core and API: group labs, spread, range shares | S | P13.4, P13.7 | §15, ND-2 | TODO |
| P13.9 | Screen: lab chips and Labs tab | S | P13.6, P13.8 | §15 | TODO |
| P13.10 | Core: lab trend and crossing lenses, group trend mix | S | P13.8 | §15, ND-5 | TODO |
| P13.11 | Screen: trend and crossing chips, lines with median | S | P13.9, P13.10 | §15 | TODO |
| P13.12 | Age and sex lens and tab, group beside batch | S | P12.15, P13.6 | §15, ND-13 | TODO |
| P13.13 | Core: treatment, sequence and age-at-first lenses | S | P13.4 | §15, ND-5 | TODO |
| P13.14 | API and screen: treatment, sequence and timing chips; Treatments tab | S | P13.6, P13.13 | §15, ND-2 | TODO |
| P13.15 | Screen: click a row to require or exclude; trail with undo; restart from a patient | S | P13.6 | §15 | TODO |
| P13.16 | Split the group by element, age, sex or lab flag; sides beside each other | S | P13.9, P13.12 | §15, ND-2 | TODO |
| P13.17 | Heatmap of patients by elements | S | P13.6 | §15, ND-7 | TODO |
| P13.18 | Save a view, compare two saved groups, draft a pattern | S | P13.15 | §15, ND-38 | TODO |
| P13.19 | Exit check: group sizes and shares agree across tabs | S | P13.11, P13.12, P13.14, P13.16, P13.17, P13.18 | §15, ND-15 | TODO |
