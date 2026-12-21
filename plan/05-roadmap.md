# Plan: roadmap (section 7)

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
