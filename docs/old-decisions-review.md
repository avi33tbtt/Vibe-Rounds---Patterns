# Old decisions review (experiment `d2d45af`)

Verdict per decision: **KEEP**, **CHANGE** or **DROP**. ND-n = already proposed in `DECISIONS.md`. "Candidate" = a new ND row P0.2c will number. Nothing here is accepted until row P0.9.

## Part 1: PD-1 to PD-18 (row P0.2a)

| Old | Topic | Verdict | Reason (one line) | Goes to |
|-----|-------|---------|-------------------|---------|
| PD-1 | New repo, copy modules at pinned commit | DROP | This repo is the product; no bulk copy. A port needs a written row (plan §1). | plan §1 |
| PD-2 | Stack: Node, Express 5, `pg`, one `index.html`, no build, `--selftest` per module | CHANGE | Node and PostgreSQL stay the default until ND-8; drop "no build step" and one-file UI; keep tests per module and "no new dependency without the owner's OK". | ND-8 (P0.3) |
| PD-3 | Same import table shape as the cohort app, `fhir_*_<batch>` | CHANGE | The product owns its schema through migrations and does not stay compatible with another app. Whether to keep one table set per batch is an open design point. | ND-8, P1.3, P2.1 |
| PD-4 | Pattern ID, integer version, canonical JSON, SHA-256 definition hash, versions never edited | KEEP | Needed for citing, sharing and revalidating. Re-check the ID format at P5. | candidate |
| PD-5 | Three separate statuses; AI never sets human or statistical status | KEEP | Core safety design. | ND-3 |
| PD-6 | Lifecycle label derived from the statuses and the latest evidence run | KEEP | Derived, not stored, avoids contradictions. Re-check the label set at P5. | candidate |
| PD-7 | Append-only history; human verification pinned to version and run | KEEP | Auditability. | ND-4 |
| PD-8 | Demo content until the content owner reviews; "Human Verified" is not regulatory approval | CHANGE | Keep the demo-content rule. "Human Verified" needs a product definition from the policy and the named reviewer (P0.5, P0.6), not just the owner. | ND-6, P0.5 |
| PD-9 | Not causal; limitations block; crude statistics first | KEEP | Applies to every output. | ND-1 |
| PD-10 | Counts under 5 patients hidden outside the owner's session and in exports; `insufficient_data` status | KEEP | The threshold of 5 is confirmed with governance in the policy. | ND-2 |
| PD-11 | Multiple testing: record number of tests, FDR-adjusted q-value | KEEP, later | Matters once many patterns are tested or discovered (P4, P9). Thresholds stay demo values. | candidate, P4 |
| PD-12 | Time kinds and precision; same-day events are "same day", not "before" | KEEP | The audit's R8 noise comes from ignoring this. | ND-5 |
| PD-13 | AI off by default; aggregate-only payload; schema-checked reply; audited; model called from the browser with the person's own key | CHANGE | Keep off by default, aggregate-only, schema check and audit. Where the call runs and who holds the key is a product choice (P6). | candidate, P6 |
| PD-14 | Sharing by package file; pattern-only default; manifest and checksums; case export needs approval | CHANGE | Keep package, default, manifest and audit. Case-level export is out of the first product; it returns only with governance approval (P7). | candidate, P7 |
| PD-15 | De-identification: random keys, date shift, coarse ages, k-anonymity check, "not a certification" | KEEP, later | Sound principle; the method needs expert review before any real export (P7). | ND-7, P7 |
| PD-16 | Internal review is not external validation | KEEP, later | Two tracks stay separate (P9). | candidate, P9 |
| PD-17 | Data-use rule with an attestation checkbox before import | CHANGE | A tick box is not a control. Replaced by the real-use policy; synthetic only until it is accepted. | P0.5, plan §6 |
| PD-18 | Roles admin, reviewer, user; named permissions; second reviewer optional in the prototype | CHANGE | Keep the roles. Second reviewer on by default in the product; permission list rewritten in P1.4. | candidate, P1.4 |

## Summary

KEEP 10 (PD-4, 5, 6, 7, 9, 10, 12, and 11, 15, 16 as "later"), CHANGE 7 (PD-2, 3, 8, 13, 14, 17, 18), DROP 1 (PD-1). Six rows already live as ND-1 to ND-7.

