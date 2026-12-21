# Plan: purpose and product (sections 1 and 2)

## 1. Purpose and status

This repo builds the **product version** of VibeRounds pattern analytics: a clean, overhauled app meant for real use.

`Vibe-Rounds---Pattern-Analytics` (pinned at commit `d2d45af`) is the **experiment**. It is a reference, not a base:

- No code is copied by default. A module is ported only after a written decision (row says what, why, and what is rewritten), never by bulk copy.
- Its accepted decisions (PD-1 to PD-46) are inputs. Each is reviewed once in phase P0 as **keep, change or drop**. New decisions here use the prefix **ND-** so the two numbering systems never clash.
- Its audit (one capture of Elements, Patient mode, batch `test1`, one case) is evidence of what the experiment gets wrong. Findings become product requirements (section 4). The capture file stays out of both repos.

Everything marked *proposed* is my reading of the old README and plan; the owner confirms or changes it in P0.

## 2. Product definition (confirmed by owner 2026-12-21, row P0.1)

**What it is.** A tool that takes FHIR clinical data, turns it into contextual clinical elements (code + meaning + context + time), finds statistical patterns, and keeps each as a versioned, reviewed piece of knowledge that can be revalidated and shared.

**Core loop.** Import a dataset, look at one patient or a population, find or test a pattern, record the evidence, have it reviewed by a person, revalidate when data changes, share it.

**Users (to confirm).** Researcher or analyst (runs and reads patterns), clinical reviewer (approves interpretations), administrator (data, access, audit).

**First release (MVP) is deliberately small:**

1. Import a FHIR batch and show true counts.
2. Population and patient views whose meaning is right.
3. Test a pattern you define (Test Your Cascade equivalent), with crude statistics and honest limits.
4. A registry with versions and a human review.

**After MVP:** automatic discovery, AI assistance, revalidation, sharing packages, external validation, cross-dataset knowledge. The experiment built about 100 further rows of features (heatmap, explorer, workbench, trajectories, assistant). None is in MVP; each re-enters only through a roadmap decision.
