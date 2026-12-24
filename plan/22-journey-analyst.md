# Plan: clinical analyst and exploration tracks (section 26)

Source: owner, 2026-12-25. Rows: `tracker/PHASE-P25-analyst.md`. Needs ND-62, ND-63.

## Idea
From one patient's journey, suggest tracks of patient-centred exploration; "More" gives new ones.

## Checks to look at (computed by the app, work with AI off)
| Group | Demo rule (ND-6, not clinical content) |
|-------|------------------------------------|
| Lab data | same test, same time, different values; more than one unit; a value far outside the batch spread; duplicate records |
| Care gap | a flagged result with no later repeat in the data; a diagnosis with no treatment or monitoring recorded |
| Care record | the same medicine in overlapping records; a treatment with no diagnosis recorded before it |
| Rare | an element or pair held by few patients of the batch |

Each item is "to check", with its rule, its records and what would explain it (e.g. care elsewhere).
Never "error", never advice (ND-1, ND-63). A missing record is not a missed action (ND-17).

## Tracks
A track is a question plus one operation from a fixed list the app already has: element in population,
similar group, order or sequence, lab spread, outcomes after, care path, count patients, a check above.
The model picks operation and elements and says why it matters for this patient. The server checks every id;
the app computes. Population figures are masked (ND-2); the Show hidden values switch follows ND-57.
Scope is shown: this patient, similar patients, or whole batch, with the patient's place beside the group.
"More" sends the titles already shown and refuses repeats. At most 5 per ask, 20 per patient.

## Rules
Model gets journey items and names, plus masked aggregates only (ND-21). Tracks are not stored (saving uses
the existing saved investigations if the owner asks later). Audited. Jobs for heavy work.

## Exit
On the fixture each planted check is found once; a track with an unknown operation or element is refused.