Candidates for P0.2c to number: pattern identity and versioning; derived lifecycle label; multiple-testing record; AI payload and call location; sharing modes; external validation as a separate track; second reviewer by default.

Open points for the owner: PD-3 (one table set per batch or one shared set), PD-13 (where the AI call runs).

## Part 2: PD-19 to PD-30 (row P0.2b)

"Cascade" is the experiment's name for ordered, time-windowed patterns. In the product the matching work is "test a pattern" (P4) and "discovery" (P9).

| Old | Topic | Verdict | Reason (one line) | Goes to |
|-----|-------|---------|-------------------|---------|
| PD-19 | Cascade is a module inside the app; no second app or data pipeline | KEEP | One app, one pipeline. The feature name is chosen in P4. | candidate |
| PD-20 | Reads only the contextual elements; a stored table only if measured speed needs it | KEEP | Same single meaning layer as R1 (P2.3). | candidate |
| PD-21 | Test a defined pattern before automatic discovery | KEEP | Matches the first release (P4, then P9). | plan §7 |
| PD-22 | v1 event types: conditions, observations, mixed; medications and procedures later | CHANGE | The audit shows treatments are central to patient views (P3). Event types for the first pattern test are decided when P4 starts. | open point, P4 |
| PD-23 | PrefixSpan written in-repo; no isolation forest, regression, survival or causal methods; strata only | KEEP, later | The "no causal methods" limit holds (ND-1). The algorithm itself belongs to discovery (P9). | ND-1, P9 |
| PD-24 | Outcomes "no B", "B before A", "B after A", "same time", "insufficient follow-up", "unknown" never merged | KEEP | Needed for honest pattern tests (P4). | candidate |
| PD-25 | Episode: same patient and code within a gap is one episode (demo gaps: 1 day observation, 30 days condition) | KEEP | Audit R3 needs episodes in the timeline too. One definition for timeline and patterns; gaps stay demo values. | candidate, P3.4 |
| PD-26 | Population association mining and single-patient anomaly detection are separate; one patient is never a population finding | KEEP | Keeps views honest. | candidate |
| PD-27 | Future phases U to Z; a sensitivity variation is stored against the base version, not as a new version | CHANGE | The phase list is replaced by the roadmap. The variation rule stays, for later (P9). | P9 |
| PD-28 | Evidence dimensions shown separately, no combined confidence score; conflicts surfaced, not replaced by the newest | KEEP | Avoids false precision. | candidate |
| PD-29 | Cohort comparisons crude and labelled; adjusted analysis needs a new decision | KEEP, later | Follows ND-1. Comparisons are post-first-release (P9). | P9 |
| PD-30 | Not in scope: diagnosis, treatment or prescribing advice, unvalidated risk prediction, real-time alerts, general chatbot, second FHIR pipeline, live multi-site exchange | KEEP | Becomes the product's non-goals list. Revisit only by a new decision. | candidate |

### Part 2 summary

KEEP 10 (PD-19, 20, 21, 24, 25, 26, 28, 30, and 23, 29 as "later"), CHANGE 2 (PD-22, 27), DROP 0. Nothing here is accepted until P0.9.

Candidates for P0.2c to number: single app and single pipeline; one meaning layer as the only read source; outcome categories never merged; one episode definition; population versus patient separation; evidence dimensions with no combined score; product non-goals.

Open point for the owner: PD-22, which event types the first pattern test must support (P4).

## Part 3: PD-31 to PD-46 (row P0.2c)

