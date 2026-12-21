# Phase P2: Data in

Goal and exit: `plan/05-roadmap.md`, P2. Starts after P1 is DONE.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P2.1 | FHIR batch import as a job: validate, store raw, record batch (data-use attestation first) | L | P1.6, P1.9 | §6, §7 | SPLIT |
| P2.1a | Batch and raw-resource tables and store; attestation recorded; test | S | P1.6, P1.9 | §6, §7 | TODO |
| P2.1b | Bundle validator in `packages/core`; test | S | P1.9 | §7 | TODO |
| P2.1c | Import job: validate then store in chunks; test | S | P2.1a, P2.1b | §7 | TODO |
| P2.1d | `POST /api/batches`, attestation required, owner only, audited; test | S | P2.1c | §6 | TODO |
| P2.2 | Terminology: code systems, display names, load and lookup | M | P1.3 | §7 | TODO |
| P2.3 | Contextual elements: code, meaning, class, time kind (one element-meaning layer, R1) | M | P2.1, P2.2 | R1 | TODO |
| P2.4 | One count source: raw rows, distinct data points, elements, patients, tested for agreement (R4) | S | P2.3, P1.7 | R4 | TODO |
| P2.5 | Unidentified data grouped with quality note; never paired (R5) | S | P2.3 | R5 | TODO |
| P2.6 | Number formatting helper: exact stored, rounded shown (R6) | S | P1.1 | R6 | TODO |
