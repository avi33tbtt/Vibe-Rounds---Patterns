# Phase P9: Later: exploration workspace

Goal: from one element, inspect its links and timing, and save what is worth testing. Exit: on the planted
and null cohorts, the Signal view lists the planted link and not the null one. Opened by the owner;
it does not wait for P7 (synthetic data only).

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P9.12 | Journeys: treatment start and switching, recurrence, repeat encounters, alluvial view | L | P9.10 | §11, ND-17 | SPLIT |
| P9.12a | Core: first medication and next new medication, time bands, small cells; 1 test | S | P9.10 | §11, ND-17 | TODO |
| P9.12b | Medication journey job and route; 1 db test | S | P9.12a | §11, ND-17 | TODO |
| P9.12c | Explore: medication journey table and alluvial view; 1 markup test | S | P9.12b | §11, ND-17 | TODO |
| P9.12d | Core and job: the selected element recorded again after a gap; 1 test | S | P9.12c | §11, ND-17 | TODO |
| P9.12e | Explore: show recurrence; 1 markup test | S | P9.12d | §11, ND-17 | TODO |
| P9.12f | Keep encounter class and dates for analysis, apart from element counts; 1 db test | S | P9.12e | §11, ND-17 | TODO |
| P9.12g | Repeat encounters: counts per patient band, job, route and view; 1 test | S | P9.12f | §11, ND-17 | TODO |
| P9.13 | Network communities and bridge elements | M | P9.9 | §11, ND-33 | TODO |
| P9.14 | Cohort views: grouped bars, box plots, network comparison, cohort-specific links | L | P9.7 | §11 | TODO |
| P9.15 | Charts: histogram, box plot, scatter, treemap, chord | L | P9.8 | §11 | TODO |
| P9.17 | Kaplan-Meier and forest plots with adjusted estimates | L | P9.16 | §11, ND-18 | TODO |
| P9.18 | Similar patient histories, inside the owner's own batch | M | P9.16 | §11, ND-19 | TODO |
