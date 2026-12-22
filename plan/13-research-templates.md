# Plan: research templates (section 17)

Source: owner request, 2026-12-22 (use-case catalogue and template ideas). Rows: `docs/archive/PHASE-P16-templates.md`.

## Idea
A **Research** area above the other tabs. The person picks a research question, maps it to elements in their
batch, checks the data can support it, runs the steps and reads a report that leads back to the records.
Templates reuse the app's analyses. They add no new statistics and replace no tab.

## Missions (how the library is grouped)
1. Describe: what is in this population?
2. Characterize: what does this condition or element look like?
3. Compare: how do groups differ?
4. Discover: what patterns, sequences and links are recorded?
5. Investigate: which patients and records support or contradict a pattern?

## A template
Versioned JSON: question, mission, element slots, cohort (include, exclude, age, sex, dates), ordered steps,
parameters, and limits of interpretation. A step names one operation from a fixed list with checked
parameters. No SQL, script or unknown field is accepted, and a template never widens permissions.
A pathway is a template whose steps include other templates.

## Every run and report shows
Cohort criteria, batch, template version, sample size and denominators, missing data, method, limits, and
links: signal, element, cohort, patient, record. Patient links are for the owner only and audited.

## First templates, and what each needs
| Template | Uses | Needs |
|----------|------|-------|
| Data feasibility | coverage, eligible patients, follow-up | P15.6 |
| Population profile | overview, age and sex, burden | P15 |
| Condition profile, comorbidity | element detail, heatmaps, comorbidities | P12 |
| Lab research, phenotype | lab summary, similar patients | P13, P15.4 |
| Sequences, treatments | patterns, discovery, medication journey | P14 |

## Claims
Templates describe and explore (levels 1 and 2 of the catalogue). Confirmatory support needs predefined,
validated methods and a separate decision. Clinical evidence is never claimed. A result on the batch it was
found in is not a test (ND-35). Records show order, not progression, effect or cause (ND-1).

## Rules
- Small groups hidden in results and exports (ND-2). One patient is not a population finding.
- Same batch only. Missing is not negative (ND-17). Time kinds stay apart (ND-5).
- Built-in templates are demo content until the content owner approves them (ND-6).
- Runs are jobs. No model writes or runs a template. No new dependency without the owner's OK.

## Put off
- Sharing templates between users or sites: with P7 (ND-22).
- Phenotype clustering, adjusted comparisons, significance tests: each needs a method decision.
- Location and facility comparison, referrals: the app does not keep that data.
- Length of stay, readmission, outcomes: first check the imported data can support them.

## Order
1. Spec and validator. 2. Cohort and feasibility. 3. Run job. 4. Screens. 5. Built-in templates.
6. Own templates and pathways. 7. Masked report. 8. Exit check.
