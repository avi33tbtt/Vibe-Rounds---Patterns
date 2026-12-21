-- Queue for long work (rule 10). params and result hold names, ids and counts, never secrets.
CREATE TABLE job (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner            text NOT NULL CHECK (btrim(owner) <> ''),
  kind             text NOT NULL CHECK (btrim(kind) <> ''),
  params           jsonb NOT NULL DEFAULT '{}',
  state            text NOT NULL DEFAULT 'queued'
                   CHECK (state IN ('queued', 'running', 'done', 'failed', 'cancelled')),
  progress         integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  total            integer CHECK (total >= 0),
  cancel_requested boolean NOT NULL DEFAULT false,
  attempt          integer NOT NULL DEFAULT 0, -- goes up on each claim; an older worker can no longer write
  result           jsonb,
  error            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  heartbeat_at     timestamptz,
  finished_at      timestamptz
);
CREATE INDEX job_queued ON job (id) WHERE state = 'queued';
