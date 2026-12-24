# Phase P31: Prediction and odd records

Goal: research-only models (`plan/25-ml-sets.md`). ND-65 accepted. Started by the owner 2026-12-25.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P31.1 | Core: rare-combination score and isolation forest, seeded | M | P26.2 | §29 | SPLIT |
| P31.1a | Core: rare-combination score | S | P26.2 | §29 | TODO |
| P31.1b | Core: isolation forest, seeded | S | P31.1a | §29 | TODO |
| P31.2 | Odd records shown as things to check | M | P31.1, P26.4 | §29, ND-63 | TODO |
| P31.3 | Core: logistic regression with held-out scoring and calibration | M | P26.3 | §29 | TODO |
| P31.4 | Research-only report with calibration and ROC charts; no patient scores | M | P31.3, P26.4 | §29, ND-65 | TODO |
| P31.5 | Gradient boosting, kept only if it beats logistic regression | L | P31.3 | §29 | TODO |
