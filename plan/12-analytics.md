# Plan: pattern analytics and population analytics (section 16)

Source: owner requests, 2026-12-21 and 2026-12-22. Rows: `tracker/PHASE-P12-insights.md`, P12.10 on.

## Done already (2026-12-21)
Chains of any length up to 50 steps, edit (new version), rename, delete (hidden, history kept), and
classification of imported codes (ND-43). 2026-12-22: Population lists labs and observations.

## Patterns tab
- Funnel: patients reaching each step, with the drop between steps.
- Time between steps: median and spread for each gap.
- Per-step windows, a step that must be absent, and "any of these" steps.
- What comes next: the elements most often recorded after the chain so far, beside their base rate.
- Compare groups: the same chain with and without an element, or by age band and sex.
- Drill down: the owner lists patients who completed or stopped at a step.
- Build by clicking: add a suggested next step and see the count before saving.
- Compare versions and batches side by side.
- Lab steps: a step can be "above range", "below range", "rising" or "falling", not only a code.
- Branches: after a step, show each path patients took, as a flow picture with counts.
- Discover: list the most frequent chains of 2 or more steps, to open and edit as a pattern.
- Duplicate a pattern; restore a deleted one.

## Population tab
- Overview: patients, records, date span, age average, median and range, sex split, records per patient.
- Heatmaps: condition and finding by age band and by sex; condition by condition; condition by year.
- Element detail: pick one element to see its patients, age and sex, what goes with it, records per year,
  values and share above and below range, and treatments.
- Age distribution chart, by sex; new records of a condition by age band.
- Disease burden: conditions per patient, and the most common combinations.
- Labs: every test with share above and below range and trend mix.
- Data coverage: patients with no diagnoses, labs or dates, so gaps are not read as absence.
- Filter the whole tab by age band, sex, year or element.
- Every chart opens the element detail, and the detail links to Explore, Similar and a new pattern.

## Rules
- Age and sex come from the Patient resources through the one meaning layer (ND-13). Age is at the patient's
  latest record, and unknown is shown on its own.
- Aggregates only, groups under 5 hidden (ND-2). Counts show their word (ND-15). No causal wording (ND-1).
- Heavy counts run as jobs. No new dependency without the owner's OK.
- ND-41 holds new chart types and methods until P11 exits. The owner has asked for these; record that ND-41
  is lifted for them at intake, as a new DECISIONS row.

## Intake (the next three "do next" chats: tracker only, no code)
New rows go in a new file `tracker/PHASE-P13-explore.md` (4 KB limit; a second phase if needed), added to the
phase table. Every row is size S, or is split.
1. Similar patients: rows for section 15, Order 1 to 9. Add the ND-41 row.
2. Patterns: rows for the new items above (lab steps, branches, discover, duplicate, restore). Recheck
   P12.10 to P12.14, and split the M rows.
3. Population: rows for the new items above. Recheck P12.15 to P12.19, split the M rows, set the build order
   across P12 and P13.
