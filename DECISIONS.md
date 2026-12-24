# DECISIONS: VibeRounds Patterns

Product build. Synthetic data only until the real-use policy is accepted.
Rule: never edit a row after it is ACCEPTED. Add a new row that supersedes it and say why.
Prefix `ND-` (new decision). The experiment's `PD-n` rows live in `Vibe-Rounds---Pattern-Analytics` (pinned `d2d45af`).

ND-1 to ND-7 were **ACCEPTED by the owner on 2026-12-21** ("accept ND-1 to ND-7"). Later rows are PROPOSED until the owner accepts them.
Clinical content owner and named reviewer role: **Vibe Rounds** (owner, 2026-12-21, row P0.6). Individual reviewer accounts are set up in P1.4.

| ID | Decision | Position | Status |
|----|----------|----------|--------|
| ND-1 | Not causal | Output says "followed by" or "associated with", never "causes". Every pattern carries a limitations note. | ACCEPTED 2026-12-21 |
| ND-2 | Small cells | Counts under 5 patients are hidden outside the owner's own session and in every export. | ACCEPTED 2026-12-21 |
| ND-3 | Three statuses | Statistical, AI assessment and human review are stored and changed separately. AI never confirms a clinical claim. | ACCEPTED 2026-12-21 |
| ND-4 | Append-only history | Evidence runs, reviews and revalidations are never overwritten. A human verification points at one pattern version and one evidence run. | ACCEPTED 2026-12-21 |
| ND-5 | Time kinds | Effective, onset, recorded and encounter time are kept apart and never silently merged. | ACCEPTED 2026-12-21 |
| ND-6 | No invented clinical content | Wording, code lists, thresholds and prompts are demo content until the clinical content owner approves them. | ACCEPTED 2026-12-21 |
| ND-7 | Audit and de-identification | Every view of patient data is audited. Removing ids is not de-identification. | ACCEPTED 2026-12-21 |

ND-8 (stack and UI), ND-9 and ND-10 (hosting, tenancy, auth) are written by rows P0.3 and P0.4.

## ND-11 to ND-26 (written by P0.2d; ACCEPTED by the owner 2026-12-21, "accept")

Source decisions are in `docs/old-decisions-review.md`.

