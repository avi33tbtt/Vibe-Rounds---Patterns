-- People who can sign in (ND-10). Identity comes from an OpenID Connect provider, so no passwords are stored.
-- One account per person. Accounts are switched off, not deleted, so reviews and audit lines keep their author.
CREATE TABLE app_user (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  issuer       text NOT NULL CHECK (btrim(issuer) <> ''),
  subject      text NOT NULL CHECK (btrim(subject) <> ''),
  email        text NOT NULL CHECK (btrim(email) <> ''),
  display_name text NOT NULL CHECK (btrim(display_name) <> ''),
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (issuer, subject)
);
CREATE UNIQUE INDEX app_user_email_key ON app_user (lower(email));

-- Roles are held in the app. A person may have more than one; no row means no access.
CREATE TABLE user_role (
  user_id    bigint NOT NULL REFERENCES app_user (id),
  role       text NOT NULL CHECK (role IN ('admin', 'reviewer', 'user')),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);
