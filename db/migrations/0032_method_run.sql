-- One run of a statistical or ML method (row P26.4a, ND-4): enough to repeat it. result is already masked
-- (ND-2) and holds no patient ids.
CREATE TABLE method_run (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner      text NOT NULL CHECK (btrim(owner) <> ''),
  batch_id   bigint NOT NULL REFERENCES batch (id) ON DELETE CASCADE,
  job_id     bigint NOT NULL UNIQUE,
  method     text NOT NULL,
  version    integer NOT NULL,
  settings   jsonb NOT NULL,
  seed       bigint,
  result     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX method_run_batch ON method_run (batch_id, owner, method, id DESC);
