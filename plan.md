# VibeRounds Patterns: Plan

Prototype. Synthetic or de-identified, ethically approved and legally permitted data only. Not for clinical use.
Owner: Avinash (`avi33tbtt`). Written 2026-12-21 from the audit of `Vibe-Rounds---Pattern-Analytics` (source commit `d2d45af`, tracker snapshot "Last delivered: EH9a").

## 1. What this plan is

The audit outcome (`2.txt`) is a text capture of one screen: **Elements, Patient mode**, batch `test1` (852 elements, 97 patients), case `00bcbfc6-...` (892 raw rows). It shows the patient list, the condition and treatment tables, the timeline, "what followed a diagnosis" pairs, evidence note, pathway suggestion, decision nodes and the notable-labs panel.

This plan turns what that capture shows into a fix list, an order of work and acceptance checks. It does not change any decision already accepted in the old repo's `DECISIONS.md` (PD-1 to PD-46). A fix that needs a new decision says so and gets a new PD row, never an edit.

**Coverage limit.** Only one patient and one tab were captured. The other tabs (Data, Populations, Explorer, Test Your Cascade, Discover, Registry, Review, Revalidate, Relationships, Share, Validation) and Population mode were not. Findings below are about what the capture shows. Module names are probable and come from a text search of the old repo; each row confirms them before changing code.

## 2. Assumptions to confirm (next chat, before row AU0)

| # | Assumption | If wrong |
|---|-----------|----------|
| A1 | This repo is the working repo for the fixes. Code is copied from the old repo at pinned commit `d2d45af` (as PD-1: copy at a pinned commit, a staleness test, no submodules). | If fixes are made in the old repo, skip AU0 and keep this repo for plan and tracker only. |
| A2 | The old repo's tracker method carries over: one row per session, sizes S/M/L, M and L split before building, chunk guard, "do next". | Say what to change; tracker files are written next chat. |
| A3 | `2.txt` stays out of both repos. It holds patient-level rows (synthetic here, but the habit matters). Tests use a small built fixture instead (AU1). | Commit it under a clearly named `audit/` folder. |

## 3. Findings

Severity: **H** misleads a reader or breaks a stated rule, **M** weakens trust or usefulness, **L** polish. Size is a first estimate; M and L are split before any code.

| ID | Finding and evidence in the capture | Probable place | Fix | Sev | Size |
|----|-------------------------------------|----------------|-----|-----|------|
| F1 | Non-clinical findings are treated as diagnoses outside the condition table. The timeline labels "Educated to high school level" and "Has a criminal record" as `diagnosis`. "Treatment follows diagnosis" pairs Part-time employment, Not in labor force, Social isolation and Has a criminal record with drugs and dental care. Decision nodes link Full-time employment to a substance-use assessment. The condition table groups them correctly, so the class is known. | `story-links.js`, `story-nodes-routes.js`, timeline builder; `element-class.js` | Apply the same element class filter everywhere the story uses "diagnosis". Default: clinical conditions plus pregnancy (ES8 intent). Other classes behind an explicit switch. | H | M |
| F2 | "Already active when recorded" pairs flood the list: hydrochlorothiazide and lisinopril are paired with nearly every diagnosis (sore throat, sinusitis, eclampsia, miscarriage...). The one expected pair, Essential hypertension with those two drugs (dx 2012, start 2016), is not in the captured list. 20 pairs got an AI kind; 19 came back "Unrelated or unknown". | `story-links.js`, `story-indication.js` | Collapse "already active" into one "background treatments" line per patient. Rank started-after pairs first. Show how long before the diagnosis a drug began, and say why a pair is absent when it is outside the window. | H | M |
| F3 | One row per code merges episodes. "Normal pregnancy" is a bar from 2017-06 to 2024-05 (two pregnancies, one bar). Intramuscular injection (26 points, 2019 to 2026) and Depression screening (20 points) read as continuous. The text says a bar runs first to last time. | timeline builder, `explorer-routes.js` grouping | Split into episodes where the status resolves or the gap is large; draw repeated one-off procedures as ticks, not bars. Keep one row per code in the tables. | M | M |
| F4 | Counts disagree. Patient list says 892 data points, Encounter 73. The patient page says 891 distinct data points, Encounters 72. The list counts raw rows (comment in `explorer-routes.js`: duplicates are not collapsed), the page counts distinct points, and both use the words "data points". Immunizations appear as "Other 15". | `explorer-routes.js`, patient list UI | Label the list column "Raw rows" (or show distinct); name "Other" as Immunizations; one test that list and page agree for a fixture case. | M | S |
| F5 | Medication with no code and no name: 5 data points. It shows as `no code` in treatments, `no name (no code)` in four pair rows and as a timeline line. No place to see what the source row actually held. | `story.js`, `story-pairs-sql.js` | Group as "Medication, not identified" with count, time range and a data-quality note. Never pair it. Show the raw text field if one exists. | M | S |
| F6 | Float noise in the lab change table: 40.209999999999994, 8.420000000000002, -16.79 beside 61.7 and 101.91. | `notable.js` (delta), display layer | Round at display only (keep the stored delta exact); fixed digits per unit; percent to one decimal. | L | S |
| F7 | Abnormal flags hide their source. The panel says range stored on the result, then its own flag, then a demo default, but a row does not say which applied. Glucose 69.92 mg/dL shows "low" (a demo default). Calcium, chloride and carbon dioxide show "not judged". 31 tests have numbers; most are not judged. | `lab-ranges.js`, `notable.js` | Add a "range from" column: stored, result flag, demo default, none. Keep the "demo default, not clinician reviewed" wording (PD-8). | M | S |
| F8 | Decision nodes are noisy. "Camila pack ended on the same day as strep was first recorded" and "started on the same day" are the same one-moment prescription counted as both. About 20 prenatal tests are listed as separate starts on the day pregnancy was first recorded. 47 changes in all. | `decision-nodes.js`, `story-nodes.js` | Treat a zero-length prescription as one event. Fold same-timestamp bundles into one node with a count and an expandable list. | M | M |
| F9 | Pathway suggestion failed with "no usable pathway in the reply. Nothing was kept. Try again." The message gives no reason, no hint of what the reply looked like, and no way to see it. | `pathway-prompt.js` (check), pathway routes and UI | Say why (empty, wrong shape, step count); offer "show raw reply" for the signed-in person only; one automatic retry with a stricter instruction; keep the schema check. | M | S |
| F10 | Evidence note for a generic procedure ("Postoperative care for dental procedure") returns level 0, class E and four generic research questions. Costs a model call, adds little. | `evidence-prompt.js`, `evidence-routes.js` | Warn before the call when a code is a bundle or has no specific agent or outcome; still allow it. Keep "Save as draft" and the unverified label. | L | S |
| F11 | Ordering. The list says "earliest diagnosis first", but rows for one diagnosis split across blocks (Has a criminal record appears in three places). | `story-links.js` sort | Sort by diagnosis, then treatment time; group rows under their diagnosis. | L | S |
| F12 | Sensitive material is shown with no special handling: criminal record, reports of violence, domestic abuse screening, substance-use screening, miscarriage, contraception, social isolation. "Every look is logged" is good; there is no class flag, no role gate and no masking in lists or exports. | `element-class.js`, `security.js`, patient routes | **New decision (next free PD number):** which classes are "sensitive", who may open them, whether they are masked in Population views and in every share package. Then implement. Does not weaken PD-10 or PD-15. | H | L (decision first) |
| F13 | "Model kind" and "Evidence" call openrouter.ai with names and codes. The page says so. Needs a check, not a fix: off by default, browser-side with the person's own key (PD-13), audit line written. | `ai-review*.js`, `pathway-*.js`, `evidence-*.js` | Verification row only (AU6c). | L | S |

