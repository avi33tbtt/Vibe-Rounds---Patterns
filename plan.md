# VibeRounds Patterns: Product Plan

Owner: Avinash (`avi33tbtt`). Version 2, 2026-12-21. Replaces version 1 (a fix list for the old app).

## 1. Purpose and status

This repo builds the **product version** of VibeRounds pattern analytics: a clean, overhauled app meant for real use.

`Vibe-Rounds---Pattern-Analytics` (pinned at commit `d2d45af`) is the **experiment**. It is a reference, not a base:

- No code is copied by default. A module is ported only after a written decision (row says what, why, and what is rewritten), never by bulk copy.
- Its accepted decisions (PD-1 to PD-46) are inputs. Each is reviewed once in phase P0 as **keep, change or drop**. New decisions here use the prefix **ND-** so the two numbering systems never clash.
- Its audit (one capture of Elements, Patient mode, batch `test1`, one case) is evidence of what the experiment gets wrong. Findings become product requirements (section 4). The capture file stays out of both repos.

Everything marked *proposed* is my reading of the old README and plan; the owner confirms or changes it in P0.

## 2. Product definition (proposed)

**What it is.** A tool that takes FHIR clinical data, turns it into contextual clinical elements (code + meaning + context + time), finds statistical patterns, and keeps each as a versioned, reviewed piece of knowledge that can be revalidated and shared.

**Core loop.** Import a dataset, look at one patient or a population, find or test a pattern, record the evidence, have it reviewed by a person, revalidate when data changes, share it.

**Users (to confirm).** Researcher or analyst (runs and reads patterns), clinical reviewer (approves interpretations), administrator (data, access, audit).

**First release (MVP) is deliberately small:**

1. Import a FHIR batch and show true counts.
2. Population and patient views whose meaning is right.
3. Test a pattern you define (Test Your Cascade equivalent), with crude statistics and honest limits.
4. A registry with versions and a human review.

**After MVP:** automatic discovery, AI assistance, revalidation, sharing packages, external validation, cross-dataset knowledge. The experiment built about 100 further rows of features (heatmap, explorer, workbench, trajectories, assistant). None is in MVP; each re-enters only through a roadmap decision.

## 3. What the experiment taught

| Area | Experiment | Product direction (proposed) |
|------|-----------|------------------------------|
| Code layout | About 190 JS files in the repo root, one large `index.html`, no build step | Modules in folders by domain (import, elements, patient, patterns, review, share), shared core, a real front-end build |
| Scope | Features added faster than they were checked | MVP first; every feature needs a user, an acceptance test and an owner |
| Meaning | Class of an element known in one place, ignored in others | One element-meaning layer used by every view (see R1) |
| Numbers | Same words for different counts in different screens | One glossary, one source for each count, tested for agreement (R4) |
| AI | Off by default, schema-checked, helpful ideas, weak failure handling | Keep the stance; add usable errors, cost gating, clear provenance (R9, R10) |
| Process | One row per session, split rule, strong rigour, heavy bookkeeping | Keep one-row-at-a-time and the split rule; lighter files (section 8) |
| Data policy | Synthetic or approved data only | Must be rewritten for real use (section 6) |

## 4. Requirements from the audit

Evidence is from the capture. Severity: H misleads a reader or breaks a rule, M weakens trust, L polish.

| ID | Requirement | Evidence in the capture | Sev |
|----|-------------|-------------------------|-----|
| R1 | **One meaning layer.** Employment, education, criminal record, social isolation, workflow reminders and clinical conditions are different classes. A diagnosis list, timeline, pair view or decision node uses the same class filter; the default is clinical conditions plus pregnancy. | Timeline calls "Educated to high school level" and "Has a criminal record" diagnoses; employment and criminal record are paired with drugs and dental care | H |
| R2 | **Background treatment is not a link.** A drug already running is shown once as background, never paired with every diagnosis. Pairs start from treatments started after a diagnosis; say why an expected pair is missing. | Two blood-pressure drugs paired with nearly every diagnosis; no hypertension pair in the list; 19 of 20 AI kinds "unrelated" | H |
| R3 | **Episodes, not spans.** A code recorded in separate episodes (two pregnancies) is not one bar; repeated one-off procedures are ticks, not bars. | Pregnancy bar 2017 to 2024; injection (26 points) and depression screening (20) drawn as continuous | M |
| R4 | **One count, one meaning.** List, detail and summary agree or carry different words (raw rows, distinct data points, elements, patients). Named classes ("Other" is Immunizations). | List 892 and Encounter 73 against page 891 and 72 | M |
| R5 | **Unidentified data is visible, not paired.** Items with no code or no name are grouped with count, dates and a quality note. | "no code" medication, 5 points; four "no name (no code)" pair rows | M |
| R6 | **Honest numbers.** Round at display, exact in storage. | 40.209999999999994, 8.420000000000002 | L |
| R7 | **Say where a flag came from.** Stored range, result flag, default range or none, per row. Default ranges are labelled as unreviewed. | "Low" glucose of 69.92 from a default; several tests "not judged" | M |
| R8 | **Events, not noise.** A zero-length prescription is one event. Bundles at one timestamp fold into one node with a count. | Same prescription "ended" and "started" the same day; about 20 prenatal tests as separate starts | M |
| R9 | **AI failure is explained.** Say why, offer the raw reply to the signed-in person, retry once with stricter instructions, keep the schema check. | "no usable pathway in the reply. Nothing was kept. Try again." | M |
| R10 | **AI costs a call, so say when it will add little.** Warn on bundle or non-specific codes before sending. Keep "unverified" and "send names and codes only" notices. | Evidence note on "Postoperative care" returned level 0, class E | L |
| R11 | **Stable order.** Rows for one diagnosis stay together. | One diagnosis split across three blocks | L |
| R12 | **Sensitive classes have rules.** Criminal record, violence, abuse and substance-use screening, pregnancy loss, contraception: flagged, role-gated, masked in population views and exports. Needs ND decision. | All shown to any signed-in user without a flag | H |
| R13 | **Cut the first-screen load.** Long groups page or filter, not "first 200 of 561" with no way on. | Labs and observations list | L |