| ID | Decision | Position | Status |
|----|----------|----------|--------|
| ND-11 | Pattern identity and versioning | Each pattern has a permanent id and an integer version. Its definition is canonical JSON with a SHA-256 hash. Any change to codes, time rule, scope or parameters makes a new version. Versions are never edited or deleted. Citations point to id and version. | ACCEPTED 2026-12-21 |
| ND-12 | Lifecycle label | The label (draft, AI reviewed, human verified, rejected, needs investigation, revalidation required) is derived from the three statuses and the latest evidence run, never stored. | ACCEPTED 2026-12-21 |
| ND-13 | One app, one meaning layer | One app and one data pipeline. Every view and analysis reads only the contextual elements. An element is system plus code; resource type is provenance. | ACCEPTED 2026-12-21 |
| ND-14 | Element class and intervention kind | Class (clinical condition, social determinant, behavioural, clinical workflow, pregnancy, other finding) and kind (treatment, investigation, screening, monitoring, follow-up, not set) come from reviewed rules, never a model. Unmatched is Other and is never a treatment. Lists are demo content until the content owner approves them. | ACCEPTED 2026-12-21 |
| ND-15 | Count words | Records, data points (distinct), elements and patients each have one meaning, defined in one glossary. Every count shows its word, and screens that show the same figure agree. | ACCEPTED 2026-12-21 |
| ND-16 | Episodes | One definition of an episode (same patient and code within a gap) is used by the timeline and by pattern tests. Gap lengths are demo values. | ACCEPTED 2026-12-21 |
| ND-17 | Outcome and answer states | "No B recorded", "B before A", "B after A", "same time", "insufficient follow-up" and "unknown" are never merged. A missing record is never a negative finding. | ACCEPTED 2026-12-21 |
| ND-18 | Evidence presentation | Evidence dimensions are shown separately with no combined confidence score. Conflicting results are shown, never replaced by the newest. | ACCEPTED 2026-12-21 |
| ND-19 | Population and patient | Population views are aggregate only, with groups under 5 masked (ND-2). One patient is never a population finding. A patient feature with no honest aggregate stays patient-only. | ACCEPTED 2026-12-21 |
| ND-20 | Treatment and diagnosis signals | The data timing link ("followed by") and any AI indication label are two signals, never merged, never causal. A treatment already running when a diagnosis is recorded is shown once as background, not paired with every diagnosis. | ACCEPTED 2026-12-21 |
| ND-21 | AI use | Off by default. The model gets names, codes or aggregates only, never patient rows. Replies are checked against a schema, labelled unverified and audited. Where the call runs and who holds the key is decided in phase P6. | ACCEPTED 2026-12-21 |
| ND-22 | Sharing | Sharing is a package file. Pattern only is the default; aggregate and case modes are off until enabled. Every export is audited and has a manifest with checksums. Case-level export needs recorded governance approval and expert review of the de-identification method. Phase P7. | ACCEPTED 2026-12-21 |
| ND-23 | Population deletion | Only an admin deletes, after a plan and a typed confirmation. Imported data and summaries go; masked evidence stays; a tombstone records name, counts, who and when. Retention and deletion rules come from the real-use policy. | ACCEPTED 2026-12-21 |
| ND-24 | Second reviewer | A reviewer cannot approve a pattern they created. On by default. | ACCEPTED 2026-12-21 |
| ND-25 | Product non-goals | No diagnosis, treatment or prescribing recommendation, no unvalidated risk prediction, no real-time alerts, no general chatbot, no second FHIR pipeline, no live multi-site exchange. Changing this needs a new decision. | ACCEPTED 2026-12-21 |
| ND-26 | Proof of correctness | The machinery is tested on synthetic data with planted, null, confounded and non-replicating effects. This shows it works, not that it has clinical value. | ACCEPTED 2026-12-21 |

## ND-8 (written by P0.3; ACCEPTED 2026-12-21) and ND-9, ND-10 (written by P0.4; ACCEPTED 2026-12-21)

| ID | Decision | Position | Status |
|----|----------|----------|--------|
| ND-8 | Stack and UI | Node.js with TypeScript on a supported LTS line, pinned; PostgreSQL. Web app in React with TypeScript on Vite, separate from a typed API. Folders `apps/api`, `apps/web`, `packages/core`, `db/migrations`. One shared set of tables with a batch id (no per-batch table names). Jobs from a PostgreSQL queue table. Shared schemas validate requests and AI replies. Statistics written in `packages/core` and tested against reference values. Every new dependency needs the owner's approval. Options in `docs/stack-options.md`. | ACCEPTED 2026-12-21 |
| ND-9 | Hosting and tenancy | Build container images and one setup guide that run in a customer's environment or one hosted by Vibe Rounds. One organisation per deployment; no shared multi-organisation mode in the first product. Three separate environments: dev and test on synthetic data only, production on its own database and secrets. Secrets come from a secrets store, never git. Scheduled backups with a restore test before P8. Region is fixed per deployment and set by the real-use policy. Real data is not hosted anywhere until that policy is accepted. Options in `docs/hosting-auth-options.md`. | ACCEPTED 2026-12-21 |
| ND-10 | Sign-in and roles | OpenID Connect with an identity provider chosen in P1.4 with the owner's approval; SAML only when a customer requires it. Multi-factor required for admin and reviewer. One account per person, no shared logins. Roles admin, reviewer, user, held in the app; permission list rewritten in P1.4. Server-side sessions in an HTTP-only secure cookie, with timeout; sign-ins and failures audited. One documented, audited emergency admin path. Every review is tied to a signed-in person and the organisation. | ACCEPTED 2026-12-21 |

