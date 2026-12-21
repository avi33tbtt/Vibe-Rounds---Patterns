-- A pattern has a permanent id and numbered versions that are never changed or removed (ND-11).
CREATE TABLE pattern (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner      text NOT NULL CHECK (btrim(owner) <> ''),
  name       text NOT NULL CHECK (btrim(name) <> ''),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE pattern_version (
  pattern_id bigint NOT NULL REFERENCES pattern (id),
  version    integer NOT NULL CHECK (version >= 1),
  definition jsonb NOT NULL,
  hash       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (pattern_id, version),
  UNIQUE (pattern_id, hash)
);

CREATE FUNCTION pattern_version_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'pattern_version is append only';
END $$;

CREATE TRIGGER pattern_version_no_change BEFORE UPDATE OR DELETE ON pattern_version
  FOR EACH ROW EXECUTE FUNCTION pattern_version_append_only();
CREATE TRIGGER pattern_version_no_truncate BEFORE TRUNCATE ON pattern_version
  FOR EACH STATEMENT EXECUTE FUNCTION pattern_version_append_only();
