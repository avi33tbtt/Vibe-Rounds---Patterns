# Plan: model-made patient journey and chat (section 24)

Source: owner, 2026-12-25. Rows: `tracker/PHASE-P23-story.md`. Needs ND-59, ND-60, ND-61.

## Aim
Understand one case: signal, not noise, with key decisions marked and everything open to its records.

## Sections (one model call each, so each is small, checked and can be retried alone)
1. Case frame: the problems that matter, phases of the course, what is left out as noise and why.
2. Diagnoses: each with first date, state, and the events that support it.
3. Medicines, and which diagnosis each goes with.
4. Important labs, their link to diagnoses or medicines, with a trend chart drawn by the app.
5. Key decisions: a start, stop, change or test that shaped the course, and what was recorded around it.

## Rules
- The model gets the ND-58 event list (no patient id, name, birth or calendar date), at most 300 events.
- Every item cites sent events. An unknown ref, or an item with none, is refused; one stricter retry.
- The app draws all dates, values and charts from records. The model writes no number (ND-3).
- A link has a source, shown differently (ND-61): "recorded in the file", "by date", "suggested by a model"
  (dashed, off switch). Never merged, never worded as cause (ND-1, ND-20).
- Noise is folded away, never deleted: a "show all" switch brings it back (ND-37).
- Labelled unverified. No diagnosis or advice.
- Saved per patient (ND-59): sections, cited events, model, date, hash of the sent events. A changed record
  marks it out of date. The owner can delete or rebuild one. Batch delete removes it.
- One patient at a time. Runs as a job with one chunk per section, progress and cancel.

## Chat (ND-60)
Under the journey and the comparison. The model gets the saved journey or fingerprints, its events, the last
6 turns and the question. Replies cite refs. History stays in the page only. A screen note says not to type
identifiers; typed text is checked for the patient's id and dates and refused.

## Exit
With a fake model: a planted decision is highlighted and opens its records; a bad section is refused while
the others stay; nothing sent holds an id or calendar date.