## ND-27 (owner, 2026-12-21; supersedes ND-10 for now)

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-27 | Interim sign-in | One user name and password set in the env file, with the admin role. Server-side session in an HTTP-only cookie with a timeout; every route except health and sign-in refuses without it. No identity provider, multi-factor or per-person accounts for now. Synthetic data only: ND-10 applies again before any real data or shared use. | ACCEPTED 2026-12-21 |

## ND-28 (owner, 2026-12-21; supersedes the TypeScript part of ND-8)

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-28 | Language | Plain JavaScript in the API, shared code, database scripts and web app; no TypeScript and no type-check step. The rest of ND-8 stands. | ACCEPTED 2026-12-21 |

## ND-29 (owner, 2026-12-21; supersedes the table layout in ND-8)

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-29 | Shared tables | Patient data goes into the same per-batch `fhir_*_<batch>` tables as the other VibeRounds apps (reference: CIO Lite), so they can read it. This app's own tables are extra; its audit log is `vrp_audit_log` to avoid the other apps' `audit_log`. A batch name that already has tables is refused. | ACCEPTED 2026-12-21 |

## ND-30 (owner, 2026-12-21; demo values for P4)

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-30 | Pattern demo rules | "A then B" counts B within 90 days after A. With no B and under 90 days of data after A, the patient is "insufficient follow-up". Statistics: patients with A, the share who then had B, and a 95% Wilson interval; no p-values or causal claims. Demo values, not clinically reviewed. | ACCEPTED 2026-12-21 |
| ND-31 | Named accounts before review | Option A of roadmap section 3. Besides the shared sign-in of ND-27, named local accounts with a password (stored only as a salted scrypt hash) and roles admin, reviewer, user. No identity provider or multi-factor yet. Approving a pattern needs a named reviewer or admin and a pattern made by a different named account (ND-24). Supersedes ND-27 only on "no per-person accounts". Synthetic data only. | ACCEPTED 2026-12-21 |
| ND-32 | AI call and key | Settles P6.1 (the open part of ND-21). An admin enters provider, key and model on a screen in the app. The call runs on the server; the key is stored in the app database and is never sent back to the browser or logged. | ACCEPTED 2026-12-21 |

