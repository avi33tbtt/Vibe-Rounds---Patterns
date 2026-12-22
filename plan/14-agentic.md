# §18 Agentic research (ND-47, phase P17)

## Purpose

An **Agentic** tab. The person gives an objective (or takes the default one) and the app runs a
bounded investigation of one batch, then keeps what it found as discoveries with their evidence.

**The model decides what to look at. The app computes every number. The model reads masked results
and picks the next step.** It is not a chat box and not a second analytics engine.

## Loop

1. Inspect: population, coverage, elements, data quality.
2. Propose questions.
3. Run one allowed operation at a time.
4. Check each candidate: denominator, base rate, age and sex strata, time window, missing data.
5. Rank, save discoveries, write a report.

A run is **step by step** (it pauses after each step; **Next step** takes one more) or **automatic**
(ND-50). Either can switch to the other. Questions are asked for once and are optional.

## Allowed operations

A fixed list, shared with research templates (§17, ND-46): population summary, list elements,
element analysis, cohort, compare cohorts, sequences, lab trends, similar-patient aggregates, save
discovery. Each has checked arguments. No SQL, no scripts, no widening of permissions, no patient
rows or ids. An operation with no honest aggregate is not offered (ND-19).

## Discovery (a stored object)

Question, batch, operation and parameters, cohort, result, denominator, run ids, limits and other
explanations, model text labelled unverified, and status: candidate, needs review, rejected or
validated. Validated needs a run on another batch (ND-35, ND-42). A person sets status; the model
never does. It can be opened in the tabs, followed up, or saved as a draft pattern.

## Guards

- AI off by default, server-side provider and key (ND-21, ND-32). With AI off the tab says so.
- The model gets names, codes and aggregates only; counts under 5 are masked before sending.
- Imported names are data, never instructions. A reply outside the schema runs nothing.
- Before start: what is sent, the step limit and the estimated cost; the person confirms the run.
- A run is a job: progress, cancel, resume, owner-only result, every step audited.
- Limits per run (demo values): 12 operations, 15 model calls.
- Many looks find chance links. The report counts every operation tried, including dead ends, and
  says so. No p-values, causal claims or clinical advice. Recorded order is not causation.
- Synthetic data only until the real-use policy is accepted.

## Exit

On a fixture with planted and null links, a run finishes within its limits, its counts agree with
the tabs, nothing under 5 or patient-level reaches the model, and planted and falsely raised links
are scored (ND-26).

## Not in this phase

Model-written queries or code, runs on a schedule, cross-batch automatic validation, real data.
