# Plan: model-made questions, hidden values, patient summary (section 22)

Source: owner, 2026-12-23. Decisions: ND-57, ND-58. Rows: `tracker/PHASE-P21-ask-summary.md`.

## A. Ask a question: the model creates one
- A button, "Suggest a question", on the Ask a question screen (`Guide.jsx`).
- Sent: the offered question kinds, and element codes, names and masked counts (ND-21). No patient rows.
- Reply: a question kind id, one element per pick, a lab result where needed, days, and one line saying why it
  may be clinically meaningful.
- The server checks every id against what was sent, lab picks against tests, and no element twice.
  An unusable reply is refused and nothing is filled in.
- It only fills the form. The person can change it and presses "Get the answer" to run it (ND-37).
- Labelled "suggested by a model, unverified". The model computes no number and confirms nothing (ND-3).

## B. Show hidden values (ND-57)
- A switch, off by default, not remembered after reload. Only for a batch the signed-in account owns.
- ND-2 already allows this in the owner's own session. Exports, prints, reports, model payloads and other
  accounts' views stay masked.
- Stored results are already masked, so showing them means counting again, audited. Nothing unmasked is stored.
- Shown values are marked "under 5, do not share". Intervals on tiny groups are not precise.
- Not covered: lab units with fewer than 20 patients.

## C. Patient narrative summary and timeline (ND-58)
- In the patient view, on request only. The app first builds the dated events; dates and order are the app's.
- Sent: one synthetic patient's events as reference id, class, name, value and flag, and day offset from the
  first record. No patient id, name, birth date or calendar date. The screen says what is sent; the person confirms.
- Reply: a short case summary, and timeline entries. Each sentence cites reference ids.
- Refused if a cited id was not sent or a sentence cites none. A citation check does not prove a sentence is
  true, so each one opens its source records and the text is labelled unverified.
- No diagnosis, advice or cause that is not recorded (ND-1). Missing dates are said to be unknown.
- Not stored, not exported. A long record is cut by a stated rule and the screen says what was left out.

## Exit
On the fixture: a bad model reply fills nothing; hidden values never appear in an export or model payload;
a summary sentence with an unknown citation is refused. Tests use a fake model.

## Masked places (row P21.4)
| Screen | Masked by (`apps/api/src`, `packages/core`) | Row |
|--------|----------------------------------------------|-----|
| Population condition and treatment tables | `view-routes` with `elements/small-cells` | P21.5, P21.6 |
| Population labs table, pair counts, element detail | `view-routes`, `population-pairs`, `population-element` | P21.10 |
| Population overview, coverage, burden | `population-overview`, `-coverage`, `population/burden` | P21.11 |
| Lab summary, heatmaps, lab detail | `population/lab-summary`, `values`, `-conditions`, `-ages`, `labs/` | P21.12 |
| Linked elements, medication journey, encounters | `elements/co-occurrence`, `compare`, `timing`, `sequences`, `medications`, `recurrence`, `encounters` | P21.13 |
| Survival, strata, stability, link checks | `elements/survival`, `strata`, `stability`, `link-checks` | P21.14 |
| Pattern runs, paths, discovery (stored: count again) | `patterns/`, `pattern-*` | P21.15 |
| Similar patients | `similar/`, `similar-group` | P21.16 |
| Research and agentic results (stored: count again) | `research/`, `count-patients` | P21.17 |

Always masked: exports, printed reports, shared tables, model payloads and the agent's views.
