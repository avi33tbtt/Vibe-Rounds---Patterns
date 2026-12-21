# DECISIONS: VibeRounds Patterns

Product build. Synthetic data only until the real-use policy is accepted.
Rule: never edit a row after it is ACCEPTED. Add a new row that supersedes it and say why.
Prefix `ND-` (new decision). The experiment's `PD-n` rows live in `Vibe-Rounds---Pattern-Analytics` (pinned `d2d45af`).

ND-1 to ND-7 were **ACCEPTED by the owner on 2026-12-21** ("accept ND-1 to ND-7"). Later rows are PROPOSED until the owner accepts them.
Clinical content owner and named reviewer role: **Vibe Rounds** (owner, 2026-12-21, row P0.6). Individual reviewer accounts are set up in P1.4.

| ID | Decision | Position | Status |
|----|----------|----------|--------|
| ND-1 | Not causal | Output says "followed by" or "associated with", never "causes". Every pattern carries a limitations note. | ACCEPTED 2026-12-21 |
| ND-2 | Small cells | Counts under 5 patients are hidden outside the owner's own session and in every export. | ACCEPTED 2026-12-21 |
| ND-3 | Three statuses | Statistical, AI assessment and human review are stored and changed separately. AI never confirms a clinical claim. | ACCEPTED 2026-12-21 |
| ND-4 | Append-only history | Evidence runs, reviews and revalidations are never overwritten. A human verification points at one pattern version and one evidence run. | ACCEPTED 2026-12-21 |
| ND-5 | Time kinds | Effective, onset, recorded and encounter time are kept apart and never silently merged. | ACCEPTED 2026-12-21 |
| ND-6 | No invented clinical content | Wording, code lists, thresholds and prompts are demo content until the clinical content owner approves them. | ACCEPTED 2026-12-21 |
| ND-7 | Audit and de-identification | Every view of patient data is audited. Removing ids is not de-identification. | ACCEPTED 2026-12-21 |

ND-8 (stack and UI), ND-9 and ND-10 (hosting, tenancy, auth) are written by rows P0.3 and P0.4.
