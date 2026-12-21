# Glossary: the one source for count words (row P1.7, ND-15, R4)

Screens, API field names and tests use these words with these meanings only.

## Counts

| Word | Means | Notes |
|------|-------|-------|
| **record** | One stored row as imported | Repeats are included |
| **data point** | One distinct record: same patient, resource type, system, code, time (start, end, kind, precision), value, unit and status | A record with no time or no code is never merged; entered-in-error never merges with other statuses. "Copies" is how many records one data point stands for |
| **element** | One different thing recorded: system + code | Resource type is where it came from, not part of its identity (ND-13) |
| **patient** | One person in the batch | Never a count of records or encounters |
| **case** | One patient as listed by a de-identified id | Removing ids is not de-identification (ND-7) |
| **episode** | Data points of one patient and code no further apart than the gap | One definition for timeline and patterns (ND-16). Gap lengths are demo values |
| **batch** | One import, identified by a batch id | |

## Rules for showing a count

1. Always show the word: "891 data points", not "891".
2. The same figure on two screens comes from one source and agrees.
3. Totals and summaries use the whole record, never one page or a capped list (R14). A cut list says "showing the first N of M".
4. Where the small-cell rule applies, under 5 patients shows as "<5" (ND-2).

## Meaning

**Class** (of an element, ND-14): clinical condition, pregnancy, social determinant, behavioural, clinical workflow, other finding. **Kind** (of an intervention): treatment, investigation, screening, monitoring, follow-up, not set. Both come from reviewed rules, never a model; lists are demo content until approved.

- Unmatched is **Other** and is never a treatment. Do not use "Other" as the name of a resource group: a group of immunizations is called Immunizations (R4).
- The default diagnosis view is clinical conditions plus pregnancy (R1).
- **Unidentified**: no code or no name. Shown with count, dates and a quality note; never paired (R5).

## Time

**Effective**, **onset**, **recorded** and **encounter** time are kept apart (ND-5). Events on the same day are "same day", not "before".

## Not decided yet

These need an ND row before code relies on them: a class for survey, social-history and administrative answers (R15), and which classes are **sensitive** and what that changes (R12).
