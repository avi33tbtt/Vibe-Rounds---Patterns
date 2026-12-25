# Log (one line per delivered row, 200 characters max)

2026-12-21 Tracker setup: TRACKER.md, phases P0 to P3, DECISIONS.md with ND-1 to ND-7 proposed. Next: P0.1.
2026-12-21 P0.2a Reviewed PD-1 to PD-18: 10 keep, 7 change, 1 drop; candidates listed in docs/old-decisions-review.md. Next: P0.2b.
2026-12-21 P0.1 Owner confirmed the product definition in plan/01-product.md as written.
2026-12-21 P0.2b Reviewed PD-19 to PD-30: 10 keep, 2 change, 0 drop; open point PD-22. Next: P0.2c.
2026-12-21 P0.6 Owner: clinical content owner and reviewer role is Vibe Rounds. ND-1 to ND-7 ACCEPTED.
2026-12-21 P0.2c Reviewed PD-31 to PD-46 (11 keep, 2 change, 3 drop); all 46: 31 keep, 11 change, 4 drop; ND-11 to ND-26 listed. Next: P0.2d.
2026-12-21 P0.2d Wrote ND-11 to ND-26 into DECISIONS.md as PROPOSED, one row each. Next: P0.3.
2026-12-21 P0.10 Owner accepted ND-11 to ND-26.
2026-12-21 P0.3 Stack and UI options; proposed ND-8 (Node TypeScript, PostgreSQL, React and Vite, shared tables, DB job queue). Next: P0.4.
2026-12-21 P0.4 Hosting, tenancy and sign-in options; proposed ND-9, ND-10. ND-8 ACCEPTED by owner. Next: P0.5.
2026-12-21 P0.9 Owner accepted ND-9 and ND-10; all ND-1 to ND-26 now ACCEPTED.
2026-12-21 P0.5 Real-use policy skeleton, 12 sections of questions, no answers; new row P1.11 (YOU) for advisers. Next: P0.7.
2026-12-21 P0.7 Audit capture protocol in docs/audit-protocol.md, with P0.8 plan; .gitignore backstop. Pushed direct. Next: P0.8 (YOU).
2026-12-21 P0.8 Owner: one older capture (one case, Patient mode) is enough; added R14 to R17. P0 done. Pushed direct. Next: start phase P1.
2026-12-21 Owner: start phase P1. P1 OPEN. P1.1 needs dependency approval (ND-8). Pushed direct. Next: P1.1.
2026-12-21 P1.1 Skeleton, health route, 1 test. Owner: same dependencies as the old project; no type check or lint, new row P1.12. Pushed direct. Next: P1.2.
2026-12-21 P1.2 CI workflow: npm ci and npm test on push and pull request. Pushed direct. Next: P1.3 (split).
2026-12-21 P1.3 split into P1.3a to P1.3c (tracker only); own migration script, no new dependency. Pushed direct. Next: P1.3a.
2026-12-21 P1.3a Migration runner and 3 tests; also tried on PostgreSQL 16 (apply, rerun, rollback). Pushed direct. Next: P1.3b.
2026-12-21 P1.3b Users and roles migration, 1 test; constraints tried on PostgreSQL 16. Pushed direct. Next: P1.3c.
2026-12-21 P1.3c CI PostgreSQL 16 service and migration test. Pushed direct. Next: P1.4 (split).
2026-12-21 P1.4 split into P1.4a (YOU) to P1.4e (tracker only). Pushed direct. Next: P1.4b.
2026-12-21 ND-27: sign-in is one env user name and password for now; P1.4 rows redone, P1.13 (YOU) added. Pushed direct. Next: P1.4b.
2026-12-21 P1.4b Sessions migration and store, 1 test (PostgreSQL 16). Pushed direct. Next: P1.4c.
2026-12-21 P1.4c Env user name and password sign-in, sessions cookie, try limit, 3 tests; tried end to end. Pushed direct. Next: P1.5.
2026-12-21 P1.5 Append-only audit log, one line per API request (health excluded); 3 tests. Pushed direct. Next: P1.6 (split).
2026-12-21 Owner put off P1.11, P1.13 to P8 (IDs kept). P1.6 split into P1.6a to P1.6c (tracker only). Pushed direct. Next: P1.6a.
2026-12-21 P1.6a Job table and queue store, 1 test (PostgreSQL 16). Pushed direct. Next: P1.6b.
2026-12-21 P1.6b Job runner, stale recovery, test job, 1 test; tried with the server. Pushed direct. Next: P1.6c.
2026-12-21 P1.6c Job start, status and cancel routes, owner only, audited; 1 test. Pushed direct. Next: P1.12 (approved).
2026-12-21 P1.12 Owner approved: TypeScript, ESLint and type packages; typecheck and lint in CI, both clean. Pushed direct. Next: P1.7.
2026-12-21 P1.7 Glossary from ND-13 to 16, ND-2, ND-5 and R1 to R15; two points marked undecided. Pushed direct. Next: P1.8.
2026-12-21 P1.8 Fixture design: one synthetic patient, R1 to R8 and R14, expected counts. Pushed direct. Next: P1.9 (split).
2026-12-21 P1.9 split into P1.9a to P1.9c (tracker only). Next: P1.9a.
2026-12-21 P1.9a Fixture builder parts A to H, 1 test. Next: P1.9b.
2026-12-21 P1.9b Fixture parts I to N and Bundle; expected counts test. Next: P1.9c.
2026-12-21 P1.9c Fixture loader and npm run fixture, 1 test. Next: P1.10.
2026-12-21 P1.10 Tracker tool; npm test checks size budget; 2 tests. Next: none.
2026-12-21 Owner: start phase P2. P2.1 split into P2.1a to P2.1d (tracker only). Next: P2.1a.
2026-12-21 P2.1a Batch and raw-resource tables with synthetic attestation; store; 1 test. Next: P2.1b.
2026-12-21 P2.1b Bundle validator in packages/core; 1 test. Next: P2.1c.
2026-12-21 P2.1c Import job: validate, then store in chunks of 100; 1 test. Next: P2.1d.
2026-12-21 P2.1d POST /api/batches with attestation, owner job, audited; 1 test. Next: P2.2.
2026-12-21 P2.2 split into P2.2a and P2.2b (tracker only). Next: P2.2a.
2026-12-21 P2.2a Code table, load and lookup; 1 test. Next: P2.2b.
2026-12-21 P2.2b npm run terminology loader; 1 test; tried end to end. Next: P2.3.
2026-12-21 P2.6 Number display helper (R6); 1 test. Next: P2.3.
2026-12-21 ND-28: converted TypeScript to JavaScript, removed type check. Next: P2.3.
2026-12-21 Owner: switched module loading to require (CommonJS). Next: match shared tables.
2026-12-21 ND-29: import writes the shared fhir_* batch tables; raw_resource dropped; audit table renamed. Next: P2.3.
2026-12-21 Owner: npm start now creates missing tables itself. Next: P2.3.
2026-12-21 P2.3 split into P2.3a to P2.3c (tracker only). Next: P2.3a.
2026-12-21 P2.3a Demo class and kind rules, unapproved; 1 test. Next: P2.3b.
2026-12-21 P2.3b element_record table, filled by the import job; 1 test. Next: P2.3c.
2026-12-21 P2.3c readElements: meaning, class and default filter; 1 test. Next: P2.4.
2026-12-21 P2.4 countBatch and readElements share one count source; 1 test extended; migration 0008. Next: P2.5.
2026-12-21 P2.5 readUnidentified groups no-code and no-name data with note; 1 test. P2 done; next: start phase P3. Next: none.
2026-12-21 Start phase P3. P3.1 to P3.3 split into API and screen rows; screens BLOCKED on React/Vite OK. Next: P3.1a.
2026-12-21 P3.1a GET elements route with class filter, owner only; 1 test. Next: P3.2a.
2026-12-21 P3.2a Patient list (paged) and summary routes from the one count source; 1 test extended. Next: P3.3a.
2026-12-21 P3.3a Conditions and treatments route grouped by class; 1 test extended. Next: P3.6.
2026-12-21 P3.4 to P3.6 split into API and screen rows (tracker only); API rows need only P3.3a. Next: P3.4a.
2026-12-21 P3.6a Labs route: flag source, rounding, change, paging; no default ranges; migration 0009. Next: P3.4a.
2026-12-21 P3.5a Treatment pairs route: followed by, background, why missing; 1 test extended. Next: P3.4a.
2026-12-21 P3.4a Timeline route: episodes and ticks, demo gap 30 days; 1 test extended. Next: none.
2026-12-21 Owner approved react, react-dom, vite, @vitejs/plugin-react. Screen rows unblocked. Next: P3.1b.
2026-12-21 P3.1b Sign-in, batch picker (GET /api/batches) and dictionary screen; 1 test. Next: P3.2b.
2026-12-21 P3.2b Patient list (paged) and summary screens; 1 test. Next: P3.3b.
2026-12-21 P3.3b Patient conditions and treatments screen, class switch, unidentified list; 1 test. Next: P3.4b.
2026-12-21 P3.4b Timeline screen: bars, ticks, dates, demo gap stated; 1 test. Next: P3.5b.
2026-12-21 P3.5b Treatment pairs screen: followed by, started before, why missing; 1 test. Next: P3.6b.
2026-12-21 P3.6b Labs screen: flag source, change, paging; 1 test. Next: P3.7.
2026-12-21 P3.7 Events route and screen: same-day start and end is one event, same time folds; 1 test extended. Next: P3.8.
2026-12-21 P3.8 Pair rows sorted by diagnosis date then code, treatments likewise; 1 test. Next: P3.9.
2026-12-21 P3.9 split into P3.9a to P3.9d (tracker only). Next: P3.9a.
2026-12-21 P3.9a Population conditions and treatments route; groups under 5 patients masked; 1 test extended. Next: P3.9b.
2026-12-21 P3.9b Population conditions and treatments screen; 1 test. Next: P3.9c.
2026-12-21 P3.9c Population pairs run as a job by patient chunks, masked under 5; 3 tests. Next: P3.9d.
2026-12-21 P3.9d Population pairs screen: start, progress, cancel, result; 1 test. Next: none.
2026-12-21 Phase P3 done and archived. P4 has no rows yet. Next: none.
2026-12-21 P4 rows drafted (tracker only), LOCKED for owner review. Next: none.
2026-12-21 P4.1 Owner accepted the demo defaults (ND-30) and started phase P4. Next: P4.2.
2026-12-21 P4.2 definePattern: canonical A-then-B definition and SHA-256; 1 test. Next: P4.3.
2026-12-21 P4.3 Pattern tables (versions never edited, migration 0010) and create, version and list routes; 1 test. Next: P4.4.
2026-12-21 P4.4 outcomeOf: six states for one patient, first A and first B; 1 test. Next: P4.5.
2026-12-21 P4.5 Synthetic cohorts: planted, null, confounded; seeded, truth worked out; 5 tests. Next: P4.6.
2026-12-21 P4.6 Wilson 95% interval and crude counts; reference values from statsmodels; coverage over 100 seeds; 6 tests. Next: P4.7.
2026-12-21 P4.7 Split into P4.7a table and evidenceOf, P4.7b job, P4.7c routes (tracker only). Next: P4.7a.
2026-12-21 P4.7a evidence_run table (append-only, FKs, migration 0011) and evidenceOf with masking under 5 and no single cell derivable; 7+1 tests. Next: P4.7b.
2026-12-21 P4.7b pattern-evidence job: chunks of 50, cancel, masked result stored once in evidence_run; runner store hook; undated times give unknown; 1 db test. Next: P4.7c.
2026-12-21 P4.7c Evidence run routes: start on a version and batch, list and read stored runs, owner only, 404 otherwise; 1 db test, owner check mutation-checked. Next: P4.8.
2026-12-21 Roadmap P5 to P9 drafted as a proposal in docs/roadmap-next.md (docs only; no rows added). Next: P4.8.
2026-12-21 Tracker phase files drafted for P5, P6, P7 (LOCKED) and P4.11 added: serve the web app, as the Render URL showed only a sign-in error. Next: P4.8.
2026-12-21 P4.8 Patterns screen: define from the batch's elements, list by pattern with versions and fingerprint; 2 markup tests; not clicked through in a browser. Next: P4.9.
2026-12-21 P4.9 Run screen: start, progress, cancel, all stored runs with limits; 1 markup test; not clicked through. Next: P4.10.
2026-12-21 P4.10 End to end: import, define, run, read on planted, null, confounded; adds short follow-up and undated cases. Non-replicating waits for P9. Next: P4.11.
2026-12-21 P4.11 API serves apps/web/dist without sign-in; Render build must run web:build; 1 test. Phase P4 done and archived. Next: none.
2026-12-21 P5.0 Owner chose option A (named accounts, ND-31) and started phase P5; account row P5.0a added. Next: P5.1.
2026-12-21 P5.1 Review table (migration 0012), append-only, tied to a run of the same version; three status columns; 1 db test. Next: P5.2.
2026-12-21 P5.2 lifecycleLabel from latest review and latest run, never stored; a newer run means revalidation; 6 tests. Next: P5.0a.
2026-12-21 P5.0a Named accounts (app_user, scrypt, migration 0013), roles checked each request, npm run account; 1 db test. Next: P5.3.
2026-12-21 P5.3 Submit review and read history with labels; approval needs two different named accounts (ND-24); 1 db test. Next: P5.4.
2026-12-21 P5.4 Registry screen and GET /api/registry: own patterns, or all for reviewers; labels and runs; 1 markup test. Next: P5.5.
2026-12-21 P5.5 Review a run in the registry: result and limits first, then decision and note; history listed; 1 markup test. Next: P5.6.
2026-12-21 P5.6 Named accounts e2e: review pins a run, a new run means revalidation. Phase P5 done; owner started P6. Next: none.
2026-12-21 P6.0a Migration 0014, admin routes, connection test as a job; key never returned; 1 db test with a faked provider. Next: P6.0b.
2026-12-21 P6.0b AI settings screen for admins: provider, key, model, test connection; 1 markup test. Next: P6.2.
2026-12-21 P6.2 AI off by default with a switch; off or broken, every screen request still answers; calls refused when off. Next: P6.3.
2026-12-21 P6.3 buildPayload: codes, terminology names and masked counts only; refuses small counts and free text; 2 tests. Next: P6.4.
2026-12-21 P6.4 Assessment job: checked reply labelled unverified, each call audited, no status changed; 2 tests, faked model. Next: P6.5.
2026-12-21 P6.5 Failures say why; a refused reply gets one stricter retry; raw reply only to the person who asked. Next: P6.6.
2026-12-21 P6.6 Warns before sending when a code is unnamed or looks broad (demo word list); nothing sent by the check. Next: P6.7.
2026-12-21 P6.7 AI assessment on a registry run: warnings, send, unverified reply or reason and raw text. Phase P6 done. Next: none.
2026-12-21 UI Owner request: Home, Data (demo and upload) and Users screens, tabbed green design after the Analytics app. Next: none.
2026-12-21 Fix: failed imports free the batch name; status polling survives a missed answer; migration 0016. Next: none.
2026-12-21 Owner idea: exploration workspace planned as P9 (LOCKED), plan section 11, ND-33 to ND-35 PROPOSED. Next: none.
2026-12-21 Owner wants exhaustive analytics and charts: P9.11 to P9.18 added, plan section 11 widened. Next: none.
2026-12-21 Added P10 (trust, discovery, workspaces), plan section 12, ND-36 PROPOSED. Next: none.
2026-12-21 Owner accepted ND-33 to ND-36 (P9.1), started P9; P9.2 split into P9.2a, P9.2b (tracker only). Next: P9.2a.
2026-12-21 Owner: start phase P10. P10 OPEN (tracker only). Next: P9.2a.
2026-12-21 P9.2a Co-occurrence counts in packages/core with small cells hidden; 1 test. Next: P9.2b.
2026-12-21 Owner: add model help against noise; P10.13 to P10.19, ND-37 PROPOSED. Next: P9.2b.
2026-12-21 Owner accepted ND-37 (P10.13). Next: P9.2b.
2026-12-21 P9.2b Co-occurrence job and route: named elements, masked, comparisons counted, audited; 1 db test. Next: P9.3.
2026-12-21 P9.3 split into P9.3a, P9.3b. Next: P9.3a.
2026-12-21 P9.3a Explore tab: element picker, co-occurrence count and table with base rate; 1 markup test. Next: P9.3b.
2026-12-21 P9.3b Signal view (default) ranked by gap from base rate, Explore shows all; 1 markup test. Next: P9.4.
2026-12-21 P9.4 split into P9.4a to P9.4d (tracker only). Next: P9.4a.
2026-12-21 P9.4a Quality counts by type (date, code, name, system) and route, small groups hidden; 1 db test. Next: P9.4b.
2026-12-21 P9.4b Data quality tab: counts by record type, small groups hidden; 1 markup test. Next: P9.4c.
2026-12-21 P9.4c Data quality: lab units, date precision, exact repeats; small groups hidden; db test extended. Next: P9.4d.
2026-12-21 P9.4d Data quality: follow-up, record density, coverage by year, by time kind; small groups hidden; db test extended. Next: P9.5.
2026-12-21 P9.5 split into P9.5a to P9.5d (tracker only). Next: P9.5a.
2026-12-21 P9.5a Core timing: order and gap bands per time-kind pair, small cells hidden; 1 unit test. Next: P9.5b.
2026-12-21 P9.5b Timing job and route beside co-occurrence (3 source files: runner line); db test extended. Next: P9.5c.
2026-12-21 P9.5c Explore: before and after table per date-kind pair, hidden cells, not-cause warning; 1 markup test. Next: P9.5d.
2026-12-21 P9.5d split into P9.5d to P9.5f; ND-38 (methods, P9.16) proposed, awaiting owner. Next: P9.5d.
2026-12-21 P9.5d Timing job: follow-up after the selected element, per time kind, small cells hidden; 1 unit test. Next: P9.5e.
2026-12-21 P9.5e Timing job: lab trend availability (2+ days, one unit) after the selected element; db test extended. Next: P9.5f.
2026-12-21 P9.5f Explore: follow-up and lab trend availability under before and after; 1 markup test. Next: P9.6.
2026-12-21 P9.6 split into P9.6a to P9.6d (tracker only). Next: P9.6a.
2026-12-21 P9.6a Selected element kept across tabs; 1 markup test. Next: P9.6b.
2026-12-21 P9.6b Pattern remembers its found-in batch (migration 0017); db test extended. Next: P9.6c.
2026-12-21 P9.6c Found-in runs marked discovery, cannot be verified; db test extended. Next: P9.6d.
2026-12-21 P9.6d Explore saves a link as a draft pattern with its batch; 1 markup test. Next: P9.7.
2026-12-21 Owner accepted ND-38 (closes P9.16). P9.7 split into P9.7a to P9.7e. Next: P9.7a.
2026-12-21 P9.7a Core comparison of two groups with intervals, small cells hidden; 1 unit test. Next: P9.7b.
2026-12-21 P9.7b Comparison job and route (3 source files: runner line); db test extended. Next: P9.7c.
2026-12-21 P9.7c Explore: compare two groups table; 1 markup test. Next: P9.7d.
2026-12-21 P9.7d and P9.7e reworded: links are of a third element (the selected one defines a group). Next: P9.7d.
2026-12-21 P9.7d Links of a third element within each group, beside the group share; unit and db tests. Next: P9.7e.
2026-12-21 P9.7e Explore: choose a third element, its links shown per group; 1 markup test. Next: P9.8.
2026-12-21 P9.8 split into P9.8a to P9.8c (tracker only). Next: P9.8a.
2026-12-21 P9.8a Core lab detail: spread and source flags per unit, small groups hidden; 1 unit test. Next: P9.8b.
2026-12-21 P9.8b Lab detail job and route, same-name codes listed (3 source files: runner line); db test extended. Next: P9.8c.
2026-12-21 P9.8c Explore: lab detail per unit with source flags; 1 markup test. Next: P9.9.
2026-12-21 P9.9 split into P9.9a and P9.9b (tracker only). Next: P9.9a.
2026-12-21 P9.9a Explore: heatmap of share and base rate, numbers written, hidden uncoloured; 1 markup test. Next: P9.9b.
2026-12-21 P9.9b Explore: neighbour network of Signal links, capped at 12; 1 markup test. Next: P9.10.
2026-12-21 P9.10 split into P9.10a to P9.10d (tracker only). Next: P9.10a.
2026-12-21 P9.10a Core overlap and ordered paths, kind on each step, small groups hidden; 1 unit test. Next: P9.10b.
2026-12-21 P9.10b Sequence job and route (3 source files: runner line); db test extended. Next: P9.10c.
2026-12-21 P9.10c Explore: overlap bars and path table for up to 4 elements; 1 markup test. Next: P9.10d.
2026-12-21 P9.10d Explore: flow diagram from shown paths only; 1 markup test. Next: P9.11.
2026-12-21 P9.11 split into P9.11a to P9.11d (tracker only). Next: P9.11a.
2026-12-21 P9.11a Core transitions with time bands, hidden when they would reveal a path; 1 unit test. Next: P9.11b.
2026-12-21 P9.11b Explore: transition matrix and time heatmap; 1 markup test. Next: P9.11c.
2026-12-21 P9.11c Sequence job splits paths by one more element, no overall figure; db test extended. Next: P9.11d.
2026-12-21 P9.11d Explore: with and without pathways side by side; 1 markup test. Next: P9.12.
2026-12-21 P9.12 split into P9.12a to P9.12g (tracker only). Next: P9.12a.
2026-12-21 P9.12a Core first and next new medication, time bands, small groups hidden; 1 unit test. Next: P9.12b.
2026-12-21 P9.12b Medication journey job and route (3 source files: runner line); uncoded or unnamed medication means order unknown; 1 db test. Next: P9.12c.
2026-12-21 P9.12c Explore: medication journey table and alluvial view; 1 markup test. Next: P9.12d.
2026-12-21 P9.12d Recurrence core and job, 30 day gap (demo), small groups hidden; unit test, db test extended (5 source files: runner, route). Next: P9.12e.
2026-12-21 P9.12e Explore: recurrence table; 1 markup test. Next: P9.12f.
2026-12-21 P9.12f Encounter class and dates kept in encounter_record (migration 0018), filled on new imports only; 1 db test. Next: P9.12g.
2026-12-21 P9.12g split into P9.12g and P9.12h (chunk guard). Next: P9.12g.
2026-12-21 P9.12g Encounters per patient in bands, job and route, small groups hidden; unit test, journey db test extended. Next: P9.12h.
2026-12-21 P9.12h Explore: repeat encounters table; 1 markup test. Next: P9.13.
2026-12-21 P9.13 split into P9.13a to P9.13c; owner chose connected groups. Next: P9.13a.
2026-12-21 P9.13a Core connected groups and bridges among linked elements, demo cut-offs; 1 unit test. Next: P9.13b.
2026-12-21 P9.13b Communities job (two passes) and route; db test extended. Next: P9.13c.
2026-12-21 P9.13c Explore: groups and bridges list; 1 markup test. Next: P9.14.
2026-12-21 P9.14 split into P9.14a to P9.14e (tracker only). Next: P9.14a.
2026-12-21 P9.14a Explore: grouped bars of the compared groups; 1 markup test. Next: P9.14b.
2026-12-21 P9.14b Explore: links that differ between the groups, 10 points (demo); 1 markup test. Next: P9.14c.
2026-12-21 P9.14c Explore: one network per group, same places, 8 elements; 1 markup test. Next: P9.14d.
2026-12-21 P9.14d Lab values per group, median per patient, box needs 20 (demo); unit test, db test extended. Next: P9.14e.
2026-12-21 P9.14e Explore: box plots per group and unit; 1 markup test. Next: P9.15.
2026-12-21 P9.15 split into P9.15a to P9.15f; box plot already done in P9.14. Next: P9.15a.
2026-12-21 P9.15a Lab histogram core and job, open-ended bins, needs 20 patients (demo); unit test, db test extended. Next: P9.15b.
2026-12-21 P9.15b Explore: lab histogram; 1 markup test. Next: P9.15c.
2026-12-21 P9.15c Binned scatter core, job and route; grid cells and lines masked (demo); unit test, db test extended. Next: P9.15d.
2026-12-21 P9.15d Explore: binned scatter; 1 markup test. Next: P9.15e.
2026-12-21 P9.15c fix: a masked grid line now needs two hidden cells (one hidden cell could be worked out); two wrong tests corrected after CI failed. Next: P9.15e.
2026-12-21 P9.15e Explore: element treemap, under 5 not drawn; 1 markup test. Next: P9.15f.
2026-12-21 P9.15f Explore: chord view of joins (core and job now return joins, 3 source files); 1 markup test. Next: P9.17.
2026-12-21 P9.17 split into P9.17a to P9.17f (tracker only). Next: P9.17a.
2026-12-21 P9.17a Kaplan-Meier core, log-log interval, needs 20, points only for 5+ outcomes (demo); 2 unit tests. Next: P9.17b.
2026-12-21 P9.17b Survival job and route (3 source files); db test extended. Next: P9.17c.
2026-12-21 P9.17c Explore: survival curve and table; 1 markup test. Next: P9.17d.
2026-12-21 P9.17d Crude, sex and age risk differences, Newcombe interval, 20 per side (demo); 2 unit tests. Next: P9.17e.
2026-12-21 P9.17e Strata job and route, shares the survival route; db test extended. Next: P9.17f.
2026-12-21 P9.17f Explore: forest plot, no pooled score; 1 markup test. Next: P9.18.
2026-12-21 P9.18 split into P9.18a to P9.18c (tracker only). Next: P9.18a.
2026-12-21 P9.18a Jaccard overlap, top 10 (demo); 1 unit test. Next: P9.18b.
2026-12-21 P9.18b Similar patients job and audited route; db test extended. Next: P9.18c.
2026-12-21 P9.18c Patient view: similar histories tab; 1 markup test. Next: P10.2.
2026-12-21 P10.2 split into P10.2a to P10.2c (tracker only). Next: P10.2a.
2026-12-21 P10.2a Link checks core; heavy = records above 75th percentile (demo); 2 unit tests. Next: P10.2b.
2026-12-21 P10.2b Link checks job and route; db test extended. Next: P10.2c.
2026-12-21 P10.2c Explore: artifact panel; 1 markup test. Next: P10.4.
2026-12-21 P10.1 owner accepted ND-36 in chat; no code groups approved. P10.3 BLOCKED on owner choice. P10.4 split. Next: P10.4a.
2026-12-21 P10.4a Stability core: 20 hashed splits, patients needed to remove link, 40 per side (demo); 2 tests. Next: P10.4b.
2026-12-21 P10.4b Stability job and route; db test extended. Next: P10.4c.
2026-12-21 P10.4c Explore: stability panel; 1 markup test. Next: P10.5.
2026-12-21 Owner asks: names from source display (ND-39, backfilled) and admin batch delete (ND-23). Next: P10.5.
2026-12-21 Audit plan: P11 added, P10 locked, ND-40/41 proposed; repaired merged P10 rows. Next: P11.2.
2026-12-21 P11.1 owner accepted ND-40 and ND-41 in chat. Next: P11.2.
2026-12-21 P11.2 P9 exit test: planted listed, null not, 5 seeds, co-occurrence counts and Signal filter. Next: P11.3.
2026-12-21 P11.3 Investigation state in the URL hash; Back works; 1 test. Next: P11.4.
2026-12-21 P11.4 Header with linked element, lens bar, Links and Time lenses; 1 markup test. Next: P11.5.
2026-12-21 P11.5 Cohorts and Labs lenses; lenses stay mounted when hidden. Next: P11.6.
2026-12-21 P11.6 Treemap, medication journey, repeat encounters moved to Population; 1 test. Next: P11.7.
2026-12-21 P11.7 Finished counts kept in memory (50 at most), emptied at sign-in, sign-out or 401; 1 test. Next: P11.8.
2026-12-21 P11.8 A link in the table, heatmap or network sets the linked element; 1 test. Next: P11.9.
2026-12-21 P11.9 One Signal / Explore switch above the lenses; heatmap follows it; unranked lenses say so; 1 test. Next: P11.10.
2026-12-21 P11.10 Evidence lens for one link; each check apart, not run until run; shared counts; 1 test. Next: P11.11.
2026-12-21 P11.11 Draft pattern can be saved from the Evidence lens; 1 test. Next: P11.12.
2026-12-21 P11.12 Network adds a picked node’s neighbours, 5 a step, 3 steps, with a trail; 1 test. Next: P11.13.
2026-12-21 P11.13 Picking a path shows its count and denominator and marks it on the Sankey; 1 test. Next: P11.14.
2026-12-21 P11.14 Migration 0021 and owner-only audited routes for saved investigations, state only; route test run on Postgres 16. Next: P11.15.
2026-12-21 P11.15 Save the view, list it and reopen it from Explore; 1 test. Next: none.
2026-12-21 Owner: start phase P10. P10 OPEN; P10.5 split into P10.5a to P10.5c (tracker only). Next: P10.5a.
2026-12-21 P10.5a Record density strata and unusual flag added to core strata; demo cuts; unit test. Next: P10.5b.
2026-12-21 P10.5b Strata job counts records per patient; route already masked, audited, owner-only; db test run on Postgres 16. Next: P10.5c.
2026-12-21 P10.5c Panel shows record density and unusual marks; 171 tests, lint and web build pass. Next: P10.6.
2026-12-21 P10.6 split into P10.6a (side by side) and P10.6b (verdict, needs ND-42, PROPOSED). Tracker only. Next: P10.6a.
2026-12-21 P10.6a Registry shows a version's runs side by side by batch, no verdict; screen tests, lint, web build pass. Next: P10.7.
2026-12-21 Owner: do P10.14. Split into P10.14a to P10.14c. Next: P10.14a.
2026-12-21 P10.14a Core triage payload and strict reply check; unit tests. Next: P10.7.
2026-12-21 P10.14b Triage job and routes: cost first, 20 a call, audited, owner-only; 175 tests on Postgres 16, lint pass. Next: P10.7.
2026-12-21 P10.14c Explore triage panel: cost first, labels unverified, all links kept; 176 tests, lint, web build pass. Next: P10.7.
2026-12-21 Owner: do P10.15. Split into P10.15a and P10.15b. Tracker only. Next: P10.15a.
2026-12-21 P10.15a Explore table sorts and filters by triage label; statistics order default, show all. Screen tests, lint, web build pass. Next: P10.7.
2026-12-21 P10.15b Heatmap and network follow the label filter, count left out, show all. 149 pass, 29 db skipped; lint, web build pass. Next: P10.7.
2026-12-21 Owner: do P10.17. Split into P10.17a to P10.17c. Tracker only. Next: P10.17a.
2026-12-21 Owner: new phase P12, insights on the Elements tab (plan section 14). Tracker only. Next: P12.1.
2026-12-21 P12.1 Core: ids with both or any ticked elements, comorbidity list and drop; 4 tests, lint pass. Next: P12.2.
2026-12-21 Owner: ND-43 fixes, pattern chains, edit and delete; plan sections 15, 16; P12.10 to P12.19 added. 185 tests pass. Next: P12.2.
2026-12-22 Intake 1 of 3: P13 opened, similar patient rows P13.1 to P13.19, ND-44. Tracker only. Next: intake 2 (patterns).
2026-12-22 Intake 2 of 3: P12.12 to P12.14 split, P14 pattern rows P14.1 to P14.11, ND-45. Tracker only. Next: intake 3 (population).
2026-12-22 Intake 3 of 3: P12.17, P12.18 split, P15 rows P15.1 to P15.10. Build order P12 to P15. Tracker only. Next: P12.2.
2026-12-22 P12.2 API: matching ids (paged 200) and comorbidity routes, owner only, audited; 186 tests, lint pass. Next: P12.3.
2026-12-22 Owner: research templates added, plan section 17, P16.1 to P16.15 (LOCKED), ND-46 proposed. Tracker only. Next: P12.3.
2026-12-22 Owner: accept ND-46; P12 and above all open (P16 unlocked). Tracker only. Next: P12.3.
2026-12-22 Owner: accept ND-42 to ND-45. Tracker only. Next: P12.3.
2026-12-21 P12.3 Elements tab: ticks, Both or Any, Patient ids (paged); 67 web tests, lint, build pass; not browser-checked. Next: P12.4.
2026-12-21 P12.4 Comorbidities filter, Select all, Unselect all; 68 web tests, lint, build pass; not browser-checked. Next: P12.5.
2026-12-21 P12.5 Data route: points of ticked elements, series per unit and time kind, 200 ids a page; 189 tests (DB too), lint pass. Next: P12.6.
2026-12-21 P12.6 Insights tab: ids and data table, paged by 200 patients; 69 web tests, lint, build pass; not browser-checked. Next: P12.7.
2026-12-21 P12.7 Insights charts: one patient and small charts (24, show more); web and tracker tests, lint, build pass; layout checked on sample data, not in the live app. Next: P12.8.
2026-12-21 P12.8 Combined chart over all pages: each patient, median by year, patients per point; web and tracker tests, lint, build pass; not checked in the live app. Next: P12.9.
2026-12-22 P17 added: Agentic research (plan section 18, ND-47 PROPOSED, 15 rows, LOCKED). Tracker only.
2026-12-21 P12.9 Exit check passes: both/any, comorbidity filter, counts agree (DB test); web tests pass; not checked in the live app. ND-47 accepted. Next: P12.10.
2026-12-22 P18 added: four research categories (plan section 19, ND-48 PROPOSED, 11 rows, LOCKED). Tracker only.
2026-12-22 Owner: accept ND-48; P18 stays LOCKED. Tracker only.
2026-12-22 P12.10 Funnel in evidence runs and on Patterns, small drops hidden; 195 tests (DB too), lint, build pass; not browser-checked. Next: P12.11.
2026-12-22 P12.11 Median and middle half of days between steps, in evidence runs; 196 tests (DB too), lint, build pass; not browser-checked. Next: P12.12a.
2026-12-22 P12.12a Per-step windows in core; API takes stepWindows, screens show only the longest until P12.12c; 197 tests (DB too), lint pass. Next: P12.12b.
2026-12-22 P12.12b was bigger than S: split, absent steps now P12.12d (BLOCKED on ND-49, PROPOSED), its screen P12.12e. Tracker only. Next: P12.12b.
2026-12-22 Owner: accept ND-49; P12.12d unblocked. Tracker only.
2026-12-22 P12.12b Any-of steps in core and job; AI payload refuses them; screens show No code until P12.12c; 197 tests (DB too), lint pass. Next: P12.12d.
2026-12-22 P12.12d was bigger than S: split into d, f, g; the definition accepts absent steps last, so nothing half-built is reachable. Tracker only. Next: P12.12d.
2026-12-22 P12.12d Excluded outcome in outcomeOf, not reachable until P12.12g; 198 tests (DB too), lint pass. Next: P12.12f.
2026-12-22 P12.12f Excluded state counted and masked for absent patterns only; 199 tests (DB too), lint pass. Next: P12.12g.
2026-12-22 P12.12g Absent steps saved and run via API; AI payload refuses them; screens omit them until P12.12e; 199 tests (DB too), lint pass. Next: P12.12c.
2026-12-22 P12.12c Form sets per-step windows and any-of, shown on Patterns, Registry, funnel; AI refuses both; 200 tests (DB too), lint, build pass; not browser-checked. Next: P12.12e.
2026-12-22 P12.12e Absent steps set and shown; fixed trailing absent window; 200 tests, lint, build pass; form checked in jsdom, not a real browser. Next: P12.13a.
2026-12-22 P12.13a API only: POST /api/pattern-next {definition,batch} starts job pattern-next; result has completed, elements, nextWindowDays, limits. Screen is P12.13b. Next: P12.13b.
2026-12-22 P12.13b Next list on the pattern form with count before saving and click to add; 75 web tests, lint, build pass; flow checked in jsdom, not a real browser. Next: P12.14c.
2026-12-22 P12.14c Owner lists patients stopped at each step or completed, per stored run; API, job pattern-patients, screen; 85 tests run, lint, build pass; not browser-checked. Next: P12.15.
2026-12-22 P12.15 Age and sex reader readDemographics; age at latest dated record; partial birth date from 1 Jan; 71 tests, lint pass. Next: P12.14a.
2026-12-22 P12.14a API only: POST /api/pattern-groups {definition,batch,by,element}; small groups hidden; 77 tests, lint pass. Next: P12.14b.
2026-12-22 P12.14b Compare groups on the pattern form, side by side; 77 web tests, lint, build pass; flow checked in jsdom, not a real browser. Next: P12.16.
2026-12-22 P12.16 Population overview job and screen; age range starts 5th from each end (ND-2); 126 tests, lint, build pass; not browser-checked. Next: P12.17a.
2026-12-22 P12.17a API only: POST /api/batches/:batch/population/groups; diagnoses and findings by age band and sex, small cells hidden; 50 API tests, lint pass. Next: P12.17b.
2026-12-22 P12.17b Population-groups job now also returns top-20 condition pairs and years, masked; 51 API tests, lint pass. Next: P12.17c.
2026-12-22 P12.17c Heatmaps screen on Population: age, sex, condition pairs, years; web tests and lint pass. Next: P12.18a.
2026-12-22 P12.18a POST /api/batches/:batch/population/element job: patients, age, sex, goes with, per year; masked; tests, lint pass. Next: P12.18b.
2026-12-22 P12.18b Element job adds median spread per unit (20+ patients), source-flag range shares, treatments; tests, lint pass. Next: P12.18c.
2026-12-22 P12.18c Element detail view on Population; web tests, lint, build pass. Next: P12.19.
2026-12-22 P12.19 Exit check: element table, heatmaps, element detail and pattern views give the same patient counts; test passes. Next: P13.1.
2026-12-22 P13.1 Core matchGroup: All, Any, at least k, exclude; diagnosis lens with why matched; tests, lint pass. Next: P13.2.
2026-12-22 P13.2 Profile lens: Jaccard overlap of diagnosis and finding codes, cut-off default 0.5 (demo); tests, lint pass. Next: P13.3.
2026-12-22 P13.3 Core variationOf: group beside batch, per-patient counts, diagnosis sets; small and subtractable counts hidden; tests pass. Next: P13.4.
2026-12-22 P13.4 POST /api/batches/:batch/similar-group job: size, 200 listed with why matched, variation; under 5 hidden; test, lint pass. Next: P13.5.
2026-12-22 P13.5 Similar patients on Patients: chips with exclude, All/Any/At least/Profile, group size, why matched; web tests, lint, build pass. Next: P13.6.
2026-12-22 P13.6 Comorbidities tab: group beside batch, how many each has, diagnosis combinations; tests, lint, build pass; seen in Chromium. Next: P13.7.
2026-12-22 P13.7 Lab lenses: value band, high/low/normal, same-day combination; reports results used; API refuses them until P13.8; 235 tests pass. Next: P13.8.
2026-12-22 P13.8 Similar group gives labs: spread per unit, above/below range shares, masked; API now serves lab lenses; 235 tests, lint pass. Next: P13.9.
2026-12-22 P13.9 Lab chips (flag, value band, combination) and Labs tab; not browser-checked. 236 tests, lint, build pass. Next: P13.10.
2026-12-22 P13.10 Trend and crossing lenses (10% of median is level, demo), group trend mix, masked; API serves them. 237 tests, lint, build pass. Next: P13.11.
2026-12-22 P13.11 Trend and crossing chips, trend mix, yearly lines (30 at most, no ids) with median; not browser-checked. 239 tests, lint, build pass. Next: P13.12.
2026-12-22 P13.12 Age and sex lens and tab, group beside batch, small parts hidden; not browser-checked. 241 tests, lint, build pass. Next: P13.13.
2026-12-22 P13.13 Treatment, sequence (later day, window) and age-at-first lenses; answers name the date kind used. 243 tests, lint, build pass. Next: P13.14.
2026-12-22 P13.14 API serves treatment, sequence, timing; chips and Treatments tab (given, medication order), masked; not browser-checked. 244 tests, lint, build pass. Next: P13.15.
2026-12-22 P13.15 Require/Exclude from rows, trail with sizes and go back, start from a listed patient; not browser-checked. 246 tests, lint, build pass. Next: P13.16.
2026-12-22 P13.16 Split group by element, age, sex or latest lab flag; sides beside each other, masked; not browser-checked. 249 tests, lint, build pass. Next: P13.17.
2026-12-22 P13.15 fix: start from a patient read a count, not their elements; a split adds no trail step. Browser click-through on demo data.
2026-12-22 P13.17 Heatmap tab: listed patients by up to 20 safe elements, like rows together. 252 tests, lint, build pass. Next: P13.18.
2026-12-22 P13.18 Save similar views (conditions only), open them, compare two side by side, draft a pattern from one. 253 tests, lint, build pass. Next: P13.19.
2026-12-22 P13.19 Exit check: five lenses, every tab gives the same group size and agreeing shares; test passes. 254 tests, lint, build pass. Next: P14.1.
2026-12-22 P14.1 Lab steps above or below (flag or stored range) in core; API refuses them until P14.3. 256 tests, lint, build pass. Next: P14.2.
2026-12-22 P14.2 Lab steps rising or falling over 3 dated results (10% of median level, demo); API still refuses lab steps. 257 tests, lint, build pass. Next: P14.3.
2026-12-22 P14.3 Lab steps (above, below, rising, falling) in the form and jobs; AI refuses them; 258 tests, lint, build pass; not browser-checked. Next: P14.4.
2026-12-22 P14.4 Core branches: up to 3 later days within the window (demo), end states, small parts pooled (ND-2); 260 tests, lint, build pass. Next: P14.5.
2026-12-22 P14.5 Branches job, route and flow picture after a chosen step; lab results left out of paths; 260 tests, lint, build pass; not browser-checked. Next: P14.6.
2026-12-22 P14.6 Discover chains of 2-4 steps as a job, counted like a saved pattern; labs left out; small counts hidden; 261 tests, lint, build pass. Next: P14.7.
2026-12-22 P14.7 Frequent chains list on the Patterns tab, cancel, open one in the form; 262 tests, lint, build pass; not browser-checked. Next: P14.8.
2026-12-22 P14.8 Duplicate copies the latest version as a new pattern, keeping found-in batch; no runs or reviews; 262 tests, lint, build pass; not browser-checked. Next: P14.9.
2026-12-22 P14.9 List and restore own deleted patterns, with versions, runs and reviews; 262 tests, lint, build pass; not browser-checked. Next: P14.10.
2026-12-22 P14.10 Compare 2-4 stored runs across versions and batches side by side, hidden counts stay hidden; 263 tests, lint, build pass; not browser-checked. Next: P14.11.
2026-12-22 P14.11 Exit check: funnel, branches, discovery and lab-step counts agree; 264 tests, lint pass. P14 archived; screens not browser-checked. Next: P15.1.
2026-12-22 P15.1 Age by sex and age at first condition record, in the overview job, small counts hidden; 264 tests, lint, build pass; not browser-checked. Next: P15.2.
2026-12-22 P15.2 Conditions per patient and commonest whole combinations (clinical conditions), job and route, masked; 265 tests, lint, build pass. Next: P15.3.
2026-12-22 P15.3 Disease burden section on Population: conditions per patient and combinations; 266 tests, lint, build pass; not browser-checked. Next: P15.4.
2026-12-22 P15.4 Lab summary job and route: per test and unit, above/below range shares and trend mix, masked; 267 tests, lint, build pass. Next: P15.5.
2026-12-22 P15.5 Lab summary table on Population; 268 tests, lint, build pass; not browser-checked. Next: P15.6.
2026-12-22 P15.6 Data coverage job, route and screen: no records, diagnoses, labs or dates, masked; 269 tests, lint, build pass; not browser-checked. Next: P15.7.
2026-12-22 P15.7 Filter Population counts by sex, age, year or element; groups that give away under 5 refused. 271 tests, lint, build pass. Next: P15.8.
2026-12-22 P15.8 Filter control on Population, applied to every view; treemap off when filtered. Not browser-checked. 271 tests, lint, build pass. Next: P15.9.
2026-12-22 P15.9 Names in Population charts open element detail, which links to Explore, Similar and a new pattern. Not browser-checked. 271 tests, lint, build pass. Next: P15.10.
2026-12-22 P15.10 Exit check: overview, coverage, burden, heatmaps, labs, tables and detail agree, filtered or not. 272 tests, lint, build pass. Next: P16.1.
2026-12-22 P16.1 Template spec and validator: fixed operations and fields only. 274 tests, lint, build pass. Next: P16.2.
2026-12-22 P16.2 Cohort: include, exclude, age, sex, dates; each patient left out is counted with a reason. 275 tests, lint, build pass. Next: P16.3.
2026-12-22 P16.3 Feasibility job and route: eligible patients, reasons left out, coverage, follow-up, masked. 276 tests, lint, build pass. Next: P16.4.
2026-12-22 P16.4 Template runs as a job over the eligible patients; version, parameters and masked result kept, append-only. 276 tests, lint, build pass. Next: P16.5.
2026-12-22 P16.5 Research tab with templates grouped by mission; built-ins arrive in P16.8. Not browser-checked. 277 tests, lint, build pass. Next: P16.6.
2026-12-22 P16.6 Map elements, set criteria, check feasibility, then run. Not browser-checked. 278 tests, lint, build pass. Next: P16.7.
2026-12-22 P16.7 Run results by step with criteria, denominators, missing data and limits; stored runs listed. Not browser-checked. 279 tests, lint, build pass. Next: P16.8.
2026-12-22 P16.9 Built-ins: condition profile and comorbidity. 280 tests, lint, build pass. Next: P16.8.
2026-12-22 P16.10 Built-ins: lab research and phenotype exploration; similar-patient grouping is not a step. 280 tests, lint, build pass. Next: P16.8.
2026-12-22 P16.8 Built-ins: data feasibility and population profile; code went in the P16.9 commit. 280 tests, lint, build pass. Next: P16.11.
2026-12-22 P16.11 Ops and built-ins for frequent chains, treatment pairs and medication journey, over the cohort. 280 tests, lint, build pass. Next: P16.12.
2026-12-22 P16.12 Copy a template, change name, question, steps and criteria; each save is a new version. Not browser-checked. 280 tests, lint, build pass. Next: P16.13.
2026-12-22 P16.13 Pathways include other templates by id and version; criteria that would be dropped are refused. Built-in condition pathway. 282 tests, lint, build pass. Next: P16.14.
2026-12-22 P16.14 Download a stored run as a Markdown report: masked, with method, limits, checksum; audited. 283 tests, lint, build pass. Next: P16.15.
2026-12-22 P16.15 Exit check: built-ins agree with the tabs step by step; P16 archived, P17 opened. 284 tests, lint pass. Next: P17.1.
2026-12-22 P17.1 Agent step schema: one listed operation or finish, else refused whole. 285 tests, lint pass. Next: P17.2.
2026-12-22 P17.2 Operation registry: checked arguments, runs as research templates; similar not offered (needs a patient). 287 tests, lint pass. Next: P17.3.
2026-12-22 P17.3 Model view: listed fields only, under 5 masked, near-equal cohorts withheld. Per-element subtraction not checked. 289 tests, lint pass. Next: P17.4.
2026-12-22 P17.4 Agent run and step records, job that resumes after stored steps, owner-only routes; registered in runner by P17.6. 290 tests, lint pass. Next: P17.5.
2026-12-22 P17.5 Inspection step: population, coverage, elements, quality, masked, no model call. Wired into the job by P17.6. 291 tests, lint pass. Next: P17.6.
2026-12-22 P17.6 Agent loop: questions, checked steps, 12 operation and 15 call limits, confirmed start route. Fake model only in tests. 292 tests, lint pass. Next: P17.7.
2026-12-22 P17.7 Discovery ledger; status by a person, kept. Validated needs same analysis on another batch; numbers not compared. 293 tests, lint pass. Next: P17.8.
2026-12-22 P17.8 Candidate checks shown one by one, stated ranking rule, every tried operation counted. Cut-offs are demo values. 295 tests, lint pass. Next: P17.9.
2026-12-22 P17.9 Agentic tab: objective, what is sent, limits, confirm, start; no money estimate (no price list). Clicked through in Chromium. 296 tests, lint pass. Next: P17.10.
2026-12-22 P17.10 Run progress by step, cancel, resume, run list. Cancel and resume clicked through in Chromium. 297 tests, lint pass. Next: P17.11.
2026-12-22 P17.11 Ledger screen: evidence, checks, limits, tab links, draft pattern from a chain, status by a person. Tests and lint pass. Next: P17.12.
2026-12-22 P17.12 Follow up starts a confirmed run with the discovery; same limits; earlier group sizes still guard small differences. Tests and lint pass. Next: P17.13.
2026-12-22 P17.13 Run report download: method, every step, dead ends, discoveries, limits; masked views only; checksum audited. Tests and lint pass. Next: P17.14.
2026-12-22 P17.14 Safety tests pass (fake model). Fixed: burden looped for ever when 1-4 patients had N conditions; hidden lab count sent as <5. Lint pass. Next: P17.15.
2026-12-22 P17.15 Exit: fixture with 1 planted, 3 null links: within limits, counts match tab, planted 1/1, false 0/3. Fake model, not a real one. P17 archived. Tests, lint pass. Next: P10.7.
2026-12-22 P10.7 Split into P10.7a to d: API, element detail list, Explore, research and agent cohorts. Tracker only. Next: P10.7a.
2026-12-22 P10.7a Patients behind an element or pair count, with Population filter; hidden counts open nothing; no ids in audit. Tests and lint pass. Next: P10.7b.
2026-12-22 P10.7b Element detail lists patients behind the count with page and timeline links; clicked through in Chromium. Tests and lint pass. Next: P10.7c.
2026-12-22 P18.1 Optional category on templates: outcomes, comparison, pathway, surveillance. P18 opened by the owner. Tests and lint pass. Next: P18.2.
2026-12-22 P18.2 Library grouped by category, then by mission for the rest; category filter. Tests and lint pass. Next: P18.3.
2026-12-22 P18.3 Outcome from an index and outcome element: six states kept apart; sex and age tables only with no cell of 1-4. Tests and lint pass. Next: P18.4.
2026-12-22 P18.4 Outcomes template and step: definition shown, states and groups masked, in the report. Tab exit test skips category templates. Tests and lint pass. Next: P18.5.
2026-12-22 P18.5 Comparison job and route: non-overlapping groups, masked rows, lab flags and outcome states; small parts withhold all. Tests and lint pass. Next: P18.6.
2026-12-22 P18.6 Two-group comparison template, run step, report and view; fixed duplicate patients without Patient resources. Tests, lint, build pass. Next: P18.7.
2026-12-22 P18.7 Care path job and route: first test or treatment and transitions, time kinds named, unknown days apart, small rows left out. Tests and lint pass. Next: P18.8.
2026-12-22 P18.8 Diagnostic and care pathway template, run step, view and ordered report rows. Tests, lint, build pass; not browser-checked. Next: P18.9.
2026-12-22 P18.9 Surveillance job and route: patients by year beside all recorded, sex and age only when safe. Tests and lint pass. Next: P18.10.
2026-12-22 P18.10 Trend template, run step, view and change between years. Tests, lint, build pass; not browser-checked. Next: P18.11.
2026-12-22 P18.11 Exit check: four category templates agree with tabs, reports masked; P18 archived. Tests, lint, build pass; screens not browser-checked. Next: P10.7c.
2026-12-22 ND-50 Agentic step mode: Next step or automatic, questions asked once. Not browser-checked. Next: P10.7c.
2026-12-22 Usability: code names in patterns, runs, registry; no preselected step; saved patterns higher; fits 390px. Tests, lint, build pass; Patterns page browser-checked. Next: P10.7c.
2026-12-22 Guided flow: Ask a question tab, result, review state, one-page printable report. Tests, lint, build pass; browser-checked. Next: P10.7c.
2026-12-22 Ask a question: 8 kinds of question; lab steps now offered (list sends kind, not numeric). Tests, lint, build pass; not browser-checked. Next: P10.7c.
2026-12-23 P19 planned from the owner's context graph note: plan section 20, 19 rows, ND-51/52 proposed. Phase LOCKED. Next: P10.7c.
2026-12-23 Owner accepted ND-51 and ND-52 and started phase P19, ahead of P10. Next: P19.1.
2026-12-23 P19.1 Network lines open the Evidence lens for their two elements, by mouse or keys. Tests, lint, build pass; not browser-checked. Next: P19.2.
2026-12-23 P19.2 Evidence: batch years and patients with no date, small ones hidden. Tests (Postgres 16), lint, build pass; not browser-checked. Next: P19.3.
2026-12-23 P19.3 Audited, owner-only route: a patient's records of one element, dates with kinds. Tests (Postgres 16) and lint pass. Next: P19.4.
2026-12-23 P19.4 Pure core: same day, before, background treatment; full days only, kind named. Tests and lint pass. Next: P19.5.
2026-12-23 P19.5 Audited, owner-only patient graph route with class filter. Tests (Postgres 16) and lint pass. Next: P19.6.
2026-12-23 P19.6 Patient Context graph tab: drawing and matching table, unknowns apart. Tests, lint, build pass; browser-checked. Next: P19.7.
2026-12-23 P19.7 Pick a graph element: its connections, records and timeline lane. Tests, lint, build pass; browser-checked. Next: P19.8a.
2026-12-23 P19.8a Import resolves reason and encounter references of the same patient, within one file. Tests and lint pass. Next: P19.8b.
2026-12-23 P19.8b Migration 0030 record_link and write on import; old batches need a new import. Tests (Postgres 16) and lint pass. Next: P19.8c.
2026-12-23 P19.8c Batch delete removes recorded links; an unfinished upload's links cascade. Tests (Postgres 16) and lint pass. Next: P19.9.
2026-12-23 Split M rows before building: P19.9 into 9a, 9b; P19.12 into 12a, 12b. Next: P19.9a.
2026-12-23 P19.9a Recorded reason and encounter edges, same patient only; planted test passes. Tests (Postgres 16) and lint pass. Next: P19.9b.
2026-12-23 P19.9b Context graph tab shows recorded edges and their source. Tests, lint, build pass; browser-checked. Next: P19.10.
2026-12-23 P19.10 Audited, owner-only patient trajectory: recorded, ended, first treatment, source flag changes. Tests and lint pass. Next: P19.11.
2026-12-23 P19.11 Patient Trajectory tab, unknown dates apart. Tests, lint, build pass; browser-checked. Next: P19.12a.
2026-12-23 P19.12a Route: one patient against a pattern's steps, by the outcome rule; readTimes can take one patient. Tests (Postgres 16) and lint pass. Next: P19.12b.
2026-12-23 P19.12b Trajectory tab: pick a pattern, each step recorded, not recorded or unknown. Tests, lint, build pass; browser-checked. Next: P19.13.
2026-12-23 P19.13 Population treatment pairs and medication transitions open their Explore evidence, 5+ patients only. Tests, lint, build pass; browser-checked. Next: P19.16.
2026-12-23 P19.16 Exit check on the fixture passes (copies, planted reason link and undated record). Network line to evidence browser-checked. Lint passes. Next: P10.7c.
2026-12-23 P19.14 Owner accepted the recommended monitoring list (ND-53, demo, not clinically reviewed). Next: P19.15.
2026-12-23 P19.15 Monitored by edges from the ND-53 list, on screen with their limits. P19 closed. Tests, lint, build pass; browser-checked. Next: P10.7c.
2026-12-23 P10.7c Explore: a shown pair count lists its patients; hidden counts open nothing. Tests, lint, build pass; browser-checked. Next: P10.7d.
2026-12-23 Split P10.7d, too big for S: 7d cohort patients API, 7e Research screen, 7f Agentic screen. Tracker only. Next: P10.7d.
2026-12-23 P20 planned: useful context graph (link levels, focus, batch support), plan section 21, ND-54-56 proposed. Phase LOCKED. Next: P10.7d.
2026-12-23 Owner accepted ND-54 to ND-56 and started phase P20. Next: P20.1.
2026-12-23 P20.1 Core: one line per pair with level 1-5, all sources and gap in days. 346 tests (Postgres 16) and lint pass. Next: P20.2.
2026-12-23 P20.2 Graph tab: line weight by level, level and window filters, hidden count. 347 tests, lint, build pass; browser-checked. Next: P20.3.
2026-12-23 P20.3 Focus view: picked element and neighbours only, near in time on; trail back. 348 tests, lint, build pass; browser-checked. Next: P20.4.
2026-12-23 Owner asked to remove the patient context graph: tab, route, core and tests deleted. P20.4-P20.10 SKIPPED. Next: none.
2026-12-23 P21 planned: suggested questions, show hidden values, patient summary (plan 22; ND-58 proposed); dead P20 index row removed. Tracker only. Next: P21.1.
2026-12-23 P21.1 Core question payload and reply check. 3 new tests and lint pass. Next: P21.2.
2026-12-23 P21.2 API: suggest-a-question job, owner only, audited. 341 tests (Postgres 16) and lint pass. Next: P21.3.
2026-12-23 Owner accepted ND-58; P21.7 to P21.9 unblocked. Next: P21.3.
2026-12-23 P21.3 Suggest a question fills the form, unverified, person runs it. Tests, lint, build pass; browser-checked (fake model). Next: P21.4.
2026-12-23 P21.4 Listed masked places (plan 22); P21.5-6 cover condition and treatment tables, rest split into P21.10-17. Tracker only. Next: P21.5.
2026-12-23 P21.5 Owner-only, audited reveal flag for Population condition and treatment tables; off by default. View and filter tests, lint pass. Next: P21.6.
2026-12-23 P21.6 Web: Show hidden values switch on condition and treatment tables, marked, masked in print. Lint, build, view tests pass; browser-checked. Next: P21.7.
2026-12-23 P21.7 Core: patient event payload (no ids or dates) and cited-reply check. 2 new tests and lint pass. Next: P21.8.
2026-12-23 P21.8 API: patient summary on confirmed request, synthetic owner only; reply held in memory, read once, not stored; audited. New and audit tests, lint pass. Next: P21.9.
2026-12-24 P21.9 Web: AI summary tab says what is sent, confirms, and cites open records. Tests, lint, build pass; jsdom flow checked (fake model). Next: P21.10.
2026-12-24 P21.10 Split by rule 4 into P21.10a-f: labs table, held reveal result, pair counts and element detail (API, web). Tracker only. Next: P21.10a.
2026-12-24 P21.10a API: the labs table also shows small counts on the owner's request. View-route test and lint pass. Next: P21.10b.
2026-12-24 P21.10b API: a job with reveal stores the masked result; the shown one is held in memory, read once by its owner. New tests, lint pass. Next: P21.10c.
2026-12-24 P21.10c API: pair counts can be asked shown; owner reads them once, audited; stored result stays masked. View-route test, lint pass. Next: P21.10d.
2026-12-24 P21.10d Web: the Show hidden values switch covers pair counts, marked, masked in print. Tests, lint, build pass. Next: P21.10e.
2026-12-24 P21.10e API: element detail can be asked shown, small counts marked, read once; spreads under 20 stay hidden. View-route test, lint pass. Next: P21.10f.
2026-12-24 P21.10f Web: element detail follows Show hidden values, small counts marked. Tests, lint, build pass. Next: P21.11.
2026-12-24 P21.11 Split by rule 4 into P21.11a-f: coverage, burden, overview, each API then web. Tracker only. Next: P21.11a.
2026-12-24 P21.11a API: data coverage can be asked shown, small gaps marked, read once. View-route test, lint pass. Next: P21.11b.
2026-12-24 P21.11b Web: data coverage follows Show hidden values; the switch now sits above the counts. Tests, lint, build pass. Next: P21.11c.
2026-12-24 P21.11c API: disease burden can be asked shown, small counts and combinations marked, read once. View-route test, lint pass. Next: P21.11d.
2026-12-24 P21.11d Web: disease burden follows Show hidden values, marked, no printed bar. Tests, lint, build pass; jsdom flow checked. Next: P21.11e.
2026-12-24 P21.11e API: overview can be asked shown, small counts marked, rare conditions listed, read once. View-route test, lint pass. Next: P21.11f.
2026-12-24 P21.11f Web: overview follows Show hidden values, small counts marked. Tests, lint, build pass. Next: P21.12.
2026-12-24 P21.12 Split by rule 4: lab summary, heatmaps, lab detail, each API then web. Tracker only. Next: P21.12a.
2026-12-24 P21.12a API: lab summary can be asked shown, small counts marked, rare tests listed, read once. View-route test, lint pass. Next: P21.12b.
2026-12-24 P21.12b Web: lab summary follows Show hidden values, small counts marked. Tests, lint, build pass. Next: P21.12c.
2026-12-24 P21.12c API: heatmaps can be asked shown, rare elements listed, read once. View-route test, lint pass. Next: P21.12d.
2026-12-24 P21.12d Web: heatmaps follow Show hidden values, small cells marked and unshaded. Tests, lint, build pass. Next: P21.12e.
2026-12-24 P21.12e API: lab detail can be asked shown, small units and flags marked; percentiles stay hidden under 5. Test, lint pass. Next: P21.12f.
2026-12-24 P21.12f Web: lab detail on Explore has its own Show hidden values switch, small counts marked. Tests, lint, build pass; jsdom checked. Next: P21.13.
2026-12-24 P21.12 Added P21.12g-h: histogram and scatter also hide small counts and had no row. Tracker only. Next: P21.12g.
2026-12-24 P21.12g API: lab histogram and scatter grid can be asked shown, read once; units under 20 stay left out. Tests with DB, lint pass. Next: P21.12h.
2026-12-24 P21.12h Web: one switch on the Explore lab view covers histogram, scatter and lab detail; small counts marked. Tests, lint, build pass. Next: P21.13.
2026-12-24 P21.13 Split by rule 4 into P21.13a to P21.13n: seven counts, each API then web. Tracker only. Next: P21.13a.
2026-12-24 P21.13a API: linked elements can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.13b.
2026-12-24 P21.13b Web: linked elements table follows its own Show hidden values switch, small counts marked. Tests, lint, build pass. Next: P21.13c.
2026-12-24 P21.13c API: before and after can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.13d.
2026-12-24 P21.13d Web: before and after follows its own Show hidden values switch, small counts marked. Tests, lint, build pass. Next: P21.13e.
2026-12-24 P21.13e API: recorded again can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.13f.
2026-12-24 P21.13e Fix: first commit lacked the route flag and tests; both added. Tests with DB, lint pass. Next: P21.13f.
2026-12-24 P21.13f Web: recorded again follows its own Show hidden values switch, small counts marked. Tests, lint, build pass. Next: P21.13g.
2026-12-25 Owner asked for a Journey tab: plan §23-§26, P22-P25 (28 rows), ND-59 to ND-63 proposed. Tracker only. Next: P22.1.
2026-12-25 Owner accepted ND-59, ND-60, ND-61; P23.1 closed. Tracker only. Next: P22.1.
2026-12-24 P22.1 Gantt data: groups, lab flags, active rule in core/journey/gantt.js. Test, lint pass. Next: P22.2.
2026-12-24 P22.2 Gantt API: /patients/:patient/gantt, owner only, audited; shared DB test helper. Tests with DB, lint pass. Next: P22.3.
2026-12-24 P22.3 Web: Journey tab, patient pick, part links, Gantt on one scale with flagged ticks. Web tests, lint, build pass. Next: P22.4.
2026-12-24 P22.4 Web: group switches, Active only, undated list and table on the Gantt. Web tests, lint, build pass. Next: P23.2.
2026-12-24 P23.2 Core: journey payload with kind; case frame and diagnoses reply checks in core/journey/story.js. Tests, lint pass. Next: P23.3.
2026-12-24 P23.3 Core: medicine, lab and decision checks; links.js keeps file, date and model links apart. Tests, lint pass. Next: P23.4.
2026-12-24 P23.4 Migration 0031 patient_journey and journey-store.js; batch delete removes journeys. Tests with DB, lint pass. Next: P23.5.
2026-12-24 P23.5 Journey job (a call per section, refused ones left out) and read/list/delete routes, links by source. Fake model tests, lint pass. Next: P23.6.
2026-12-24 P23.6 Web: Journey part makes, follows and deletes a journey; case frame and diagnoses open records. Web tests, lint, build pass. Next: P23.7.
2026-12-24 P23.7 Web: medicine-diagnosis chart and table, sources drawn apart, model links switchable. Web tests, lint, build pass. Next: P23.8.
2026-12-24 P23.8 Web: key decisions in date order and lab trend charts per unit with decisions marked. Web tests, lint, build pass. Next: P23.9.
2026-12-25 P23.6 Fix: api.js sent false to fetch on reads, so the web app could not load; found in a browser check. Test added, 378 pass. Next: P23.9.
2026-12-24 P23.9 Chat core check and API, held in memory, read once. New and tracker tests, lint pass. Next: P23.10.
2026-12-24 P23.10 Web: chat box under the journey, turns kept in the page. New and tracker tests, lint, build pass. Next: P24.1.
2026-12-24 P24.1 Core: fingerprint, day alignment and Jaccard pairs from saved journeys. New and tracker tests, lint pass. Next: P24.2.
2026-12-24 P24.2 API: aligned fingerprints and pairs of chosen saved journeys, not stored. New and tracker tests, lint pass. Next: P24.3.
2026-12-24 P24.3 Web: Compare saved journeys: pick patients, two side by side. New and tracker tests, lint, build pass. Next: P24.4.
2026-12-24 P24.4 Web: aligned lanes and lab overlay, one test and unit per chart, 6 lines most. New and tracker tests, lint, build pass. Next: P24.5.
2026-12-24 P24.5 Web: feature matrix, similarity sort, trace a feature or order. New and tracker tests, lint, build pass. Next: P24.6.
2026-12-24 P24.6 Chat on compared patients as P1, P2, API and web. New and tracker tests, lint, build pass. Next: P21.13g.
2026-12-24 P21.13g API: encounters can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.13h.
2026-12-24 P21.13h Web: repeat encounters follow their own Show hidden values switch, small counts marked. Tests, lint, build pass. Next: P21.13i.
2026-12-25 P25.1 Owner accepted ND-62, ND-63 in chat; demo check rules taken as written in plan section 26. Next: P25.2.
2026-12-24 P25.2 Core: lab data checks by demo rules. New and tracker tests, lint pass. Next: P25.3.
2026-12-24 P25.3 Core: care gap, care record and rare checks by demo rules. New and tracker tests, lint pass. Next: P25.4.
2026-12-24 P25.4 API job and web: Checks to look at, with source records. New and tracker tests, lint, build pass. Next: P25.5.
2026-12-24 P25.5 Core: fixed track operations and strict reply check. New and tracker tests, lint pass. Next: P25.6.
2026-12-24 P25.6 API: suggest tracks and More as a job, held in memory, read once. New and tracker tests, lint pass. Next: P25.7.
2026-12-24 P25.7 API: run a track through existing jobs, masked only. New and tracker tests, lint pass. Next: P25.8.
2026-12-24 P25.8 Web: Explore part with track cards, More, run and scope; masked, no show-hidden switch yet. Tests, lint, build pass. Next: P21.13i.
2026-12-24 P21.13i API: medication journey can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.13j.
2026-12-24 P21.13j Web: medication journey follows its own Show hidden values switch, small counts marked. Tests, lint, build pass. Next: P21.13k.
2026-12-24 P21.13k API: group comparison can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.13l.
2026-12-24 P21.13l Web: group comparison follows its own Show hidden values switch; charts left out when shown. Tests, lint, build pass. Next: P21.13m.
2026-12-24 P21.13m API: overlap and order can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.13n.
2026-12-24 P21.13n Web: overlap and order follows its own Show hidden values switch; flow and bars left out when shown. Tests, lint, build pass. Next: P21.14.
2026-12-25 Split P21.14 into P21.14a to P21.14h (rule 3). Next: P21.14a.
2026-12-24 P21.14a API: survival can be asked shown, read once; stored result stays masked, least 20 followed stays. Tests with DB, lint pass. Next: P21.14b.
2026-12-24 P21.14b Web: survival curve has its own Show hidden values switch; curve left out when shown. Tests, lint, build pass. Next: P21.14c.
2026-12-24 P21.14c API: strata can be asked shown, read once; stored result stays masked, least 20 a side stays. Tests with DB, lint pass. Next: P21.14d.
2026-12-24 P21.14d Web: strata has its own Show hidden values switch, small rows marked. Tests, lint, build pass. Next: P21.14e.
2026-12-24 P21.14e API: stability can be asked shown, read once; stored result stays masked, least 40 a side stays. Tests with DB, lint pass. Next: P21.14f.
2026-12-24 P21.14f Web: stability has its own Show hidden values switch, small results marked. Tests, lint, build pass. Next: P21.14g.
2026-12-25 Journey: one pause and retry per section after a passing call failure; retrying one section keeps the other retry buttons. Tests, lint, build pass.
2026-12-24 P21.14g API: link checks can be asked shown, read once; stored result stays masked. Tests with DB, lint pass. Next: P21.14h.
2026-12-24 P21.14h Web: link checks have their own Show hidden values switch, small counts marked. Tests, lint, build pass. Next: P21.15.
2026-12-24 P26.1 Seeded planted cohort: order, together, null, confounded. ND-64, ND-65 accepted. Tests, lint pass. Next: P26.2.
2026-12-24 P26.2 Code sets and one-kind timelines, left-out counted. Tests, lint pass. Next: P26.3.
2026-12-24 P26.3 Seeded patient split; index-day features never use later records or the target. Tests, lint pass. Next: P26.4.
2026-12-24 P26.4a method_run table and store, removed with batch. Tests with DB, lint pass. Next: P26.4b.
2026-12-24 P26.4b One method job and routes, owner-only, audited, runs saved. Tests with DB, lint pass. Next: P21.15.
2026-12-24 P27.1 PrefixSpan with least, length and gap limits; same day has no order. Tests, lint pass. Next: P27.2.
2026-12-24 P27.2 Share, base rate and reverse count per order, small parts hidden; planted order recovered. Tests, lint pass. Next: P27.3.
2026-12-24 P27.3 Sequences method: owner-only, masked, saved, no patient ids. Tests with DB, lint pass. Next: P27.4.
2026-12-24 P27.4 Mining tab: support bars, flow diagram, table, draft pattern. Seen in a browser; tests, lint, build pass. Next: P28.1.
2026-12-24 P28.1 Log-rank and masked two-group curves, checked on the Freireich data. Tests, lint pass. Next: P28.2.
2026-12-24 P28.2a survival-compare method: group fixed at start day, masked, saved. Tests with DB, lint pass. Next: P28.2b.
2026-12-24 P28.2b Curve chart, legend, log-rank and at-risk table in Mining. Seen in a browser; tests, lint, build pass. Next: P28.3a.
2026-12-24 P28.3a Cox fit matches Freireich reference values; assumption check is P28.3b. Tests, lint pass. Next: P28.3b.
2026-12-24 P28.3b Residual-against-time check, a screen only; steady and changing ratios told apart. Tests, lint pass. Next: P28.4.
2026-12-24 P28.4a cox method: 1 to 3 covariates fixed at start, refuses thin data, masked. Tests with DB, lint pass. Next: P28.4b.
2026-12-24 P28.4b Cox form, forest plot and table in Mining. Seen in a browser; tests, lint, build pass. Next: P29.1.
2026-12-24 P29.1 FP-Growth rules with support, confidence, lift; redundant ones dropped. Tests, lint pass. Next: P29.2.
2026-12-24 P29.2a rules method: support, confidence, lift, small remainders hidden. Tests with DB, lint pass. Next: P29.2b.
2026-12-24 P29.2b Lift bar chart and rules table under Explore. Seen in a browser; tests, lint, build pass. Next: P29.3.
2026-12-24 P29.3a Average-linkage clustering on Jaccard distance, seeded sample above 1500. Tests, lint pass. Next: P29.3b.
2026-12-24 P29.3b Stability of groups on random halves; real groups pass, noise does not. Tests, lint pass. Next: P29.4.
2026-12-24 P29.4a Seeded Gibbs LDA on code sets; finds two planted topics. Tests, lint pass. Next: P29.4b.
2026-12-24 P29.4b Topic stability over other seeds and random halves; planted topics pass, noise does not. Tests, lint pass. Next: P29.5.
2026-12-24 P29.5a groups method: clusters or topics, sizes, shares, stability; small ones hidden. Tests with DB, lint pass. Next: P29.5b.
2026-12-24 P29.5b Patient groups on Mining: size bars, code heatmap, stability. Seen in a browser; tests, lint, build pass. Next: P30.1.
2026-12-24 P30.1a TF-IDF cosine beside Jaccard in the similar job, with each shared code's part. Tests with DB, lint pass. Next: P30.1b.
2026-12-24 P30.1b Weighted matches with contribution bars under Similar. Seen in a browser; lint, build pass. Next: P30.2.
2026-12-24 P30.2 Next-step transitions over first-record timelines, patients and shares. Tests, lint pass. Next: P30.3.
2026-12-24 P30.3a pathways method: links of at least 'least' patients, small remainders hidden. Tests with DB, lint pass. Next: P30.3b.
2026-12-24 P30.3b Node and arrow map with counts and table on Mining. Seen in a browser; lint, build pass. Next: P30.4.
2026-12-24 P30.4 Order-preserving alignment of two timelines with a 0 to 1 distance. Tests, lint pass. Next: P30.5.
2026-12-24 P30.5a GET alignment of two patients in the owner's batch, one date kind, audited. Tests with DB, lint pass. Next: P30.5b.
2026-12-24 P30.5b Two aligned tracks under Similar, matched steps joined. Seen in a browser; lint, build pass. Next: P31.1.
2026-12-24 P31.1a Pairs seen far less than their codes alone suggest, one per patient. Tests, lint pass. Next: P31.1b.
2026-12-24 P31.1b Seeded isolation forest over code sets; the planted odd patient scores highest. Tests, lint pass. Next: P31.2.
2026-12-24 P31.2a Owner-only odd-records job: rare pair or set apart, small counts hidden, no score. Tests, lint pass. Next: P31.2b.
2026-12-24 P31.2b Unusual records on Data quality; forest flags need top 5% too (0.6 alone flagged a third). Seen in a browser; lint, build pass. Next: P31.3.
2026-12-24 P31.3a Ridge logistic regression by Newton steps; matches a two by two table. Tests, lint pass. Next: P31.3b.
2026-12-24 P31.3b Held-out AUC with interval; calibration and ROC from bins with 5 of each. Tests, lint pass. Next: P31.4.
2026-12-24 P31.4a prediction job: held-out patients, base rate, AUC, calibration; refuses when thin; no patient. Tests with DB, lint pass. Next: P31.4b.
2026-12-24 P31.4b Research-only report with ROC and calibration plots on Mining, no patient scores. Seen in a browser; lint, build pass. Next: P31.5.
2026-12-24 P31.5a Depth-2 boosted trees, logistic loss; learns a two-record effect. Tests, lint pass. Next: P31.5b.
2026-12-24 P31.5b Boosting shown only if its AUC gain interval is above 0 on held-out patients. Tests with DB, lint, build pass. Next: P21.15.
2026-12-25 P21.15a New pattern-shown job and POST runs/:run/shown; audited, read once, stored run unchanged. Tests with DB, lint pass. Next: P21.15b.
