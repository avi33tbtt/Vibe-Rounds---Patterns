# Plan: exploring similar patients (section 15)

Source: owner requests, 2026-12-21 and 2026-12-22. Rows: not yet in the tracker (see section 16, intake).

## Idea
Today "Find similar patients" ranks 10 patients by shared codes. Instead: **choose what "similar" means, get
that group, then see how it varies in everything not used to match.** Start from a patient, or from any feature.

## Match by (combine with All, Any, or "at least k of n"; any lens can also exclude)
| Lens | A patient matches when | Then look at |
|------|------------------------|--------------|
| Diagnosis or finding | has the chosen ones | comorbidity variation, labs |
| Comorbidity profile | shares most of the whole set (overlap slider) | what differs |
| Treatment | had the chosen medications or procedures | diagnoses, lab trends |
| Lab present | has the chosen tests | diagnoses, comorbidities |
| Lab value | latest, first, highest or lowest is in a chosen band, same unit | diagnoses |
| Above or below range | chosen result is high, low or normal (file flag or stored range) | diagnoses, comorbidities |
| Lab combination | several labs flagged the same way at once | diagnoses |
| Lab trend | rising, falling, steady or swinging (3 or more dated values) | diagnoses, treatments |
| Crossing | went from in range to out of range, or back | what was recorded around it |
| Age and sex | age band, sex | everything |
| Sequence | had elements in the same order, within a window | what came next |
| Timing | chosen element first recorded at a similar age | comorbidities |

Each feature is a chip that can be removed or changed; the group and its size update.

## See variation (every dimension not used to match)
- Comorbidities: share in group beside share in batch, biggest gap first; how many each patient has.
- Common combinations: the most frequent diagnosis sets inside the group.
- Labs: spread, share above and below range, trend mix, lines over time with the median.
- Treatments: what was given, order, what differs.
- Age distribution and sex, group beside batch.
- Heatmap: patients by elements, so sub-clusters are visible.
- Split: by one element, age band, sex or lab flag, and set the sides beside each other.

## Explore onward
- Click any row to require or exclude it. A trail shows each step with group size; any step can be undone.
- Compare two saved groups. Open a patient and restart from them.
- Each patient row shows why it matched and what differs.
- Save the view (features only), or draft a pattern from it.

## Screen (Patients tab, "Similar patients")
Chips, group size, then tabs: Patients, Comorbidities, Labs, Treatments, Age and sex, Heatmap.

## Rules
- Same batch only (ND-38). Group figures under 5 are hidden (ND-2). One patient is never a population finding.
- No invented ranges: units stay apart, nothing is converted. Trend and band cut-offs are demo values (ND-6).
- Time kinds stay apart (ND-5). A missing record is not a negative. Difference is not cause (ND-1).
- Value and trend matching say which dates they used. Heavy matching runs as a job (TRACKER rule 10).

## Order
1. Core matcher, diagnosis and comorbidity lenses. 2. Job route and screen with chips. 3. Comorbidity variation.
4. Flag, value and combination lenses; labs view. 5. Trend and crossing lenses. 6. Age and sex (needs P12.15).
7. Treatment, sequence and timing lenses. 8. Trail, exclude, split, heatmap. 9. Compare, save, draft pattern.
