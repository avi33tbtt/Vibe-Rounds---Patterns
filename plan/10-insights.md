# Plan: Insights on the Elements tab (section 14)

Source: owner request, 2026-12-21. Rows: `docs/archive/PHASE-P12-insights.md`.

## Aim
From the Elements tab, pick one or more elements and see which patient ids have them, what their data looks
like and how it trends, then narrow the patients by the other diagnoses and findings they carry.

## Screen
An Insights section sits above the element table.
- The element table gets a tick box per row. Clicking a row ticks it.
- Match: **Both** (patients with every ticked element) or **Any** (at least one). With one element they agree.
- Two tabs: **Patient ids** and **Insights**.
- Patient ids: every matching id, a count with its word (patients), each id linking to the patient page.
- Comorbidities: the other diagnoses and findings recorded for those patients, each with its patient count.
  All ticked by default, with Select all and Unselect all. Unticking one removes the patients who have it. The
  ids, the table and every chart use the patients that remain.
- Insights tab: the ids, a table of the data points of the ticked elements, a chart for one id (chosen from the
  list), one small chart per id, and one combined chart of all ids showing the trend.

## Rules
- An element is system plus code (ND-13). Ids come from the same data points as every other count (ND-15).
- Time kinds stay apart (ND-5). Units stay apart and nothing is converted. One series per element, unit and
  time kind.
- A numeric element draws its values. Any other element draws dots on a time line; the combined chart counts
  patients with a record per year. The combined chart draws each id thinly and the median thickly, and says
  how many patients are behind each point.
- The trend describes the chosen patients. It is crude, not adjusted, and order is not cause (ND-1).
- Read-only SQL, parameterised. Owner only; every route audited and permission-checked (ND-7).
- Ticked elements are kept in the URL hash as codes only. No patient ids in the URL, no `localStorage`.
- The owner's own session shows ids. This section has no export; an export would mask groups under 5 (ND-2).
- A comorbidity is a diagnosis (condition record) or a finding (observation with no number). Its class is shown.
- Large sets: the ids list pages at 200; small charts show 24 at a time with "show more".

## Order
1. Core matching. 2. Routes. 3. Screen shell with Both or Any. 4. Comorbidities filter. 5. Data route.
6. Ids and data table. 7. One id and all ids charts. 8. Combined chart. 9. Exit check.

## Put off
Export, saved insights, statistical tests, adjusting for other factors, AI wording.