| Old | Topic | Verdict | Reason (one line) | Goes to |
|-----|-------|---------|-------------------|---------|
| PD-31 | One complete path for one question before discovery | KEEP | Same as the roadmap order (P4, then P9). | plan §7 |
| PD-32 | Answer states; no record is never a negative finding | KEEP | Backs R2 and R5. Merged with PD-24 into one candidate. | candidate |
| PD-33 | Crude figures beside strata; no adjusted model | KEEP, later | Follows ND-1. Strata arrive with pattern tests and comparisons (P4, P9). | P4, P9 |
| PD-34 | Proof of correctness on synthetic data with planted, null, confounded and non-replicating effects | KEEP | Becomes the test-data strategy; shows the machinery works, not clinical value. | candidate, P4 |
| PD-35 | Deleting a population: admin only, typed confirmation, tombstone, masked evidence stays | CHANGE | Keep the mechanism. Retention and deletion rules come from the real-use policy. | candidate, P0.5 |
| PD-36 | Interestingness Score (triage rank of eight components) | DROP | Serves discovery, which is later. Revisit at P9 with discovery. | P9 |
| PD-37 | Patient story in Patient mode; Population mode gets aggregate counterparts only; data timing link and AI label never merged | KEEP | Core of P3. R2 adds "background is not a link". | candidate, P3 |
| PD-38 | Model pathways: name and code only; draft marked unverified, class A to E; reviewer marks reviewed | KEEP, later | Principles hold. Pathways are AI content (P6) and need the content owner process. | P6 |
| PD-39 | Key decision node definition; first diseases snake bite, sepsis, stroke | CHANGE | Keep the definition. Drop the three demo diseases until the content owner chooses targets. R8 cleans the event noise. | P3.7, P6 |
| PD-40 | Evidence conjectures: model note, ladder 0 to 6, wording rules | KEEP, later | Rules stay. R10 adds a warning for non-specific codes (P6). | P6 |
| PD-41 | Population view is aggregate only; groups under 5 masked | KEEP | Same as ND-2. | candidate, P3.9 |
| PD-42 | Element heatmap | DROP | Not in the first release (plan §2). Revisit later. | P9 |
| PD-43 | Element class and intervention kind by reviewed rules, never a model; unmatched is Other | KEEP | The basis of R1; the audit shows the class was known but not applied everywhere. Lists stay demo content. | candidate, P2.3 |
| PD-44 | Element identity is system plus code; resource type is provenance | KEEP | One key for every view. | candidate, P2.3 |
| PD-45 | Count words: records, data points, elements, patients, one meaning each | KEEP | The fix for R4. | candidate, P1.7 |
| PD-46 | Build order ES, EH, EX | DROP | Replaced by the roadmap; its idea of finishing the meaning layer before new panels is in P2 before P3. | plan §7 |

### Part 3 summary

KEEP 11 (PD-31, 32, 34, 37, 41, 43, 44, 45, and 33, 38, 40 as "later"), CHANGE 2 (PD-35, 39), DROP 3 (PD-36, 42, 46).

### All 46 decisions

KEEP 31, CHANGE 11, DROP 4. Six keeps already live as ND-1 to ND-7 (accepted 2026-12-21).

## Proposed new ND rows (ND-8 to ND-10 are written by P0.3 and P0.4)

| Proposed | Subject | From |
|----------|---------|------|
| ND-11 | Pattern identity and versioning: permanent id, integer version, canonical JSON, hash | PD-4 |
| ND-12 | Lifecycle label derived, not stored | PD-6 |
| ND-13 | One app, one pipeline; one meaning layer is the only read source; element identity is system plus code | PD-19, 20, 44 |
| ND-14 | Element class and intervention kind from reviewed rules, never a model; unmatched is Other | PD-43 |
| ND-15 | Count words: one meaning each, glossary under every count | PD-45 |
| ND-16 | One episode definition for timeline and patterns; gaps are demo values | PD-25 |
| ND-17 | Outcome and answer states never merged; no record is never a negative finding | PD-24, 32 |
| ND-18 | Evidence shown by dimension, no combined confidence score; conflicts surfaced | PD-28 |
| ND-19 | Population is aggregate only and masked; one patient is never a population finding | PD-26, 37, 41 |
| ND-20 | Data timing link and AI label shown as two signals, never merged; a treatment already running is background, not a link | PD-37, R2 |
| ND-21 | AI off by default; payload is names, codes or aggregates only; schema check; audit; where the call runs decided in P6 | PD-13, 38, 40 |
| ND-22 | Sharing by package file; pattern-only default; manifest and checksums; case export needs governance approval (P7) | PD-14, 15 |
| ND-23 | Population deletion: admin only, typed confirmation, tombstone; rules from the policy | PD-35 |
| ND-24 | Second reviewer required by default | PD-18 |
| ND-25 | Product non-goals: no diagnosis or treatment advice, no unvalidated risk prediction, no real-time alerts, no general chatbot, no second FHIR pipeline, no live multi-site exchange | PD-30 |
| ND-26 | Proof of correctness on synthetic data with planted, null, confounded and non-replicating effects | PD-34 |

Written when their phase starts (not now): multiple testing record (PD-11), external validation (PD-16), crude comparisons (PD-29), sensitivity variation (PD-27), strata with bias checks (PD-33).
