-- An agent run and its steps (row P17.4, ND-47). A step is never changed or removed (ND-4); view is already masked
-- (ND-2), and no patient ids are kept. job_id is the job working on the run now: a resume gives it a new one.
CREATE TABLE agent_run (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner      text NOT NULL CHECK (btrim(owner) <> ''),
  batch_id   bigint NOT NULL REFERENCES batch (id),
  objective  text NOT NULL CHECK (btrim(objective) <> '' AND length(objective) <= 500),
  job_id     bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_run_by_owner ON agent_run (owner, batch_id, id);

CREATE TABLE agent_step (
  run_id     bigint NOT NULL REFERENCES agent_run (id),
  number     integer NOT NULL CHECK (number >= 1),
  operation  text,
  arguments  jsonb NOT NULL DEFAULT '{}',
  reason     text NOT NULL DEFAULT '',
  outcome    text NOT NULL CHECK (outcome IN ('done', 'refused', 'failed', 'finished')),
  view       jsonb,
  calls      integer NOT NULL DEFAULT 0 CHECK (calls >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (run_id, number)
);

CREATE FUNCTION agent_step_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'agent_step is append only';
END $$;

CREATE TRIGGER agent_step_no_change BEFORE UPDATE OR DELETE ON agent_step
  FOR EACH ROW EXECUTE FUNCTION agent_step_append_only();
CREATE TRIGGER agent_step_no_truncate BEFORE TRUNCATE ON agent_step
  FOR EACH STATEMENT EXECUTE FUNCTION agent_step_append_only();
