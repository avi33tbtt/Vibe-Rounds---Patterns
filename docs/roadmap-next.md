# Roadmap after P4.7 (draft for owner review)

**This is a proposal, not the tracker.** It changes no ND decision and adds no tracker rows. By the tracker's own rule, a phase file for P5 and later is written when the phase before it is `DONE`; this page is the starting point for that session. Rows are suggestions, each meant to be size `S` and split if it turns out bigger.

Written 2026-12-21. Sources: `plan/05-roadmap.md` (phase goals and exit checks), `DECISIONS.md`, `plan/03-requirements.md`.

## 1. Where things stand

P0 to P3 are done and archived. In P4, rows P4.1 to P4.7 are done (definition, versions, outcome states, synthetic cohorts, crude statistics, evidence job and its stored, append-only runs, run routes). Left in P4: P4.8, P4.9, P4.10.

## 2. Finish P4

| Row | Note |
|-----|------|
| P4.8 define and list patterns | Pick A and B from the element dictionary rather than typing codes, so a typo cannot make an empty pattern. |
| P4.9 run, progress, results | Show the six outcome states separately, the share with its interval, `<5` cells as they are, and the limits text on every result. List earlier runs next to the new one; never replace (ND-18). |
| P4.10 end to end (phase exit) | Import, define, run, read the stored run, on the planted, null and confounded cohorts. Add what the cohort lacks today (below). |

Gaps found while building P4.5 to P4.7. Fold into P4.10 or give each its own row:

1. The synthetic cohort follows everyone to the end, so no patient is "insufficient follow-up" and none is "unknown". Add both, with the expected counts worked out.
2. ND-26 names four kinds of effect: planted, null, confounded and **non-replicating**. P4.5 covers the first three. Non-replicating needs two datasets or a revalidation, so it belongs to P9 (or P5 if revalidation comes earlier). Say so in the tracker rather than let it drop.
3. The confounded cohort shows that the crude number is misleading; nothing yet shows the corrected one. Crude-only is the ND-30 demo rule, so this is a P9 topic, not a defect.
4. `GET /api/patterns/:id/runs` returns the latest 100. Add paging if a pattern ever has more.

## 3. P5 Registry and review

Exit check: a pattern is reviewed and pinned to a run. Needs ND-3, ND-4, ND-12, ND-24.

| Row | What |
|-----|------|
| P5.1 | Review table, append-only, pointing at one pattern version and one evidence run (ND-4). Three separate fields: statistical (from the run), AI assessment (default none), human review (ND-3). |
| P5.2 | Lifecycle label as a pure function of the three statuses and the latest run, never stored (ND-12). One test per label. |
| P5.3 | Review routes: submit a review, read the history. |
| P5.4 | Registry screen: patterns, versions, derived label, runs. |
| P5.5 | Review screen: the run, its limits, the decision. |
| P5.6 | End-to-end test (phase exit): review a version, pin it to a run, run again, see the label change. |

**Decision needed before P5.3.** ND-24 says a reviewer cannot approve a pattern they created. ND-27 gives one shared account, so the app cannot tell creator from reviewer, and the rule cannot be enforced or even tested honestly. Options:

- A. Bring forward the per-person part of P1.13 (named accounts and roles, no identity provider yet). Recommended: small, and it makes ND-3, ND-4 and ND-24 real.
- B. Keep one account and build P5 without ND-24; mark the review as "not independently reviewed" in the UI. Honest, but the second-reviewer rule stays unproven until P8.

## 4. P6 AI assist

Exit check: AI off or broken never blocks a user. Needs ND-21, R9, R10.

| Row | What |
|-----|------|
| P6.1 | Decision row: where the call runs and who holds the key (ND-21 leaves this to P6). |
| P6.2 | Setting, off by default, and a test that every screen works with it off. |
| P6.3 | Payload builder: names, codes and aggregates only. A test that no patient row can reach it. |
| P6.4 | Reply schema check; replies labelled unverified; every call audited. |
| P6.5 | Failures explained, one retry with stricter instructions, raw reply visible to the signed-in person (R9). |
| P6.6 | Warn before sending bundle or non-specific codes (R10). |
| P6.7 | Screen and end-to-end test with the model faked. No model calls in tests. |

The AI assessment can never mark a clinical claim confirmed (ND-3). Prompts and wording stay demo content until the content owner approves them (ND-6).

## 5. P7 Sensitive data and sharing

Exit check: an export has no cell under 5 and no sensitive-class detail. Needs ND-22, R12.

| Row | What |
|-----|------|
| P7.1 | Sensitive classes flagged in the meaning layer (R12); class list is the content owner's, not mine. |
| P7.2 | Role-gated, masked display of those classes. |
| P7.3 | Package file with a manifest and checksums; pattern-only mode. |
| P7.4 | Every export audited; a test that scans an export for any count under 5. |
| P7.5 | Aggregate and case modes exist but stay off. Case-level needs recorded governance approval and expert review (ND-22), so it is a decision row, not a build row. |

## 6. P8 Hardening

Exit check: pilot sign-off. Already parked here: P1.11 (real-use policy answered by advisers) and P1.13 (identity provider, multi-factor, per-person accounts). Both are yours and both gate any real data. Suggested additions when P7 is done:

- Measure the evidence and population jobs on a real-size batch; the chunk size (50 patients) is a guess until measured.
- Serve the built web app from the API (the README says it does not yet).
- Security review, backup and restore drill, dependency audit, documentation, pilot with named users.
- Run the database tests in CI against the pinned PostgreSQL line, as now.

## 7. P9 Later

Discovery, revalidation, external validation, cross-dataset knowledge, workbench. Each needs a roadmap decision first (plan section 7). Revalidation is also where the non-replicating test in section 2 gets built.

## 8. Decisions only you can make

| Decision | Default I would suggest |
|----------|------------------------|
| Per-person accounts before P5 (section 3) | Option A |
| Who approves demo wording, code lists and thresholds (ND-6, ND-14, ND-30) | The content owner named in plan section 9 |
| Whether P6 (AI) comes before P7 (sharing) | Keep the plan's order (P6, then P7), unless you want sharing sooner |
| When to start the P1.11 policy review with advisers | Now, in parallel; it never blocks synthetic work, and it is the longest wait |

Real data stays blocked until P1.11 and P1.13 are done, whatever phase the work is in.
