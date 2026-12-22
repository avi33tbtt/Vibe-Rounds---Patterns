-- A stored research run (row P16.4): the template as run, its element mapping and the result. Never changed or
-- removed (ND-4). result is already masked (ND-2); no patient ids are kept here.
CREATE TABLE research_run (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner            text NOT NULL CHECK (btrim(owner) <> ''),
  batch_id         bigint NOT NULL REFERENCES batch (id),
  job_id           bigint NOT NULL UNIQUE,
  template_id      text NOT NULL,
  template_version integer NOT NULL,
  template         jsonb NOT NULL,
  elements         jsonb NOT NULL,
  result           jsonb NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX research_run_by_owner ON research_run (owner, batch_id, id);

CREATE FUNCTION research_run_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'research_run is append only';
END $$;

CREATE TRIGGER research_run_no_change BEFORE UPDATE OR DELETE ON research_run
  FOR EACH ROW EXECUTE FUNCTION research_run_append_only();
CREATE TRIGGER research_run_no_truncate BEFORE TRUNCATE ON research_run
  FOR EACH STATEMENT EXECUTE FUNCTION research_run_append_only();
