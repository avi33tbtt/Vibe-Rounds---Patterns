-- A model-made journey of one synthetic patient (row P23.4, ND-59). One per patient; rebuilding replaces it.
-- sections: the checked section replies. events: only the events they cite. input_hash: of everything that
-- was sent, so a changed record marks the journey out of date.
CREATE TABLE patient_journey (
  batch_id   bigint NOT NULL REFERENCES batch (id) ON DELETE CASCADE,
  patient_id text NOT NULL,
  provider   text NOT NULL,
  model      text NOT NULL,
  input_hash text NOT NULL,
  left_out   integer NOT NULL,
  sections   jsonb NOT NULL,
  events     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (batch_id, patient_id)
);
