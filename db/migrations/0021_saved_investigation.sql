-- A saved investigation (ND-40): which elements, lens and mode. Element codes only; no results, no patient ids.
CREATE TABLE saved_investigation (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner      text NOT NULL CHECK (btrim(owner) <> ''),
  batch_id   bigint NOT NULL REFERENCES batch (id),
  name       text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 120),
  state      jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_investigation_by_owner ON saved_investigation (owner, batch_id, id);