## ND-33 to ND-35 (exploration workspace; ACCEPTED by the owner 2026-12-21, "accept all recommended")

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-33 | Exploration purpose | The app lets a person inspect how patterns behave and form their own questions. It does not promise a finding. Every shown link has its denominator, base rate and limits. | ACCEPTED 2026-12-21 |
| ND-34 | Signal and Explore views | Signal (default) shows links with enough patients, ranked by difference from the base rate. Explore shows all, with a warning. Cut-offs are demo values. Small-cell rules (ND-2) apply to both. | ACCEPTED 2026-12-21 |
| ND-35 | From exploring to evidence | Something found by exploring is only a draft pattern. It counts as tested only after a run on a batch other than the one it was found in. | ACCEPTED 2026-12-21 |
| ND-36 | Patient drill-down | In the owner's own session, a count in an exploration view may open the patients behind it, each view audited (ND-7). Would supersede ND-19 only on "population views are aggregate only". Never in exports. | ACCEPTED 2026-12-21 |
| ND-37 | Model help in exploration | A model may label, sort, group and summarise what the app computed, and turn a typed question into an analysis the person confirms. It gets names, codes and masked aggregates only (ND-21), computes no statistic, hides nothing for good and confirms nothing (ND-3). Output is labelled unverified. | ACCEPTED 2026-12-21 |
| ND-38 | Methods for P9.17 and P9.18 (demo) | Survival: Kaplan-Meier, censored at the last record, 95% log-log interval. Adjusted: none; show crude and age/sex strata side by side. Forest: per-stratum risk differences with 95% intervals, no pooled score. Similar patients: Jaccard overlap of element codes within the owner's batch. No p-values or causal claims. Not clinically reviewed. | ACCEPTED 2026-12-21 |
| ND-39 | Names from the source file | When no name is loaded for a code, the display text the imported file gives with it is used. A loaded name is never overwritten, and the app makes no name up. Asked for by the owner 2026-12-21. | ACCEPTED 2026-12-21 |
| ND-40 | One investigation, many lenses | Explore becomes one investigation of an element and a linked element, seen through lenses, with one evidence panel and saved state (plan section 13). Batch-wide views move to Population. | ACCEPTED 2026-12-21 |
| ND-41 | Connect before adding | No new chart types, discovery, AI wording or statistical methods until phase P11 exits. P10 is locked, not dropped. | ACCEPTED 2026-12-21 |
| ND-42 | Replication verdict (demo) | A run on a batch other than the discovery batch is "confirmed" if its 95% interval for "B after A" overlaps the discovery run's, "failed" if it does not, and "not judged" if either share is hidden. Each run keeps its own mark. Not clinically reviewed. | ACCEPTED 2026-12-22 |
| ND-43 | Imported codes, chains, delete | A code on no list is classed from its records: a Condition is a clinical condition unless its name is tagged finding, situation or person; medications and immunizations are treatments; procedures are their own kind; numeric observations are investigations. Lists override (changes ND-14). A pattern may be a chain of 2 to 50 steps (extends ND-11). Delete hides a pattern and keeps its history. Demo rules. Asked for by the owner 2026-12-21. | ACCEPTED 2026-12-22 |
| ND-44 | Similar patient exploration | ND-41 is lifted for the rows of phase P13 (plan section 15): new charts and matching methods may be built before P11 exits. Asked for by the owner 2026-12-22. | ACCEPTED 2026-12-22 |
| ND-45 | Pattern and population analytics | ND-41 is lifted for rows P12.10 to P12.19, phase P14 and the population rows of plan section 16. Asked for by the owner 2026-12-22. | ACCEPTED 2026-12-22 |
| ND-46 | Research templates | A template is versioned data naming only fixed, checked app operations; it cannot run SQL or widen permissions. Templates support description and exploration only, never clinical evidence. Plan section 17, phase P16. Asked for by the owner 2026-12-22. | ACCEPTED 2026-12-22 |
| ND-47 | Agentic research | In the Agentic tab a person confirms a whole run once, and the model then picks each next step from a fixed list of app operations, within stated limits. This changes ND-37 (person confirms the analysis) for this tab only, and lifts ND-41 for phase P17. ND-3, ND-21 and ND-35 stand: the model computes no number, sees no patient rows and confirms nothing. Plan section 18. | ACCEPTED 2026-12-22 |
| ND-48 | Research categories | Four categories (outcomes, comparative cohort, diagnostic and care pathway, public health and surveillance) group research templates. Description and exploration only, as in ND-46. ND-41 is lifted for phase P18. Plan section 19. Asked for by the owner 2026-12-22. | ACCEPTED 2026-12-22 |
| ND-49 | Absent pattern steps | An absent step means none recorded after the step before it and up to the next step (or, when last, within its window); never proof it did not happen. A patient with one recorded gets a state of its own, "excluded element recorded", and stays in the denominator. An undated one gives "unknown". Row P12.12d. | ACCEPTED 2026-12-22 |
| ND-50 | Agentic step mode | A run can pause after each step for the person to press Next step, or go on automatically, and can switch between the two. The confirmation and limits of ND-47 cover both. Proposed questions are asked for once; an unusable reply is stored as refused and the run goes on. Owner request, for weaker models. | ACCEPTED 2026-12-22 |

## ND-51 and ND-52 (context graph, plan section 20; ACCEPTED by the owner 2026-12-23)

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-51 | Context graph edges | The graph is derived from the element records, not stored as a second clinical truth. Every edge has a type and a source: computed from dates, recorded in the source file, or an owner-approved mapping. No model adds an edge. Connection and order are never shown as cause (ND-1). The import may keep reason and encounter references for this. | ACCEPTED 2026-12-23 |
| ND-52 | Graph phase and ND-41 | ND-41 is lifted for the rows of phase P19 (patient graph and trajectory views). The patient graph is patient-only, audited and never exported (ND-19). | ACCEPTED 2026-12-23 |

