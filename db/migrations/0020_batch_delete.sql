-- A deleted batch stays as a tombstone (ND-23): saved evidence runs still point at it.
ALTER TABLE batch DROP CONSTRAINT batch_state_check;
ALTER TABLE batch ADD CONSTRAINT batch_state_check CHECK (state IN ('pending', 'complete', 'rejected', 'deleted'));
ALTER TABLE batch ADD COLUMN deleted_by text, ADD COLUMN deleted_at timestamptz, ADD COLUMN deleted_counts jsonb;
