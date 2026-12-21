# VibeRounds Patterns

Product build. **Synthetic data only** until the real-use policy is accepted. Not for clinical use.

## Run

Needs Node 22.18 or newer (`.nvmrc`).

    npm ci
    cp .env.example .env
    npm start        # GET http://127.0.0.1:3057/api/health
    npm run migrate   # needs PostgreSQL and DATABASE_URL
    npm test

## Sign in

Set `APP_USERNAME` and `APP_PASSWORD` (12 characters or more) in `.env`. There is no sign-in page yet; the API routes are `POST /api/sign-in` (JSON `username`, `password`), `GET /api/me` and `POST /api/sign-out`. One shared account, synthetic data only (ND-27).

The database test is skipped unless `TEST_DATABASE_URL` points at a throwaway database. CI always runs it.

Node runs the TypeScript files directly by removing the types, so check them with `npm run typecheck`. Lint with `npm run lint`. CI runs both.

## Layout

| Folder | What goes there |
|--------|-----------------|
| `apps/api` | typed API |
| `apps/web` | web app |
| `packages/core` | shared logic and statistics |
| `db/migrations` | database migrations |

Plan: `plan.md`. Decisions: `DECISIONS.md`. Tracker: `TRACKER.md`.
