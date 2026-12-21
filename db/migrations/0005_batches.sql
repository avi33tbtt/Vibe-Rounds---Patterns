-- Imports done by this app. The patient rows go to the shared per-batch fhir_* tables (ND-29).
-- Synthetic data only until the real-use policy is accepted.
CREATE TABLE batch (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           text NOT NULL CHECK (btrim(name) <> ''),
  suffix         text NOT NULL UNIQUE CHECK (suffix ~ '^[a-z0-9_]{1,30}$'), -- ends the table names
  owner          text NOT NULL CHECK (btrim(owner) <> ''),
  data_kind      text NOT NULL CHECK (data_kind = 'synthetic'), -- the data-use attestation
  attested_at    timestamptz NOT NULL DEFAULT now(),
  state          text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'complete', 'rejected')),
  resource_count integer NOT NULL CHECK (resource_count > 0),
  upload         jsonb, -- the Bundle as sent; cleared once the import ends
  completed_at   timestamptz
);
