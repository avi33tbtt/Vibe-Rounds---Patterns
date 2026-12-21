-- Server-side sessions (ND-27). Only a SHA-256 hash of the cookie token is stored.
-- user_name is text, not a link to app_user: the interim sign-in is one account from the env file.
CREATE TABLE session (
  token_hash text PRIMARY KEY CHECK (length(token_hash) = 64),
  user_name  text NOT NULL CHECK (btrim(user_name) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
