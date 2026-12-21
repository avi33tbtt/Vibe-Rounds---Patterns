-- Settings an admin changes in the app (ND-32). The AI key is here in plain text: anyone who can read
-- this table can read it. It is never sent to the browser and never logged.
CREATE TABLE app_setting (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
