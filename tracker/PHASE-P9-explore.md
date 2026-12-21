# Phase P9: Later: exploration workspace

Goal: from one element, inspect its links and timing, and save what is worth testing. Exit: on the planted
and null cohorts, the Signal view lists the planted link and not the null one. Opened by the owner;
it does not wait for P7 (synthetic data only).

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P9.7 | Compare two cohorts built from elements: prevalence with intervals, differences in links | L | P9.6 | §11 | SPLIT |
| P9.7a | Core: two groups from two elements, prevalence with intervals, small cells; 1 test | S | P9.6 | §11, ND-2 | TODO |
| P9.7b | Comparison job and route; 1 db test | S | P9.7a | §11, ND-2 | TODO |
| P9.7c | Explore: compare two groups; 1 markup test | S | P9.7b | §11, ND-2 | TODO |
| P9.7d | Differences in links of the selected element between the groups: core and job; 1 test | S | P9.7c | §11, ND-2 | TODO |
| P9.7e | Explore: show the differences in links; 1 markup test | S | P9.7d | §11, ND-2 | TODO |
| P9.8 | Lab element detail: distribution per unit, source flags only, unit and code mismatches | M | P9.4 | §11, ND-6 | TODO |
| P9.9 | Heatmap, then neighbour network, over P9.2 results | L | P9.6 | §11 | TODO |
| P9.10 | Event sequences (Sankey) and patient overlap (UpSet) for selected elements | L | P9.6 | §11 | TODO |
| P9.11 | Transition matrix, time-to-next and time heatmap, pathway comparison | L | P9.10 | §11, ND-5 | TODO |
| P9.12 | Journeys: treatment start and switching, recurrence, repeat encounters, alluvial view | L | P9.10 | §11, ND-17 | TODO |
| P9.13 | Network communities and bridge elements | M | P9.9 | §11, ND-33 | TODO |
| P9.14 | Cohort views: grouped bars, box plots, network comparison, cohort-specific links | L | P9.7 | §11 | TODO |
| P9.15 | Charts: histogram, box plot, scatter, treemap, chord | L | P9.8 | §11 | TODO |
| P9.17 | Kaplan-Meier and forest plots with adjusted estimates | L | P9.16 | §11, ND-18 | TODO |
| P9.18 | Similar patient histories, inside the owner's own batch | M | P9.16 | §11, ND-19 | TODO |
