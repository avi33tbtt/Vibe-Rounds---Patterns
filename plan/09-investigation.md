# Plan: one investigation, many lenses (section 13)

Source: repository audit given by the owner, 2026-12-21. Rows: `tracker/PHASE-P11-investigation.md`.

## Problem
The analyses exist; they are not connected. Explore is one long page of separate buttons, batch-wide views
sit among element views, the network cannot be selected or expanded, evidence for a link is spread out, and
an investigation cannot be saved.

## Aim
Element -> relationship -> time -> cohorts -> evidence -> draft pattern, without losing the question.

## Screen
- Header: the element, its patients, the chosen linked element, and the Signal / Explore switch.
- Lenses: Links, Time, Cohorts, Labs (investigations only), Evidence. One lens shows at a time.
- Picking a link in a table, heatmap or network sets the linked element for every lens.
- Batch-wide views (treemap, medication journey, repeat encounters) move to Population.

## Rules
- State is the element, linked element, lens and mode, kept in the URL hash. No patient ids, no
  `localStorage`. Results stay in memory, so changing lens does not count again.
- One calculation per result; charts and the evidence panel read it, never recompute it.
- Evidence shows each dimension apart, with denominators and limits, and no combined score (ND-18).
  A check not yet run says "not run", never "passed".
- Signal is the default and ranks; Explore shows all with a warning (ND-34). A lens with no ranking says so.
- Small cells (ND-2), time kinds apart (ND-5), order is not cause (ND-1), audit (ND-7) all stay.

## Order
1. Test the P9 exit check (planted link listed, null link not), so later moves cannot break it unseen.
2. Context and lenses. 3. Link selection and evidence panel. 4. Graph and pathway navigation.
5. Saved investigations.

## Put off (ND-41)
New chart types, complex graph layouts, automatic discovery, AI wording of links, new statistical methods.
P10 is LOCKED, not dropped. P10.8, P10.11 and P10.12 are covered here.

## Keep as is
The engines, statistics and safeguards. Radial network, heatmap, chord and treemap stay as summaries.
