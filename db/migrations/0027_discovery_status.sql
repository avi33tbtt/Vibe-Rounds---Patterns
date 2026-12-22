-- The status a person gives a discovery (row P17.7, ND-3). The discovery itself is its save_discovery step, which
-- cannot change. Every status is added, none is changed or removed (ND-4). With no row it is a candidate.
CREATE TABLE discovery_status (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id       bigint NOT NULL,
  number       integer NOT NULL,
  status       text NOT NULL CHECK (status IN ('candidate', 'needs review', 'rejected', 'validated')),
  set_by       text NOT NULL CHECK (btrim(set_by) <> ''),
  other_run_id bigint,
  other_number integer,
  created_at   timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (run_id, number) REFERENCES agent_step (run_id, number),
  FOREIGN KEY (other_run_id, other_number) REFERENCES agent_step (run_id, number),
  -- Validated names the run on another batch that it rests on (ND-35).
  CHECK ((status = 'validated') = (other_run_id IS NOT NULL AND other_number IS NOT NULL))
);
CREATE INDEX discovery_status_of ON discovery_status (run_id, number, id);

CREATE FUNCTION discovery_status_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'discovery_status is append only';
END $$;

CREATE TRIGGER discovery_status_no_change BEFORE UPDATE OR DELETE ON discovery_status
  FOR EACH ROW EXECUTE FUNCTION discovery_status_append_only();
CREATE TRIGGER discovery_status_no_truncate BEFORE TRUNCATE ON discovery_status
  FOR EACH STATEMENT EXECUTE FUNCTION discovery_status_append_only();