## 5. Principles that carry over (non-negotiable)

1. A pattern is an association, never a cause. Wording says "followed by", "associated with".
2. Small cells (under 5 patients) are hidden outside the owner's session and in every export.
3. Three statuses kept apart: statistical, AI assessment, human review. AI never confirms a clinical claim.
4. History is append-only. A human verification points at one pattern version and one evidence run.
5. Time has kinds (effective, onset, recorded, encounter); they are never silently merged.
6. No invented clinical content. Wording, code lists, thresholds and prompts are "demo" until the clinical content owner approves them.
7. Every view of patient data is audited. "Removing ids" is not de-identification.

These are carried as **ND-1 to ND-7**, reviewed in P0 against the old PD rows they come from.

## 6. Real-use policy (decision needed before any real data)

The experiment allowed only synthetic or approved de-identified data and said "not for clinical use". A product changes that, so P0 produces a written policy covering: intended use and what it is not (decision support or research only), whether it may be a regulated medical device in the markets you target, data sources and consent, de-identification method, hosting and country, retention and deletion, access control and audit, incident process, and who signs off. These need qualified legal and clinical-governance input; this plan does not settle them. **Until the policy is accepted, the product runs on synthetic data only.**

## 7. Roadmap

| Phase | Goal | Exit check |
|-------|------|-----------|
| P0 Decide | Confirm section 2; review PD-1 to 46 as keep, change or drop; choose stack, UI approach, hosting, auth (ND rows); draft section 6 policy | Owner has accepted the ND rows; stack and repo layout fixed |
| P1 Foundation | Repo layout, CI, migrations, auth and roles, audit log, job runner, glossary, a built synthetic fixture covering R1 to R8 | Empty app signs in, runs a test job, logs access; fixture loads |
| P2 Data in | FHIR batch import, terminology, contextual elements, one count source (R4, R5, R6) | Counts agree across every screen on the fixture |
| P3 Population and patient views | Element dictionary, patient story, timeline, background versus linked treatments, labs (R1, R2, R3, R7, R8, R11, R13) | Each requirement has a passing fixture test |
| P4 Patterns | Test a defined pattern, crude statistics with limits, small-cell masking, evidence runs | A pattern runs end to end on the fixture |
| P5 Registry and review | Versions, three statuses, human review, append-only history | A pattern is reviewed and pinned to a run |
| P6 AI assist | Optional, off by default; failures and cost warnings per R9, R10 | AI off or broken never blocks a user |
| P7 Sensitive data and sharing | R12 implemented; pattern-only export first | Export contains no cell under 5 and no sensitive-class detail |
| P8 Hardening | Performance on a real-size batch, security review, backup, docs, pilot with named users | Pilot sign-off |
| P9 Later | Discovery, revalidation, external validation, cross-dataset, workbench | Each needs a roadmap decision |

Wider audit of the experiment (Population mode and the tabs not captured) runs in parallel to P0 and P1 on two or three other patients; it adds requirements here, it does not add code.

## 8. Working method

Kept from the experiment: one task row per session ("do next"), sizes S, M, L, M and L split before building, tests run only for the row, short replies. Changed: lighter tracker files (one index, one file per phase, one log), no size caps on the plan itself, decisions logged as `ND-n` rows that are never edited, only superseded.

## 9. Open questions

1. Confirm the product definition, users and MVP scope in section 2.
2. Stack and UI approach: stay with Node, Express and PostgreSQL? Add a front-end build and a UI framework? (Proposed: keep Node and PostgreSQL; add a build.)
3. Hosting and where real data may live (section 6).
4. Who is the clinical content owner and the named reviewer in the product?
5. Is the product single-organisation or multi-tenant?
6. Which two or three other patients or batches should the wider audit capture?

## 10. Next chat

Create the tracker from sections 7 and 8: `TRACKER.md` (rules, snapshot, phase table), `tracker/PHASE-P0` to `P3` with rows sized S, M or L, `tracker/LOG.md`, and `DECISIONS.md` seeded with ND-1 to ND-7. First row: P0, review of the old decisions.

## 11. Security note

A GitHub token was pasted into chat. Treat it as exposed: revoke it (GitHub, Settings, Developer settings, Personal access tokens) and make a new one limited to this repo (Contents read and write) before the next session.
