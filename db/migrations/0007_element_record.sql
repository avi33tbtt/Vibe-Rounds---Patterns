-- One row per imported record, the base of the meaning layer (R1, ND-13).
-- Times stay as written in the source, so precision is kept; time_kind keeps the kinds apart (ND-5).
CREATE TABLE element_record (
  batch_id      bigint NOT NULL REFERENCES batch (id),
  resource_type text NOT NULL,
  resource_id   text NOT NULL,
  patient_id    text NOT NULL,
  system        text, -- null with code when unidentified
  code          text,
  time_kind     text CHECK (time_kind IN ('effective', 'onset', 'recorded', 'encounter')),
  time_start    text,
  time_end      text,
  PRIMARY KEY (batch_id, resource_type, resource_id)
);
CREATE INDEX element_record_code ON element_record (batch_id, system, code);
