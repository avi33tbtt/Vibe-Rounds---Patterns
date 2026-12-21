# Stack and UI options (row P0.3, proposed ND-8)

Recommendation is Claude's; the owner decides in row P0.9. Versions are chosen and pinned in P1.1, not here. nodejs.org/about/releases (checked 2026-12-21) lists Node 22, 24 and 26 as LTS and Node 18 as end-of-life; the experiment targeted Node 18.

| Area | Options | Trade-off | Recommended |
|------|---------|-----------|-------------|
| Language and runtime | A. Node with TypeScript. B. Node with plain JavaScript. C. Python (FastAPI). D. Node API plus a Python statistics worker | A: types catch meaning-layer and count mistakes early, one language end to end. B: no extra tooling, easier to drift. C: richer statistics libraries, a new language and a rewrite. D: two runtimes to run and secure | **A**, on a supported LTS line pinned in `engines` and `.nvmrc`. Revisit D only if a needed method is not practical in TypeScript |
| Database | PostgreSQL, or another database | The experiment and its data flow already assume PostgreSQL; read-only views, jobs and audit all fit it | **PostgreSQL** |
| Table layout (old PD-3) | A. One set of tables per batch, table names built in code. B. One shared set with a `batch_id` column (optionally partitioned by batch) | A: easy delete and isolation, but dynamic table names conflict with the "parameterised SQL only" rule. B: fixed names, normal parameters, cross-batch queries; delete by `batch_id` or partition drop | **B**; deletion (ND-23) by batch id, partition drop if volume needs it |
| Web UI | A. Plain scripts in one HTML file (as before). B. React with TypeScript on Vite. C. Server-rendered pages with light scripts. D. Vue or Svelte | A is the experiment's main maintainability problem. B: largest ecosystem, good for timelines, tables and a selection tray, typed client. C: less code, weaker for rich views. D: fine, smaller ecosystem here | **B**, as a separate app that calls a typed API |
| Repo layout | Single package, or folders by domain with workspaces | Single package repeats the flat-root problem | `apps/api`, `apps/web`, `packages/core` (meaning layer, glossary, statistics, shared schemas), `db/migrations`, `docs`, `tracker` |
| Jobs | A. Queue table in PostgreSQL plus a worker. B. Redis queue. C. Run in the request | A: no new service, fits chunks, progress, cancel, owner-only result. B: extra service. C: breaks rule 10 | **A** |
| API contract and checks | Hand-written checks, or one shared schema library | Shared schemas validate requests and AI replies (ND-21) and give the web app its types | **Shared schemas in `packages/core`**; library chosen in P1.1 with owner OK |
| Statistics | Own code, library, external service | Counts, shares, lift, an exact test and FDR are small. Correctness is shown by ND-26 tests | **Own code in `packages/core`**, tested against reference values computed once offline and saved as test data; no runtime Python |
| Tests and CI | Built-in runner or a framework; GitHub Actions | Needs unit, route, fixture and browser smoke tests, none calling a model | Unit and route tests on every push; browser smoke tests from P3; sizes check via `tools/tracker.js` |
| AI call location (old PD-13) | Browser with the person's key, or server with a managed key | A real product needs a key and cost policy | **Decided in P6** (ND-21 holds either way) |
| Dependencies | Free choice, or owner approval | Supply-chain risk grows with every package | Every new dependency named in its row and approved by the owner; lockfile committed; CI runs an audit; versions pinned |

Not recommended now: an ORM that hides SQL (read-only views and masking rules need visible SQL), a second language, a message broker.

Hosting, tenancy and sign-in are separate (row P0.4, ND-9 and ND-10).
