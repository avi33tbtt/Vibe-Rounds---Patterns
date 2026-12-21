# Plan: trust and discovery (section 12, proposed)

Extends section 11. Rows: `tracker/PHASE-P10-trust.md`.

## Trust
Each link can be challenged: artifact checks, stability, strata, replication on another batch, and a
scorecard on planted links. Results sit side by side with no combined score (ND-18).

## Reach
Discover surfaces links without a chosen element, saying how many it looked at. Code groups stop one signal
splitting across many codes; they are clinical content, so only the owner approves them (ND-6).
The analysis engine stays apart from the views: each result carries evidence, denominators, uncertainty and
limits, and many views use it.

## Data quality detail (row P9.4)
Also: missing terminology mappings, unknown code systems, missing lab units, date precision, resource types,
and coverage by time period.

## Model help against noise (ND-37)
The app computes every number; the model reads names, codes and masked aggregates and helps a person decide
what to look at first. It reuses the existing AI settings, payload builder, reply check and audit (off by
default). One call covers a batch of links, results are kept, and cost is shown before sending (R10).
A model tends to favour well-known links and can bury new ones, so its labels never delete anything and are
scored on planted and null links (P10.19).
