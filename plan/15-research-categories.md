# Plan: research categories (section 19)

Source: owner request, 2026-12-22. Rows: `tracker/PHASE-P18-categories.md`.

## Idea
Four research categories in the Research library (§17). A category says what the question is about; a
mission says what kind of analysis it is. Each is built from templates on the same fixed operations.

## Categories
| Category | Covers | Uses | Limit |
|----------|--------|------|-------|
| Outcomes research | clinical outcomes, complications, disease progression, recovery, outcome differences | recorded later conditions, encounters, lab change, follow-up | only what is recorded; no record is not recovery |
| Comparative cohort research | populations, phenotypes, treatments, biomarkers, outcomes | two cohorts side by side; lab results as biomarkers | crude, unadjusted; no treatment effect |
| Diagnostic and care pathway research | diagnostic patterns, investigation sequences, decision pathways, treatment transitions | sequences, medication journey | recorded order, not the reason for a decision |
| Public health and surveillance research | disease trends, population patterns, demographic differences, emerging signals | counts by period, age band, sex | one batch is not a population; a rise may be a change in recording |

## Rules
- §17 rules apply: small groups hidden (ND-2), not causal (ND-1), missing is not negative (ND-17), time
  kinds apart (ND-5), demo content until approved (ND-6), another batch before a finding counts (ND-35).
- Each outcome is defined from elements the person picks, and the report shows that definition.
- Short follow-up is reported as its own state, never as no outcome.
- No significance tests, adjustment or outbreak alerts. Each needs its own method decision.

## Check first
No analysis reads death, discharge result, location or ethnicity today, so outcomes that need them are
not offered. The import keeps the patient's address, but using it needs the owner's OK (it can identify
people). Demographic differences mean age and sex only.

## Exit
Each category has one built-in template that runs from question to report, with counts that agree with
the tabs and nothing under 5 in an export.