## ND-53 (monitoring list, plan section 20; ACCEPTED by the owner 2026-12-23, "accept recommended decisions")

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-53 | Which tests monitor which conditions | Demo list, drafted by Claude and accepted as recommended (row P19.14); not clinically reviewed (ND-6). SNOMED CT condition: LOINC tests. Type 2 diabetes 44054006 and type 1 46635009: 4548-4. Hyperlipidemia 55822004: 18262-6, 13457-7. Anemia 271737000: 718-7. Chronic kidney disease 709044004: 2160-0. Exact codes only. An edge says the list names the test for the condition, never that a recorded test was done for that reason. A change needs a new decision. | ACCEPTED 2026-12-23 |

## ND-54 to ND-56 (useful context graph, plan section 21; ACCEPTED by the owner 2026-12-23)

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-54 | Link strength | Patient graph links have ordered levels by how they are known: recorded reason, monitoring list, same encounter, near in time, far in time. No blended score. The 30 day window is a demo value (ND-6). A level is not importance or cause (ND-1). The overview shows the first three. | ACCEPTED 2026-12-23 |
| ND-55 | Batch support on a patient link | The patient graph may show, beside a link, the masked batch count and base rate for the two elements (ND-2). It is kept apart from the level and never makes one patient a population finding (ND-19). | ACCEPTED 2026-12-23 |
| ND-56 | Focus view and date order | The graph may draw one element's neighbourhood with earlier to the left. This changes the section 20 rule that position means nothing, for horizontal order only. Lifts ND-41 for phase P20. | ACCEPTED 2026-12-23 |

## ND-57 and ND-58 (plan section 22)

| ID | Topic | Decision | Status |
|----|-------|----------|--------|
| ND-57 | Show hidden values | In the owner's own session, on a batch they own, a switch (off by default) shows counts that ND-2 masks. Each use is audited. Exports, prints, reports, model payloads and other accounts stay masked. Asked for by the owner 2026-12-23. | ACCEPTED 2026-12-23 |
| ND-58 | Patient narrative summary | Would change ND-21 and ND-32 for this feature only: on a confirmed request, the model gets one synthetic patient's coded events, without patient id, name, birth date or calendar dates. Every sentence cites sent events; output is unverified, not stored, not exported. Synthetic data only; real data needs a new decision. | ACCEPTED 2026-12-23 |
| ND-59 | Saved patient journey | Changes ND-58 for the Journey tab only: a model-made journey of a synthetic patient may be saved, visible to the batch owner, marked unverified and out of date when records change, never exported, deleted with the batch or by the owner. Real data needs a new decision. | ACCEPTED 2026-12-25 |
| ND-60 | Journey chat | Changes ND-21 for this chat only: the model gets the typed question, the last 6 turns, and saved journeys or fingerprints with their de-identified events (patients as P1, P2). Replies cite events. History is not stored. Synthetic data only. | ACCEPTED 2026-12-25 |
| ND-61 | Model-suggested links | Changes ND-51 for the Journey tab only: a model may suggest which diagnosis a medicine or lab goes with. Shown apart from recorded and date links, dashed, can be switched off, never merged with them or added to the context graph, never worded as cause. | ACCEPTED 2026-12-25 |
| ND-62 | Exploration tracks | A model may suggest tracks for one synthetic patient from a fixed list of app operations (as ND-47). The app computes every figure; population figures stay masked except as ND-57 allows. | ACCEPTED 2026-12-25 |
| ND-63 | Checks to look at | The app may list possible lab data issues, care gaps, care record issues and rare events by stated demo rules. Each is "to check", never an error or advice, and is not clinically reviewed. | ACCEPTED 2026-12-25 |
| ND-64 | Statistics and ML exploration | Lifts ND-41 for phases P26 to P30: the methods of plan sections 27 to 29, on synthetic data, written in `packages/core`, results labelled exploratory. | ACCEPTED 2026-12-25 |
| ND-65 | Research-only prediction | Changes ND-25 for phase P31 only: models of whether a code is later recorded may be trained and scored on synthetic data. No per-patient score or recommendation is shown. | ACCEPTED 2026-12-25 |
