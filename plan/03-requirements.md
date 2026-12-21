# Plan: requirements R1 to R17 from the audit (section 4)

Find one row: `grep '^| R4 ' plan/03-requirements.md`.

## 4. Requirements from the audit

Evidence is from the capture. Severity: H misleads a reader or breaks a rule, M weakens trust, L polish.

| ID | Requirement | Evidence in the capture | Sev |
|----|-------------|-------------------------|-----|
| R1 | **One meaning layer.** Employment, education, criminal record, social isolation, workflow reminders and clinical conditions are different classes. A diagnosis list, timeline, pair view or decision node uses the same class filter; the default is clinical conditions plus pregnancy. | Timeline calls "Educated to high school level" and "Has a criminal record" diagnoses; employment and criminal record are paired with drugs and dental care | H |
| R2 | **Background treatment is not a link.** A drug already running is shown once as background, never paired with every diagnosis. Pairs start from treatments started after a diagnosis; say why an expected pair is missing. | Two blood-pressure drugs paired with nearly every diagnosis; no hypertension pair in the list; 19 of 20 AI kinds "unrelated" | H |
| R3 | **Episodes, not spans.** A code recorded in separate episodes (two pregnancies) is not one bar; repeated one-off procedures are ticks, not bars. | Pregnancy bar 2017 to 2024; injection (26 points) and depression screening (20) drawn as continuous | M |
| R4 | **One count, one meaning.** List, detail and summary agree or carry different words (raw rows, distinct data points, elements, patients). Named classes ("Other" is Immunizations). | List 892 and Encounter 73 against page 891 and 72 | M |
| R5 | **Unidentified data is visible, not paired.** Items with no code or no name are grouped with count, dates and a quality note. | "no code" medication, 5 points; four "no name (no code)" pair rows | M |
| R6 | **Honest numbers.** Round at display, exact in storage. | 40.209999999999994, 8.420000000000002 | L |
| R7 | **Say where a flag came from.** Stored range, result flag, default range or none, per row. Default ranges are labelled as unreviewed. | "Low" glucose of 69.92 from a default; several tests "not judged" | M |
| R8 | **Events, not noise.** A zero-length prescription is one event. Bundles at one timestamp fold into one node with a count. | Same prescription "ended" and "started" the same day; about 20 prenatal tests as separate starts | M |
| R9 | **AI failure is explained.** Say why, offer the raw reply to the signed-in person, retry once with stricter instructions, keep the schema check. | "no usable pathway in the reply. Nothing was kept. Try again." | M |
| R10 | **AI costs a call, so say when it will add little.** Warn on bundle or non-specific codes before sending. Keep "unverified" and "send names and codes only" notices. | Evidence note on "Postoperative care" returned level 0, class E | L |
| R11 | **Stable order.** Rows for one diagnosis stay together. | One diagnosis split across three blocks | L |
| R12 | **Sensitive classes have rules.** Criminal record, violence, abuse and substance-use screening, pregnancy loss, contraception: flagged, role-gated, masked in population views and exports. Needs ND decision. | All shown to any signed-in user without a flag | H |
| R13 | **Cut the first-screen load.** Long groups page or filter, not "first 200 of 561" with no way on. | Labs and observations list | L |
| R14 | **Summaries use the whole record.** Never count, date or list elements from a truncated page of rows. | Patient element table is built from the first 200 rows per group (confirmed in code), so lab counts and last dates are too low and disagree with the test values table | H |
| R15 | **Answers about a person are not lab results.** Survey, social and administrative items get their own class; address, income, race and insurance follow R12. | Address, income, race, insurance and household size listed among labs and observations | H |
| R16 | **Change only where it means something.** No percentage change on questionnaire or ordinal scores. | A screening score going from 1 to 2 shown as 100% change | M |
| R17 | **Readable times.** Show the recorded precision in plain form; keep the raw value in exports. | Times shown as raw ISO text with milliseconds | L |
