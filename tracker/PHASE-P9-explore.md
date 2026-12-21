# Phase P9: Later: exploration workspace

Goal: from one element, inspect its links and timing, and save what is worth testing. Exit: on the planted
and null cohorts, the Signal view lists the planted link and not the null one. Opened by the owner;
it does not wait for P7 (synthetic data only).

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P9.2 | Co-occurrence for one element: patients, share, base rate, small cells; job and route | M | P9.1 | §11, ND-33 | SPLIT |
| P9.2a | Co-occurrence counts for one element: patients, share, base rate, small cells; in core, 1 test | S | P6.7 | §11, ND-33 | TODO |
| P9.2b | Co-occurrence job and route, owner only, audited, comparisons counted; 1 test | S | P9.2a | §11, ND-34 | TODO |
| P9.3 | Element page: ranked related elements, Signal and Explore views, comparisons counted | M | P9.2 | §11, ND-34 | TODO |
| P9.4 | Data quality screen: missing dates, codes, names and units, duplicates, follow-up, record density | M | P9.1 | §11, ND-17 | TODO |
| P9.5 | Before and after a selected element: time gaps, follow-up available, lab trend availability | M | P9.3 | §11, ND-5 | TODO |
| P9.6 | Selection kept across views; save a finding as a draft pattern | M | P9.5 | §11, ND-35 | TODO |
| P9.7 | Compare two cohorts built from elements: prevalence with intervals, differences in links | L | P9.6 | §11 | TODO |
| P9.8 | Lab element detail: distribution per unit, source flags only, unit and code mismatches | M | P9.4 | §11, ND-6 | TODO |
| P9.9 | Heatmap, then neighbour network, over P9.2 results | L | P9.6 | §11 | TODO |
| P9.10 | Event sequences (Sankey) and patient overlap (UpSet) for selected elements | L | P9.6 | §11 | TODO |
| P9.11 | Transition matrix, time-to-next and time heatmap, pathway comparison | L | P9.10 | §11, ND-5 | TODO |
| P9.12 | Journeys: treatment start and switching, recurrence, repeat encounters, alluvial view | L | P9.10 | §11, ND-17 | TODO |
| P9.13 | Network communities and bridge elements | M | P9.9 | §11, ND-33 | TODO |
| P9.14 | Cohort views: grouped bars, box plots, network comparison, cohort-specific links | L | P9.7 | §11 | TODO |
| P9.15 | Charts: histogram, box plot, scatter, treemap, chord | L | P9.8 | §11 | TODO |
| P9.16 | (YOU) Accept methods for survival, forest, adjusted estimates and patient similarity | S | P9.7 | §11, ND-6 | TODO |
| P9.17 | Kaplan-Meier and forest plots with adjusted estimates | L | P9.16 | §11, ND-18 | TODO |
| P9.18 | Similar patient histories, inside the owner's own batch | M | P9.16 | §11, ND-19 | TODO |
