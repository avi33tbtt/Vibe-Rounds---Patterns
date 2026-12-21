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

KEEP 9 (PD-4, 5, 6, 7, 9, 10, 11, 12, 15, 16 incl. three "later"), CHANGE 7 (PD-2, 3, 8, 13, 14, 17, 18), DROP 1 (PD-1). Six rows already live as ND-1 to ND-7.

Candidates for P0.2c to number: pattern identity and versioning; derived lifecycle label; multiple-testing record; AI payload and call location; sharing modes; external validation as a separate track; second reviewer by default.

Open points for the owner: PD-3 (one table set per batch or one shared set), PD-13 (where the AI call runs).
