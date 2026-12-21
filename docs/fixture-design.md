# Fixture design: one synthetic patient (row P1.8)

Invented for testing. Not a real or copied patient, and not clinical content: values and dates are chosen to trigger behaviour. Count words follow `glossary.md`. Patient `SYN-001`, female, born 1990-01-01. FHIR R4; SNOMED CT, RxNorm, LOINC and CVX codes.

## Parts

| Part | Resources | Triggers | A test must find |
|------|-----------|----------|------------------|
| A Conditions | Hypertension 59621000 (2020-03-10); anemia 271737000 (2017-04-05) | R1 | Both in the default diagnosis view |
| B Pregnancy, twice | 72892002: 2017-02-01 to 2017-10-20, and 2023-03-01 to 2023-11-15 | R1, R3 | Two episodes, never one bar from 2017 to 2023 |
| C Not clinical | Education 473461003 (2010-06-01); employment 160903007 (2019-01-15); criminal record 266948004 and social isolation 422650009 (both 2021-05-04); medication review due 314529007 (2022-02-01) | R1 | None called a diagnosis or paired with a treatment |
| D Background drug | Hydrochlorothiazide 310798 on 2018-01-10, 2019-01-10, 2021-01-10 | R2 | Shown once as background; hypertension pair absent with the reason "already running" |
| E Linked drug | Lisinopril 314076 on 2020-03-17 and 2021-03-17 | R2 | Pair with hypertension, 7 days after |
| F Exact repeat | A second identical record of the 2020-03-17 lisinopril | R4 | One data point with 2 copies |
| G Zero length | The 2021-03-17 lisinopril has start equal to end | R8 | One event, not "started" and "ended" |
| H Unidentified | One MedicationRequest with no code and no name (2020-06-01) | R5 | Listed with a quality note; in no pair |
| I Repeated one-offs | Injection 76601001 on 4 days; depression screening 171207006 on 3 days | R3 | Ticks, not bars |
| J Bundle | 104326007, 117010004, 44608003, 47758006, 314098000, all 2023-03-20T09:00:00Z | R8 | One node with a count of 5 |
| K Flag sources | HbA1c 4548-4 (%): 6.4 with stored range 4.0 to 5.6; 6.1 with result flag H; 5.9 with neither | R7 | Each row names its source; the third is "none" or a default labelled unreviewed |
| L Float change | LDL 18262-6 (mg/dL): 61.7 (2018-05-01), 101.91 (2024-06-01) | R6 | Change shown as 40.21, stored values exact |
| M Long list | Glucose 2339-0 (mg/dL): 210 daily readings from 2024-01-01 to 2024-07-28 | R14 | Count 210 and last date 2024-07-28, although a page shows 200 |
| N Immunizations | CVX 140 on 2019-10-01 and 2020-10-01 | R4 | Group named Immunizations, not "Other" |

HbA1c dates: 2020-03-10, 2021-03-10, 2022-03-10. Glucose values: 90 on every day. Injections: 2019-03-01, 2019-06-01, 2019-09-01, 2019-12-01. Screenings: 2019-04-01, 2020-04-01, 2021-04-01.

## Expected counts

| Type | Records | Data points | Elements |
|------|---------|-------------|----------|
| Condition | 9 | 9 | 8 |
| MedicationRequest | 7 | 6 | 2, plus 1 unidentified data point |
| Procedure | 12 | 12 | 7 |
| Observation | 215 | 215 | 3 |
| Immunization | 2 | 2 | 1 |
| **Total** | **245** | **244** | **21** |

Default diagnosis view: 3 elements (hypertension, anemia, pregnancy) in 4 episodes.

## Not covered

R9 to R11 belong to the AI and pair screens, and get their own cases when those are built. R12 and R15 wait for their decisions (`glossary.md`). R13, R16 and R17 are screen behaviour.
