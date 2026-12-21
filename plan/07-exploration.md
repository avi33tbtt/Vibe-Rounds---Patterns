# Plan: exploration workspace (section 11, proposed)

Source: the owner's idea discussion, 2026-12-21. Needs ND-33 to ND-35 (PROPOSED) before any build.

## Aim
A place to inspect how patterns behave. Not every look gives a finding; every look shows its evidence.
Core flow: pick an element, see what goes with it, what comes before and after, then test it as a pattern.

## Guarding against noise
- Start from a selected element, never a picture of everything.
- Show each share beside the base rate in the whole batch. A common element goes with everything.
- Signal view (default): enough patients, ranked by difference from base rate. Explore view: everything,
  with a warning. The cut-off values are demo values (ND-6). Frequency is not clinical importance.
- Say how many comparisons were looked at. Many comparisons give chance findings; no p-values (ND-30).
- A finding becomes a draft pattern, then is re-tested on another batch before anyone relies on it.

## Rules that still hold
Not causal (ND-1); small cells (ND-2); time kinds apart (ND-5); missing is never negative (ND-17); no lab
ranges beyond the source's own (ND-6); whole-batch work runs as a job; views audited; no new dependency
without the owner's OK.

## Build order and why
1. Co-occurrence table for one element. Builds on the population counts and diagnosis-treatment job.
2. Data quality. Early, because gaps and coding differences often look like patterns.
3. Before and after, with time gaps and follow-up available.
4. Keep the selection across views; save it as a draft pattern.
5. Cohort comparison.
6. Pictures (heatmap, network, sequences, overlap), only over results the tables already give.

One engine result (counts, denominators, limits) feeds every view.

## Full coverage (owner: exhaustive analytics and visualizations)
Everything in the idea discussion is in scope. Explore view offers all of it; Signal view keeps the screen
readable. Nothing is hidden for being weak, only ranked and labelled.
- Relationships: co-occurrence, temporal links, shared patients, strength, network, communities, bridges.
- Time: sequences, Sankey, transition matrix, time-to-next, time heatmap, pathway comparison, journeys,
  treatment start and switching, recurrence, repeat encounters, similar patient histories.
- Cohorts: grouped bars, UpSet, box plots, heatmap, network comparison, cohort-specific links.
- Elements: histogram, box plot, trend, source flags, availability, coding mismatches.
- Charts: scatter, forest, Kaplan-Meier, treemap, chord.

Kaplan-Meier, forest, adjusted estimates and similarity need a method the owner accepts first.
Pie, 3D and gauge charts stay out, as the discussion advised.
