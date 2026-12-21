# Plan: exploring similar patients (section 15)

Source: owner request, 2026-12-21. Rows: not yet in the tracker (to be added next).

## Idea
Today "Find similar patients" ranks 10 patients by shared codes. Instead: **choose what "similar" means, get
that group, then see how the group differs in everything that was not used to match.**
Example: match on the same diagnosis, then see how comorbidities and labs vary. Or match on a lab pattern,
then see which diagnoses turn up.

## Match by (one or several, combined with All or Any)
| Lens | A patient matches when |
|------|------------------------|
| Diagnosis or finding | has the chosen conditions of this patient |
| Treatment | had the chosen medications or procedures |
| Lab present | has the chosen test |
| Lab value | latest value is within a chosen band of this patient's, same unit |
| Above or below range | latest result is flagged the same way (file flag or stored range only) |
| Lab trend | series is rising, falling, steady or swinging the same way (3 or more dated values) |
| Age and sex | same age band, same sex |
| Order | had the same elements in the same order (uses pattern chains) |

Each chosen feature is a chip that can be removed or changed, and the group updates.

## See variation (every dimension not used to match)
- Comorbidities: share in the group beside the share in the whole batch, biggest gap first.
- Labs: spread, share above and below range, and trend mix.
- Treatments: what was given, and what differs.
- Age and sex: distribution of the group beside the batch.
- Subgroups: split the group by one element (with and without) and set the two side by side.

## Explore onward
- Click any row to add it as a match feature, or to exclude it ("like this, but without X").
- A trail shows each step with the group size, and any step can be undone.
- Open a patient from the group and start again from that patient.
- Save the view (features only) and reopen it; draft a pattern from it.

## Screen (Patients tab, "Similar patients")
Feature chips, then group size, then tabs: Patients, Comorbidities, Labs, Treatments, Age and sex.
The patient list shows why each one matched and what differs.

## Rules
- Same batch only (ND-38). Group figures under 5 are hidden (ND-2). One patient is never a population finding.
- No invented ranges or thresholds: units stay apart, nothing is converted; trend cut-offs are demo values (ND-6).
- Time kinds stay apart (ND-5). A missing record is not a negative. Difference is not cause (ND-1).
- Trend and value matching use only data up to a shown date, so the comparison says what it compared.

## Order
1. Core matcher and diagnosis lens. 2. Variation: comorbidities. 3. Flag lens and labs view.
4. Trend and value lenses. 5. Age and sex (needs section 16 demographics). 6. Trail, exclude, subgroups.
7. Save and draft pattern.
