# Plan: pattern analytics and population analytics (section 16)

Source: owner request, 2026-12-21. Rows: `tracker/PHASE-P12-insights.md`, P12.10 on.

## Done already (2026-12-21)
Chains of any length up to 50 steps, edit (new version), rename, delete (hidden, history kept), and
classification of imported codes (ND-43).

## Patterns tab
- Funnel: patients reaching each step, with the drop between steps.
- Time between steps: median and spread for each gap.
- Per-step windows, a step that must be absent, and "any of these" steps.
- What comes next: the elements most often recorded after the chain so far, beside their base rate.
- Compare groups: the same chain with and without an element, or by age band and sex.
- Drill down: the owner lists patients who completed or stopped at a step.
- Build by clicking: add a suggested next step and see the count before saving.
- Compare versions and batches side by side.

## Population tab
- Overview: patients, records, date span, age average, median and range, sex split, records per patient.
- Heatmaps: condition and finding by age band and by sex; condition by condition; condition by year.
- Element detail: pick one element to see its patients, age and sex, what goes with it, records per year,
  values and share above and below range, and treatments.
- Every chart opens the element detail, and the detail links to Explore and to a new pattern.

## Rules
- Age and sex come from the Patient resources through the one meaning layer (ND-13). Age is at the patient's
  latest record, and unknown is shown on its own.
- Aggregates only, groups under 5 hidden (ND-2). Counts show their word (ND-15). No causal wording (ND-1).
- Heavy counts run as jobs. No new dependency without the owner's OK.
- ND-41 holds new chart types and methods until P11 exits. These rows were asked for by the owner; confirm
  that P11 is closed, or lift ND-41, before P12.10.
