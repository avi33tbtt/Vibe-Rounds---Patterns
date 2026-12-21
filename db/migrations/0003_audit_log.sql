-- One line per API request (ND-7). Append only: the triggers refuse changes and removal.
-- route is the route pattern, not the requested address, so ids and search text are not copied here.
CREATE TABLE vrp_audit_log (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at        timestamptz NOT NULL DEFAULT now(),
  user_name text,
  method    text NOT NULL,
  route     text NOT NULL,
  status    integer NOT NULL,
  address   text,
  detail    jsonb
);

CREATE FUNCTION vrp_audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'vrp_audit_log is append only';
END $$;

CREATE TRIGGER vrp_audit_log_no_change BEFORE UPDATE OR DELETE ON vrp_audit_log
  FOR EACH ROW EXECUTE FUNCTION vrp_audit_log_append_only();
CREATE TRIGGER vrp_audit_log_no_truncate BEFORE TRUNCATE ON vrp_audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION vrp_audit_log_append_only();