## 4. Order of work

Principle: make the numbers true, then the meaning right, then the signal clean, then the AI parts, then the policy-heavy part. A small fixture goes in first so every later row has a test.

| Phase | Name | Rows | Why here |
|-------|------|------|----------|
| AU0 | Bootstrap (only if A1 holds) | AU0a config, tests, scripts; AU0b server, db, security; AU0c `index.html` and tracker tooling; each S after split | Nothing else can run without code. |
| AU1 | Fixture | AU1 build a synthetic patient that reproduces F1 to F8 (employment and criminal-record findings, two chronic drugs, a no-code drug, two pregnancies, a same-timestamp prescription, a prenatal bundle, a repeated procedure, float-noise labs) | Every fix below asserts against it. Built from patterns, not copied from `2.txt`. |
| AU2 | Make the numbers true | F4, F5, F6, F7 | Small, safe, visible. |
| AU3 | Make the meaning right | F1, then F2, then F3 | F1 first: it removes most noise from F2 and from AI calls. |
| AU4 | Clean the signal | F8, F11 | Needs AU3's classes. |
| AU5 | AI parts | F9, F10 | Independent; after AU3 so fewer wasted calls. |
| AU6 | Sensitive classes | AU6a decision proposal (PD row, owner accepts), AU6b implement masking and gate, AU6c F13 verification | Needs the owner's decision; do last, not skipped. |
| AU7 | Wider audit | Repeat the capture for Population mode and the tabs not seen, on 2 to 3 other patients | Finds what this one capture could not. Adds rows to this plan. |

## 5. Done means (per finding)

1. A fixture-based test fails before the fix and passes after; only the new or edited tests are run (tracker rule: never the full suite per row).
2. Wording stays association only, never cause (PD-9); counts under 5 stay hidden (PD-10); no clinical content invented (PD-8).
3. A change to what a number or label means updates the on-screen "Count words" help in the same row.
4. No new dependency, no `localStorage` for patient data, parameterised SQL only, read-only views only.
5. The row's log line is at most 200 characters and names the finding id.

## 6. Open questions for the owner

1. Confirm A1 to A3.
2. F2: should "already active" links appear at all in Patient mode, or only on request?
3. F12: which element classes count as sensitive, and who may open them?
4. F3: is an episode split by status change, by gap length, or both? (Default proposed: status resolves, or gap over 365 days.)
5. AU7: which other patients and batches should be captured?

## 7. Next chat

Create the tracker in this repo from sections 3 and 4: `TRACKER.md` (rules and snapshot, copied from the old repo and adjusted for A2), one `tracker/PHASE-AU*.md` per phase with rows sized S, M or L and their `Needs`, and `tracker/LOG.md`. First row after confirmation: **AU0a** (or **AU1** if A1 is "no").

## 8. Security note

A GitHub token was pasted in chat to push this file. Treat it as exposed: revoke it at GitHub, Settings, Developer settings, Personal access tokens, and make a new one limited to this repo (Contents: read and write) for the next session.
