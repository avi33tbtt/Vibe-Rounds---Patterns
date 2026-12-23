-- What the source file says about why a record was made, and in which encounter (row P19.8b, ND-51).
-- A reason is another record (target_type, target_id) or a code (system, code). The target may be missing or
-- belong to someone else: whoever reads a link must match it to a record of the same patient.
-- Cascades, so freeing the name of an unfinished upload (which removes its batch row) still works.
CREATE TABLE record_link (
  batch_id      bigint NOT NULL REFERENCES batch (id) ON DELETE CASCADE,
  resource_type text NOT NULL,
  resource_id   text NOT NULL,
  patient_id    text NOT NULL,
  link_type     text NOT NULL CHECK (link_type IN ('reason', 'encounter')),
  target_type   text NOT NULL DEFAULT '',
  target_id     text NOT NULL DEFAULT '',
  system        text NOT NULL DEFAULT '',
  code          text NOT NULL DEFAULT '',
  PRIMARY KEY (batch_id, resource_type, resource_id, link_type, target_type, target_id, system, code)
);
