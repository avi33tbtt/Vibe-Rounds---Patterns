# Phase P12: Insights on the Elements tab

Goal and exit: `plan/10-insights.md`. Exit: ticking elements on the Elements tab lists the patient ids that have
both or any of them, a comorbidity filter narrows them, and tables and charts follow the remaining ids.
Opened by the owner on 2026-12-21.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P12.2 | API: matching ids and comorbidity list routes | S | P12.1 | §14, ND-7 | TODO |
| P12.3 | Elements tab: tick boxes, Insights section, Both or Any, Patient ids tab | S | P12.2 | §14 | TODO |
| P12.4 | Comorbidities filter with Select all and Unselect all | S | P12.3 | §14 | TODO |
| P12.5 | Core and API: data points of ticked elements for the remaining ids | S | P12.2 | §14, ND-5 | TODO |
| P12.6 | Insights tab: ids and data table | S | P12.4, P12.5 | §14 | TODO |
| P12.7 | Charts: one id, and one small chart per id | S | P12.6 | §14 | TODO |
| P12.8 | Combined chart of all ids with the median trend | S | P12.7 | §14 | TODO |
| P12.9 | Exit check: both or any, comorbidity filter, counts agree across views | S | P12.8 | §14, ND-15 | TODO |
| P12.10 | Patterns: funnel, patients at each step | S | — | §16, ND-2 | TODO |
| P12.11 | Patterns: time between steps | S | P12.10 | §16, ND-2 | TODO |
| P12.12 | Patterns: per-step windows, absent and any-of steps | M | P12.10 | §16, ND-2 | SPLIT |
| P12.12a | Core: per-step windows | S | P12.10 | §16, ND-6 | TODO |
| P12.12b | Core: absent and any-of steps | S | P12.12a | §16, ND-5 | TODO |
| P12.12c | API and screen: set windows, absent and any-of in the form | S | P12.12b | §16 | TODO |
| P12.13 | Patterns: what comes next, click to add | M | P12.10 | §16, ND-2 | SPLIT |
| P12.13a | Core and API: what comes next, beside base rate | S | P12.10 | §16, ND-2 | TODO |
| P12.13b | Screen: next list, click to add, count before saving | S | P12.13a | §16, ND-2 | TODO |
| P12.14 | Patterns: compare groups; list patients at a step | M | P12.10 | §16, ND-2 | SPLIT |
| P12.14a | Core and API: same chain with and without an element, by age band or sex | S | P12.10, P12.15 | §16, ND-2 | TODO |
| P12.14b | Screen: compare groups side by side | S | P12.14a | §16, ND-2 | TODO |
| P12.14c | API and screen: owner lists patients who completed or stopped at a step | S | P12.10 | §16, ND-7 | TODO |
| P12.15 | Meaning layer: age and sex from Patient resources | S | — | §16, ND-13 | TODO |
| P12.16 | Population: overview with age and sex | S | P12.15 | §16, ND-2 | TODO |
| P12.17 | Population: heatmaps by age, sex, condition, year | M | P12.15 | §16, ND-2 | SPLIT |
| P12.17a | Core and API: condition and finding by age band and by sex | S | P12.15 | §16, ND-2 | TODO |
| P12.17b | Core and API: condition by condition and condition by year | S | P12.15 | §16, ND-2 | TODO |
| P12.17c | Screen: heatmaps | S | P12.17a, P12.17b | §16, ND-2 | TODO |
| P12.18 | Population: element detail view | M | P12.15 | §16, ND-2 | SPLIT |
| P12.18a | Core and API: element detail, patients, age, sex, goes with, per year | S | P12.15 | §16, ND-2 | TODO |
| P12.18b | Core and API: element detail, values, range shares, treatments | S | P12.18a | §16, ND-6 | TODO |
| P12.18c | Screen: element detail view | S | P12.18b | §16, ND-2 | TODO |
| P12.19 | Exit check: patterns and population counts agree | S | P12.11, P12.12, P12.13, P12.14, P12.16, P12.17, P12.18 | §16, ND-2 | TODO |
