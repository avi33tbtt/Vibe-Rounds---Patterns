-- Imported FHIR batches. Synthetic data only until the real-use policy is accepted.
CREATE TABLE batch (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner          text NOT NULL CHECK (btrim(owner) <> ''),
  data_kind      text NOT NULL CHECK (data_kind = 'synthetic'), -- the data-use attestation
  attested_at    timestamptz NOT NULL DEFAULT now(),
  state          text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'complete', 'rejected')),
  resource_count integer NOT NULL CHECK (resource_count > 0),
  upload         jsonb, -- the Bundle as sent; cleared once the import ends
  completed_at   timestamptz
);

CREATE TABLE raw_resource (
  batch_id      bigint NOT NULL REFERENCES batch (id),
  resource_type text NOT NULL,
  resource_id   text NOT NULL,
  content       jsonb NOT NULL,
  PRIMARY KEY (batch_id, resource_type, resource_id)
);
