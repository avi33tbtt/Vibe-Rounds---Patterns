-- A person's own research templates (row P16.12). A change is a new version; no version is changed or removed (ND-4).
CREATE TABLE research_template (
  owner       text NOT NULL CHECK (btrim(owner) <> ''),
  template_id text NOT NULL,
  version     integer NOT NULL CHECK (version > 0),
  template    jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner, template_id, version)
);

CREATE FUNCTION research_template_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'research_template is append only';
END $$;

CREATE TRIGGER research_template_no_change BEFORE UPDATE OR DELETE ON research_template
  FOR EACH ROW EXECUTE FUNCTION research_template_append_only();
CREATE TRIGGER research_template_no_truncate BEFORE TRUNCATE ON research_template
  FOR EACH STATEMENT EXECUTE FUNCTION research_template_append_only();
