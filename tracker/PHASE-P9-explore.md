# Phase P9: Later: exploration workspace

Goal: from one element, inspect its links and timing, and save what is worth testing. Exit: on the planted
and null cohorts, the Signal view lists the planted link and not the null one. Opened by the owner;
it does not wait for P7 (synthetic data only).

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P9.10 | Event sequences (Sankey) and patient overlap (UpSet) for selected elements | L | P9.6 | §11 | SPLIT |
| P9.10a | Core: overlap and ordered paths for 2 to 4 elements, small cells; 1 test | S | P9.6 | §11, ND-5 | TODO |
| P9.10b | Sequence job and route; 1 db test | S | P9.10a | §11, ND-5 | TODO |
| P9.10c | Explore: choose elements, overlap bars and path table; 1 markup test | S | P9.10b | §11, ND-5 | TODO |
| P9.10d | Explore: Sankey of the shown paths; 1 markup test | S | P9.10c | §11, ND-5 | TODO |
| P9.11 | Transition matrix, time-to-next and time heatmap, pathway comparison | L | P9.10 | §11, ND-5 | TODO |
| P9.12 | Journeys: treatment start and switching, recurrence, repeat encounters, alluvial view | L | P9.10 | §11, ND-17 | TODO |
| P9.13 | Network communities and bridge elements | M | P9.9 | §11, ND-33 | TODO |
| P9.14 | Cohort views: grouped bars, box plots, network comparison, cohort-specific links | L | P9.7 | §11 | TODO |
| P9.15 | Charts: histogram, box plot, scatter, treemap, chord | L | P9.8 | §11 | TODO |
| P9.17 | Kaplan-Meier and forest plots with adjusted estimates | L | P9.16 | §11, ND-18 | TODO |
| P9.18 | Similar patient histories, inside the owner's own batch | M | P9.16 | §11, ND-19 | TODO |
