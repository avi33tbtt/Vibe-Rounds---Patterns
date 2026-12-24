# Plan: methods with time (section 28)

Rows: P27, P28, P30. Rules: section 27.

## Sequence mining (P27)
PrefixSpan over day-ordered element sets; same day is one set. Settings: least patients, most length,
largest gap. Beside each sequence: support, share among those with the first part, base rate. Order that
cannot be told is left out and counted. A result opens as a draft pattern. Compare with `patterns/discover`.
Score on planted and null order before showing it.

## Time until an event (P28)
- Kaplan-Meier exists. Add two-group curves and a log-rank test, with patients at risk.
- Cox model for a few chosen covariates fixed at the index date. Show hazard ratios with intervals, events
  per covariate, and a proportional-hazards check. Refuse when events are too few (demo cut, ND-6).
- Competing events and death are stated as censored or not; never silently.
- Random survival forest: later, only with far more data.

## Pathways and trajectories (P30)
- Markov chain: next recorded element with counts; a memory-of-one limit is stated on screen.
- Sequence alignment distance between two timelines, to compare journeys without a model. Show the aligned
  events, not only a score. Dynamic time warping only if alignment is not enough.
