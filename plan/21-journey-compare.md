# Plan: clinical fingerprints and phenotype comparison (section 25)

Source: owner, 2026-12-25. Rows: `tracker/PHASE-P24-compare.md`. Only patients with a saved journey (§24).

## Fingerprint (computed by the app from the saved journey, no model call)
Diagnoses, treatments, diagnosis-treatment links with their source, important labs with flag and trend,
key decisions in order, phase order, day offsets. It is derived on request, not stored.

## Compare
- Pick two or many. Side by side for two: shared, only in one, different order or timing.
- Overlay for many: lanes aligned at day 0 = first record, or first record of a chosen diagnosis.
  A patient without it is listed as not aligned.
- Lab overlay: one test and one unit per chart; units are never converted.
- Matrix, patients by features, for any number; lines are drawn for at most 6 at once.
- Trace: pick a feature or an order of features and see which fingerprints have it.
- Similarity: Jaccard overlap of features (as ND-38), with the parts shown. Phenotype groups are a sort of
  that matrix, a demo aid, not a clinical phenotype.
- Model-suggested links count only when the switch for them is on.

## Rules
Same batch and owner only. These are individual patients: never exported, never a population finding (ND-19).
Missing is not negative. Difference is not cause (ND-1). In chat, patients are sent as P1, P2 and so on.

## Exit
On the fixture: two planted alike journeys rank closest; aligning at a diagnosis lines up their first
treatment; a test in two units gives two charts.
