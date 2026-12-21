# DECISIONS: VibeRounds Patterns

Product build. Synthetic data only until the real-use policy is accepted.
Rule: never edit a row after it is ACCEPTED. Add a new row that supersedes it and say why.
Prefix `ND-` (new decision). The experiment's `PD-n` rows live in `Vibe-Rounds---Pattern-Analytics` (pinned `d2d45af`).

Status of every row below: **PROPOSED**, taken from plan section 5. Accepted in row P0.9.

| ID | Decision | Position | Status |
|----|----------|----------|--------|
| ND-1 | Not causal | Output says "followed by" or "associated with", never "causes". Every pattern carries a limitations note. | PROPOSED |
| ND-2 | Small cells | Counts under 5 patients are hidden outside the owner's own session and in every export. | PROPOSED |
| ND-3 | Three statuses | Statistical, AI assessment and human review are stored and changed separately. AI never confirms a clinical claim. | PROPOSED |
| ND-4 | Append-only history | Evidence runs, reviews and revalidations are never overwritten. A human verification points at one pattern version and one evidence run. | PROPOSED |
| ND-5 | Time kinds | Effective, onset, recorded and encounter time are kept apart and never silently merged. | PROPOSED |
| ND-6 | No invented clinical content | Wording, code lists, thresholds and prompts are demo content until the clinical content owner approves them. | PROPOSED |
| ND-7 | Audit and de-identification | Every view of patient data is audited. Removing ids is not de-identification. | PROPOSED |

ND-8 (stack and UI), ND-9 and ND-10 (hosting, tenancy, auth) are written by rows P0.3 and P0.4.
