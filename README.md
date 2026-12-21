# VibeRounds Patterns

Product build. **Synthetic data only** until the real-use policy is accepted. Not for clinical use.

## Run

Needs Node 22.18 or newer (`.nvmrc`).

    npm ci
    cp .env.example .env
    npm start        # GET http://127.0.0.1:3057/api/health
    npm run migrate   # optional: npm start does this itself
    npm test

## Sign in

Set `APP_USERNAME` and `APP_PASSWORD` (12 characters or more) in `.env`. The web app has a sign-in page; the API routes are `POST /api/sign-in` (JSON `username`, `password`), `GET /api/me` and `POST /api/sign-out`. One shared account, synthetic data only (ND-27).

## Screens

With `npm start` running and `NODE_ENV=development` in `.env`, run `npm run web` in a second terminal and open http://127.0.0.1:5173. `npm run web:build` builds it into `apps/web/dist`, which the API then serves at its own address.

To deploy (for example on Render): build command `npm ci --include=dev && npm run web:build`, start command `npm start`, and leave `NODE_ENV` unset so the session cookie needs HTTPS.

The database test is skipped unless `TEST_DATABASE_URL` points at a throwaway database. CI always runs it.

The code is plain JavaScript (ND-28), loaded with `require`. Lint with `npm run lint`; CI runs it.

## Layout

| Folder | What goes there |
|--------|-----------------|
| `apps/api` | API |
| `apps/web` | web app |
| `packages/core` | shared logic and statistics |
| `db/migrations` | database migrations |

Plan: `plan.md`. Decisions: `DECISIONS.md`. Tracker: `TRACKER.md`.
