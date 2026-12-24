# Phase P31: Prediction and odd records

Goal: research-only models (`plan/25-ml-sets.md`). ND-65 accepted. Started by the owner 2026-12-25.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P31.3 | Core: logistic regression with held-out scoring and calibration | M | P26.3 | §29 | SPLIT |
| P31.3a | Core: logistic regression fit, ridge | S | P26.3 | §29 | TODO |
| P31.3b | Core: held-out AUC with interval and calibration bins | S | P31.3a | §29 | TODO |
| P31.4 | Research-only report with calibration and ROC charts; no patient scores | M | P31.3, P26.4 | §29, ND-65 | TODO |
| P31.5 | Gradient boosting, kept only if it beats logistic regression | L | P31.3 | §29 | TODO |
