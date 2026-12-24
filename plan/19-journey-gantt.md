# Plan: Journey tab and context Gantt (section 23)

Source: owner, 2026-12-25. Rows: `tracker/PHASE-P22-gantt.md`. Related: §24 (`plan/20-`), §25 (`21-`), §26 (`22-`).

## The Journey tab
A new top tab, `#/<batch>/journey/<patient>/<part>`. Parts: Gantt, Journey, Compare, Analyst.
It reuses element records, episodes (`packages/core/elements/episodes.js`), recorded links (`record_link`),
jobs, AI settings and audit. New code goes in new files (`journey-*`); big files are touched by a few lines only.

## Gantt of contextual elements
- One lane per element on one time axis, grouped by class: diagnoses and conditions, findings, treatments,
  procedures, labs, encounters, other. A bar is an episode; a tick is one date (R3).
- A switch per group, all on except "other". A lab tick is marked high, low or normal only from the file
  flag or the stored range (R7).
- Filter "Active only / All". Active means (demo rule, ND-6, shown on screen):
  a status recorded as active; else a condition with no end and no resolved or inactive status;
  else any element recorded within 90 days of the patient's last record.
  Each lane says which of these made it active. Not active never means resolved.
- Undated elements are listed under the chart, never placed (ND-17).
- A table holds the same content; the screen works by keyboard and on a phone.
- Patient only, audited (ND-7), never exported. No model is used, so no new decision is needed.
- Switches are not stored.

## Exit
On the fixture: each switch hides its group; Active only drops a resolved condition and keeps an active one.
