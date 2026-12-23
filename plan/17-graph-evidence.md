# Plan: a context graph a clinical analyst can use (section 21)

Source: owner, 2026-12-23: the graph connects all with all, has no interactivity and no weight on connections.
Extends section 20. Decisions: ND-54 to ND-56. Rows: `tracker/PHASE-P20-graph-useful.md`.

## Why it is so today (`patient-graph.js`, `ContextGraph.jsx`)
1. Every condition is joined to every other dated element, as "same day" or "before", at any time gap.
   10 conditions and 20 other elements give up to 45 + 200 = 245 date lines.
2. All date lines look alike. Only a recorded reason is drawn stronger.
3. A picked element filters the table and adds records, but the drawing keeps every line.
4. A line cannot be picked, and shows no gap in days and no batch evidence.
5. The first 12 nodes of each column are drawn, oldest first: age in the record decides, not relevance.

## Questions the analyst must be able to answer
- What is documented as the reason for this treatment or test?
- What happened around this element, and how long before or after?
- Is this link usual in the batch, or only in this patient?
- Which conditions have no linked treatment or listed test on record? (a gap in the record, not in care)

## Link strength (ND-54): ordered levels, never one blended score
| Level | Link | Drawn | Default |
|-------|------|-------|---------|
| 1 Recorded | reason from the source file | thick | shown |
| 2 Listed | monitoring list (ND-53) | medium | shown |
| 3 Same visit | same recorded encounter | thin | shown |
| 4 Near in time | same day, or first records within the window | faint | on focus |
| 5 Far in time | first records further apart | faint | off |

- A pair with several links is one line at its strongest level; all its sources are listed on picking it.
- The window is 30 days, a demo value (ND-6); the analyst may pick 7, 30, 90, 365 or any.
- The gap is between first full days, so a repeat record near in time is not seen. The screen says so.
- Level is how a link is known. It is not importance and not cause (ND-1).

## Batch support (ND-55): a second, separate measure
For a picked element's lines: patients with both, out of patients with the first, beside the share of all batch
patients with the second (base rate). Computed as the Evidence lens does; reuse its core, no new statistic.
Any count of 1 to 4, or one that reveals it, hides the whole measure (ND-2). Hidden or not computed is shown
as such, never as zero or weak. It sorts lines inside a level and never moves a line to another level.

## Interaction (ND-56)
- **Overview**: levels 1 to 3 only. Unconnected elements are listed, not dropped.
- **Focus**: pick an element; only it and its neighbours are drawn, level 4 included. Pick a neighbour to move;
  a trail goes back. A second ring opens on request.
- **Filters**: level, window, element class. The count of hidden lines is always shown.
- **Pick a line**: both dates and kinds, gap in days, every source, batch support, a way to Explore evidence.
- **Time order**: in focus, left is earlier and right is later by first record; undated apart. This changes the
  section 20 rule that position means nothing: horizontal order then means date order, spacing still nothing.
- The table follows the same filters and can sort by level, gap and support. Keyboard and phone as before.

## Kept
Derived on request, no new store or dependency, patient-only, audited, never exported, no model (ND-37, ND-51).

## Order
A. Less noise: levels and gap in the core, then filters and focus.
B. Lines that answer: line panel, batch support.
C. Time order, record gaps, exit check.

## Exit
On the fixture the overview draws no date-only line; the planted reason link is level 1; the unlinked treatment
shows no reason; focus draws only neighbours; a picked line shows gap and sources; a small batch count stays
hidden. The owner tries three questions above on the demo batch and says whether it helps.

## Not here
A composite score, learned or model weights, prediction, and changes to the Explore network.
