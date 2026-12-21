# Wider-audit capture protocol (row P0.7)

For row P0.8. The audit looks for new requirements in the experiment (`Vibe-Rounds---Pattern-Analytics`, pinned `d2d45af`). It adds rows to `plan/`, not code.

## 1. Safety first

1. Use synthetic data, or de-identified data that is approved for this use **and** for pasting into a chat service. If unsure, do not capture it. Real data stays blocked (row P1.11).
2. Replace case ids with `CASE-A`, `CASE-B`, `CASE-C`. Remove names, record numbers, birth dates, addresses, contacts, free-text notes, tokens and keys. Shift other dates by one offset per case, so order and gaps stay true.
3. Do not press **Delete**, any import button, **Save**, review or marking buttons, or **Send to the model**.

## 2. Keeping patient rows out of git

- Save captures outside both repos, for example `~/vr-audit/`. Never inside a clone.
- `.gitignore` here also ignores `audit-captures/` and `*.capture.*`, as a backstop only.
- Never put copied rows, case ids or screenshots in a commit, issue or commit message. R-rows state the behaviour ("two pregnancies drawn as one bar"), not the patient's data.
- Before each push, read `git status` and `git diff --cached`.
- Delete `~/vr-audit/` once the R-rows are accepted.

## 3. Which patients

One batch, three cases that differ from the first audit and from each other:

| Case | Pick | Likely to test |
|------|------|----------------|
| CASE-A | many conditions and long-running medicines | R2, R3, R11 |
| CASE-B | many encounters or procedures, few medicines | R3, R8, R13 |
| CASE-C | uncoded or unnamed items, or a sensitive class | R1, R5, R12 |

To find them: Elements tab, Patient mode, **Find patients**; compare data points and resource types. Two cases are enough if no third fits.

## 4. What to capture

Open closed panels, run each listed job and wait for it to finish.

**Once for the batch (Population mode, Elements tab)**

| # | Where | Capture |
|---|-------|---------|
| B1 | Populations tab, batch details | counts, resources, code systems, time kinds |
| B2 | Dictionary view | totals and the first 20 rows of each group |
| B3 | Relationships view | one test with abnormal values; "What else travels with it" for 2 or 3 elements |
| B4 | Patterns view | every panel, including heatmap, treatments after diagnosis, day-0, share abnormal |
| B5 | Research view | completeness, decision nodes, pathways, feasibility, gaps board |
| B6 | Explorer, Test Your Cascade, Discover | one example run each |
| B7 | Registry, Review, Revalidate, Relationships, Share, Validation | what is on screen; write "empty" if empty |

**Per case (Patient mode)**

| # | Capture |
|---|---------|
| C1 | case summary, Conditions, Treatments |
| C2 | timeline, "What followed a diagnosis", notable test values |
| C3 | elements list, pathways and decision nodes for one diagnosis |
| C4 | the same case opened in the Explorer timeline |

## 5. How to send it

Select the panel's text and copy it; do not use screenshots. Send one message per case and one or more for the batch, each block headed like this:

```
CASE-B | C2 | timeline
<pasted text, trimmed to the first 40 rows; say how many were left out>
Noticed: <what looks wrong or confusing, or "nothing">
```

Errors and waits matter too: note the message shown, or a wait over about 2 s.

## 6. What happens next

Claude compares each block with R1 to R13 in `plan/03-requirements.md`: more evidence for a row, or a new row (R14 onwards) with severity H, M or L. No patient data is copied into the repo.
