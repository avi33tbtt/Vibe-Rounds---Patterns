# Phase P26: Statistics and ML foundation

Goal: data and scoring before methods (`plan/23-ml-foundation.md`). ND-64 accepted. Started by the owner 2026-12-25.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P26.4 | Method run record: method, version, settings, seed, batch; job and audit | M | P26.2 | §27, ND-4 | SPLIT |
| P26.4a | Table and store for method runs: method, version, settings, seed, batch; removed with its batch | S | P26.2 | §27, ND-4 | TODO |
| P26.4b | Method job wrapper: owner-only start and read routes, masked result saved as a run, audited | S | P26.4a | §27, ND-2 | TODO |
| P26.5 | (YOU) Generate a Synthea batch and import it | S |  | §27 | TODO |
| P26.6 | Fix what the Synthea import shows: size, speed, unmapped codes | M | P26.5 | §27 | TODO |
