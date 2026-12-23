# Plan: clinical context graph and trajectory (section 20)

Source: owner's note "Clinical Context Graphs and Trajectory Exploration". Rows: `docs/archive/PHASE-P19-graph.md`.

## Aim
Start from one clinical element; see what is connected, how, when and on what evidence; move between one
patient and the batch. A connected layer over the contextual elements, not a second data model or engine.

## Already built (reuse, do not rebuild)
| Note asks for | Exists |
|---------------|--------|
| Population graph, node pick, growing neighbours | Explore network (P11.8, P11.12) |
| Evidence for a link, with denominator and base rate | Evidence lens (P11.10) |
| Time, cohorts, labs following the selection | Explore lenses (P11.3 to P11.9) |
| Saved investigations | P11.14, P11.15 |
| Population sequences and transitions | pathways, care path (P18.7, P18.8) |
| Patient drill-down from a count | P10.7 (P10.7c, P10.7d still open) |

## Gaps
1. No patient graph: a patient has lists, events and a timeline, not connections.
2. A network line cannot be picked; only a node.
3. The Evidence lens does not show the observation period or missing dates beside the counts.
4. The import drops why something was done (reason and encounter references).
5. No patient trajectory, and no comparison of a patient with a defined sequence.

## Words
- **Pathway**: an intended care process. Clinical content; the owner approves it (ND-6).
- **Trajectory**: what is documented, in date order, for a patient or a batch.
- **Pattern**: a relationship or sequence counted across patients.

## Relationship types (every edge names its source)
| Type | Source | When |
|------|--------|------|
| recorded on the same day | computed from dates | first |
| first recorded before / after | computed from dates | first |
| already running (background) | computed (ND-20) | first |
| recorded reason: treatment or test | source file reference or code | after import change |
| recorded in the same encounter | source file reference | after import change |
| monitored by | owner-approved mapping only | when approved |

"Co-occurs" is a population count, not a patient edge. "Part of", "shared context" and "transitions to" wait:
they need approved pathway definitions or a status history that the import does not keep.

## Rules
- The graph is derived on request from element records; nothing new is a clinical truth. No graph database
  and no new dependency (ND-8).
- Order and connection are not cause (ND-1). Position and line length mean nothing, and the screen says so.
- Time kinds stay apart and each date says its kind (ND-5). No date means "unknown", never a guess (ND-17).
- Missing is not negative. A missing reason link never means "not treated".
- The patient graph is patient-only, audited (ND-7), never exported. Batch views stay masked (ND-2, ND-19).
- Start from conditions, treatments and investigations; other classes are chosen by the person (R1).
- Sensitive classes (R12) are not handled yet: synthetic data only, and P7 applies before real use.
- No model adds or names an edge (ND-37).
- Every drawing has a table with the same content, usable by keyboard and on a phone.

## Order
A. Pick a line; complete the evidence; patient records, graph and timeline selection.
B. Keep recorded reason and encounter links on import. Existing batches need a new import.
C. Patient trajectory, then comparison with a defined sequence.
D. Approved mappings; batch pair to investigation; exit check.

## Not in this phase
Diagnosis or treatment advice, prediction, automatic discovery (P10.10), and the EMR, CCIS, Studio and
Marketplace links in the note: those are other products and need their own decision.

## Exit
On the synthetic fixture: from one patient element a person reaches its records, its timeline lane and its
typed connections; a planted reason link shows and an unlinked treatment shows none; from a network line a
person reaches evidence with denominator, period and missing dates.
