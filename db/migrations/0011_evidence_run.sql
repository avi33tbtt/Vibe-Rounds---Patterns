-- A stored evidence run: one pattern version tested on one batch. Never changed or removed (ND-11, ND-18).
-- result is already masked (ND-2); exact small counts are never kept here.
CREATE TABLE evidence_run (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner      text NOT NULL CHECK (btrim(owner) <> ''),
  pattern_id bigint NOT NULL,
  version    integer NOT NULL,
  batch_id   bigint NOT NULL REFERENCES batch (id),
  result     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (pattern_id, version) REFERENCES pattern_version (pattern_id, version)
);
CREATE INDEX evidence_run_by_pattern ON evidence_run (owner, pattern_id, version, id);

CREATE FUNCTION evidence_run_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'evidence_run is append only';
END $$;

CREATE TRIGGER evidence_run_no_change BEFORE UPDATE OR DELETE ON evidence_run
  FOR EACH ROW EXECUTE FUNCTION evidence_run_append_only();
CREATE TRIGGER evidence_run_no_truncate BEFORE TRUNCATE ON evidence_run
  FOR EACH STATEMENT EXECUTE FUNCTION evidence_run_append_only();
