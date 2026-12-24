# Plan: statistics and machine learning, foundation (section 27)

Source: owner request, 2026-12-25. Rows: phase P26. Time methods: section 28. Set methods: section 29.

## Goal
Explore patterns with statistics and ML. A patient is a **set of codes** (resource type and term code) or a
**timeline of codes** (the same, with time). Output is a lead to check, never proof, cause or advice.

## Already in the app (extend, do not rebuild)
Kaplan-Meier (`elements/survival`), Jaccard similar patients (`elements/similar`), frequent chains
(`patterns/discover`), overlap and order (`elements/sequences`), groups of linked elements
(`elements/communities`), strata, split stability, link checks.

## Rules for every method
- Pure JavaScript in `packages/core`, tested against reference values (ND-8). No new dependency without the owner's OK.
- Runs as a job, audited. Fixed random seed; the result stores method, version, settings and batch.
- Groups under 5 hidden (ND-2). No causal wording (ND-1). No code is not absence (ND-17).
- Time kinds are never mixed (ND-5). Say how many patients were left out and why.
- Say how many candidates were tested. Correct for multiple testing where a p-value is shown.
- A finding is a draft until run on another batch (ND-35).

## Leakage (anything that predicts)
Use only records dated before the index date. Test on later periods or another batch, split by patient.
Never use the target, or codes recorded with it, as a feature. Report against a base-rate baseline.

## Data
The demo set (120 patients, few elements) tests code; it cannot teach anything.
- Planted-signal generator: known, null and confounded links, so each method can be scored (ND-26).
- Synthea for volume. It is run by the owner outside the app. Models will mostly relearn its built-in rules.
- Rare codes: group into broader classes (P10.3, owner-approved; ND-6). Until then, set a least patient count.
- Lab values and units add much beyond codes: units stay apart, flags come only from the source.

## Visuals (owner, 2026-12-25)
Each method screen has a chart where it helps: inline SVG, no new dependency, readable in print, hidden
values never drawn. Sequences: flow diagram and support bars. Time: step curves with numbers at risk,
forest plot of ratios. Groups: heatmap of top codes, size bars. Similarity: contribution bars. Pathways:
node and arrow map. Alignment: two tracks with matched events joined. Models: calibration and ROC plots.

## Order
P26 foundation, P27 sequences, P28 time to event, P29 patient groups, P30 similarity and pathways,
P31 prediction and odd records. Sequence neural models (GRU, RETAIN, BEHRT) are not planned: too little data.
