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

Set `APP_USERNAME` and `APP_PASSWORD` (12 characters or more) in `.env`. The web app has a sign-in page; the API routes are `POST /api/sign-in` (JSON `username`, `password`), `GET /api/me` and `POST /api/sign-out`. The shared account is admin (ND-27). Named accounts (ND-31) are added from a terminal; synthetic data only:

    read -rs ACCOUNT_PASSWORD && export ACCOUNT_PASSWORD   # 12 characters or more
    npm run account -- ben reviewer                         # admin, reviewer or user

Approving a pattern needs a named `reviewer` or `admin`, and a pattern made by a different named account (ND-24). Run `npm start` once first, so the tables exist.

## AI (optional, off by default)

An admin opens **AI settings** in the app, picks a provider (OpenRouter, ChatGPT, Claude or Gemini), enters a key and model, and turns AI on. The key is stored unencrypted in the database and is never sent back to the browser. The model gets codes, names and masked counts only (ND-21, ND-32). Ask for an assessment from a run in **Registry**. It is labelled unverified and is not stored as a review.

## Screens

Everything can be done in the browser: **Data** loads a demo cohort or a FHIR Bundle file, and **Users** (admin) adds named users and reviewers. Batches and patterns belong to the account that made them.

With `npm start` running and `NODE_ENV=development` in `.env`, run `npm run web` in a second terminal and open http://127.0.0.1:5173. `npm run web:build` builds it into `apps/web/dist`, which the API then serves at its own address.

To deploy (for example on Render): build command `npm ci`, start command `npm start`, and leave `NODE_ENV` unset so the session cookie needs HTTPS. Installing also builds the web app (`postinstall`). Set `HOST=0.0.0.0`, `DATABASE_URL`, `APP_USERNAME` and `APP_PASSWORD`.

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

## Import

Sign in, open the **Data** tab, name the batch and pick one or many FHIR `.json` or `.ndjson` files, or a folder. Bundles, lists of resources and single resources are accepted. Types the app does not use (Organization, Claim and so on) are skipped and counted. Synthetic data only.
