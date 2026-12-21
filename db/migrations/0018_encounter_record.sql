-- Encounter class and dates for analysis. Kept apart from element_record, so element counts do not change.
CREATE TABLE encounter_record (
  batch_id    bigint NOT NULL REFERENCES batch (id),
  resource_id text NOT NULL,
  patient_id  text NOT NULL,
  class       text, -- the source's own code; null when not given
  time_start  text,
  time_end    text,
  PRIMARY KEY (batch_id, resource_id)
);
