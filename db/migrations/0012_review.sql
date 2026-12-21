-- A review points at one pattern version and one evidence run of that version. Never changed or removed (ND-4).
-- The three statuses are kept apart (ND-3): statistical comes from the run, AI assessment stays 'none'
-- until P6, human is the reviewer's decision.
ALTER TABLE evidence_run ADD CONSTRAINT evidence_run_version_key UNIQUE (id, pattern_id, version);

CREATE TABLE review (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pattern_id    bigint NOT NULL,
  version       integer NOT NULL,
  run_id        bigint NOT NULL,
  reviewer      text NOT NULL CHECK (btrim(reviewer) <> ''),
  statistical   text NOT NULL CHECK (statistical IN ('computed', 'not shown')),
  ai_assessment text NOT NULL DEFAULT 'none' CHECK (ai_assessment IN ('none')),
  human         text NOT NULL CHECK (human IN ('verified', 'rejected', 'needs investigation')),
  note          text CHECK (length(note) <= 500),
  created_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (run_id, pattern_id, version) REFERENCES evidence_run (id, pattern_id, version)
);
CREATE INDEX review_by_pattern ON review (pattern_id, version, id);

CREATE FUNCTION review_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'review is append only';
END $$;

CREATE TRIGGER review_no_change BEFORE UPDATE OR DELETE ON review
  FOR EACH ROW EXECUTE FUNCTION review_append_only();
CREATE TRIGGER review_no_truncate BEFORE TRUNCATE ON review
  FOR EACH STATEMENT EXECUTE FUNCTION review_append_only();
